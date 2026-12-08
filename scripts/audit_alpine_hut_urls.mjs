#!/usr/bin/env node
/**
 * scripts/audit_alpine_hut_urls.mjs
 *
 * Audits all unique `properties.website` URLs in `public/data/alpine_huts.geojson`.
 * - Keeps live 2xx / 403 / 429 URLs as-is
 * - Heals deep-path 404/410 links back to their root origin if root responds 2xx
 * - Removes dead/unreachable URLs so popups cleanly omit broken links
 */

import fs from 'fs';
import dns from 'dns';

dns.setDefaultResultOrder('ipv4first');

const FILE_PATH = 'public/data/alpine_huts.geojson';
const CONCURRENCY = 35;
const TIMEOUT_MS = 8000;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function probeOnce(url, method) {
  const res = await fetch(url, {
    method,
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      'User-Agent': UA,
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
    },
  });
  try {
    await res.body?.cancel();
  } catch (_) {}
  return res.status;
}

async function checkUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { action: 'remove', reason: 'invalid-url' };
  }

  let status = null;
  try {
    status = await probeOnce(rawUrl, 'HEAD');
    if (status === 405 || status === 403 || status === 400 || status === 501) {
      status = await probeOnce(rawUrl, 'GET');
    }
  } catch {
    try {
      status = await probeOnce(rawUrl, 'GET');
    } catch (err) {
      status = null;
    }
  }

  if (status !== null && ((status >= 200 && status < 300) || status === 403 || status === 429)) {
    return { action: 'keep', status };
  }

  // Deep-path 404/410 healing: check if root origin responds 2xx
  if ((status === 404 || status === 410) && parsed.pathname && parsed.pathname !== '/') {
    const rootUrl = `${parsed.origin}/`;
    try {
      const rootStatus = await probeOnce(rootUrl, 'GET');
      if (rootStatus >= 200 && rootStatus < 300) {
        return { action: 'heal', newUrl: rootUrl, status, rootStatus };
      }
    } catch (_) {}
  }

  return { action: 'remove', status };
}

async function main() {
  const geo = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
  const uniqueUrls = Array.from(
    new Set(geo.features.map((f) => f.properties?.website).filter(Boolean))
  );

  console.log(`Auditing ${uniqueUrls.length} unique alpine hut URLs (concurrency=${CONCURRENCY})...`);

  const results = new Map();
  let idx = 0;
  let done = 0;

  async function worker() {
    while (idx < uniqueUrls.length) {
      const myIdx = idx++;
      const url = uniqueUrls[myIdx];
      const res = await checkUrl(url);
      results.set(url, res);
      done++;
      if (done % 250 === 0 || done === uniqueUrls.length) {
        console.log(`Checked ${done} / ${uniqueUrls.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  let kept = 0;
  let healedToRoot = 0;
  let removed = 0;
  const healedSamples = [];
  const hakubaLogs = [];

  for (const feat of geo.features) {
    const oldUrl = feat.properties?.website;
    if (!oldUrl) continue;
    const outcome = results.get(oldUrl);
    if (!outcome) continue;

    const isHakuba = /hakuba/i.test(feat.properties?.name || '') || /hakuba-sanso/i.test(oldUrl);

    if (outcome.action === 'keep') {
      kept++;
      if (isHakuba) hakubaLogs.push(`${feat.properties.name}: KEPT (${oldUrl}, HTTP ${outcome.status})`);
    } else if (outcome.action === 'heal') {
      healedToRoot++;
      feat.properties.website = outcome.newUrl;
      if (healedSamples.length < 10) {
        healedSamples.push(`${feat.properties.name}: ${oldUrl} -> ${outcome.newUrl}`);
      }
      if (isHakuba) {
        hakubaLogs.push(`${feat.properties.name}: HEALED (${oldUrl} [HTTP ${outcome.status}] -> ${outcome.newUrl} [HTTP ${outcome.rootStatus}])`);
      }
    } else {
      removed++;
      delete feat.properties.website;
      if (isHakuba) {
        hakubaLogs.push(`${feat.properties.name}: REMOVED (${oldUrl}, status=${outcome.status})`);
      }
    }
  }

  fs.writeFileSync(FILE_PATH, JSON.stringify(geo));
  console.log('\nAudit Summary:', { kept, healedToRoot, removed, totalWithUrl: kept + healedToRoot + removed });
  console.log('Hakuba Sanso check:', hakubaLogs);
  console.log('Sample healed URLs:', healedSamples);
}

main();
