import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const CHROME_BIN = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/opt/homebrew/bin/chromium',
].find((p) => fs.existsSync(p));

if (!CHROME_BIN) {
  console.error('No local Chrome/Chromium binary found.');
  process.exit(1);
}

class SimpleCdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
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
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJson(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval error');
    }
    return res.result?.value;
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const vitePort = 4177 + Math.floor(Math.random() * 400);
  const chromePort = 9300 + Math.floor(Math.random() * 400);
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-qa-labels-'));

  const viteProc = spawn('npx', ['vite', '--port', String(vitePort), '--strictPort', '--host', '127.0.0.1'], {
    stdio: 'ignore',
  });
  const chromeProc = spawn(
    CHROME_BIN,
    [
      '--headless=new',
      '--disable-gpu',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1280,800',
      `--remote-debugging-port=${chromePort}`,
      `--user-data-dir=${userDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let cdp = null;
  let exitCode = 0;

  try {
    await Promise.all([
      waitForHttp(`http://127.0.0.1:${vitePort}/`),
      waitForHttp(`http://127.0.0.1:${chromePort}/json/version`),
    ]);

    const tabRes = await fetch(`http://127.0.0.1:${chromePort}/json/new?http://127.0.0.1:${vitePort}/`, { method: 'PUT' });
    const tab = await tabRes.json();
    cdp = new SimpleCdp(tab.webSocketDebuggerUrl);
    await cdp.ready;

    // Wait for MapLibre map + custom vector layers to finish registering (poll from Node so navigation reloads don't destroy context)
    let loaded = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 25000) {
      try {
        const ok = await cdp.evalJson(`Boolean(window.__SNOWGLOBE_MAP__ && window.__SNOWGLOBE_MAP__.isStyleLoaded() && window.__SNOWGLOBE_MAP__.getLayer('live-pistes-labels') && window.__SNOWGLOBE_MAP__.getLayer('world-country-border-labels-left'))`);
        if (ok) {
          loaded = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 300));
    }

    if (!loaded) {
      console.error('FAIL: MapLibre style did not finish loading within 25s.');
      process.exitCode = 1;
      return;
    }

    // Layer 1: Exhaustive Style Invariant Audit across all symbol layers
    const styleAudit = await cdp.evalJson(`(() => {
      const m = window.__SNOWGLOBE_MAP__;
      const layers = m.getStyle().layers || [];
      const issues = [];
      const flatWaterLayers = new Set(['water-ocean-labels', 'water-sea-labels', 'water-lake-labels', 'osm-vector-water-label']);
      const slopedLineLayers = new Set(['live-pistes-labels', 'live-pistes-lifts-labels']);
      const symbolCount = layers.filter(l => l.type === 'symbol').length;

      for (const l of layers) {
        if (l.type === 'line' && l.id === 'live-pistes-lifts') {
          const col = String(l.paint?.['line-color'] || '').toUpperCase();
          if (col === '#B84A39' || col === '#C82829') {
            issues.push({ layer: l.id, rule: 'no-red-lifts', detail: 'Lift line-color clashes with red runs: ' + col });
          }
        }
        if (l.type !== 'symbol') continue;
        const layout = l.layout || {};
        const paint = l.paint || {};
        const placement = layout['symbol-placement'] || 'point';
        const rotAlign = layout['text-rotation-alignment'] || 'auto';
        const pitchAlign = layout['text-pitch-alignment'] || 'auto';
        const keepUpright = layout['text-keep-upright'];
        const maxAngle = layout['text-max-angle'];
        const haloW = paint['text-halo-width'];

        // Rule A: Point labels (except flat ocean/sea/water labels & cluster counts) must use viewport alignment
        if (placement === 'point' && !flatWaterLayers.has(l.id) && l.id !== 'global-cluster-count' && layout['text-field']) {
          if (rotAlign !== 'viewport' || pitchAlign !== 'viewport') {
            issues.push({ layer: l.id, rule: 'point-viewport-align', detail: 'rot=' + rotAlign + ', pitch=' + pitchAlign });
          }
        }

        // Rule B: Sloped 3D terrain line labels must use map rotation + viewport pitch + keep-upright + max-angle <= 30
        if (slopedLineLayers.has(l.id)) {
          if (rotAlign !== 'map' || pitchAlign !== 'viewport' || keepUpright !== true || (typeof maxAngle === 'number' && maxAngle > 30)) {
            issues.push({ layer: l.id, rule: 'sloped-line-align', detail: 'rot=' + rotAlign + ', pitch=' + pitchAlign + ', upright=' + keepUpright + ', maxAngle=' + maxAngle });
          }
        }

        // Rule C: Flat water labels must be clamped to surface (pitch-alignment = map)
        if (flatWaterLayers.has(l.id)) {
          if (pitchAlign !== 'map') {
            issues.push({ layer: l.id, rule: 'water-surface-clamp', detail: 'pitch=' + pitchAlign });
          }
        }

        // Rule D: No SDF halo pixelation (halo-width > 2.0)
        if (typeof haloW === 'number' && haloW > 2.0) {
          issues.push({ layer: l.id, rule: 'sdf-halo-cap', detail: 'text-halo-width=' + haloW + ' (> 2.0 causes SDF clipping)' });
        }

        // Rule E: No sluggish half-faded zoom spans (> 0.65 zoom width for 0->1 or 1->0)
        const op = paint['text-opacity'];
        if (Array.isArray(op) && op[0] === 'interpolate') {
          for (let i = 3; i + 2 < op.length; i += 2) {
            const z1 = op[i], v1 = op[i + 1], z2 = op[i + 2], v2 = op[i + 3];
            if (typeof z1 === 'number' && typeof z2 === 'number' && typeof v1 === 'number' && typeof v2 === 'number') {
              const isFade = (v1 === 0 && v2 >= 0.6) || (v2 === 0 && v1 >= 0.6);
              if (isFade && (z2 - z1) > 0.65) {
                issues.push({ layer: l.id, rule: 'crisp-opacity-fade', detail: 'Fade span ' + z1 + '->' + z2 + ' (' + (z2 - z1).toFixed(2) + ' zooms)' });
              }
            }
          }
        }

        // Rule G: All line-placed labels must have text-keep-upright: true (except icon-only highway shields)
        if ((placement === 'line' || placement === 'line-center') && !layout['icon-image']) {
          if (keepUpright !== true) {
            issues.push({ layer: l.id, rule: 'line-keep-upright', detail: 'text-keep-upright=' + keepUpright });
          }
        }
      }
      // Rule H: Ski-First Collision Layer Order & Unified Satellite 3D Stack
      const idxOf = (id) => layers.findIndex(x => x.id === id);
      const resortIdx = idxOf('resorts-labels');
      const globalIdx = idxOf('global-unclustered-label');
      const pisteIdx = idxOf('live-pistes-labels');
      const peakIdx = idxOf('major-peaks-label');
      const roadIdx = idxOf('osm-vector-road-label');
      const mtnPassIdx = idxOf('mountain-passes-labels');
      if (resortIdx < peakIdx || resortIdx < roadIdx || globalIdx < peakIdx || pisteIdx < roadIdx || pisteIdx < mtnPassIdx) {
        issues.push({
          layer: 'resorts-labels',
          rule: 'ski-first-collision-order',
          detail: 'Expected resorts & pistes above peaks/passes/roads: resort=' + resortIdx + ', global=' + globalIdx + ', piste=' + pisteIdx + ', peak=' + peakIdx + ', pass=' + mtnPassIdx + ', road=' + roadIdx,
        });
      }
      if (idxOf('satellite-hillshade-glaze') === -1 || idxOf('basemap-cloudless') === -1 || idxOf('basemap-satellite') === -1) {
        issues.push({
          layer: 'satellite-hillshade-glaze',
          rule: 'unified-satellite-stack',
          detail: 'Missing unified satellite + cloudless + hillshade glaze layer stack',
        });
      }

      return { symbolCount, issues };
    })()`);

    console.log('==============================================================================');
    console.log(`  SNOW GLOBE — CARTOGRAPHIC LABEL QA (${styleAudit.symbolCount} symbol layers audited)`);
    console.log('==============================================================================');
    if (styleAudit.issues.length === 0) {
      console.log('  ✓ PASS : All style invariants passed with 0 violations.');
    } else {
      exitCode = 1;
      console.log(`  ✗ FOUND ${styleAudit.issues.length} STYLE INVARIANT VIOLATION(S):`);
      for (const iss of styleAudit.issues) {
        console.log(`    - [${iss.rule}] ${iss.layer}: ${iss.detail}`);
      }
    }

    // Layer 2: Live Canary Viewpoints
    const scenes = [
      {
        name: 'Niigata/Yuzawa z12.0 (area names visible, trail labels not yet shown)',
        center: [138.80, 36.92],
        zoom: 12.0,
        pitch: 45,
        bearing: 0,
        check: `(() => {
          const m = window.__SNOWGLOBE_MAP__;
          const areas = m.queryRenderedFeatures({ layers: ['resorts-labels', 'global-unclustered-label'].filter(id => m.getLayer(id)) });
          const trails = m.queryRenderedFeatures({ layers: ['live-pistes-labels', 'live-pistes-lifts-labels'].filter(id => m.getLayer(id)) });
          return { ok: areas.length > 0 && trails.length === 0, detail: 'areaLabels=' + areas.length + ', trailLabels=' + trails.length };
        })()`,
      },
      {
        name: 'Germany-France border z8.5 (border labels visible)',
        center: [8.15, 49.02],
        zoom: 8.5,
        pitch: 0,
        bearing: 0,
        check: `(() => {
          const m = window.__SNOWGLOBE_MAP__;
          const borders = m.queryRenderedFeatures({ layers: ['world-country-border-labels-left', 'world-country-border-labels-right', 'world-country-border-labels-fallback-left', 'world-country-border-labels-fallback-right'].filter(id => m.getLayer(id)) });
          return { ok: borders.length > 0, detail: 'borderLabels=' + borders.length };
        })()`,
      },
      {
        name: 'Whistler z14.6 (area pins handed off to merged trail/lift labels)',
        center: [-122.95, 50.09],
        zoom: 14.6,
        pitch: 52,
        bearing: 155,
        check: `(() => {
          const m = window.__SNOWGLOBE_MAP__;
          const areas = m.queryRenderedFeatures({ layers: ['resorts-labels', 'global-unclustered-label'].filter(id => m.getLayer(id)) });
          const trails = m.queryRenderedFeatures({ layers: ['live-pistes-labels', 'live-pistes-lifts-labels'].filter(id => m.getLayer(id)) });
          return { ok: areas.length === 0 && trails.length > 0, detail: 'areaLabels=' + areas.length + ', trailLabels=' + trails.length };
        })()`,
      },
    ];

    console.log('------------------------------------------------------------------------------');
    console.log('  LIVE VIEWPOINT CANARY CHECKS:');
    console.log('------------------------------------------------------------------------------');
    for (const s of scenes) {
      const res = await cdp.evalJson(`new Promise((resolve) => {
        const m = window.__SNOWGLOBE_MAP__;
        m.jumpTo({ center: ${JSON.stringify(s.center)}, zoom: ${s.zoom}, pitch: ${s.pitch}, bearing: ${s.bearing} });
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve(${s.check});
        };
        m.once('idle', finish);
        setTimeout(finish, 5000);
      })`);
      const icon = res.ok ? '✓ PASS' : '✗ FAIL';
      if (!res.ok) exitCode = 1;
      console.log(`  ${icon} : ${s.name} (${res.detail})`);
    }
    console.log('==============================================================================');
  } finally {
    if (cdp) cdp.close();
    viteProc.kill('SIGKILL');
    chromeProc.kill('SIGKILL');
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {}
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
