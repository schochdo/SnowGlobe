import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore - untyped offline romanizer
import Kuroshiro from 'kuroshiro';
// @ts-ignore - untyped offline romanizer
import KuromojiAnalyzer from 'kuroshiro-analyzer-kuromoji';
import { cleanTrailDisplayName } from '../src/utils/trailLabelMerger';

const DIRS = [
  path.resolve(process.cwd(), 'public/data/trails'),
  path.resolve(process.cwd(), 'public/data/touring'),
];

const HAS_JAPANESE = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/;
const HAS_CYRILLIC = /[\u0400-\u04FF]/;
const HAS_GREEK = /[\u0370-\u03FF]/;
const HAS_KOREAN = /[\uAC00-\uD7AF]/;
const HAS_LATIN = /[A-Za-z]/;
const HAS_NON_LATIN = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u0400-\u04FF\u0370-\u03FF\uAC00-\uD7AF]/;

const CYRILLIC_MAP: Record<string, string> = {
  А: 'A', а: 'a', Б: 'B', б: 'b', В: 'V', в: 'v', Г: 'G', г: 'g', Д: 'D', д: 'd',
  Е: 'E', е: 'e', Ё: 'Yo', ё: 'yo', Ж: 'Zh', ж: 'zh', З: 'Z', з: 'z', И: 'I', и: 'i',
  Й: 'Y', й: 'y', К: 'K', к: 'k', Л: 'L', л: 'l', М: 'M', м: 'm', Н: 'N', н: 'n',
  О: 'O', о: 'o', П: 'P', п: 'p', Р: 'R', р: 'r', С: 'S', с: 's', Т: 'T', т: 't',
  У: 'U', у: 'u', Ф: 'F', ф: 'f', Х: 'Kh', х: 'kh', Ц: 'Ts', ц: 'ts', Ч: 'Ch', ч: 'ch',
  Ш: 'Sh', ш: 'sh', Щ: 'Shch', щ: 'shch', Ъ: '', ъ: '', Ы: 'Y', ы: 'y', Ь: '', ь: '',
  Э: 'E', э: 'e', Ю: 'Yu', ю: 'yu', Я: 'Ya', я: 'ya', І: 'I', і: 'i', Ї: 'Yi', ї: 'yi',
  Є: 'Ye', є: 'ye', Ґ: 'G', ґ: 'g', Ђ: 'Dj', ђ: 'dj', Љ: 'Lj', љ: 'lj', Њ: 'Nj', њ: 'nj',
  Ћ: 'C', ћ: 'c', Џ: 'Dz', џ: 'dz',
};

const GREEK_MAP: Record<string, string> = {
  Α: 'A', α: 'a', Ά: 'A', ά: 'a', Β: 'V', β: 'v', Γ: 'G', γ: 'g', Δ: 'D', δ: 'd',
  Ε: 'E', ε: 'e', Έ: 'E', έ: 'e', Ζ: 'Z', ζ: 'z', Η: 'I', η: 'i', Ή: 'I', ή: 'i',
  Θ: 'Th', θ: 'th', Ι: 'I', ι: 'i', Ί: 'I', ί: 'i', Κ: 'K', κ: 'k', Λ: 'L', λ: 'l',
  Μ: 'M', μ: 'm', Ν: 'N', ν: 'n', Ξ: 'X', ξ: 'x', Ο: 'O', ο: 'o', Ό: 'O', ό: 'o',
  Π: 'P', π: 'p', Ρ: 'R', ρ: 'r', Σ: 'S', σ: 's', ς: 's', Τ: 'T', τ: 't', Υ: 'Y', υ: 'y',
  Ύ: 'Y', ύ: 'y', Φ: 'F', φ: 'f', Χ: 'Ch', χ: 'ch', Ψ: 'Ps', ψ: 'ps', Ω: 'O', ω: 'o', Ώ: 'O', ώ: 'o',
};

