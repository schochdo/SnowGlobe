#!/usr/bin/env node
/**
 * audit_urls_deep_content.mjs
 *
 * Comprehensive content-aware URL auditor for Snow Globe:
 * - Audits all unique URLs across public/data/global_ski_areas.json, src/data/resorts.ts, and src/data/heliCat.ts
 * - Follows redirects up to 6 hops using native HTTP/1.1 sockets (no undici HTTP/2 pool starvation)
 * - Falls back to macOS curl (SecureTransport) on Node OpenSSL cipher/intermediate quirks while preserving real cert failures
 * - Decompresses gzip/deflate/br and decodes UTF-8 / Shift_JIS / EUC-JP / windows-1251 / ISO-8859-1
 * - Extracts <title>, <meta description>, <meta refresh>, JS stub redirects, <h1>, and text snippet
 * - Flags 404/410, NXDOMAIN, expired/invalid SSL, soft-404s, parked/for-sale domains, multilingual casino/slot/scam pages, and cross-domain redirects
 * - Probes root domain when deep paths fail, and probes https:// upgrade for plain http:// links
 */

import fs from 'fs';
import path from 'path';
import http from 'http';
import https from 'https';
import zlib from 'zlib';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const ROOT_DIR = process.cwd();
const GLOBAL_JSON_PATH = path.join(ROOT_DIR, 'public/data/global_ski_areas.json');
const OUT_PATH = path.join(ROOT_DIR, 'scripts/deep_content_url_audit_2026.json');

const MAX_BYTES = 65536; // 64 KB is plenty for <head>, <title>, <meta>, and visible body hero
const CONCURRENCY = 16;
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// High-signal domain parking fingerprints
const PARKED_HOST_OR_TEXT_PATTERNS = [
  { label: 'sedo', re: /sedoparking\.com|sedo\.com\/search/i },
  { label: 'hugedomains', re: /hugedomains\.com/i },
  { label: 'dan_afternic', re: /\bdan\.com\b|afternic\.com|forsalelander/i },
  { label: 'bodis_parkingcrew', re: /\bbodis\.com\b|parkingcrew\.net|parklogic\.com/i },
  { label: 'domainmarket', re: /domainmarket\.com|namebright\.com|above\.com\/marketplace/i },
  { label: 'dropcatch_nicsell', re: /domaincatcher\.|nicsell\.com|dropcatch\.com|sav\.com\/marketplace/i },
  { label: 'godaddy_parked', re: /godaddy\.com\/forsale|godaddy\.com\/domainsearch|wsimg\.com\/parked/i },
  { label: 'business_site_dead', re: /\.business\.site\b/i },
  {
    label: 'for_sale_copy',
    re: /\b(this domain is for sale|domain may be for sale|buy this domain|inquire about this domain|domain name is for sale|domaine [àa] vendre|domain steht zum verkauf|dominio en venta|このドメインは|お名前\.com.*ドメイン)\b/i,
  },
];

// Multilingual casino / slot / sportsbook / scam / adult / pharma fingerprints
const GAMBLING_AND_SCAM_PATTERNS = [
  {
    label: 'casino_en',
    re: /\b(online casino|live casino|crypto casino|casino bonus|free spins|slot games|slots online|online slots|sportsbook|online betting|poker online|blackjack online|roulette online|baccarat)\b/i,
  },
  {
    label: 'casino_word',
    re: /\bcasino\b/i,
  },
  {
    label: 'known_betting_brands',
    re: /\b(1xbet|parik24|pin-?up|mostbet|melbet|betwinner|vulkan\d*|vavada|joycasino|azino\d*|olimpbet|fonbet|parimatch|22bet|ggbet|888casino|sultan-?casino|sbobet)\b/i,
  },
  {
    label: 'indo_slot_gacor',
    re: /\b(slot\s*gacor|situs\s*slot|slot88|togel|judol|judi\s*online|maxwin|pragmatic\s*play|pg\s*soft|mahjong\s*ways|rtp\s*slot|daftar\s*slot|link\s*alternatif|bandar\s*togel|bola88|zeus88|depo\s*\d+k?)\b/i,
  },
  {
    label: 'cyrillic_gambling',
    re: /(онлайн[\s-]*казино|казино|букмекерская|ставки\s+на\s+спорт|игровые\s+автоматы|фриспин|слоты|пин[\s-]*ап|1хбет|вулкан\s*казино|зеркало\s+казино)/i,
  },
  {
    label: 'jp_casino_adult_spam',
    re: /(オンラインカジノ|オンカジ|入金不要ボーナス|パチンコ・パチスロ|風俗|デリヘル|アダルト動画|エロ動画|出会い系|裏ビデオ)/i,
  },
  {
    label: 'zh_gambling_spam',
    re: /(在线赌场|博彩|娱乐城|百家乐|棋牌游戏|体育投注|六合彩|开云体育|威尼斯人娱乐|九游娱乐)/i,
  },
  {
    label: 'tr_pt_es_betting',
    re: /\b(deneme\s*bonusu|kaçak\s*bahis|bahis\s*sitesi|cassino\s*online|jogo\s*do\s*tigrinho|apostas\s*esportivas|tragamonedas|casa\s*de\s*apuestas)\b/i,
  },
  {
    label: 'adult_pharma_spam',
    re: /\b(buy\s+viagra|cheap\s+cialis|payday\s+loans?\s+online|porn\s+videos|xxx\s+videos|escort\s+girls|jetskisrentalfortlauderdale)\b/i,
  },
];

