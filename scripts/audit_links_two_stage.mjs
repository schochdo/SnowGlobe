import dns from 'node:dns';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

dns.setDefaultResultOrder('ipv4first');

const SKI_JSON = 'public/data/global_ski_areas.json';
const HUTS_JSON = 'public/data/alpine_huts.geojson';
const SQLITE_PATH = 'data/snowglobe.sqlite';

const CHROME_BIN = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/opt/homebrew/bin/chromium',
].find((p) => fs.existsSync(p));

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const FETCH_CONCURRENCY = 30;
const FETCH_TIMEOUT_MS = 9000;
const CHROME_CONCURRENCY = 6;
const CHROME_TIMEOUT_MS = 12000;

const DEFINITIVE_NET_ERRORS = new Set([
  'ENOTFOUND',
  'EAI_NONAME',
  'ECONNREFUSED',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
]);

const CHALLENGE_RE = /\b(just a moment|attention required|verify you are human|security check|access denied|ddos-guard|checking your browser|one more step|robot check|cloudflare)\b/i;
const SOFT_404_RE = /\b(404|page not found|not found|seite nicht gefunden|page introuvable|pagina non trovata|página no encontrada|domain (is )?for sale|buy this domain|this domain has expired|account suspended|site not found|error 404)\b/i;

function rootOriginOf(url) {
  try {
    const u = new URL(url);
    if (u.pathname && u.pathname !== '/' && u.pathname !== '') {
      return `${u.origin}/`;
    }
  } catch {}
  return null;
}

async function fetchProbe(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    try {
      let res = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
        signal: ctrl.signal,
      });
      if ([400, 403, 404, 405, 501].includes(res.status)) {
        res = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
          signal: ctrl.signal,
        });
      }
      clearTimeout(timer);
      if (res.status === 404 || res.status === 410) {
        return { state: 'dead', status: res.status };
      }
      if ([401, 403, 406, 429, 503].includes(res.status)) {
        return { state: 'waf', status: res.status };
      }
      if (res.status >= 200 && res.status < 400) {
        // Quick soft-404 check on title if GET returned HTML
        const ct = res.headers.get('content-type') || '';
        if (res.body && ct.includes('text/html')) {
          try {
            const reader = res.body.getReader();
            let chunkStr = '';
            while (chunkStr.length < 4096) {
              const { done, value } = await reader.read();
              if (done) break;
              chunkStr += new TextDecoder().decode(value);
            }
            reader.cancel().catch(() => {});
            const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(chunkStr);
            const title = m ? m[1].replace(/\s+/g, ' ').trim() : '';
            if (title && CHALLENGE_RE.test(title)) {
              return { state: 'waf', status: res.status, title };
            }
            if (title && SOFT_404_RE.test(title)) {
              return { state: 'dead', status: res.status, title };
            }
          } catch {}
        }
        return { state: 'ok', status: res.status };
      }
      return { state: 'waf', status: res.status };
    } catch (e) {
      clearTimeout(timer);
      const code = e?.cause?.code || e?.code || e?.name || 'ERR';
      if (attempt === 1) {
        if (DEFINITIVE_NET_ERRORS.has(code)) {
          return { state: 'dead', status: 0, err: code };
        }
        // Transient timeout / socket reset: keep conservatively instead of false-positive deletion
        return { state: 'keep_timeout', status: 0, err: code };
      }
    }
  }
  return { state: 'dead', status: 0 };
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

