/**
 * Canonical trail & lift display-name sanitizer and topological polyline stitcher
 * for cartographic label placement.
 */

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

const PURE_COLOR_LOOP_RE =
  /^(bleue?|rouge|verte?|jaune|noire?|orange|violette?|blanche|marron|rose|blue|red|green|yellow|black|white|purple|brown|(?:green|blue|red|yellow|black|white|orange)\s+loop)$/i;

const GENERIC_COURSE_OR_KM_LOOP_RE =
  /(?:\b\d+(?:[.,]\d+)?\s*(?:km|mi)\b|\b(?:easy|bronze|silver|gold|world\s*cup|olympic|fis)\s+course\b)/i;

const HAS_LATIN = /[A-Za-z\u00C0-\u024F]/;
const HAS_UPPER = /\p{Lu}/u;
const HAS_LOWER = /\p{Ll}/u;
const HAS_NON_LATIN = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u0400-\u04FF\u0370-\u03FF\uAC00-\uD7AF]/;

function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[łŁ]/g, 'l');
}

function smartTitleCaseSegment(seg: string, forceAllWords = false): string {
  const tokens = seg.split(/(\s+|\/)/);
  let wordIdx = 0;

  return tokens
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok) || tok === '/') return tok;
      const isFirst = wordIdx === 0;
      wordIdx++;

      // Leave alphanumeric run codes like "1a", "21b" intact
      if (/^\d+[a-zA-Z]{1,2}$/.test(tok)) return tok;

      const upperTok = tok.toUpperCase();
      if (KEEP_UPPER.has(upperTok)) return upperTok;

      return tok
        .split('-')
        .map((part, pIdx) => {
          if (!part) return part;
          if (/^\d+[a-zA-Z]{1,2}$/.test(part)) return part;
          const upperPart = part.toUpperCase();
          if (KEEP_UPPER.has(upperPart)) return upperPart;

          const aposMatch = part.match(/^([dDlL]['’])(.+)$/);
          if (aposMatch) {
            const prefix = isFirst && pIdx === 0 ? aposMatch[1].toUpperCase() : aposMatch[1].toLowerCase();
            const rest = aposMatch[2];
            return prefix + rest.charAt(0).toUpperCase() + rest.slice(1).toLowerCase();
          }

          const lowerPart = part.toLowerCase();
          if (!forceAllWords && !isFirst && pIdx === 0 && LOWER_PARTICLES.has(lowerPart)) {
            return lowerPart;
          }
          return lowerPart.charAt(0).toUpperCase() + lowerPart.slice(1);
        })
        .join('-');
    })
    .join('');
}

function fixCasingIfNeeded(input: string): string {
  if (!HAS_LATIN.test(input)) return input;

  // Handle optional trailing parenthetical separately so "piste 4 (buckelpiste)" fixes both parts
  // while preserving non-Latin script suffixes like "Usagidaira (兎平)" verbatim.
  const parenMatch = input.match(/^(.*?)(\s*\()([^)]*)(\))$/);
  if (parenMatch) {
    const mainFixed = fixCasingIfNeeded(parenMatch[1]);
    const inner = parenMatch[3];
    const innerFixed = HAS_NON_LATIN.test(inner) ? inner : fixCasingIfNeeded(inner);
    return `${mainFixed}${parenMatch[2]}${innerFixed}${parenMatch[4]}`;
  }

  const hasUpper = HAS_UPPER.test(input);
  const hasLower = HAS_LOWER.test(input);

  // Pure alphanumeric short code like "1a", "2b" -> leave untouched
  if (/^\d+[a-z]{1,2}$/.test(input.trim())) return input;

  if (hasLower && !hasUpper) {
    return smartTitleCaseSegment(input);
  }
  if (hasUpper && !hasLower) {
    const lettersOnly = input.replace(/[^\p{L}]/gu, '');
    if ((input.includes(' ') || lettersOnly.length >= 6) && !KEEP_UPPER.has(input.trim())) {
      return smartTitleCaseSegment(input);
    }
  }
  return input;
}