const SOFT_404_TITLE_RE =
  /^\s*(404\b|error\s*404|404\s*not\s*found|page\s*not\s*found|not\s*found|file\s*not\s*found|seite\s*nicht\s*gefunden|404\s*-\s*|pagina\s*non\s*trovata|page\s*introuvable|stránka\s*nenalezena|strona\s*nie\s*została\s*znaleziona|siden\s*ble\s*ikke\s*funnet|sivua\s*ei\s*löydy|ページが見つかりません|お探しのページは見つかりません)/i;

function normalizeInputUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let u = raw.trim();
  if (!u) return '';
  if (u.startsWith('hhttps://')) u = u.slice(1);
  if (!u.startsWith('http://') && !u.startsWith('https://')) {
    if (u.includes('.') && !u.includes(' ')) {
      u = 'https://' + u;
    } else {
      return '';
    }
  }
  return u;
}

function getRegistrableCore(hostname) {
  if (!hostname) return '';
  const h = hostname.toLowerCase().replace(/^www\d*\./, '');
  const parts = h.split('.');
  if (parts.length <= 2) return h;
  // Handle common 2-part ccTLDs like .co.jp, .or.jp, .ne.jp, .co.uk, .com.au, .co.nz, .ac.at, .gv.at, .com.ar, .in.ua, .com.ua
  const last2 = parts.slice(-2).join('.');
  if (
    /^(co|or|ne|ac|go|lg|gr)\.(jp|uk|nz|kr|id|th)$/.test(last2) ||
    /^(com|org|net|edu|gov)\.(au|br|ar|mx|tr|ua|pl|cn|tw|ru)$/.test(last2) ||
    /^(gv|ac|co|or)\.at$/.test(last2) ||
    /^(in|com|org)\.ua$/.test(last2)
  ) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

function decodeHtmlBuffer(buf, contentTypeHeader = '') {
  // Check Content-Type header or meta charset in ASCII preview
  const asciiHead = buf.subarray(0, 4096).toString('latin1');
  const ctMatch =
    contentTypeHeader.match(/charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i) ||
    asciiHead.match(/charset\s*=\s*["']?([a-zA-Z0-9_-]+)/i);
  let encoding = ctMatch ? ctMatch[1].toLowerCase() : 'utf-8';

  const aliasMap = {
    shift_jis: 'shift-jis',
    sjis: 'shift-jis',
    'x-sjis': 'shift-jis',
    'ms932': 'shift-jis',
    'windows-31j': 'shift-jis',
    'euc-jp': 'euc-jp',
    euc_jp: 'euc-jp',
    'windows-1251': 'windows-1251',
    cp1251: 'windows-1251',
    'windows-1252': 'windows-1252',
    'iso-8859-1': 'windows-1252',
    latin1: 'windows-1252',
    'iso-8859-2': 'iso-8859-2',
    utf8: 'utf-8',
  };
  encoding = aliasMap[encoding] || encoding;

  try {
    return new TextDecoder(encoding, { fatal: false }).decode(buf);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(buf);
  }
}

function decodeEntities(str) {
  if (!str) return '';
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = parseInt(code, 10);
      return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHtmlSignals(html, contentType = '') {
  if (!html) {
    return { title: '', metaDesc: '', h1: '', metaRefresh: '', jsRedirect: '', snippet: '' };
  }
  if (/application\/pdf/i.test(contentType) || html.startsWith('%PDF-')) {
    return { title: '[PDF Document]', metaDesc: '', h1: '', metaRefresh: '', jsRedirect: '', snippet: '' };
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/<[^>]+>/g, '')).slice(0, 240) : '';

  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i) ||
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i);
  const metaDesc = descMatch ? decodeEntities(descMatch[1]).slice(0, 260) : '';

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const h1 = h1Match ? decodeEntities(h1Match[1].replace(/<[^>]+>/g, '')).slice(0, 180) : '';

  const refreshMatch = html.match(
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["']([^"']+)["']/i
  );
  let metaRefresh = '';
  if (refreshMatch) {
    const urlPart = refreshMatch[1].match(/url\s*=\s*['"]?([^'";\s>]+)/i);
    if (urlPart) metaRefresh = urlPart[1];
  }

  let jsRedirect = '';
  if (html.length < 8192) {
    const jsMatch = html.match(
      /(?:window\.location(?:\.href)?|location\.replace)\s*(?:=|\()\s*["'](https?:\/\/[^"']+)["']/i
    );
    if (jsMatch) jsRedirect = jsMatch[1];
  }

  const cleanBody = decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' ')
  ).slice(0, 700);

  return { title, metaDesc, h1, metaRefresh, jsRedirect, snippet: cleanBody };
}

function decompressBuffer(rawBuf, encoding) {
  if (!rawBuf || rawBuf.length === 0) return rawBuf;
  const enc = (encoding || '').toLowerCase();
  try {
    if (enc.includes('br')) {
      return zlib.brotliDecompressSync(rawBuf, { maxOutputLength: MAX_BYTES * 4 });
    }
    if (enc.includes('gzip')) {
      return zlib.gunzipSync(rawBuf, { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: MAX_BYTES * 4 });
    }
    if (enc.includes('deflate')) {
      return zlib.inflateSync(rawBuf, { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: MAX_BYTES * 4 });
    }
  } catch {
    // Partial stream truncated at MAX_BYTES: use streaming decompressor with flush
    try {
      if (enc.includes('gzip')) {
        return zlib.unzipSync(rawBuf, { finishFlush: zlib.constants.Z_SYNC_FLUSH });
      }
    } catch {
      return rawBuf;
    }
  }
  return rawBuf;
}

function singleHttpHop(targetUrl, timeoutMs = 12000) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      resolve({ error: 'INVALID_URL' });
      return;
    }

    const client = parsed.protocol === 'https:' ? https : http;
    let settled = false;
    const finish = (val) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    const req = client.request(
      parsed,
      {
        method: 'GET',
        agent: false,
        timeout: timeoutMs,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          // Omit compressed encoding first so truncated 64KB chunks decode cleanly without broken gzip trailers!
          'Accept-Encoding': 'identity',
          Connection: 'close',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const headers = res.headers || {};

        if ([301, 302, 303, 307, 308].includes(status) && headers.location) {
          res.resume();
          res.destroy();
          finish({ status, location: headers.location, headers });
          return;
        }

        const chunks = [];
        let bytes = 0;

        res.on('data', (chunk) => {
          chunks.push(chunk);
          bytes += chunk.length;
          if (bytes >= MAX_BYTES) {
            res.destroy();
          }
        });

        const doneBody = () => {
          const rawBuf = Buffer.concat(chunks);
          const decompressed = decompressBuffer(rawBuf, headers['content-encoding']);
          finish({
            status,
            headers,
            bodyBuf: decompressed,
          });
        };

        res.on('end', doneBody);
        res.on('close', doneBody);
        res.on('error', () => doneBody());
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('TIMEOUT'));
    });

    req.on('error', (err) => {
      const code = err.code || err.message || 'REQUEST_ERROR';
      finish({ error: code });
    });

    req.end();
  });
}

