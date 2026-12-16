import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
// @ts-ignore - untyped offline romanizer
import Kuroshiro from 'kuroshiro';
// @ts-ignore - untyped offline romanizer
import KuromojiAnalyzer from 'kuroshiro-analyzer-kuromoji';

const DRY_RUN = process.argv.includes('--dry-run');
const SQLITE_PATH = path.resolve(process.cwd(), 'data/snowglobe.sqlite');

const HAS_LATIN_WORD = /[A-Za-z]{2,}/;
const HAS_NON_LATIN =
  /[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0370-\u03FF\u10A0-\u10FF\u0600-\u06FF\u0590-\u05FF\u0530-\u058F]/;
const HAS_KANA = /[\u3040-\u309F\u30A0-\u30FF]/;
const HAS_CYRILLIC = /[\u0400-\u04FF]/;
const HAS_GREEK = /[\u0370-\u03FF]/;
const HAS_KOREAN = /[\uAC00-\uD7AF]/;
const HAS_HAN = /[\u4E00-\u9FFF]/;

const CYRILLIC_MAP: Record<string, string> = {
  А: 'A', а: 'a', Б: 'B', б: 'b', В: 'V', в: 'v', Г: 'G', г: 'g', Д: 'D', д: 'd',
  Е: 'E', е: 'e', Ё: 'Yo', ё: 'yo', Ж: 'Zh', ж: 'zh', З: 'Z', з: 'z', И: 'I', и: 'i',
  Й: 'Y', й: 'y', К: 'K', к: 'k', Л: 'L', л: 'l', М: 'M', м: 'm', Н: 'N', н: 'n',
  О: 'O', о: 'o', П: 'P', п: 'p', Р: 'R', р: 'r', С: 'S', с: 's', Т: 'T', т: 't',
  У: 'U', у: 'u', Ф: 'F', ф: 'f', Х: 'Kh', х: 'kh', Ц: 'Ts', ц: 'ts', Ч: 'Ch', ч: 'ch',
  Ш: 'Sh', ш: 'sh', Щ: 'Shch', щ: 'shch', Ъ: '', ъ: '', Ы: 'Y', ы: 'y', Ь: '', ь: '',
  Э: 'E', э: 'e', Ю: 'Yu', ю: 'yu', Я: 'Ya', я: 'ya', І: 'I', і: 'i', Ї: 'Yi', ї: 'yi',
  Є: 'Ye', є: 'ye', Ґ: 'G', ґ: 'g', Ђ: 'Dj', ђ: 'dj', Љ: 'Lj', љ: 'lj', Њ: 'Nj', њ: 'nj',
  Ћ: 'C', ћ: 'c', Џ: 'Dz', џ: 'dz', Ў: 'U', ў: 'u',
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

function stripToneMarks(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'u');
}

