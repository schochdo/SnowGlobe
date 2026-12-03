import fs from 'fs';
import path from 'path';
// @ts-ignore - untyped offline romanizer
import Kuroshiro from 'kuroshiro';
// @ts-ignore - untyped offline romanizer
import KuromojiAnalyzer from 'kuroshiro-analyzer-kuromoji';

const TRAILS_DIR = path.resolve(process.cwd(), 'public/data/trails');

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
    // Insert clean word breaks before common katakana ski loanwords when concatenated
    .replace(/([a-z\u0100-\u017F])(kōsu|gerende|rifuto|gondora|kuwaddo|pea|roppuwei|rōpuwei)/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s\-/])([a-z\u0100-\u017F])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

async function main() {
  const kuroshiro = new (Kuroshiro as any).default();
  await kuroshiro.init(new KuromojiAnalyzer());

  const files = fs.readdirSync(TRAILS_DIR).filter((f) => f.endsWith('.json') && f !== 'manifest.json');
  const cache = new Map<string, string>();
  let filesModified = 0;
  let namesUpdated = 0;

  async function formatName(raw: string): Promise<string> {
    const trimmed = raw.trim();
    if (!trimmed || !HAS_NON_LATIN.test(trimmed)) return trimmed;
    // Already formatted as "Latin (Non-Latin)"
    if (/^[A-Za-z0-9].*\([^)]*[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u0400-\u04FF\u0370-\u03FF\uAC00-\uD7AF][^)]*\)$/.test(trimmed)) {
      return trimmed;
    }
    const cached = cache.get(trimmed);
    if (cached !== undefined) return cached;

    // 1. Check if OpenSkiData already comma-joined "Non-Latin, English" or "English, Non-Latin"
    if (trimmed.includes(',')) {
      const parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length === 2) {
        const [a, b] = parts;
        const aNonLatin = HAS_NON_LATIN.test(a);
        const bNonLatin = HAS_NON_LATIN.test(b);
        if (aNonLatin && !bNonLatin && HAS_LATIN.test(b)) {
          const res = `${b} (${a})`;
          cache.set(trimmed, res);
          return res;
        }
        if (!aNonLatin && bNonLatin && HAS_LATIN.test(a)) {
          const res = `${a} (${b})`;
          cache.set(trimmed, res);
          return res;
        }
      }
    }

    // 2. Transliterate pure non-Latin strings
    let romanized = trimmed;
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
      cache.set(trimmed, trimmed);
      return trimmed;
    }

    const cleanRom = titleCaseRomaji(romanized);
    const result = cleanRom && HAS_LATIN.test(cleanRom) && cleanRom !== trimmed
      ? `${cleanRom} (${trimmed})`
      : trimmed;
    cache.set(trimmed, result);
    return result;
  }

  for (const file of files) {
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
      if (!p || typeof p.name !== 'string' || !HAS_NON_LATIN.test(p.name)) continue;
      const next = await formatName(p.name);
      if (next !== p.name) {
        p.name = next;
        changed = true;
        namesUpdated++;
      }

      // Compute full Hepburn romaji for Japanese names (shown as quiet subtitle in TrailProfileCard)
      if (HAS_JAPANESE.test(p.name)) {
        const parenMatch = p.name.match(/\(([^)]+)\)$/);
        const jpSource = parenMatch && HAS_JAPANESE.test(parenMatch[1]) ? parenMatch[1] : p.name;
        const romCacheKey = `__jp_rom__:${jpSource}`;
        let fullRomaji = cache.get(romCacheKey);
        if (fullRomaji === undefined) {
          try {
            const rawRom = await kuroshiro.convert(jpSource, { to: 'romaji', mode: 'spaced', romajiSystem: 'hepburn' });
            fullRomaji = titleCaseRomaji(rawRom);
          } catch {
            fullRomaji = '';
          }
          cache.set(romCacheKey, fullRomaji);
        }
        if (fullRomaji && p.romaji !== fullRomaji) {
          p.romaji = fullRomaji;
          changed = true;
        }
      }
    }

    if (changed) {
      fs.writeFileSync(fullPath, JSON.stringify(data));
      filesModified++;
    }
  }

  console.log(`Romanized ${namesUpdated} trail/lift names across ${filesModified} resort trail files.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