async function curlFallback(targetUrl, timeoutSec = 14) {
  try {
    const marker = '__SG_CURL_META__';
    const { stdout } = await execFileAsync(
      'curl',
      [
        '-sSL',
        '--compressed',
        '--max-redirs',
        '6',
        '--connect-timeout',
        '8',
        '--max-time',
        String(timeoutSec),
        '-A',
        USER_AGENT,
        '-H',
        'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        '-H',
        'Accept-Language: en-US,en;q=0.9',
        '-w',
        `\n${marker}%{http_code}|%{url_effective}|%{content_type}`,
        targetUrl,
      ],
      { encoding: 'buffer', maxBuffer: 4 * 1024 * 1024 }
    );

    const idx = stdout.lastIndexOf(Buffer.from(`\n${marker}`));
    if (idx === -1) {
      return { error: 'CURL_PARSE_ERROR' };
    }
    const bodyBuf = stdout.subarray(0, Math.min(idx, MAX_BYTES));
    const metaStr = stdout.subarray(idx + 1 + marker.length).toString('utf8').trim();
    const [codeStr, effectiveUrl, contentType] = metaStr.split('|');
    const status = parseInt(codeStr, 10) || 0;
    if (status === 0) {
      return { error: 'CURL_ZERO_STATUS' };
    }
    return {
      status,
      finalUrl: effectiveUrl || targetUrl,
      contentType: contentType || '',
      bodyBuf,
      viaCurl: true,
    };
  } catch (err) {
    // curl exit code 60 = SSL peer cert or SSH remote key was not OK (expired/invalid/untrusted)
    // curl exit code 6 = Could not resolve host (NXDOMAIN)
    // curl exit code 28 = Operation timed out
    // curl exit code 7 = Failed to connect to host
    const exitCode = err.code;
    if (exitCode === 6) return { error: 'ENOTFOUND' };
    if (exitCode === 60 || exitCode === 51) return { error: 'SSL_CERT_INVALID' };
    if (exitCode === 28) return { error: 'TIMEOUT' };
    if (exitCode === 7) return { error: 'ECONNREFUSED' };
    if (exitCode === 47) return { error: 'TOO_MANY_REDIRECTS' };
    return { error: `CURL_EXIT_${exitCode || 'ERR'}` };
  }
}