const HANGUL_INITIAL = ['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h'];
const HANGUL_MEDIAL = ['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'];
const HANGUL_FINAL = ['','k','k','k','n','n','n','t','l','l','l','l','l','l','l','l','m','p','p','t','t','ng','t','t','k','t','p','t'];

function transliterateTable(str: string, map: Record<string, string>): string {
  return Array.from(str).map((ch) => (map[ch] !== undefined ? map[ch] : ch)).join('');
}

function transliterateHangul(str: string): string {
  let out = '';
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const s = code - 0xac00;
      const i = Math.floor(s / 588);
      const m = Math.floor((s % 588) / 28);
      const f = s % 28;
      out += HANGUL_INITIAL[i] + HANGUL_MEDIAL[m] + HANGUL_FINAL[f];
    } else {
      out += ch;
    }
  }
  return out;
}

function titleCaseRomaji(s: string): string {
  return s
    .replace(/([a-z\u0100-\u017F])(kōsu|gerende|rifuto|gondora|kuwaddo|pea|roppuwei|rōpuwei)/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s\-/])([a-z\u0100-\u017F])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

async function main() {
  const kuroshiro = new (Kuroshiro as any).default();
  await kuroshiro.init(new KuromojiAnalyzer());

  const romCache = new Map<string, string>();
  let totalFilesModified = 0;
  let totalDeconcatOrCased = 0;
  let totalRomanized = 0;
  const samples: string[] = [];

  async function romanizeIfNeeded(input: string): Promise<string> {
    if (!input || !HAS_NON_LATIN.test(input)) return input;
    if (/^[A-Za-z0-9].*\([^)]*[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u0400-\u04FF\u0370-\u03FF\uAC00-\uD7AF][^)]*\)$/.test(input)) {
      return input;
    }
    const cached = romCache.get(input);
    if (cached !== undefined) return cached;

    let romanized = input;
    try {
      if (HAS_JAPANESE.test(romanized)) {
        romanized = await kuroshiro.convert(romanized, { to: 'romaji', mode: 'spaced', romajiSystem: 'hepburn' });
      }
      if (HAS_CYRILLIC.test(romanized)) {
        romanized = transliterateTable(romanized, CYRILLIC_MAP);
      }
      if (HAS_GREEK.test(romanized)) {
        romanized = transliterateTable(romanized, GREEK_MAP);
      }
      if (HAS_KOREAN.test(romanized)) {
        romanized = transliterateHangul(romanized);
      }
    } catch {
      romCache.set(input, input);
      return input;
    }

    const cleanRom = titleCaseRomaji(romanized);
    const res = cleanRom && HAS_LATIN.test(cleanRom) && cleanRom !== input
      ? `${cleanRom} (${input})`
      : input;
    romCache.set(input, res);
    return res;
  }

  for (const dir of DIRS) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'manifest.json');
    for (const file of files) {
      const fullPath = path.join(dir, file);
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
        if (!p) continue;

        for (const key of ['name', 'name:en', 'piste:name', 'piste:name:en'] as const) {
          if (typeof p[key] !== 'string' || !p[key]) continue;
          const orig = p[key];
          let cleaned = cleanTrailDisplayName(orig);
          if (HAS_NON_LATIN.test(cleaned)) {
            const rom = await romanizeIfNeeded(cleaned);
            if (rom !== cleaned) {
              cleaned = cleanTrailDisplayName(rom);
              totalRomanized++;
            }
          }
          if (cleaned !== orig) {
            if (samples.length < 25 && key === 'name') {
              samples.push(`"${orig}" -> "${cleaned}"`);
            }
            p[key] = cleaned;
            changed = true;
            if (key === 'name') totalDeconcatOrCased++;
          }
        }
      }

      if (changed) {
        fs.writeFileSync(fullPath, JSON.stringify(data));
        totalFilesModified++;
      }
    }
  }

  console.log(`Purified ${totalDeconcatOrCased} trail/lift labels (including ${totalRomanized} romanizations) across ${totalFilesModified} static JSON files.`);
  console.log('Sample purified labels:', samples);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
