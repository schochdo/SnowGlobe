import type { PassNetwork, SkiActivityCategory, SkiResort } from '../types';

/* =========================================================================
   PASS NETWORK CONSTANTS & PALETTE (MINERAL INKS)
   ========================================================================= */

export const PASS_COLORS: Record<PassNetwork, string> = {
  Epic: '#2E5A44',              // Alpine Pine
  Ikon: '#B84A39',              // Terracotta Vermilion
  'Mountain Collective': '#3B627E', // Glacier Indigo
  Indy: '#C2842F',              // Raw Ochre
  Independent: '#8A847C',       // Muted Stone
};

export const PASS_DISPLAY_NAMES: Record<PassNetwork, string> = {
  Epic: 'Epic Pass (Vail Resorts & Global Partners)',
  Ikon: 'Ikon Pass (Alterra & Global Partners)',
  'Mountain Collective': 'Mountain Collective',
  Indy: 'Indy Pass (180+ Independent Partner Resorts)',
  Independent: 'Unaffiliated / Independent (No Multi-Pass)',
};

export const PASS_SHORT_LABELS: Record<PassNetwork, string> = {
  Epic: 'Epic',
  Ikon: 'Ikon',
  'Mountain Collective': 'Mtn Collective',
  Indy: 'Indy',
  Independent: 'Unaffiliated',
};

/* =========================================================================
   GEOGRAPHIC DOMAIN & UNIT CONVERSION PROTOCOLS
   ========================================================================= */

/**
 * European and international ski regions that measure alpine domains in linear
 * kilometers of groomed piste rather than North American inbounds cadastral acres.
 */
export const EUROPEAN_COUNTRIES = new Set([
  'France',
  'Switzerland',
  'Austria',
  'Italy',
  'Germany',
  'Andorra',
  'Spain',
  'Norway',
  'Sweden',
  'Finland',
  'Slovenia',
  'Slovakia',
  'Poland',
  'Czech Republic',
  'Bulgaria',
  'Romania',
  'Greece',
  'Georgia',
  'Turkey',
  'Bosnia and Herzegovina',
  'Serbia',
  'Montenegro',
  'North Macedonia',
  'Ukraine',
]);

/**
 * Returns true if a ski area is located in Europe or regions where pistes are
 * measured in linear kilometers rather than acreage.
 */
export function isEuropeanResort(country?: string | null): boolean {
  if (!country) return false;
  return EUROPEAN_COUNTRIES.has(country.trim());
}

/**
 * Domain Equivalence Scaling:
 * 1 km of groomed European piste represents approximately 10–12 acres of skiable
 * corridor (assuming an average cleared/groomed piste width of ~40–50 meters:
 * 1,000m × 45m = 45,000 m² ≈ 11.1 acres).
 *
 * For filtering and sorting across both North America and Europe:
 * - If a resort has valid skiable_acres > 0 and is not European: returns skiable_acres.
 * - If a resort is European or only has trail_km: returns trail_km * 10 (or runs * 10 fallback).
 */
export function getEquivalentResortSize(resort: {
  country?: string | null;
  skiable_acres?: number | null;
  trail_km?: number | null;
  run_count?: number | null;
  category?: string | null;
}): number {
  if (resort.category === 'heli_cat') {
    // Backcountry flight/cat permit tenure is not comparable to inbounds lift-served skiable acres
    return 0;
  }
  if (resort.category === 'nordic') {
    return (resort.trail_km || resort.run_count || 0) * 10;
  }

  const isEuro = isEuropeanResort(resort.country);

  // If European or acreage is zero/null, use linear piste network length * 10
  if (isEuro || !resort.skiable_acres || resort.skiable_acres <= 0) {
    if (resort.trail_km && resort.trail_km > 0) {
      return Math.round(resort.trail_km * 10);
    }
    if (resort.run_count && resort.run_count > 0) {
      return Math.round(resort.run_count * 10);
    }
    return 0;
  }

  return resort.skiable_acres;
}

/* =========================================================================
   CATEGORY CLASSIFICATION HELPER
   ========================================================================= */

