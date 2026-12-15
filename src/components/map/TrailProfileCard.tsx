import React, { useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { TrailInspectionData } from '../../types';
import { formatVert } from '../../utils/formatters';

const TITLE_LOWERCASE_PARTICLES = new Set([
  'of', 'the', 'and', 'or', 'in', 'on', 'at', 'to',
  'de', 'du', 'des', 'la', 'le', 'les', 'am', 'im',
  'zu', 'zum', 'zur', 'der', 'die', 'das', 'van', 'von',
  'di', 'da', 'del', 'della', 'el', 'al', 'y', 'e', 'et',
]);

function cleanDisplayName(raw: string): string {
  const cleaned = raw
    .replace(/\s+,/g, ',')
    .replace(/,([^\s])/g, ', $1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!/[a-z\u00e0-\u00ff]/.test(cleaned) || cleaned !== cleaned.toLowerCase()) {
    return cleaned;
  }

  return cleaned
    .split(' ')
    .map((word, idx) => {
      if (!word || /^\d/.test(word)) return word;
      const elisionMatch = word.match(/^([dl]['’])(.+)$/);
      if (elisionMatch) {
        const [, prefix, rest] = elisionMatch;
        return `${prefix}${rest.charAt(0).toUpperCase()}${rest.slice(1)}`;
      }
      if (idx > 0 && TITLE_LOWERCASE_PARTICLES.has(word)) {
        return word;
      }
      return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
    })
    .join(' ');
}

function LiftTypeIcon({ aerialway }: { aerialway?: string }) {
  const kind = (aerialway || '').toLowerCase();
  // Surface lifts (t-bar, platter, j-bar, drag_lift, rope_tow, magic_carpet)
  if (/drag|t-bar|t_bar|j-bar|j_bar|platter|rope|carpet/.test(kind)) {
    return (
      <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 text-[#6B2158] shrink-0 block" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="1.5" y1="3" x2="12.5" y2="1.5" />
        <line x1="7" y1="2.25" x2="7" y2="10.5" />
        <line x1="4.5" y1="10.5" x2="9.5" y2="10.5" />
      </svg>
    );
  }
  // Chairlifts
  if (/chair/.test(kind)) {
    return (
      <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 text-[#6B2158] shrink-0 block" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="1.5" y1="2.5" x2="12.5" y2="1.5" />
        <line x1="7" y1="2" x2="7" y2="6.5" />
        <path d="M5 6.5v4h4.5" />
        <line x1="9.5" y1="10.5" x2="10.5" y2="12.5" />
      </svg>
    );
  }
  // Gondola / cable car / funicular / mixed
  return (
    <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 text-[#6B2158] shrink-0 block" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="1.5" y1="2.5" x2="12.5" y2="1.5" />
      <line x1="7" y1="2" x2="7" y2="5" />
      <rect x="3" y="5" width="8" height="6.5" rx="1.5" />
      <line x1="3" y1="8.2" x2="11" y2="8.2" />
    </svg>
  );
}

interface TrailProfileCardProps {
  trail: TrailInspectionData;
  unitsMetric: boolean;
  onClose: () => void;
  screenPos?: { x: number; y: number } | null;
  leftDockOpen?: boolean;
  isMobile?: boolean;
}

export const TrailProfileCard: React.FC<TrailProfileCardProps> = ({
  trail,
  unitsMetric,
  onClose,
  screenPos,
  leftDockOpen = true,
  isMobile = false,
}) => {
  const isLift = trail.kind === 'lift';
  const cardRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(200);

  useLayoutEffect(() => {
    if (cardRef.current) {
      const h = cardRef.current.offsetHeight;
      if (h > 0 && Math.abs(h - measuredHeight) > 2) {
        setMeasuredHeight(h);
      }
    }
  }, [trail.id, trail.name, isLift, measuredHeight]);

  const getProfileColor = (): string => {
    if (isLift) return '#6B2158';
    const d = (trail.difficulty || '').toLowerCase();
    const conv = trail.difficultyConvention || 'north_america';
    if (conv === 'europe') {
      if (d === 'novice') return '#1B7D4B';
      if (d === 'easy') return '#1E60A8';
      if (d === 'intermediate') return '#C82829';
      if (d === 'freeride') return '#CA8A04';
      return '#1C1B18';
    }
    if (conv === 'japan') {
      if (d === 'novice' || d === 'easy') return '#1B7D4B';
      if (d === 'intermediate') return '#C82829';
      if (d === 'freeride') return '#D9820B';
      return '#1C1B18';
    }
    if (d === 'novice' || d === 'easy') return '#1B7D4B';
    if (d === 'intermediate') return '#1E60A8';
    if (d === 'freeride') return '#D9820B';
    return '#1C1B18';
  };

  // Compact regional difficulty symbol (or lift icon + type) rendered inline after the name
  const renderSymbol = () => {
    if (isLift) {
      const liftType = (trail.aerialway || 'lift').replace(/_/g, ' ');
      return (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-sans text-[#5C5852] capitalize shrink-0"
          title={liftType}
        >
          <LiftTypeIcon aerialway={trail.aerialway} />
          <span>{trail.occupancy ? `${trail.occupancy}-person ${liftType}` : liftType}</span>
        </span>
      );
    }

    const d = (trail.difficulty || '').toLowerCase();
    const conv = trail.difficultyConvention || 'north_america';

    const shapeSvg = (
      shape: 'circle' | 'square' | 'diamond' | 'double-diamond',
      color: string,
      title: string,
      label: string
    ) => {
      if (shape === 'double-diamond') {
        return (
          <svg viewBox="0 0 24 14" className="w-[21px] h-[12px] shrink-0 block -translate-y-[0.5px]" role="img" aria-label={label}>
            <title>{title}</title>
            <polygon points="6,0.5 11.5,7 6,13.5 0.5,7" fill={color} />
            <polygon points="18,0.5 23.5,7 18,13.5 12.5,7" fill={color} />
          </svg>
        );
      }
      if (shape === 'diamond') {
        return (
          <svg viewBox="0 0 14 14" className="w-[12px] h-[12px] shrink-0 block -translate-y-[0.5px]" role="img" aria-label={label}>
            <title>{title}</title>
            <polygon points="7,0.5 13.5,7 7,13.5 0.5,7" fill={color} />
          </svg>
        );
      }
      if (shape === 'square') {
        return (
          <svg viewBox="0 0 14 14" className="w-[11px] h-[11px] shrink-0 block -translate-y-[0.5px]" role="img" aria-label={label}>
            <title>{title}</title>
            <rect x="1" y="1" width="12" height="12" rx="1.25" fill={color} />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 14 14" className="w-[12px] h-[12px] shrink-0 block -translate-y-[0.5px]" role="img" aria-label={label}>
          <title>{title}</title>
          <circle cx="7" cy="7" r="6" fill={color} />
        </svg>
      );
    };

    if (conv === 'europe') {
      if (d === 'novice') return shapeSvg('circle', '#1B7D4B', 'Novice', 'Novice');
      if (d === 'easy') return shapeSvg('circle', '#1E60A8', 'Easy (Blue)', 'Easy');
      if (d === 'intermediate') return shapeSvg('circle', '#C82829', 'Intermediate (Red)', 'Intermediate');
      if (d === 'advanced' || d === 'expert' || d === 'extreme') return shapeSvg('circle', '#1C1B18', 'Advanced (Black)', 'Advanced');
      if (d === 'freeride') return shapeSvg('diamond', '#CA8A04', 'Itinéraire / Skiroute (Yellow)', 'Itinéraire');
      return null;
    }

    if (conv === 'japan') {
      if (d === 'novice' || d === 'easy') return shapeSvg('circle', '#1B7D4B', 'Easy (Green)', 'Easy');
      if (d === 'intermediate') return shapeSvg('circle', '#C82829', 'Intermediate (Red)', 'Intermediate');
      if (d === 'advanced' || d === 'expert' || d === 'extreme') return shapeSvg('circle', '#1C1B18', 'Advanced (Black)', 'Advanced');
      if (d === 'freeride') return shapeSvg('diamond', '#D9820B', 'Freeride', 'Freeride');
      return null;
    }

    // North America & Southern Hemisphere
    if (d === 'novice' || d === 'easy') {
      return shapeSvg('circle', '#1B7D4B', d === 'novice' ? 'Novice' : 'Easy', 'Easy');
    }
    if (d === 'intermediate') {
      return shapeSvg('square', '#1E60A8', 'Intermediate', 'Intermediate');
    }
    if (d === 'expert' || d === 'extreme') {
      return shapeSvg('double-diamond', '#1C1B18', d === 'extreme' ? 'Extreme' : 'Expert', 'Expert');
    }
    if (d === 'advanced') {
      return shapeSvg('diamond', '#1C1B18', 'Advanced', 'Advanced');
    }
    if (d === 'freeride') {
      return shapeSvg('diamond', '#D9820B', 'Freeride', 'Freeride');
    }
    return null;
  };

  // Compute anchor positioning
  const cardStyle: React.CSSProperties = {};
  if (typeof window !== 'undefined') {
    if (isMobile) {
      cardStyle.left = '16px';
      cardStyle.right = '16px';
      cardStyle.bottom = '84px';
      cardStyle.maxWidth = '360px';
      cardStyle.margin = '0 auto';
    } else if (screenPos) {
      const cardWidth = 320;
      const cardHeight = measuredHeight;
      const padding = 16;
      const minLeft = leftDockOpen ? 404 : 20;

      let left = screenPos.x + 20;
      let top = screenPos.y - cardHeight / 2;

      // Flip to left of cursor if overflowing right edge
      if (left + cardWidth > window.innerWidth - padding) {
        left = screenPos.x - cardWidth - 20;
      }
      // Clamp within viewport
      left = Math.max(minLeft + padding, Math.min(window.innerWidth - cardWidth - padding, left));
      top = Math.max(padding + 48, Math.min(window.innerHeight - cardHeight - padding, top));

      cardStyle.left = `${left}px`;
      cardStyle.top = `${top}px`;
    }
  }

  const displayName = cleanDisplayName(trail.name);

  return (
    <div
      ref={cardRef}
      style={cardStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed z-40 w-[320px] max-w-[calc(100vw-32px)] bg-[#FAF8F3] border border-[#D6D0C2] rounded-md shadow-[0_6px_20px_-4px_rgba(28,27,24,0.14),0_2px_6px_-1px_rgba(28,27,24,0.08)] overflow-hidden text-[#1C1B18] font-sans ${
        !screenPos && !isMobile ? 'bottom-6 right-6' : ''
      }`}
    >
      {/* Top Header Row — unified archival paper, no glassmorphism or heavy dividers */}
      <div className="flex items-start justify-between px-3.5 pt-3 pb-2 gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="font-sans font-bold text-[14.5px] text-[#1C1B18] tracking-[-0.01em] leading-snug break-words">
              {displayName}
            </h3>
            {renderSymbol()}
          </div>
          {trail.romaji && (
            <div className="text-[11px] italic text-[#5C5852] leading-tight mt-0.5">
              {trail.romaji}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          aria-label="Close trail inspection"
          className="text-[#8A847C] hover:text-[#1C1B18] p-1 -mr-1 -mt-0.5 rounded transition-colors hover:bg-[#EFECE4] shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Elevation Profile + Metadata */}
      <div className="px-3.5 pt-1 pb-3 space-y-2.5 text-xs text-[#5C5852]">
        {/* Elevation profile: 1:1 true vertical scale up to box height so steeper runs look steeper */}
        {(() => {
          const stat = (trail.lengthKm ?? 0) * 1000;
          const fallbackBaseM = (trail.baseElevationFt ?? 0) * 0.3048;
          const fallbackTopM = (trail.topElevationFt ?? 0) * 0.3048;
          const pts: Array<[number, number]> =
            trail.profilePoints && trail.profilePoints.length >= 2
              ? trail.profilePoints
              : isLift
              ? [[0, fallbackBaseM], [stat || 1, fallbackTopM]]
              : [[0, fallbackTopM], [stat || 1, fallbackBaseM]];
          const totalM = trail.profilePoints && trail.profilePoints.length >= 2 ? pts[pts.length - 1][0] : stat;
          const zs = pts.map((q) => q[1]);
          const minZ = Math.min(...zs);
          const maxZ = Math.max(...zs);
          const span = Math.max(1, maxZ - minZ);

          // Consistent unit notation matching formatVert() (' on imperial, m on metric)
          const totalDisplay = Math.max(1, unitsMetric ? totalM : totalM * 3.28084);
          const unitLabel = unitsMetric ? 'm' : "'";
          const steps = unitsMetric
            ? [100, 200, 250, 500, 1000, 2000, 2500, 5000]
            : [200, 250, 500, 1000, 2000, 2500, 5000, 10000];
          const step = steps.find((s) => Math.floor(totalDisplay / s) <= 3) ?? steps[steps.length - 1];
          const ticks: number[] = [0];
          for (let v = step; v <= totalDisplay; v += step) {
            ticks.push(v);
          }

          const maxD = Math.max(1, pts[pts.length - 1][0]);
          const w = 224;
          const maxH = 88;

          // True 1:1 physical vertical scale (clamped to [20px, maxH] so flat trails remain legible
          // and very steep pitches fit cleanly inside the frame).
          const trueSpanPx = (span / maxD) * w;
          const plotH = Math.max(20, Math.min(maxH, trueSpanPx));

          // Sample the highest point of the line across the label's horizontal footprint (36%–64%)
          // so the label clears sloped lines on both uphill lifts and downhill runs.
          const sampleZAt = (targetD: number): number => {
            if (targetD <= pts[0][0]) return pts[0][1];
            if (targetD >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
            for (let i = 0; i < pts.length - 1; i++) {
              const [d0, z0] = pts[i];
              const [d1, z1] = pts[i + 1];
              if (targetD >= d0 && targetD <= d1) {
                const t = d1 === d0 ? 0 : (targetD - d0) / (d1 - d0);
                return z0 + t * (z1 - z0);
              }
            }
            return (minZ + maxZ) / 2;
          };
          const bandStartD = maxD * 0.36;
          const bandEndD = maxD * 0.64;
          let maxZInBand = Math.max(sampleZAt(bandStartD), sampleZAt(maxD * 0.5), sampleZAt(bandEndD));
          for (const [d, z] of pts) {
            if (d >= bandStartD && d <= bandEndD && z > maxZInBand) {
              maxZInBand = z;
            }
          }

          // Size chart container dynamically to fit the 1:1 profile + minimal label headroom
          const bandTopFromPeak = (1 - (maxZInBand - minZ) / span) * plotH;
          const topPad = Math.max(8, Math.ceil(16 - bandTopFromPeak));
          const svgH = Math.round(plotH + topPad);
          const topY = svgH - plotH;

          const coords = pts.map(([d, z]) => {
            const x = (d / maxD) * w;
            const y = svgH - ((z - minZ) / span) * plotH;
            return { x, y };
          });
          const linePath = `M ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L ')}`;
          const areaPath = `${linePath} L ${w},${svgH} L 0,${svgH} Z`;
          const strokeColor = getProfileColor();
          const lowFt = trail.baseElevationFt;
          const highFt = trail.topElevationFt;
          const hasVertDrop = typeof trail.verticalDropFt === 'number' && trail.verticalDropFt > 0;

          const bandTopY = svgH - ((maxZInBand - minZ) / span) * plotH;
          const labelBottomY = Math.max(12, bandTopY - 4);

          return (
            <div aria-label="Trail elevation profile">
              <div className="flex gap-2">
                {/* Y axis: elevations aligned to actual top & base of the 1:1 profile */}
                <div
                  className="relative w-[44px] shrink-0 font-sans tabular-nums text-[10.5px] leading-none text-right text-[#5C5852]"
                  style={{ height: `${svgH}px` }}
                >
                  <span
                    className="absolute right-0 -translate-y-1/2"
                    style={{ top: `${topY.toFixed(1)}px` }}
                  >
                    {formatVert(highFt, unitsMetric)}
                  </span>
                  <span className="absolute right-0 bottom-0 translate-y-1/2">
                    {formatVert(lowFt, unitsMetric)}
                  </span>
                </div>
                <div className="flex-1 min-w-0 pr-4">
                  <div className="relative" style={{ height: `${svgH}px` }}>
                    {hasVertDrop && (
                      <span
                        className="absolute left-1/2 font-sans tabular-nums text-[11px] font-semibold leading-none pointer-events-none select-none px-1 z-10 whitespace-nowrap"
                        style={{
                          top: `${labelBottomY.toFixed(1)}px`,
                          transform: 'translate(-50%, -100%)',
                          color: strokeColor,
                          textShadow:
                            '0 0 3px #FAF8F3, 0 0 6px #FAF8F3, 0 0 9px #FAF8F3, 1px 1px 0 #FAF8F3, -1px -1px 0 #FAF8F3, 1px -1px 0 #FAF8F3, -1px 1px 0 #FAF8F3',
                        }}
                      >
                        {isLift ? '+' : '−'}{formatVert(trail.verticalDropFt, unitsMetric)}
                      </span>
                    )}
                    <svg
                      viewBox={`0 0 ${w} ${svgH}`}
                      className="w-full overflow-visible block"
                      style={{ height: `${svgH}px` }}
                      preserveAspectRatio="none"
                    >
                      <line x1="0" y1={svgH} x2={w} y2={svgH} stroke="#8A847C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                      <line x1="0" y1={topY.toFixed(1)} x2="0" y2={svgH} stroke="#8A847C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                      <line x1="-3.5" y1={topY.toFixed(1)} x2="0" y2={topY.toFixed(1)} stroke="#8A847C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                      <line x1="-3.5" y1={svgH} x2="0" y2={svgH} stroke="#8A847C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                      {ticks.map((t) => {
                        const tx = (t / totalDisplay) * w;
                        return (
                          <line
                            key={t}
                            x1={tx.toFixed(1)}
                            y1={svgH}
                            x2={tx.toFixed(1)}
                            y2={svgH + 3.5}
                            stroke="#8A847C"
                            strokeWidth="1"
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })}
                      <path d={areaPath} fill={strokeColor} fillOpacity="0.12" />
                      <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  </div>
                  {/* X axis: every tick number centered directly beneath its tick mark */}
                  <div className="relative h-3.5 font-sans tabular-nums text-[10.5px] leading-none text-[#5C5852] mt-1.5">
                    {ticks.map((t, idx) => {
                      const pct = (t / totalDisplay) * 100;
                      const isLast = idx === ticks.length - 1;
                      return (
                        <span
                          key={t}
                          style={{ left: `${pct.toFixed(2)}%` }}
                          className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                        >
                          {t.toLocaleString()}
                          {isLast && (
                            <span className={unitsMetric ? 'absolute left-full ml-0.5' : 'absolute left-full'}>
                              {unitLabel}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Metadata Strip (Trails only; plain-English labels in tabular sans) */}
        {!isLift && (
          <div className="flex items-center justify-between pt-1.5 font-sans text-[11.5px] text-[#5C5852] gap-2">
            <div className="flex items-center gap-1.5 tabular-nums">
              <span>Slope</span>
              <span className="font-semibold text-[#1C1B18]">
                {trail.avgSlopeDeg !== undefined ? `${trail.avgSlopeDeg}°` : '—'}
              </span>
              <span>avg</span>
              {trail.maxSlopeDeg !== undefined && trail.maxSlopeDeg > 0 && (
                <>
                  <span className="text-[#8A847C]">·</span>
                  <span className="font-semibold text-[#1C1B18]">{trail.maxSlopeDeg}°</span>
                  <span>max</span>
                </>
              )}
            </div>
            {trail.aspect && (
              <div className="text-[#5C5852]">
                {trail.aspect} facing
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