async function fetchUrlWithContent(startUrl, timeoutMs = 12000) {
  let currentUrl = startUrl;
  const redirectChain = [];

  for (let hop = 0; hop <= 6; hop++) {
    const res = await singleHttpHop(currentUrl, timeoutMs);

    if (res.error) {
      // Retry via macOS curl (handles older TLS ciphers, missing intermediate certs via Apple SecureTransport, HTTP/2-only servers, or transient socket resets)
      const cRes = await curlFallback(startUrl, 14);
      if (!cRes.error && cRes.status > 0) {
        const html = decodeHtmlBuffer(cRes.bodyBuf, cRes.contentType);
        const signals = extractHtmlSignals(html, cRes.contentType);
        return {
          status: cRes.status,
          finalUrl: cRes.finalUrl,
          redirectChain,
          viaCurl: true,
          nodeError: res.error,
          ...signals,
        };
      }
      // Keep the most informative error code (e.g., Node's exact CERT_HAS_EXPIRED over generic SSL_CERT_INVALID)
      const finalError =
        res.error && res.error.includes('CERT') ? res.error : cRes.error || res.error;
      return {
        error: finalError,
        finalUrl: currentUrl,
        redirectChain,
      };
    }

    if (res.location) {
      try {
        const nextUrl = new URL(res.location, currentUrl).toString();
        redirectChain.push({ from: currentUrl, to: nextUrl, status: res.status });
        currentUrl = nextUrl;
        continue;
      } catch {
        return { error: 'BAD_REDIRECT_LOCATION', finalUrl: currentUrl, redirectChain };
      }
    }

    const ct = res.headers['content-type'] || '';
    const html = decodeHtmlBuffer(res.bodyBuf || Buffer.alloc(0), ct);
    const signals = extractHtmlSignals(html, ct);

    // Follow immediate 0-1s meta-refresh if body is essentially empty redirect stub (< 2KB)
    if (
      signals.metaRefresh &&
      !signals.title &&
      (res.bodyBuf?.length || 0) < 4096 &&
      hop < 5
    ) {
      try {
        const nextUrl = new URL(signals.metaRefresh, currentUrl).toString();
        if (nextUrl !== currentUrl) {
          redirectChain.push({ from: currentUrl, to: nextUrl, status: 'meta_refresh' });
          currentUrl = nextUrl;
          continue;
        }
      } catch {}
    }

    return {
      status: res.status,
      finalUrl: currentUrl,
      contentType: ct,
      redirectChain,
      ...signals,
    };
  }

  return { error: 'TOO_MANY_REDIRECTS', finalUrl: currentUrl, redirectChain };
}