export function classifySkiFeature(
  p: any,
  coords: [number, number]
): {
  category: SkiActivityCategory;
  archetype: string;
  infrastructure: string;
  cleanedVertFt: number | null;
  cleanedSummitFt: number | null;
  cleanedBaseFt: number | null;
} {
  const stats = p.statistics || {};
  const runs = stats.runs?.byActivity || {};
  const lifts = stats.lifts?.byType || {};

  const downhillRuns = runs.downhill || 0;
  const nordicRuns = runs.nordic || 0;
  const totalLifts = Object.values(lifts).reduce((acc: number, v: any) => acc + (Number(v) || 0), 0) || (p.lift_count ?? 0);

  const nameLower = (p.name || '').toLowerCase();
  const xcKeywords = [
    'nordic',
    'cross-country',
    'cross country',
    'crosscountry',
    'ski de fond',
    'sci di fondo',
    'langlauf',
    'loipe',
    'loipen',
    'outdoor center',
    'outdoor centre',
    'touring center',
    'touring centre',
    'biathlon',
  ];
  const downhillExceptions = ['nordic valley', 'nordic mountain', 'sugarloaf mountain'];
  const isDownhillException = downhillExceptions.some(
    (ex) => nameLower === ex || (ex === 'sugarloaf mountain' && nameLower.includes('sugarloaf mountain'))
  );
  const hasXcName = !isDownhillException && xcKeywords.some((k) => nameLower.includes(k));

  let category: SkiActivityCategory = 'downhill';
  if (
    p.category === 'nordic' ||
    p.archetype === 'Cross-Country Ski Center' ||
    p.archetype === 'Nordic Center' ||
    p.archetype === 'National Park Nordic Center'
  ) {
    category = 'nordic';
  } else if (
    p.category === 'heli_cat' ||
    /\b(heli[-\s]?ski\w*|heliski\w*|cat[-\s]?ski\w*|snowcat\w*|powder\s*cats?)\b/i.test(nameLower)
  ) {
    category = 'heli_cat';
  } else if (p.category === 'touring' || p.archetype?.toLowerCase().includes('touring') || p.archetype?.toLowerCase().includes('backcountry')) {
    category = 'touring';
  } else if (p.category === 'downhill' && !hasXcName) {
    category = 'downhill';
  } else if (hasXcName && totalLifts <= 4) {
    category = 'nordic';
  } else if (nordicRuns > 0 && downhillRuns === 0) {
    category = 'nordic';
  } else if (nordicRuns >= 20 && nordicRuns > downhillRuns * 2.5 && totalLifts <= 6) {
    category = 'nordic';
  } else if (nameLower.includes('callaghan') && totalLifts <= 1) {
    category = 'nordic';
  }

  let summitElevFt: number | null = null;
  let baseElevFt: number | null = null;
  let verticalDropFt: number | null = null;

  if (p.elevation) {
    if (typeof p.elevation.top === 'number') {
      summitElevFt = Math.round(p.elevation.top * 3.28084);
    }
    if (typeof p.elevation.bottom === 'number') {
      baseElevFt = Math.round(p.elevation.bottom * 3.28084);
    }
    if (summitElevFt !== null && baseElevFt !== null && summitElevFt > baseElevFt) {
      verticalDropFt = summitElevFt - baseElevFt;
    }
  }

  let infrastructure = 'Alpine Ski Area';
  if (category === 'nordic') {
    infrastructure = p.infrastructure || (p.run_count ? `${p.run_count} Nordic cross-country trails` : 'Cross-Country Nordic Center');
  } else if (totalLifts > 0) {
    infrastructure = `${totalLifts} Lift${totalLifts > 1 ? 's' : ''}`;
  }

  return {
    category,
    archetype: category === 'nordic' ? (p.archetype || 'Cross-Country Ski Center') : (p.archetype || 'Downhill Alpine'),
    infrastructure,
    cleanedVertFt: verticalDropFt,
    cleanedSummitFt: summitElevFt,
    cleanedBaseFt: baseElevFt,
  };
}

export function getPassNetworksForSkiArea(
  name: string,
  region: string,
  country: string,
  id: string
): PassNetwork[] {
  const lowerName = name.toLowerCase();
  if (lowerName.includes('vail') || lowerName.includes('breckenridge') || lowerName.includes('whistler') || lowerName.includes('park city') || lowerName.includes('keystone')) {
    return ['Epic'];
  }
  if (
    lowerName.includes('jackson hole') ||
    lowerName.includes('palisades') ||
    lowerName.includes('mammoth') ||
    lowerName.includes('alta') ||
    lowerName.includes('snowbird') ||
    lowerName.includes('big sky') ||
    lowerName.includes('big bear') ||
    lowerName.includes('snow summit') ||
    lowerName.includes('bear mountain') ||
    lowerName.includes('snow valley')
  ) {
    return ['Ikon'];
  }
  return ['Independent'];
}