/**
 * Cleans raw OSM/OpenSkiData trail & lift names:
 * - Normalizes whitespace and comma spacing
 * - Strips stacked touring relation prefixes ("skitour: ...")
 * - De-concatenates comma-joined OSM route=piste relation lists
 * - Suppresses pure multi-color trunk lists ("bleue, rouge, verte")
 * - Fixes all-lowercase / all-uppercase Latin titles while preserving run codes ("1a") and particles
 */
/**
 * Splits a string on top-level relation-list commas while NEVER splitting:
 * - thousands separators or European decimal numbers ("1,900 Road", "2,200 Road", "2,5 km")
 * - commas enclosed inside parentheses
 */
function splitTopLevelRelationCommas(input: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    else if (ch === ',' && depth === 0) {
      const prev = i > 0 ? input[i - 1] : '';
      const next = i + 1 < input.length ? input[i + 1] : '';
      // Never split numeric thousands ("1,900") or decimal commas ("2,5 km")
      if (/\d/.test(prev) && /\d/.test(next)) {
        continue;
      }
      out.push(input.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(input.slice(start).trim());
  return out.filter(Boolean);
}

export function cleanTrailDisplayName(rawName: string | null | undefined): string {
  if (!rawName || typeof rawName !== 'string') return '';

  const s = rawName
    .replace(/\s+,/g, ',')
    // Insert space after comma ONLY when not between two digits (preserves "1,900 Road" & "2,5 km")
    .replace(/(\D),([^\s])/g, '$1, $2')
    .replace(/(\d),([^\s\d])/g, '$1, $2')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!s) return '';
  if (/^(unnamed|unnamed trail|unnamed lift|unknown|untitled)$/i.test(s)) {
    return s;
  }

  const rawParts = splitTopLevelRelationCommas(s);
  if (rawParts.length <= 1) {
    return fixCasingIfNeeded(rawParts[0] || s);
  }

  let parts = rawParts;

  // Preserve 2-part "Latin, Non-Latin" for downstream romanizer if one side is non-Latin
  if (parts.length === 2 && HAS_NON_LATIN.test(parts[0]) !== HAS_NON_LATIN.test(parts[1])) {
    const latinPart = HAS_NON_LATIN.test(parts[0]) ? parts[1] : parts[0];
    const nonLatinPart = HAS_NON_LATIN.test(parts[0]) ? parts[0] : parts[1];
    if (HAS_LATIN.test(latinPart)) {
      return `${fixCasingIfNeeded(latinPart)} (${nonLatinPart})`;
    }
  }

  // 1. Strip "skitour: ..." / "randonnée à ski: ..." relation prefixes when other parts exist
  const nonTourParts = parts.filter((p) => !/^(skitour|ski\s*tour|randonn[ée]e\s*[àa]\s*ski)\s*:/i.test(p));
  if (nonTourParts.length > 0) {
    parts = nonTourParts;
  }

  // 2. Deduplicate case/diacritic-identical parts
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const key = stripDiacritics(p).toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(p);
    }
  }
  parts = unique;
  if (parts.length === 1) return fixCasingIfNeeded(parts[0]);

  // 3. Filter out pure color-loop relation tags ("bleue, rouge, verte, blue")
  const nonColorParts = parts.filter((p) => !PURE_COLOR_LOOP_RE.test(p));
  if (nonColorParts.length === 0) {
    // Shared multi-color Nordic trunk with no proper trail name -> suppress noisy color list label
    return 'Unnamed Trail';
  }
  parts = nonColorParts;
  if (parts.length === 1) return fixCasingIfNeeded(parts[0]);

  // 4. Separate generic course/distance loops ("Bronze Course", "Kõrvemaa 19 km") from specific leaf trail names
  const specificLeafParts = parts.filter((p) => !GENERIC_COURSE_OR_KM_LOOP_RE.test(p));
  if (specificLeafParts.length > 0 && specificLeafParts.length < parts.length) {
    parts = specificLeafParts;
    if (parts.length === 1) return fixCasingIfNeeded(parts[0]);
  } else if (specificLeafParts.length === 0 && parts.length >= 3) {
    // 3+ stacked generic course/distance loops on a shared trunk ("Easy Course, Bronze Course, Silver Course, Gold Course")
    return 'Unnamed Trail';
  }

  // 5. Drop parts that are pure substring echoes of a more specific sibling
  // Case A: "A - B, A, B" -> keep "A - B"
  const p0Norm = stripDiacritics(parts[0]).toLowerCase();
  if (parts.slice(1).every((p) => p0Norm.includes(stripDiacritics(p).toLowerCase()))) {
    return fixCasingIfNeeded(parts[0]);
  }
  // Case B: "Piste du Grand Téléski, Piste du Grand Téléski (mur)" -> keep specific variant with modifier
  if (parts.length === 2) {
    const n0 = stripDiacritics(parts[0]).toLowerCase();
    const n1 = stripDiacritics(parts[1]).toLowerCase();
    if (n1.startsWith(n0) && parts[1].includes('(')) {
      return fixCasingIfNeeded(parts[1]);
    }
    if (n0.startsWith(n1) && parts[0].includes('(')) {
      return fixCasingIfNeeded(parts[0]);
    }
    // Case C: "Kõrvemaa-Aegviidu suusarada, Aegviidu suusarada, Pargi" -> after dropping echo, pick specific leaf
    if (n0.includes(n1)) return fixCasingIfNeeded(parts[0]);
    if (n1.includes(n0)) return fixCasingIfNeeded(parts[1]);
  }

  // Remove any intermediate part that is strictly a substring of an earlier part, then pick specific leaf or primary
  const pruned = parts.filter((p, idx) => {
    const np = stripDiacritics(p).toLowerCase();
    return !parts.some((other, oIdx) => oIdx !== idx && other.length > p.length && !other.includes('(') && stripDiacritics(other).toLowerCase().includes(np));
  });
  if (pruned.length === 1) return fixCasingIfNeeded(pruned[0]);
  if (pruned.length >= 2) {
    // If the last part is a concise distinct trail name alongside a long regional trail-system prefix, prefer the leaf trail name
    const first = pruned[0];
    const last = pruned[pruned.length - 1];
    if (first.length >= 22 && last.length <= 24 && !stripDiacritics(first).toLowerCase().includes(stripDiacritics(last).toLowerCase())) {
      return fixCasingIfNeeded(last);
    }
    return fixCasingIfNeeded(first);
  }

  return fixCasingIfNeeded(parts[0]);
}

