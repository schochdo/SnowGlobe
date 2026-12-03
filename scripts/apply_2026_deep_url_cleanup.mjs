#!/usr/bin/env node
/**
 * apply_2026_deep_url_cleanup.mjs
 *
 * Applies verified fixes from scripts/deep_content_url_audit_2026.json to public/data/global_ski_areas.json:
 * 1. Fixes 26 wrong-resort substring URL collisions (e.g., Oregon Timberline Lodge -> timberlinelodge.com, Hakuba Cortina -> hgp.co.jp/cortina/).
 * 2. Replaces hijacked casino/adware domains, 404 subpaths on flagships, broken TLS www-prefixes, and canonical rebrands with HTTP-verified official URLs.
 * 3. Heals broken deep-path 404s back to verified 200-OK root portals.
 * 4. Purges confirmed casino/gambling/parked domains, hard 404s, NXDOMAINs, expired/invalid SSL certs, suspended accounts, and bare Apache/nginx placeholders.
 * 5. Upgrades plain http:// links to https:// where verified 200 OK on the same registrable domain.
 */

import fs from 'fs';
import path from 'path';

const ROOT_DIR = process.cwd();
const GLOBAL_JSON_PATH = path.join(ROOT_DIR, 'public/data/global_ski_areas.json');
const AUDIT_PATH = path.join(ROOT_DIR, 'scripts/deep_content_url_audit_2026.json');