export function getResortStats(resort: SkiResort | null | undefined): {
  lifts: number | null;
  pistes: number | null;
  acres: number | null;
  trailKm: number | null;
  isEuropean: boolean;
} {
  if (!resort) return { lifts: null, pistes: null, acres: null, trailKm: null, isEuropean: false };

  const isEuro = isEuropeanResort(resort.country);

  let lifts: number | null =
    resort.lift_count !== undefined && resort.lift_count !== null && resort.lift_count > 0
      ? resort.lift_count
      : null;

  let pistes: number | null =
    resort.run_count !== undefined && resort.run_count !== null && resort.run_count > 0
      ? resort.run_count
      : null;

  let acres: number | null =
    !isEuro && resort.skiable_acres && resort.skiable_acres > 0
      ? resort.skiable_acres
      : null;

  let trailKm: number | null =
    resort.trail_km && resort.trail_km > 0
      ? resort.trail_km
      : null;

  if (lifts === null && resort.infrastructure) {
    const m = resort.infrastructure.match(/(\\d+)\\s*(?:lifts?|aerialways?|chairs?|gondolas?)/i);
    if (m) lifts = parseInt(m[1], 10);
  }

  if (pistes === null && resort.infrastructure) {
    const m = resort.infrastructure.match(/(\\d+)\\s*(?:pistes?|runs?|trails?)/i);
    if (m) pistes = parseInt(m[1], 10);
  }

  return { lifts, pistes, acres, trailKm, isEuropean: isEuro };
}

export function getResortWebsite(resort: SkiResort | null | undefined): string | null {
  if (!resort) return null;
  let direct = resort.website || (resort as any).tags?.website || (resort as any).tags?.['contact:website'];
  if (direct && typeof direct === 'string') {
    direct = direct.trim();
    if (direct.startsWith('hhttps://')) {
      direct = direct.slice(1);
    }
    const withProto = direct.startsWith('http://') || direct.startsWith('https://') ? direct : `https://${direct}`;
    try {
      const parsed = new URL(withProto);
      const host = parsed.hostname.toLowerCase();
      // Route hijacked domains to verified official websites
      if (host === 'westsportcenter.com.ua' || host === 'www.westsportcenter.com.ua') {
        return 'https://westsportcenter.in.ua/';
      }
      if (host.includes('sayama-ski.jp')) {
        return 'https://www.seibu-leisure.co.jp/ski_web/';
      }
      if (withProto.includes('stubai.at/skigebiete/elferlifte')) {
        return 'https://www.stubai.at/skigebiete/elferbahnen/';
      }
      if (host.includes('skiparadies-kranzberg.de')) {
        return 'https://www.familienparadies-kranzberg.de/';
      }
      // Safety filter against scam / casino affiliate sites, parked drop-catchers, and malicious redirects
      if (
        host.includes('parik24') ||
        host.includes('1xbet') ||
        host.includes('vulkan777') ||
        host.includes('sultan-casino') ||
        host.includes('winwins.pl') ||
        host.includes('shortshortawards') ||
        host.includes('inmobiliariacasitas') ||
        host.includes('sseseislands') ||
        host.includes('buktijpmantra62') ||
        host.includes('b288-onlen') ||
        host.includes('autok.io') ||
        host.includes('truthlect') ||
        host.includes('jetskisrentalfortlauderdale') ||
        host.includes('business.site') ||
        host.includes('lapinilla.es') ||
        host.includes('freeski.fi') ||
        host.includes('domaincatcher') ||
        host.includes('nicsell') ||
        host.includes('vetlab-ufa') ||
        host.includes('s-vidnoe') ||
        host.includes('kocianka.com') ||
        host.includes('clearwaterskihill.com') ||
        host.includes('nevelandia.it') ||
        host.includes('skigora.ru') ||
        host.includes('ermitage-resort.com') ||
        host.includes('skizentrum-ludwigsstadt.de') ||
        host.includes('natanay.ru') ||
        host.includes('listvennaya.com') ||
        host.includes('hoteldivniy.com') ||
        host.includes('hugedomains') ||
        host.includes('sedoparking') ||
        host.endsWith('.casino')
      ) {
        return null;
      }
      if (parsed.hostname && parsed.hostname.includes('.') && parsed.hostname.length >= 4) {
        return withProto;
      }
    } catch (_) {
      // Invalid URL string
    }
  }
  return null;
}