// Minimal zero-dependency CDP client for Stage 2 Chrome verification
class SimpleCdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        const fns = this.listeners.get(msg.method);
        if (fns) fns.forEach((f) => f(msg.params));
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function launchChrome(port) {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-link-audit-'));
  const proc = spawn(
    CHROME_BIN,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  // Wait for DevTools endpoint
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return { proc, userDir };
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  proc.kill('SIGKILL');
  throw new Error('Failed to launch headless Chrome');
}

async function chromeProbe(port, url) {
  let targetId = null;
  let cdp = null;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    const tab = await res.json();
    targetId = tab.id;
    cdp = new SimpleCdp(tab.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Network.enable');
    await cdp.send('Page.enable');

    let docStatus = null;
    let loadDone = false;
    let resolveLoad;
    const loadPromise = new Promise((r) => { resolveLoad = r; });

    cdp.on('Network.responseReceived', (p) => {
      if (p.type === 'Document' && docStatus === null) {
        docStatus = p.response?.status ?? null;
      }
    });
    cdp.on('Page.loadEventFired', () => {
      loadDone = true;
      resolveLoad();
    });

    const navPromise = cdp.send('Page.navigate', { url });
    await Promise.race([
      Promise.all([navPromise, loadPromise]),
      new Promise((r) => setTimeout(r, CHROME_TIMEOUT_MS)),
    ]);

    let title = '';
    try {
      const evalRes = await Promise.race([
        cdp.send('Runtime.evaluate', { expression: 'document.title', returnByValue: true }),
        new Promise((r) => setTimeout(() => r(null), 1500)),
      ]);
      title = String(evalRes?.result?.value || '').trim();
    } catch {}

    if (docStatus === 404 || docStatus === 410) {
      return { state: 'dead', status: docStatus, title };
    }
    if (title && CHALLENGE_RE.test(title)) {
      return { state: 'keep_waf', status: docStatus, title };
    }
    if (title && SOFT_404_RE.test(title)) {
      return { state: 'dead', status: docStatus, title };
    }
    if (docStatus && docStatus >= 200 && docStatus < 400) {
      return { state: 'ok', status: docStatus, title };
    }
    if (docStatus === 403) {
      // Genuine 403 even in real Chrome: keep conservatively unless it explicitly looks like a dead 404
      return { state: 'keep_waf', status: 403, title };
    }
    return { state: loadDone ? 'ok' : 'keep_waf', status: docStatus ?? 0, title };
  } catch (e) {
    return { state: 'keep_waf', status: 0, err: e.message };
  } finally {
    if (cdp) cdp.close();
    if (targetId) {
      fetch(`http://127.0.0.1:${port}/json/close/${targetId}`).catch(() => {});
    }
  }
}

async function main() {
  const skiData = JSON.parse(fs.readFileSync(SKI_JSON, 'utf8'));
  const hutData = JSON.parse(fs.readFileSync(HUTS_JSON, 'utf8'));

  const uniqueUrls = new Set();
  for (const f of skiData.features) {
    if (f.properties?.website) uniqueUrls.add(f.properties.website.trim());
  }
  for (const f of hutData.features) {
    if (f.properties?.website) uniqueUrls.add(f.properties.website.trim());
  }

  const allUrls = [...uniqueUrls];
  console.log(`Stage 1: Probing ${allUrls.length} unique URLs via HTTP fetch...`);

  const results = new Map();
  const wafUrls = [];
  let s1Ok = 0, s1Dead = 0, s1Waf = 0, s1Timeout = 0;

  await runPool(allUrls, FETCH_CONCURRENCY, async (url) => {
    const r = await fetchProbe(url);
    results.set(url, r);
    if (r.state === 'ok') s1Ok++;
    else if (r.state === 'dead') s1Dead++;
    else if (r.state === 'keep_timeout') s1Timeout++;
    else {
      s1Waf++;
      wafUrls.push(url);
    }
  });

  console.log(`Stage 1 done: ok=${s1Ok}, dead=${s1Dead}, waf/403=${s1Waf}, timeout_kept=${s1Timeout}`);

  // Stage 2: Real headless Chrome on WAF/403 subset only
  let s2Ok = 0, s2Dead = 0, s2KeepWaf = 0;
  if (CHROME_BIN && wafUrls.length > 0) {
    const port = 9222 + Math.floor(Math.random() * 500);
    console.log(`Stage 2: Verifying ${wafUrls.length} WAF/403 URLs in headless Chrome (${CHROME_BIN})...`);
    const { proc, userDir } = await launchChrome(port);
    try {
      await runPool(wafUrls, CHROME_CONCURRENCY, async (url) => {
        const r = await chromeProbe(port, url);
        results.set(url, r);
        if (r.state === 'ok') s2Ok++;
        else if (r.state === 'dead') s2Dead++;
        else s2KeepWaf++;
      });
    } finally {
      proc.kill('SIGKILL');
      try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {}
    }
    console.log(`Stage 2 done: confirmed_ok=${s2Ok}, confirmed_dead=${s2Dead}, still_waf_kept=${s2KeepWaf}`);
  } else {
    console.log('Stage 2 skipped (no Chrome binary or 0 WAF URLs).');
  }

  // Try healing dead deep-path URLs to their root origin
  const deadUrls = [...results.entries()].filter(([, r]) => r.state === 'dead').map(([u]) => u);
  const healMap = new Map(); // deadUrl -> healedRootUrl | null
  const rootsToTest = new Map(); // root -> [deadUrls]
  for (const u of deadUrls) {
    const root = rootOriginOf(u);
    if (root && !results.has(root)) {
      if (!rootsToTest.has(root)) rootsToTest.set(root, []);
      rootsToTest.get(root).push(u);
    } else if (root && results.get(root)?.state === 'ok') {
      healMap.set(u, root);
    }
  }
  const uniqueRoots = [...rootsToTest.keys()];
  if (uniqueRoots.length > 0) {
    console.log(`Healing pass: Testing ${uniqueRoots.length} root origins for dead deep paths...`);
    await runPool(uniqueRoots, FETCH_CONCURRENCY, async (root) => {
      const r = await fetchProbe(root);
      if (r.state === 'ok') {
        for (const orig of rootsToTest.get(root)) healMap.set(orig, root);
      }
    });
  }

  // Apply to global_ski_areas.json
  let skiHealed = 0, skiRemoved = 0;
  const skiUpdates = [];
  for (const f of skiData.features) {
    const u = f.properties?.website?.trim();
    if (!u) continue;
    const r = results.get(u);
    if (r?.state === 'dead') {
      const healed = healMap.get(u) || null;
      if (healed) {
        f.properties.website = healed;
        skiHealed++;
        skiUpdates.push({ id: f.properties.id, website: healed });
      } else {
        delete f.properties.website;
        skiRemoved++;
        skiUpdates.push({ id: f.properties.id, website: null });
      }
    }
  }
  fs.writeFileSync(SKI_JSON, JSON.stringify(skiData));

  // Apply to alpine_huts.geojson
  let hutHealed = 0, hutRemoved = 0;
  const hutUpdates = [];
  for (const f of hutData.features) {
    const u = f.properties?.website?.trim();
    if (!u) continue;
    const r = results.get(u);
    if (r?.state === 'dead') {
      const healed = healMap.get(u) || null;
      if (healed) {
        f.properties.website = healed;
        hutHealed++;
        hutUpdates.push({ name: f.properties.name, website: healed });
      } else {
        delete f.properties.website;
        hutRemoved++;
        hutUpdates.push({ name: f.properties.name, website: null });
      }
    }
  }
  fs.writeFileSync(HUTS_JSON, JSON.stringify(hutData));

  // Sync to data/snowglobe.sqlite
  if (fs.existsSync(SQLITE_PATH)) {
    const db = new DatabaseSync(SQLITE_PATH);
    db.exec('BEGIN TRANSACTION;');
    const updSki = db.prepare('UPDATE ski_areas SET website = ? WHERE id = ?');
    for (const u of skiUpdates) updSki.run(u.website, u.id);
    const updHut = db.prepare('UPDATE alpine_huts SET website = ? WHERE name = ?');
    for (const u of hutUpdates) updHut.run(u.website, u.name);
    db.exec('COMMIT;');
  }

  console.log(`Summary:`);
  console.log(`  Ski areas: healed=${skiHealed}, removed=${skiRemoved}`);
  console.log(`  Alpine huts: healed=${hutHealed}, removed=${hutRemoved}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
