import fs from 'fs';
import path from 'path';

const GLOBAL_PATH = path.resolve(process.cwd(), 'public/data/global_ski_areas.json');
const TRAILS_DIR = path.resolve(process.cwd(), 'public/data/trails');

const LOWER_PARTICLES = new Set([
  'of', 'the', 'and', 'in', 'at', 'to', 'for', 'on', 'by', 'or', 'an',
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'sur', 'sous',
  'von', 'van', 'der', 'die', 'das', 'am', 'im', 'zu', 'zur', 'zum', 'und', 'bei',
  'di', 'da', 'del', 'della', 'delle', 'dei', 'degli', 'il', 'lo', 'gli', 'al', 'alla',
  'y', 'e', 'a', 'i', 'o', 'u', 'v', 'na', 'pod', 'nad', 'pri',
]);

const KEEP_UPPER = new Set([
  'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XII',
  'USA', 'US', 'UK', 'BC', 'AB', 'QC', 'ON', 'VT', 'NH', 'ME', 'NY', 'CO', 'UT', 'WY', 'MT', 'ID', 'CA', 'WA', 'OR', 'AK', 'NV', 'NM', 'AZ',
  'FIS', 'WC', 'XC', 'VIP', 'RV', 'TV', 'HQ', 'YMCA', 'YWCA', 'USFS', 'BLM', 'NPS', 'T-BAR', 'J-BAR', 'POMA', 'SV', 'SC', 'SK', 'TJ', 'TSV', 'WSV', 'ASC', 'DSC',
]);

const HAS_LATIN = /[A-Za-z\u00C0-\u024F]/;
const HAS_UPPER = /\p{Lu}/u;
const HAS_LOWER = /\p{Ll}/u;

function needsCasingFix(name: string): boolean {
  if (!HAS_LATIN.test(name)) return false;
  // Don't touch bilingual "Latin (Non-Latin)" unless the Latin portion itself is all-lower or all-upper
  const latinOnly = name.replace(/\([^)]*\)/g, '').trim();
  if (!latinOnly || !HAS_LATIN.test(latinOnly)) return false;

  const hasUpper = HAS_UPPER.test(latinOnly);
  const hasLower = HAS_LOWER.test(latinOnly);

  // All lowercase (has lowercase letters, zero uppercase letters)
  if (hasLower && !hasUpper) return true;

  // All uppercase (multi-word or >= 6 letters, so short acronyms like FQME/UBOC stay intact)
  if (hasUpper && !hasLower) {
    const lettersOnly = latinOnly.replace(/[^\p{L}]/gu, '');
    if ((latinOnly.includes(' ') || lettersOnly.length >= 6) && !KEEP_UPPER.has(latinOnly.trim())) {
      return true;
    }
  }

  return false;
}

function smartTitleCase(input: string): string {
  // Preserve any parenthetical non-Latin suffix verbatim
  const parenMatch = input.match(/^(.*?)(\s*\([^)]*\))$/);
  const main = parenMatch ? parenMatch[1] : input;
  const suffix = parenMatch ? parenMatch[2] : '';

  const tokens = main.split(/(\s+|\/)/);
  let wordIdx = 0;

  const fixed = tokens.map((tok) => {
    if (!tok || /^\s+$/.test(tok) || tok === '/') return tok;
    const isFirst = wordIdx === 0;
    wordIdx++;

    // Handle hyphenated words (e.g. "saint-gervais", "t-bar")
    const upperTok = tok.toUpperCase();
    if (KEEP_UPPER.has(upperTok)) return upperTok;

    return tok
      .split('-')
      .map((part, pIdx) => {
        if (!part) return part;
        const upperPart = part.toUpperCase();
        if (KEEP_UPPER.has(upperPart)) return upperPart;

        // Handle French/Italian apostrophe prefixes: d'Isère, l'Alpe
        const aposMatch = part.match(/^([dDlL]')(.+)$/);
        if (aposMatch) {
          const prefix = isFirst && pIdx === 0 ? aposMatch[1].toUpperCase() : aposMatch[1].toLowerCase();
          const rest = aposMatch[2];
          return prefix + rest.charAt(0).toUpperCase() + rest.slice(1).toLowerCase();
        }

        const lowerPart = part.toLowerCase();
        if (!isFirst && pIdx === 0 && LOWER_PARTICLES.has(lowerPart)) {
          return lowerPart;
        }
        return lowerPart.charAt(0).toUpperCase() + lowerPart.slice(1);
      })
      .join('-');
  });

  return fixed.join('') + suffix;
}

// 1. Normalize resort names in global_ski_areas.json
const globalData = JSON.parse(fs.readFileSync(GLOBAL_PATH, 'utf8'));
let resortsFixed = 0;
const sampleResorts: string[] = [];

for (const f of globalData.features) {
  const p = f.properties;
  if (!p || typeof p.name !== 'string') continue;
  if (needsCasingFix(p.name)) {
    const next = smartTitleCase(p.name);
    if (next !== p.name) {
      if (sampleResorts.length < 10) sampleResorts.push(`${p.name} -> ${next}`);
      p.name = next;
      resortsFixed++;
    }
  }
}

if (resortsFixed > 0) {
  fs.writeFileSync(GLOBAL_PATH, JSON.stringify(globalData));
}

// 2. Normalize trail & lift names in public/data/trails/*.json
const trailFiles = fs.readdirSync(TRAILS_DIR).filter((f) => f.endsWith('.json') && f !== 'manifest.json');
let trailFilesFixed = 0;
let trailsFixed = 0;
const sampleTrails: string[] = [];

for (const file of trailFiles) {
  const fullPath = path.join(TRAILS_DIR, file);
  let data: any;
  try {
    data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch {
    continue;
  }
  if (!Array.isArray(data?.features)) continue;

  let changed = false;
  for (const feat of data.features) {
    const p = feat?.properties;
    if (!p || typeof p.name !== 'string') continue;
    if (needsCasingFix(p.name)) {
      const next = smartTitleCase(p.name);
      if (next !== p.name) {
        if (sampleTrails.length < 10) sampleTrails.push(`${p.name} -> ${next}`);
        p.name = next;
        changed = true;
        trailsFixed++;
      }
    }
  }

  if (changed) {
    fs.writeFileSync(fullPath, JSON.stringify(data));
    trailFilesFixed++;
  }
}

console.log(`Fixed ${resortsFixed} resort names in global_ski_areas.json`);
console.log('Sample resorts:', sampleResorts);
console.log(`Fixed ${trailsFixed} trail/lift names across ${trailFilesFixed} trail files`);
console.log('Sample trails:', sampleTrails);