const NON_LATIN_SCRIPT_RE = /[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u10A0-\u10FF\u0370-\u03FF\u0600-\u06FF\u0590-\u05FF\u0530-\u058F]/;
const LATIN_WORD_RE = /[a-zA-Z]{2,}/;

const GENERIC_RESORT_WORDS_RE =
  /\b(ski|skis|skiing|resort|resorts|area|areas|areal|skiareal|skigebiet|skizentrum|skicenter|skicentrum|center|centre|centrum|station|stacja|narciarska|osrodek|narciarski|hiihtokeskus|lumikeskus|rinteet|slopes|partia|de|schi|sipalya|siklub|siiskola|kayak|merkezi|nasjonalanlegg|national|arena|loipen|nordic|nordica|bezkarsky|eski|pistak|area|sciistica|della|del|di|du|des|la|le|les|els|the|and|und|et|gletscher)\b/gi;

function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łŁ]/g, 'l');
}

function extractCoreStemTokens(s: string): string[] {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(GENERIC_RESORT_WORDS_RE, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
}

function diceBigramSimilarity(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const bigrams = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }
  let inter = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const cnt = bigrams.get(bg) || 0;
    if (cnt > 0) {
      bigrams.set(bg, cnt - 1);
      inter++;
    }
  }
  return (2 * inter) / (a.length - 1 + (b.length - 1));
}

function areTranslationalAliases(a: string, b: string): boolean {
  const normA = stripDiacritics(a).toLowerCase().replace(/[^a-z0-9]/g, '');
  const normB = stripDiacritics(b).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normA || !normB) return false;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) return true;

  // Common stem or phonetic similarity after stripping generic ski words ("Levin Hiihtokeskus" vs "Levi Ski Resort", "The Cedars Resort" vs "Resort Les Cèdres")
  const stemsA = extractCoreStemTokens(a);
  const stemsB = extractCoreStemTokens(b);
  for (const sa of stemsA) {
    for (const sb of stemsB) {
      const pLen = Math.min(4, sa.length, sb.length);
      if (pLen >= 3 && sa.slice(0, pLen) === sb.slice(0, pLen)) return true;
      if (sa.includes(sb) || sb.includes(sa)) return true;
      if (diceBigramSimilarity(sa, sb) >= 0.55) return true;
    }
  }

  // Short single-word phonetic variants ("Chaillol" vs "Chalhòl", "Zoncolan" vs "Çoncolan", "Qanât Bakîch" vs "Qanat Bakish")
  if (diceBigramSimilarity(normA, normB) >= 0.58) return true;
  if (Math.abs(normA.length - normB.length) <= 2 && Math.min(normA.length, normB.length) >= 4) {
    let matches = 0;
    const minL = Math.min(normA.length, normB.length);
    for (let i = 0; i < minL; i++) {
      if (normA[i] === normB[i]) matches++;
    }
    if (matches / Math.max(normA.length, normB.length) >= 0.65) return true;
  }

  return false;
}

/**
 * Sanitizes resort names by suppressing non-Latin scripts (Cyrillic, CJK, Georgian, etc.)
 * IF an English/Latin version is present. If multiple non-Latin scripts are comma-joined
 * (e.g. Cyrillic + CJK), keeps only the primary local script. Also collapses multi-language
 * comma-joined aliases ("Levin Hiihtokeskus, Levi Ski Resort" -> "Levi Ski Resort").
 */