/* =========================================================================
   TOPOLOGICAL POLYLINE STITCHER FOR DEDUPLICATED MAP LINE LABELS
   ========================================================================= */

type Coord = [number, number, number?];

function fastDistM(a: Coord, b: Coord): number {
  const dLat = (b[1] - a[1]) * 111320;
  const dLng = (b[0] - a[0]) * 111320 * Math.cos((((a[1] + b[1]) * 0.5) * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

function lineLengthM(coords: Coord[]): number {
  let len = 0;
  for (let i = 1; i < coords.length; i++) {
    len += fastDistM(coords[i - 1], coords[i]);
  }
  return len;
}

function normalizeLabelKey(name: string): string {
  return stripDiacritics(name)
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSuppressibleLabel(name: string): boolean {
  if (!name) return true;
  const low = name.toLowerCase().trim();
  return (
    low === '' ||
    low.includes('unnamed') ||
    low.includes('unknown') ||
    low.includes('untitled') ||
    low.includes('proposed') ||
    low.includes('planned') ||
    low.includes('abandoned') ||
    low.includes('disused')
  );
}

/**
 * Stitches contiguous LineString/MultiLineString segments sharing the same
 * `(kind, atlas_category, normalized_name)` into continuous polylines exclusively
 * for MapLibre symbol placement (`LIVE_PISTES_LABELS`), and suppresses short
 * braided/stub duplicates (< 90m) next to a primary named line (>= 140m).
 */
export function buildMergedTrailLabelFeatures(features: any[]): any[] {
  const groups = new Map<string, { sampleProps: Record<string, any>; lines: Coord[][] }>();
  const passthroughPolygons: any[] = [];

  for (const f of features) {
    const p = f?.properties;
    if (!p) continue;
    const geom = f.geometry;
    if (!geom) continue;

    const rawLabel =
      p['name:en'] || p['piste:name:en'] || p.name || p['piste:name'] || '';
    const displayName = cleanTrailDisplayName(rawLabel);
    if (isSuppressibleLabel(displayName)) continue;

    if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
      passthroughPolygons.push(
        displayName === p.name ? f : { ...f, properties: { ...p, name: displayName } }
      );
      continue;
    }

    const rawLines: Coord[][] =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
          ? geom.coordinates
          : [];

    if (rawLines.length === 0) continue;

    const kind = p.kind === 'lift' ? 'lift' : 'piste';
    const cat = kind === 'lift' ? 'lift' : (p.atlas_category || p['piste:type'] || 'downhill');
    const groupKey = `${kind}|${cat}|${normalizeLabelKey(displayName)}`;

    let g = groups.get(groupKey);
    if (!g) {
      g = {
        sampleProps: {
          ...p,
          name: displayName,
          'name:en': displayName,
        },
        lines: [],
      };
      groups.set(groupKey, g);
    }

    for (const ln of rawLines) {
      if (Array.isArray(ln) && ln.length >= 2) {
        g.lines.push(ln);
      }
    }
  }

  const out: any[] = [...passthroughPolygons];

  for (const { sampleProps, lines } of groups.values()) {
    const isLift = sampleProps.kind === 'lift';
    const joinThresholdM = isLift ? 90 : 32;

    // Iteratively greedily stitch endpoint-adjacent segments
    const chains: Coord[][] = lines.map((l) => l.slice());
    const active = new Array<boolean>(chains.length).fill(true);

    let mergedAny = true;
    while (mergedAny) {
      mergedAny = false;
      for (let i = 0; i < chains.length; i++) {
        if (!active[i]) continue;
        for (let j = i + 1; j < chains.length; j++) {
          if (!active[j]) continue;
          const a = chains[i];
          const b = chains[j];
          const aHead = a[0];
          const aTail = a[a.length - 1];
          const bHead = b[0];
          const bTail = b[b.length - 1];

          const dTailHead = fastDistM(aTail, bHead);
          const dHeadTail = fastDistM(aHead, bTail);
          const dTailTail = isLift ? Infinity : fastDistM(aTail, bTail);
          const dHeadHead = isLift ? Infinity : fastDistM(aHead, bHead);

          const minD = Math.min(dTailHead, dHeadTail, dTailTail, dHeadHead);
          if (minD <= joinThresholdM) {
            if (minD === dTailHead) {
              chains[i] = a.concat(b.slice(dTailHead < 1 ? 1 : 0));
            } else if (minD === dHeadTail) {
              chains[i] = b.concat(a.slice(dHeadTail < 1 ? 1 : 0));
            } else if (minD === dTailTail) {
              const bRev = b.slice().reverse();
              chains[i] = a.concat(bRev.slice(dTailTail < 1 ? 1 : 0));
            } else {
              const aRev = a.slice().reverse();
              chains[i] = aRev.concat(b.slice(dHeadHead < 1 ? 1 : 0));
            }
            active[j] = false;
            mergedAny = true;
          }
        }
      }
    }

    const surviving = chains
      .filter((_, idx) => active[idx])
      .map((coords) => ({
        coords,
        lenM: lineLengthM(coords),
        mid: coords[Math.floor(coords.length / 2)],
      }))
      .sort((a, b) => b.lenM - a.lenM);

    // Suppress short parallel braided spurs (< 110m) within 200m of a longer primary chain (>= 150m) of the same name
    const kept: Coord[][] = [];
    const keptMajors: { mid: Coord; lenM: number }[] = [];

    for (const item of surviving) {
      if (
        item.lenM < 110 &&
        keptMajors.some((m) => m.lenM >= 150 && fastDistM(item.mid, m.mid) <= 200)
      ) {
        continue;
      }
      kept.push(item.coords);
      if (item.lenM >= 150) {
        keptMajors.push({ mid: item.mid, lenM: item.lenM });
      }
    }

    for (const coords of kept) {
      out.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
        properties: sampleProps,
      });
    }
  }

  return out;
}