function getRegistrableCore(hostname) {
  if (!hostname) return '';
  const h = hostname.toLowerCase().replace(/^www\d*\./, '');
  const parts = h.split('.');
  if (parts.length <= 2) return h;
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

function normalizeUrl(raw) {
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

// 1. Per-resort wrong-URL collision fixes (name + country check)
const PER_RESORT_OVERRIDES = [
  { name: 'Timberline Lodge Ski Area', country: 'United States', newUrl: 'https://timberlinelodge.com/' },
  { name: 'Mt Brighton', country: 'United States', newUrl: 'https://www.mtbrighton.com/' },
  { name: 'Hakuba Cortina', country: 'Japan', newUrl: 'https://www.hgp.co.jp/cortina/' },
  { name: "Cortina d'Ampezzo", country: 'Italy', newUrl: 'https://www.dolomitisuperski.com/' },
  { name: 'Niseko Moiwa Ski Resort', country: 'Japan', newUrl: 'https://niseko-moiwa.jp/' },
  { name: 'Klausberg Skiarena', country: 'Italy', newUrl: 'https://www.skiworldahrntal.it/' },
  { name: 'Revelstoke Nordic - Mount MacPherson', country: 'Canada', newUrl: 'https://revelstokenordic.org/' },
  { name: 'Bottineau Winter Park', country: 'United States', newUrl: 'https://skibwp.com/' },
  { name: 'Minocqua Winter Park', country: 'United States', newUrl: 'https://minocquawinterpark.org/' },
  { name: 'Kewaunee County Winter Park', country: 'United States', newUrl: '' },
  { name: 'Winter Park (Wessington Springs)', country: 'United States', newUrl: '' },
  { name: 'Fahnestock Winter Park', country: 'United States', newUrl: '' },
  { name: 'Mount Washington Valley Ski Touring & Snowshoe Foundation', country: 'United States', newUrl: 'https://mwvskitouring.org/' },
  { name: 'West Bragg Creek Cross Country Ski and Snowshoe Trails', country: 'Canada', newUrl: 'https://braggcreektrails.org/' },
  { name: 'Marathon Cross Country Ski and Snowshoe Club', country: 'Canada', newUrl: '' },
  { name: 'Icicle River Ski & Snowshoe Area', country: 'United States', newUrl: '' },
  { name: 'Minami Furano', country: 'Japan', newUrl: '' },
  { name: 'Nakafurano Hokusei Ski Area', country: 'Japan', newUrl: '' },
  { name: 'Kamifuranocho Hinode Ski Area', country: 'Japan', newUrl: '' },
  { name: 'Ski Eldorado - Secteur St-Paul', country: 'Canada', newUrl: '' },
  { name: 'Ski Eldorado - Secteur 10e Rang', country: 'Canada', newUrl: '' },
  { name: 'Sugarloaf Provincial Park', country: 'Canada', newUrl: '' },
  { name: 'Beaver Creek Nordic Ski Area', country: 'United States', newUrl: '' },
  { name: 'Petit Chamonix', country: 'Canada', newUrl: '' },
  { name: 'Sugarbush Trail System', country: 'United States', newUrl: '' },
  { name: 'Washburn Lake Solitude Area Ski Trail', country: 'United States', newUrl: '' },
  { name: 'Wintergreen Ski and Hiking Trail', country: 'United States', newUrl: '' },
];

// 2. Verified URL-level replacements (hijacked domains -> real official domains, TLS fixes, canonical rebrands, deep-path rescues)
const URL_REPLACEMENTS = new Map([
  // Flagship & Heli/Cat repairs + rebrands
  ['https://purcellheliskiing.com', 'https://www.cmhheli.com/destinations/purcell/'],
  ['https://www.purgatory.ski/activities/purgatory-snowcat-adventures/', 'https://www.purgatory.ski/activities/snowcat-skiing-durango-colorado/'],
  ['https://anthonylakes.com/catskiing/', 'https://anthonylakes.com/'],
  ['https://www.skiwhitefish.com', 'https://skiwhitefish.com/'],
  ['https://www.cardrona.com', 'https://cardrona-treblecone.com/'],
  ['https://www.treblecone.com', 'https://cardrona-treblecone.com/'],
  ['https://www.zermatt.ch', 'https://zermatt.swiss/'],
  ['https://bellacoolahelisports.com', 'https://www.bellacoolaheliskiing.com/'],
  ['https://www.eaglepassheliskiing.com', 'https://eaglepassheli.com/'],
  ['https://kingfisherheliskiing.com', 'https://elevenexperience.com/guided-adventures/skiing/heli-skiing/british-columbia'],
  ['https://powdercowboy.com', 'https://www.islandlakelodge.com/'],
  ['https://www.wwheliskiing.com', 'https://www.wwheliski.com/en/'],
  ['https://www.powderbird.com', 'https://www.snowbird.com/guiding-lessons/powderbird-helicopter-skiing/the-experience/'],
  ['https://cascadepowdercats.com', 'https://www.cascadepowderguides.com/'],
  ['https://powderaddiction.com', 'https://www.jonespassguides.com/'],
  ['https://www.heliksir.com', 'https://heliski.travel/'],
  ['https://www.turkeyheliski.com', 'https://www.turkey-heliski.pro/'],

  // Casino / adware hijacked domains replaced with verified official ski area sites
  ['http://www.sanosaka.com/', 'https://sanosaka.jp/'],
  ['https://www.sanosaka.com/', 'https://sanosaka.jp/'],
  ['https://autrans-meaudre.com/', 'https://www.autrans-meaudre.fr/'],
  ['https://autrans-meaudre.com', 'https://www.autrans-meaudre.fr/'],
  ['https://www.winterpark-willingen.info/', 'https://www.skigebiet-willingen.de/'],
  ['https://www.lechampdufeu-ski.com/', 'https://www.lechampdufeu.com/'],

  // SSL / TLS altname & expired subdomain repairs
  ['https://en.laplagne.com', 'https://www.la-plagne.com/'],
  ['https://skipass.lelioran.com', 'https://www.lelioran.com/'],
  ['https://www.braunwald.ch/', 'https://braunwald.ch/'],
  ['https://www.elm.ch/', 'https://elm.ch/'],
  ['https://www.janovky.sk/', 'https://janovky.sk/'],
  ['https://www.hintonnordic.ca/', 'https://hintonnordic.ca/'],
  ['https://www.skihiddenvalley.on.ca/', 'https://skihiddenvalley.ca/'],
  ['https://www.colereski.it', 'https://www.colere.it/'],

  // Default nginx/Apache welcome page & timeout subdomain repairs
  ['https://www.nelsonnordicski.ca/', 'https://nelsonnordicski.ca/'],
  ['http://www.monterosa-ski.com/', 'https://www.visitmonterosa.com/'],
  ['http://hiver.gavarnie.com/', 'https://www.valleesdegavarnie.com/loisirs/station-de-ski-gavarnie-gedre/'],
  ['http://www.holmenkollen.oslo.kommune.no/', 'https://www.oslo.kommune.no/natur-kultur-og-fritid/idrett/idrettsanlegg/holmenkollen-nasjonalanlegg/'],
  ['https://bergbahnen-gstaad.ch/sommer', 'https://www.gstaad.ch/winter'],
  ['http://www.roncalia.com/es/invierno/espacio-nordico/mapa-pistas.phphttp://www.roncalia.com/es/invierno/espacio-nordico/mapa-pistas.php', 'https://www.roncalia.com/'],
  ['https://www.hidatakayama.or.jp/plan/takayama-ski/', 'https://www.hidatakayama.or.jp/'],

  // Clean cross-domain canonical updates
  ['http://www.oshawaskiclub.com/', 'https://brimacombe.ca/'],
  ['http://www.skiporters.co.nz', 'https://portersalpineresort.com/'],
  ['https://aomorispringski.com', 'https://aomorispring.com/'],
  ['https://www.williamslakecrosscountryskiclub.ca/', 'https://wlnordic.ca/'],
  ['https://whalebacknordic.wordpress.com/', 'https://whalebacknordic.com/'],
  ['https://www.grosseck-speiereck.at/', 'https://speiereck.at/'],
  ['https://www.gladstonemi.org/', 'https://www.gladstonemi.gov/'],
  ['http://vankuvkopec.cz/', 'https://vankuvkopec.com/'],
  ['https://vernar-studnicky.com/', 'https://www.vernar-studnicky.sk/'],
  ['https://www.skiareal-vrchlabi.cz/cs/', 'https://www.skivrchlabi-knezice.cz/'],
  ['https://ergankayak.com/', 'https://erganextreme.com/'],
  ['https://www.nechkino.ru/', 'https://kurortnechkino.ru/'],
  ['https://ya-park.ru/', 'https://yahroma-park.ru/'],

  // Deep-path 404 rescues to verified 200-OK root portals
  ['https://www.waakirchen.de/de/freizeit/sport-freizeit/langlaufloipen', 'https://www.waakirchen.de/'],
  ['http://town-shakotan.com/modules/pico/content0178.html', 'https://www.town.shakotan.lg.jp/'],
  ['https://www.xonrupt.fr/fr/tourisme/attraits-touristiques/ski.aspx', 'https://xonrupt.fr/'],
  ['https://www.sierranevadageotourism.org/content/cedar-pass-snow-park/sieD169BC3F692C4BE6E', 'https://sierranevadageotourism.org/'],
  ['https://commune-de-notre-dame-du-pre.neopse-site.com/fr/information/79253/le-ski-piste-dame-pre', 'https://commune-de-notre-dame-du-pre.neopse-site.com/fr/'],
  ['https://www.listel-inawashiro.jp/ski/top/', 'https://www.listel-inawashiro.jp/'],
  ['https://www.realp.ch/Skilift-Realp.51.0.html', 'https://www.realp.ch/'],
  ['http://www.eaglerockresort.com/leisure-activities/ski/', 'https://ddresorts.com/eagle-rock/'],
  ['https://www.altschuetzen-baierbrunn.de/Loipe.html', 'https://www.altschuetzen-baierbrunn.de/'],
  ['https://phoenixhnr.co.kr/page/main/pyeongchang', 'https://phoenixhnr.co.kr/'],
  ['https://www.shintoku-town.jp/kyouiku/sports_shisetsu/shintokuyama/', 'https://www.shintoku-town.jp/'],
]);

// 3. Confirmed dead, casino/scam, parked, 404, NXDOMAIN, expired-SSL, or suspended URLs to purge ("")
const URL_PURGES = new Set([
  // Casino / gambling / parked / hijacked domains without an official replacement
  'https://stmary-338.com/',
  'https://www.skiareal-strazny.cz/index.php/cz/',
  'https://www.montchilly.ca/',
  'https://kikohiu.com/dream-book',
  'https://www.campocatino.eu/',
  'http://kanbiki.com/',
  'https://www.northwoodsresort.com/',
  'https://www.forcacanapine.com/',
  'https://www.wolzen.ch/',
  'https://www.theplaymania.com/skidubai',
  'https://plejsy.sk/',

  // Hard 404 / 400 / 402 / 500 / closed Shopify / dead Azure app / ICP blocked / Cloudflare CNAME banned / suspended / construction
  'https://hickoryskicenter.com/',
  'https://www.pianadivigezzo.it/',
  'https://www.tourister.ru/world/asia/kyrgyzstan/city/bishkek/snow/27513',
  'http://www.jerikobakken.no/',
  'http://www.mielakka.com/',
  'https://www.tirolina.at/',
  'http://www.dankejapan.co.jp/horotachi.html',
  'https://www.brezovica-ski.net/',
  'https://www.tochio.jp/ski/winter.html',
  'https://bear-ski.amebaownd.com/',
  'http://www.cockaigne.com/',
  'http://www.stationdelaplanche.fr/',
  'http://salma-ski.ru/',
  'http://www.pianobattaglia.it/',
  'https://www.buscat.ro/',
  'https://buscat.ro/',
  'https://www.ascou.ski/',
  'https://www.xscape.co.uk/yorkshire/concessions/sno-zone',
  'https://www.xscape.co.uk/milton-keynes/concessions/sno-zone',
  'http://www.silkroadresort.com/',
  'https://www.cerromartial.com.ar/',
  'https://multipassabetone.it/',
  'https://kaniowka.pl/',
  'https://www.skistony.com/',
  'http://www.skilifte-sonnenberg.de/',

  // Dead DNS (ENOTFOUND), ECONNREFUSED, redirect loops, and unhealable expired/invalid SSL certs
  'https://nishikawa.gassankk.co.jp/',
  'https://www.skilifte-geising.de/',
  'https://www.2in1.jp/',
  'https://bartlettparks.org/villa-olivia/',
  'https://www.taivalvaaraskiresort.fi/',
  'https://www.tavascan.net/',
  'https://kitamikousya.jp/wakamatsuski/',
  'https://www.skilift-glonn.de/',
  'https://www.presidentresort.jp/snowpark/',
  'https://www.mtellis.org/',
  'https://www.wintersport-arena.com',
  'https://gorka48.ru/',
  'https://khor-ski.com',
  'https://snowgoosemountain.com/',
  'https://www.skiparkmagura.eu/',
  'https://arsgora25.ru/',
  'http://www.spokbacken.se',
  'https://nikolina-gora.com/',
  'https://3gorki.ru/',
  'http://hermitageclub.com',
  'https://www.ulricehamnskicenter.se',
  'https://www.ikawaski.jp/',
  'https://schlumpf.dolleren.fr',
  'https://www.mittagbahn.de/',
  'https://www.svanstein.eu/',
  'https://unterstmatt.de/',
  'https://highlandvalleyoutdoorassociation.com/',
  'https://www.saibeiski.com/',
  'https://puhgora.ru/',
  'https://polazna.ru/',
  'https://www.legranddomaine.fr/',
  'http://www.skimontgabriel.com/',
]);

function main() {
  const fc = JSON.parse(fs.readFileSync(GLOBAL_JSON_PATH, 'utf8'));
  const audit = fs.existsSync(AUDIT_PATH)
    ? JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8')).results
    : {};

  let collisionFixed = 0;
  let collisionPurged = 0;
  let replacedCount = 0;
  let purgedCount = 0;
  let httpsUpgraded = 0;
  let normalizedSyntax = 0;

  for (const f of fc.features) {
    const p = f.properties;
    if (!p || !p.website || typeof p.website !== 'string' || !p.website.trim()) {
      continue;
    }

    const raw = p.website.trim();
    const norm = normalizeUrl(raw);

    // 1. Check per-resort collision override first
    const perResort = PER_RESORT_OVERRIDES.find(
      (o) => p.name === o.name && p.country === o.country
    );
    if (perResort) {
      p.website = perResort.newUrl;
      if (perResort.newUrl) collisionFixed++;
      else collisionPurged++;
      continue;
    }

    // 2. Check explicit URL replacement map
    if (URL_REPLACEMENTS.has(raw) || URL_REPLACEMENTS.has(norm)) {
      p.website = URL_REPLACEMENTS.get(raw) || URL_REPLACEMENTS.get(norm);
      replacedCount++;
      continue;
    }

    // 3. Check explicit dead/casino/SSL purge set
    if (URL_PURGES.has(raw) || URL_PURGES.has(norm)) {
      p.website = '';
      purgedCount++;
      continue;
    }

    // 4. Upgrade plain http:// to https:// if verified 200 OK on same registrable domain
    const rec = audit[norm];
    if (norm.startsWith('http://') && rec && rec.httpsUpgrade) {
      try {
        const origCore = getRegistrableCore(new URL(norm).hostname);
        const upCore = getRegistrableCore(new URL(rec.httpsUpgrade).hostname);
        if (origCore && origCore === upCore && rec.httpsUpgrade.startsWith('https://')) {
          p.website = rec.httpsUpgrade;
          httpsUpgraded++;
          continue;
        }
      } catch {}
    }

    // 5. Normalize missing protocol / typo if needed
    if (norm && norm !== raw) {
      p.website = norm;
      normalizedSyntax++;
    }
  }

  fs.writeFileSync(GLOBAL_JSON_PATH, JSON.stringify(fc), 'utf8');

  console.log('=== 2026 DEEP URL CLEANUP APPLIED ===');
  console.log(`- Wrong-Resort Substring Collisions Repaired: ${collisionFixed}`);
  console.log(`- Wrong-Resort Substring Collisions Cleared:  ${collisionPurged}`);
  console.log(`- Replaced / Rebranded / Deep-404 Healed:     ${replacedCount}`);
  console.log(`- Purged (Casino/Parked/404/Dead-DNS/SSL):    ${purgedCount}`);
  console.log(`- Plain http:// Upgraded to Verified https://: ${httpsUpgraded}`);
  console.log(`- Syntax Normalized:                          ${normalizedSyntax}`);
}

main();