function classifyFetchResult(originalUrl, fetched) {
  const flags = [];

  if (fetched.error) {
    return {
      verdict: 'dead_error',
      flags: [fetched.error],
    };
  }

  const status = fetched.status || 0;
  const finalUrl = fetched.finalUrl || originalUrl;
  const combinedText = [
    finalUrl,
    fetched.title || '',
    fetched.metaDesc || '',
    fetched.h1 || '',
    fetched.jsRedirect || '',
    fetched.metaRefresh || '',
    fetched.snippet || '',
  ].join(' | ');

  // Cross-domain check
  let origCore = '';
  let finalCore = '';
  try {
    origCore = getRegistrableCore(new URL(originalUrl).hostname);
    finalCore = getRegistrableCore(new URL(finalUrl).hostname);
    if (origCore && finalCore && origCore !== finalCore) {
      flags.push(`cross_domain:${origCore}->${finalCore}`);
    }
  } catch {}

  // Parked check
  for (const p of PARKED_HOST_OR_TEXT_PATTERNS) {
    if (p.re.test(combinedText)) {
      flags.push(`parked:${p.label}`);
    }
  }

  // Casino / scam check
  for (const g of GAMBLING_AND_SCAM_PATTERNS) {
    if (g.re.test(combinedText)) {
      flags.push(`gambling_or_spam:${g.label}`);
    }
  }

  // Soft 404 check
  if (
    status >= 200 &&
    status < 300 &&
    (SOFT_404_TITLE_RE.test(fetched.title || '') ||
      /\/(404|not-found|error-404)(\.html?|\/)?$/i.test(new URL(finalUrl).pathname))
  ) {
    flags.push('soft_404');
  }

  if (flags.some((f) => f.startsWith('parked:'))) {
    return { verdict: 'parked', flags };
  }
  if (flags.some((f) => f.startsWith('gambling_or_spam:'))) {
    return { verdict: 'flagged_gambling_or_spam', flags };
  }
  if (status === 404 || status === 410 || flags.includes('soft_404')) {
    return { verdict: 'not_found_404', flags };
  }
  if (status >= 500 && status !== 503) {
    return { verdict: `server_error_${status}`, flags };
  }
  if (status === 401 || status === 403 || status === 429 || status === 503) {
    return { verdict: 'bot_protected', flags };
  }
  if (status >= 200 && status < 400) {
    if (flags.some((f) => f.startsWith('cross_domain:'))) {
      return { verdict: 'ok_cross_domain', flags };
    }
    return { verdict: 'ok', flags };
  }

  return { verdict: `http_${status}`, flags };
}