export function cleanResortName(name: string, _country?: string): string {
  if (!name) return '';
  const trimmed = name.trim().replace(/\s+/g, ' ');

  // Known flagship overrides
  if (trimmed.includes('Буковель')) {
    return 'Bukovel';
  }
  if (trimmed.includes('Western Rehabilitation') || trimmed.includes('Західний реабілітаційно')) {
    return 'Western Rehabilitation & Sports Center';
  }
  if (trimmed.includes('Dvorišta Nordic Ski Centar') || trimmed.includes('Дворишта центар нордијског')) {
    return 'Dvorišta Nordic Ski Center (Pale)';
  }
  if (trimmed.includes('Xiaohaituo') || trimmed.includes('国家高山滑雪中心')) {
    return 'National Alpine Skiing Centre (Xiaohaituo)';
  }

  // If name has non-Latin script AND a valid Latin/English component (>= 2 letters):
  // Suppress the non-Latin script part in favor of the English/Latin version!
  if (NON_LATIN_SCRIPT_RE.test(trimmed) && LATIN_WORD_RE.test(trimmed)) {
    // 1. Space-separated simple names without punctuation e.g. "Dahongzhai 大鸿寨滑雪场"
    if (!/[,()/\-–—]/.test(trimmed)) {
      const tokens = trimmed.split(/\s+/);
      const latinTokens = tokens.filter((t) => !NON_LATIN_SCRIPT_RE.test(t) && LATIN_WORD_RE.test(t));
      if (latinTokens.length > 0) {
        return latinTokens.join(' ');
      }
    }

    // 2. Comma-separated: e.g. "Local Name, English Name, Romanized"
    if (trimmed.includes(',')) {
      const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
      const pureLatinParts = parts.filter((p) => LATIN_WORD_RE.test(p) && !NON_LATIN_SCRIPT_RE.test(p));
      if (pureLatinParts.length > 0) {
        const priority = pureLatinParts.find((p) =>
          /\b(ski|resort|mountain|snow|park|center|centre|area|slopes|kogen)\b/i.test(p)
        );
        return priority || pureLatinParts[0];
      }
      const mixedLatinParts = parts.filter((p) => LATIN_WORD_RE.test(p));
      if (mixedLatinParts.length > 0) {
        const cleaned = mixedLatinParts[0].replace(new RegExp(NON_LATIN_SCRIPT_RE, 'g'), '').replace(/^[ -/,()"]+|[ -/,()"]+$/g, '');
        if (LATIN_WORD_RE.test(cleaned)) {
          return cleaned;
        }
      }
    }

    // 3. Parentheses: e.g. "NonLatin (Latin)" or "Latin (NonLatin)"
    if (trimmed.includes('(') && trimmed.includes(')')) {
      const m = trimmed.match(/^(.*?)\s*\((.*?)\)\s*$/);
      if (m) {
        const outside = m[1].trim();
        const inside = m[2].trim();
        if (NON_LATIN_SCRIPT_RE.test(outside) && !NON_LATIN_SCRIPT_RE.test(inside) && LATIN_WORD_RE.test(inside)) {
          return inside;
        }
        if (!NON_LATIN_SCRIPT_RE.test(outside) && LATIN_WORD_RE.test(outside) && NON_LATIN_SCRIPT_RE.test(inside)) {
          return outside;
        }
        if (LATIN_WORD_RE.test(outside) && !NON_LATIN_SCRIPT_RE.test(outside)) {
          return outside;
        }
        if (LATIN_WORD_RE.test(inside) && !NON_LATIN_SCRIPT_RE.test(inside)) {
          return inside;
        }
      }
    }

    // 4. Delimiters: " - ", " – ", " — ", " / "
    for (const sep of [' - ', ' – ', ' — ', ' / ']) {
      if (trimmed.includes(sep)) {
        const parts = trimmed.split(sep).map((p) => p.trim()).filter(Boolean);
        const pureLatin = parts.find((p) => LATIN_WORD_RE.test(p) && !NON_LATIN_SCRIPT_RE.test(p));
        if (pureLatin) {
          return pureLatin;
        }
      }
    }

    // 5. Fallback: strip non-Latin characters
    const stripped = trimmed
      .replace(new RegExp(NON_LATIN_SCRIPT_RE, 'g'), '')
      .replace(/^[ -/,()"]+|[ -/,()"]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (LATIN_WORD_RE.test(stripped) && stripped.length >= 3) {
      return stripped;
    }
  }

  // If multiple non-Latin scripts are comma-joined without Latin (e.g. Russian Cyrillic + Chinese CJK), keep primary part
  if (!LATIN_WORD_RE.test(trimmed) && trimmed.includes(',')) {
    const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      return parts[0];
    }
  }

  // Handle comma-separated multi-language duplicates when all are Latin
  if (trimmed.includes(',')) {
    // Avoid breaking parenthesized lists: e.g. "Waakirchen (Village A, Village B)"
    if (trimmed.includes('(') && trimmed.includes(')')) {
      const pStart = trimmed.indexOf('(');
      const pEnd = trimmed.lastIndexOf(')');
      const cPos = trimmed.indexOf(',');
      if (pStart < cPos && cPos < pEnd) {
        return trimmed;
      }
    }

    const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      // If trailing parts are merely subsets of the first part, use the first part
      const p0 = parts[0];
      if (parts.slice(1).every((p) => stripDiacritics(p0).toLowerCase().includes(stripDiacritics(p).toLowerCase()))) {
        return p0;
      }

      // Deduplicate exact case-insensitive matches first
      const unique: string[] = [];
      const seen = new Set<string>();
      for (const p of parts) {
        const low = p.toLowerCase();
        if (!seen.has(low)) {
          seen.add(low);
          unique.push(p);
        }
      }
      if (unique.length === 1) return unique[0];

      // Collapse translational aliases ("Levin Hiihtokeskus, Levi Ski Resort", "Bílá, Bila", "Vimka – ..., Skigebiet Vimka, Vimka Ski Resort")
      if (unique.slice(1).every((u) => areTranslationalAliases(unique[0], u))) {
        const englishPreferred = unique.find((u) =>
          /\b(ski\s+resort|ski\s+area|ski\s+center|ski\s+centre|ski\s+station|national\s+ski\s+arena|nordic|slopes)\b/i.test(u)
        );
        return englishPreferred || unique[0];
      }

      // For 2-part genuine dual-language alpine border toponyms ("Jochgrimm, Passo Oclini"), use editorial slash separator
      if (unique.length === 2) {
        return `${unique[0]} / ${unique[1]}`;
      }
      // For 3+ distinct locality+mountain+brand components ("Kupres, Čajuša, AdriaSki"), join with en-dash so siblings stay distinct
      return unique.join(' – ');
    }
  }

  return trimmed;
}