function titleCaseWords(s: string): string {
  return s
    .replace(/«|»/g, '"')
    .replace(/　/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[\s\-"(])([a-z\u0100-\u017F])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

/**
 * Batch-transliterates Chinese & other ICU scripts via macOS Foundation CFStringTransform
 * in a single fast subprocess invocation.
 */
function batchIcuLatin(inputs: string[]): Map<string, string> {
  const result = new Map<string, string>();
  if (inputs.length === 0) return result;
  const swiftCode = `
import Foundation
let data = FileHandle.standardInput.readDataToEndOfFile()
if let arr = try? JSONSerialization.jsonObject(with: data) as? [String] {
  var out: [String: String] = [:]
  for s in arr {
    let m = NSMutableString(string: s)
    CFStringTransform(m, nil, kCFStringTransformToLatin, false)
    CFStringTransform(m, nil, kCFStringTransformStripCombiningMarks, false)
    out[s] = String(m)
  }
  if let res = try? JSONSerialization.data(withJSONObject: out) {
    FileHandle.standardOutput.write(res)
  }
}
`;
  const rawOut = execFileSync('swift', ['-e', swiftCode], {
    input: JSON.stringify(inputs),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const parsed = JSON.parse(rawOut);
  for (const [k, v] of Object.entries(parsed)) {
    result.set(k, String(v));
  }
  return result;
}

function formatChineseSkiName(orig: string, icuMap: Map<string, string>): string {
  // Replace common Chinese ski suffixes with English before Pinyin joining
  const suffixes: Array<[RegExp, string]> = [
    [/国际高山滑雪中心$/, ' International Alpine Ski Center'],
    [/高山滑雪中心$/, ' Alpine Ski Center'],
    [/国际滑雪度假区$/, ' International Ski Resort'],
    [/滑雪旅游度假区$/, ' Ski Resort'],
    [/滑雪度假区$/, ' Ski Resort'],
    [/国际滑雪场$/, ' International Ski Area'],
    [/室内滑雪场$/, ' Indoor Ski Dome'],
    [/四季滑雪场$/, ' Four-Season Ski Area'],
    [/滑雪场$/, ' Ski Area'],
    [/滑雪乐园$/, ' Snow Park'],
    [/冰雪世界$/, ' Snow World'],
    [/戏雪园$/, ' Snow Park'],
  ];

  let stem = orig.trim();
  let engSuffix = '';
  for (const [re, rep] of suffixes) {
    if (re.test(stem)) {
      stem = stem.replace(re, '').trim();
      engSuffix = rep;
      break;
    }
  }

  const pinyinRaw = icuMap.get(stem) || icuMap.get(orig) || '';
  if (!pinyinRaw) return orig;

  // Join Pinyin syllables cleanly: group into natural proper-noun words (<= 3 syllables joined, or split before shan/ling/gu/hu)
  const syllables = stripToneMarks(pinyinRaw)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (syllables.length === 0) return engSuffix ? `${engSuffix.trim()} (${orig})` : orig;

  let joined = '';
  if (syllables.length <= 3) {
    joined = syllables.join('');
  } else {
    // Join pairs/triples cleanly so 5-syllable county+mountain names read naturally (e.g. "Rizhao Wulianshan")
    joined = syllables.slice(0, 2).join('') + ' ' + syllables.slice(2).join('');
  }

  const latin = titleCaseWords(joined + engSuffix);
  return HAS_LATIN_WORD.test(latin) ? `${latin} (${orig})` : orig;
}

async function main() {
  const db = new DatabaseSync(SQLITE_PATH, { readOnly: DRY_RUN });
  const kuroshiro = new (Kuroshiro as any).default();
  await kuroshiro.init(new KuromojiAnalyzer());

  const skiRows: any[] = db.prepare('SELECT * FROM ski_areas').all();
  const hutRows: any[] = db.prepare('SELECT * FROM alpine_huts').all();

  // Gather Chinese/other strings needing ICU transform (including stems stripped of ski suffixes)
  const icuInputs = new Set<string>();
  const addChineseCandidates = (s: string) => {
    icuInputs.add(s);
    const stripped = s
      .replace(/(国际高山滑雪中心|高山滑雪中心|国际滑雪度假区|滑雪旅游度假区|滑雪度假区|国际滑雪场|室内滑雪场|四季滑雪场|滑雪场|滑雪乐园|冰雪世界|戏雪园)$/, '')
      .trim();
    if (stripped) icuInputs.add(stripped);
  };

  for (const r of skiRows) {
    if (HAS_NON_LATIN.test(r.name) && !HAS_LATIN_WORD.test(r.name)) {
      addChineseCandidates(r.name);
    }
  }
  for (const r of hutRows) {
    if (HAS_NON_LATIN.test(r.name) && !HAS_LATIN_WORD.test(r.name)) {
      icuInputs.add(r.name);
    }
  }

  const icuMap = batchIcuLatin([...icuInputs]);

  async function romanizeRecordName(name: string, country?: string | null): Promise<string> {
    const trimmed = name.trim();
    if (!HAS_NON_LATIN.test(trimmed) || HAS_LATIN_WORD.test(trimmed)) return trimmed;

    const isJp = country === 'Japan' || HAS_KANA.test(trimmed);
    if (isJp) {
      try {
        // Normalize rare Japanese variant Kanji that Kuromoji dictionary omits ("剱" -> Tsurugi, "乃" -> no)
        const preNorm = trimmed
          .replace(/　/g, ' ')
          .replace(/剱/g, '剣')
          .replace(/乃/g, 'の');
        let rom = await kuroshiro.convert(preNorm, {
          to: 'romaji',
          mode: 'spaced',
          romajiSystem: 'hepburn',
        });
        // If any rare Kanji still survived unconverted, replace via ICU fallback
        if (HAS_HAN.test(rom)) {
          const singleIcu = batchIcuLatin([rom]).get(rom);
          if (singleIcu) rom = singleIcu;
        }
        const clean = titleCaseWords(
          rom.replace(/([a-z\u0100-\u017F])(goya|sansō|sanso|kōsu|gerende)/gi, '$1 $2')
        );
        if (HAS_LATIN_WORD.test(clean) && !HAS_NON_LATIN.test(clean)) return `${clean} (${trimmed})`;
      } catch {}
    }

    if ((country === 'China' || country === 'Taiwan' || (!isJp && HAS_HAN.test(trimmed))) && !HAS_KANA.test(trimmed)) {
      return formatChineseSkiName(trimmed, icuMap);
    }

    if (HAS_CYRILLIC.test(trimmed)) {
      let rom = transliterateTable(trimmed, CYRILLIC_MAP);
      // Translate common Russian ski-facility prefixes for clean international readability
      rom = rom
        .replace(/^Gornolyzhnyy Kompleks\s+/i, 'Ski Complex ')
        .replace(/^Gornolyzhnyy Sklon\s+/i, 'Ski Slope ')
        .replace(/^Gornolyzhnyy Kurort\s+/i, 'Ski Resort ')
        .replace(/^Gornolyzhnyy Tsentr\s+/i, 'Ski Center ')
        .replace(/^Sportivnyy Kurort\s+/i, 'Sports Resort ')
        .replace(/^Sportivno-Ozdorovitelnyy Kompleks\s+/i, 'Sports Complex ')
        .replace(/^Lyzhnaya Baza\s+/i, 'Nordic Ski Base ');
      const clean = titleCaseWords(rom);
      if (HAS_LATIN_WORD.test(clean)) return `${clean} (${trimmed})`;
    }

    if (HAS_GREEK.test(trimmed)) {
      const clean = titleCaseWords(transliterateTable(trimmed, GREEK_MAP));
      if (HAS_LATIN_WORD.test(clean)) return `${clean} (${trimmed})`;
    }

    if (HAS_KOREAN.test(trimmed)) {
      const clean = titleCaseWords(transliterateHangul(trimmed));
      if (HAS_LATIN_WORD.test(clean)) return `${clean} (${trimmed})`;
    }

    const fallback = titleCaseWords(icuMap.get(trimmed) || '');
    if (HAS_LATIN_WORD.test(fallback)) return `${fallback} (${trimmed})`;
    return trimmed;
  }

  const skiUpdates: Array<{ id: string; name?: string; infrastructure?: string; archetype?: string }> = [];
  const skiDeletes: string[] = [];
  const sampleSkiRom: string[] = [];
  const sampleInfraFix: string[] = [];
  const sampleGhostDrop: string[] = [];

  for (const r of skiRows) {
    let nextName = r.name;
    if (HAS_NON_LATIN.test(r.name) && !HAS_LATIN_WORD.test(r.name)) {
      nextName = await romanizeRecordName(r.name, r.country);
    }

    const low = nextName.toLowerCase();
    const isIndoor =
      /\b(indoor|skihalle|snowdome|snow\s*world|ice\s*dome|snozone|ski\s*dubai|ski\s*egypt)\b/i.test(low) ||
      /室内滑雪/.test(nextName);
    const isDry = /\b(dry\s*ski|dry\s*slope|skidry|snowflex|artificial\s*slope)\b/i.test(low);
    const isTubing = /\b(tubing|snowtubing)\b/i.test(low);
    const isJump = /\b(ski\s*jump\w*|schanze\w*|tremplin)\b/i.test(low);
    const isNovelty = isIndoor || isDry || isTubing || isJump;

    const noLifts = !r.lift_count || r.lift_count === 0;
    const noRuns = !r.run_count || r.run_count === 0;
    const noVert = !r.vertical_ft || r.vertical_ft <= 20;
    const noAcres = !r.skiable_acres || r.skiable_acres === 0;
    const noTrailKm = !r.trail_km || r.trail_km === 0;
    const noSite = !r.website || String(r.website).trim() === '';

    // Drop completely unmapped 0-lift, 0-run, 0-vert, 0-acre, 0-km, no-website downhill ghosts (never drop flagships or novelty venues)
    if (
      r.category === 'downhill' &&
      !r.is_flagship &&
      !isNovelty &&
      noLifts &&
      noRuns &&
      noVert &&
      noAcres &&
      noTrailKm &&
      noSite
    ) {
      skiDeletes.push(r.id);
      if (sampleGhostDrop.length < 15) sampleGhostDrop.push(`${nextName} (${r.country})`);
      continue;
    }

    // Fix misleading "Alpine lift network" on 0-lift entries & label novelty venues accurately
    let nextInfra = r.infrastructure;
    let nextArch = r.archetype;
    if (noLifts) {
      if (isIndoor) {
        nextInfra = 'Indoor Ski Dome';
        nextArch = 'Indoor Snow Center';
      } else if (isDry) {
        nextInfra = 'Dry Ski Slope';
        nextArch = 'Artificial Ski Slope';
      } else if (isTubing) {
        nextInfra = 'Snow Tubing Park';
      } else if (nextInfra === 'Alpine lift network') {
        nextInfra = r.run_count ? `${r.run_count} pistes` : 'Alpine Ski Area';
      }
    }

    if (nextName !== r.name || nextInfra !== r.infrastructure || nextArch !== r.archetype) {
      if (nextName !== r.name && sampleSkiRom.length < 20) {
        sampleSkiRom.push(`"${r.name}" -> "${nextName}"`);
      }
      if (nextInfra !== r.infrastructure && sampleInfraFix.length < 15) {
        sampleInfraFix.push(`${nextName}: "${r.infrastructure}" -> "${nextInfra}"`);
      }
      skiUpdates.push({
        id: r.id,
        name: nextName,
        infrastructure: nextInfra,
        archetype: nextArch,
      });
    }
  }

  const hutUpdates: Array<{ oldName: string; newName: string; lat: number; lng: number }> = [];
  const hutDeletes: Array<{ name: string; lat: number; lng: number }> = [];
  const sampleHutRom: string[] = [];
  for (const h of hutRows) {
    // Purge non-hut OSM retail/viewpoint/museum spam (e.g. AEON mall craft shop, roadside observation decks, museum cheese shed)
    if (
      /イオン.*店$/.test(h.name) ||
      /展望台$/.test(h.name) ||
      /^Cheese Storehouse\b/i.test(h.name)
    ) {
      hutDeletes.push({ name: h.name, lat: h.lat, lng: h.lng });
      continue;
    }
    if (HAS_NON_LATIN.test(h.name) && !HAS_LATIN_WORD.test(h.name)) {
      const nextName = await romanizeRecordName(h.name, h.country);
      if (nextName !== h.name) {
        if (sampleHutRom.length < 15) sampleHutRom.push(`"${h.name}" -> "${nextName}"`);
        hutUpdates.push({ oldName: h.name, newName: nextName, lat: h.lat, lng: h.lng });
      }
    }
  }

  console.log(`=== Romanization & Ghost Hygiene (${DRY_RUN ? 'DRY RUN' : 'COMMIT'}) ===`);
  console.log(`Ski areas updated (romanized / infra cleaned): ${skiUpdates.length}`);
  console.log(`Sample romanized ski areas:`, sampleSkiRom);
  console.log(`Sample cleaned 0-lift infrastructure labels:`, sampleInfraFix);
  console.log(`Unmapped 0-lift/0-run/0-vert/no-website ghosts pruned: ${skiDeletes.length}`, sampleGhostDrop);
  console.log(`Non-hut spam entries pruned from alpine_huts: ${hutDeletes.length}`, hutDeletes.map((d) => d.name));
  console.log(`Alpine huts romanized: ${hutUpdates.length}`, sampleHutRom);

  if (!DRY_RUN) {
    db.exec('BEGIN');
    const delSki = db.prepare('DELETE FROM ski_areas WHERE id = ?');
    for (const id of skiDeletes) delSki.run(id);

    const updSki = db.prepare('UPDATE ski_areas SET name = ?, infrastructure = ?, archetype = ? WHERE id = ?');
    for (const u of skiUpdates) {
      updSki.run(u.name ?? null, u.infrastructure ?? null, u.archetype ?? null, u.id);
    }

    const delHut = db.prepare('DELETE FROM alpine_huts WHERE name = ? AND lat = ? AND lng = ?');
    for (const d of hutDeletes) {
      delHut.run(d.name, d.lat, d.lng);
    }

    const updHut = db.prepare('UPDATE alpine_huts SET name = ? WHERE name = ? AND lat = ? AND lng = ?');
    for (const h of hutUpdates) {
      updHut.run(h.newName, h.oldName, h.lat, h.lng);
    }
    db.exec('COMMIT');
    console.log('Committed all romanizations and ghost hygiene updates to snowglobe.sqlite.');
  }

  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