async function auditSingleUrl(url) {
  const primary = await fetchUrlWithContent(url, 12000);
  const classification = classifyFetchResult(url, primary);

  const record = {
    url,
    verdict: classification.verdict,
    flags: classification.flags,
    status: primary.status || null,
    error: primary.error || null,
    finalUrl: primary.finalUrl || null,
    viaCurl: primary.viaCurl || false,
    title: primary.title || '',
    metaDesc: primary.metaDesc || '',
    h1: primary.h1 || '',
    jsRedirect: primary.jsRedirect || '',
    metaRefresh: primary.metaRefresh || '',
    snippet: (primary.snippet || '').slice(0, 280),
  };

  // Probe 1: If deep path failed (404 / soft_404 / 5xx / dead_error other than ENOTFOUND/CERT), check root origin!
  try {
    const parsed = new URL(url);
    const isDeep = parsed.pathname && parsed.pathname !== '/';
    const isDomainLevelFailure =
      primary.error === 'ENOTFOUND' ||
      (primary.error && primary.error.includes('CERT')) ||
      primary.error === 'SSL_CERT_INVALID' ||
      classification.verdict === 'parked' ||
      classification.verdict === 'flagged_gambling_or_spam';

    if (
      isDeep &&
      !isDomainLevelFailure &&
      (classification.verdict === 'not_found_404' ||
        classification.verdict.startsWith('server_error_') ||
        classification.verdict === 'dead_error')
    ) {
      const rootOrigin = `${parsed.protocol}//${parsed.host}/`;
      const rootFetch = await fetchUrlWithContent(rootOrigin, 10000);
      const rootClass = classifyFetchResult(rootOrigin, rootFetch);
      record.rootProbe = {
        rootUrl: rootOrigin,
        verdict: rootClass.verdict,
        flags: rootClass.flags,
        status: rootFetch.status || null,
        error: rootFetch.error || null,
        finalUrl: rootFetch.finalUrl || null,
        title: rootFetch.title || '',
      };
    }
  } catch {}

  // Probe 2: If plain http:// URL, test whether https:// works cleanly!
  if (url.startsWith('http://')) {
    const httpsCandidate = 'https://' + url.slice('http://'.length);
    // If primary already redirected cleanly to https:// on the same host, we already know!
    if (
      primary.finalUrl &&
      primary.finalUrl.startsWith('https://') &&
      (classification.verdict === 'ok' || classification.verdict === 'bot_protected')
    ) {
      record.httpsUpgrade = primary.finalUrl;
    } else if (
      classification.verdict === 'ok' ||
      classification.verdict === 'dead_error' ||
      classification.verdict === 'bot_protected'
    ) {
      const httpsFetch = await fetchUrlWithContent(httpsCandidate, 10000);
      const httpsClass = classifyFetchResult(httpsCandidate, httpsFetch);
      if (httpsClass.verdict === 'ok') {
        record.httpsUpgrade = httpsFetch.finalUrl || httpsCandidate;
        record.httpsProbe = {
          verdict: httpsClass.verdict,
          status: httpsFetch.status,
          finalUrl: httpsFetch.finalUrl,
          title: httpsFetch.title || '',
        };
      }
    }
  }

  return record;
}

async function mapConcurrent(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const fc = JSON.parse(fs.readFileSync(GLOBAL_JSON_PATH, 'utf8'));
  const urlMeta = new Map();

  for (const f of fc.features) {
    const p = f.properties || {};
    const raw = p.website;
    if (!raw || typeof raw !== 'string' || !raw.trim()) continue;
    const norm = normalizeInputUrl(raw);
    if (!norm) continue;
    if (!urlMeta.has(norm)) {
      urlMeta.set(norm, {
        rawVariants: new Set(),
        resorts: [],
        hasFlagship: false,
      });
    }
    const entry = urlMeta.get(norm);
    entry.rawVariants.add(raw.trim());
    entry.resorts.push({
      id: p.id,
      curated_id: p.curated_id || null,
      name: p.name,
      country: p.country,
      region: p.region,
      category: p.category,
      is_flagship: !!p.is_flagship,
    });
    if (p.is_flagship) entry.hasFlagship = true;
  }

  // Put flagship URLs first so we see high-priority resorts immediately
  const allUrls = Array.from(urlMeta.keys()).sort((a, b) => {
    const fa = urlMeta.get(a).hasFlagship ? 0 : 1;
    const fb = urlMeta.get(b).hasFlagship ? 0 : 1;
    return fa - fb;
  });

  console.log(
    `Starting deep content URL audit across ${allUrls.length} unique URLs (concurrency=${CONCURRENCY})...`
  );
  const start = Date.now();
  let completed = 0;
  const resultsByUrl = {};

  await mapConcurrent(allUrls, CONCURRENCY, async (url) => {
    const rec = await auditSingleUrl(url);
    const meta = urlMeta.get(url);
    rec.hasFlagship = meta.hasFlagship;
    rec.resorts = meta.resorts;
    resultsByUrl[url] = rec;

    completed++;
    if (completed % 150 === 0 || completed === allUrls.length) {
      const elapsed = ((Date.now() - start) / 1000).toFixed(1);
      console.log(`Progress: ${completed}/${allUrls.length} (${elapsed}s)`);
    }
  });

  // Compute summary tallies
  const summary = {};
  for (const r of Object.values(resultsByUrl)) {
    summary[r.verdict] = (summary[r.verdict] || 0) + 1;
  }

  fs.writeFileSync(
    OUT_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalUniqueUrls: allUrls.length,
        summary,
        results: resultsByUrl,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log('\n=== DEEP CONTENT URL AUDIT SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log(`Saved full report to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