export function getCategoryBadge(category?: SkiActivityCategory) {
  switch (category) {
    case 'nordic':
      return {
        label: 'Nordic XC',
        icon: '🎿',
        bg: 'bg-[#2E5A44]/10',
        text: 'text-[#2E5A44]',
        border: 'border-[#2E5A44]/30',
        dot: '#2E5A44',
      };
    case 'heli_cat':
      return {
        label: 'Cat & Heli',
        icon: '🚁',
        bg: 'bg-[#B84A39]/10',
        text: 'text-[#B84A39]',
        border: 'border-[#B84A39]/30',
        dot: '#B84A39',
      };
    case 'touring':
      return {
        label: 'Touring',
        icon: '🏔️',
        bg: 'bg-[#D97706]/10',
        text: 'text-[#B45309]',
        border: 'border-[#D97706]/30',
        dot: '#D97706',
      };
    case 'downhill':
    default:
      return {
        label: 'Downhill',
        icon: '⛷️',
        bg: 'bg-[#3B627E]/10',
        text: 'text-[#3B627E]',
        border: 'border-[#3B627E]/30',
        dot: '#3B627E',
      };
  }
}

/* =========================================================================
   GEOSPATIAL & NAME DEDUPLICATION HELPERS
   Prevents overlapping / duplicate labels between curated atlas & global sources
   ========================================================================= */

export const DUP_STOP_WORDS = new Set([
  'ski', 'skis', 'resort', 'resorts', 'mountain', 'mountains', 'mt', 'mtn', 'area', 'areas',
  'cat', 'heli', 'heliskiing', 'heliski', 'lodge', 'backcountry', 'powder', 'domain',
  'domaine', 'paradise', 'center', 'centre', 'park', 'the', 'and', 'am', 'le', 'la',
  'les', 'du', 'des', 'de', 'val', 'vallee', 'vallee', 'valley', 'basin', 'bowl', 'peak',
  'summit', 'onsen', 'village', 'lake', 'pass', 'ridge', 'creek', 'hill', 'springs',
  'alps', 'alpen', 'snow', 'nordic', 'cross', 'country', 'trail', 'trails', 'touring',
  'grand', 'club', 'station', 'operation', 'operations', 'adventures', 'tours'
]);

export function cleanNameForMatching(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['`’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getSignificantTokens(str: string): string[] {
  return cleanNameForMatching(str)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !DUP_STOP_WORDS.has(w));
}

