import fs from 'node:fs';

const FILES = ['public/data/alpine_huts.geojson', 'public/data/global_ski_areas.json'];
const CONCURRENCY = 25;
const TIMEOUT_MS = 6000;

async function checkHttps(url) {
  const httpsUrl = url.replace(/^http:\/\//i, 'https://');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    let res = await fetch(httpsUrl, { method: 'HEAD', redirect: 'follow', signal: ctrl.signal });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(httpsUrl, { method: 'GET', redirect: 'follow', signal: ctrl.signal });
    }
    return res.ok ? httpsUrl : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

for (const file of FILES) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const targets = data.features.filter((f) => /^http:\/\//i.test(f.properties?.website || ''));
  console.log(`${file}: checking ${targets.length} http:// links...`);
  let upgraded = 0;
  let removed = 0;

  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const batch = targets.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (f) => {
        const res = await checkHttps(f.properties.website);
        if (res) {
          f.properties.website = res;
          upgraded++;
        } else {
          delete f.properties.website;
          removed++;
        }
      })
    );
  }
  fs.writeFileSync(file, JSON.stringify(data));
  console.log(`${file}: upgraded ${upgraded} to https://, removed ${removed} insecure/dead.`);
}
