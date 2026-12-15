import React from 'react';
import { X, CableCar } from 'lucide-react';
import { TrailInspectionData } from '../../types';
import { formatVert } from '../../utils/formatters';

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
          className="inline-flex items-center gap-1 text-[11px] font-sans text-stone-500 capitalize shrink-0"
          title={liftType}
        >
          <CableCar className="w-3.5 h-3.5 text-[#6B2158]" />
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
          <svg viewBox="0 0 24 14" className="w-[22px] h-[13px] shrink-0 block -translate-y-[1.5px]" role="img" aria-label={label}>
            <title>{title}</title>
            <polygon points="6,0.5 11.5,7 6,13.5 0.5,7" fill={color} />
            <polygon points="18,0.5 23.5,7 18,13.5 12.5,7" fill={color} />
          </svg>
        );
      }
      if (shape === 'diamond') {
        return (
          <svg viewBox="0 0 14 14" className="w-[13px] h-[13px] shrink-0 block -translate-y-[1.5px]" role="img" aria-label={label}>
            <title>{title}</title>
            <polygon points="7,0.5 13.5,7 7,13.5 0.5,7" fill={color} />
          </svg>
        );
      }
      if (shape === 'square') {
        return (
          <svg viewBox="0 0 14 14" className="w-[12px] h-[12px] shrink-0 block -translate-y-[1.5px]" role="img" aria-label={label}>
            <title>{title}</title>
            <rect x="1" y="1" width="12" height="12" rx="1.25" fill={color} />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 14 14" className="w-[13px] h-[13px] shrink-0 block -translate-y-[1.5px]" role="img" aria-label={label}>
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
      const cardHeight = 260;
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

  return (
    <div
      style={cardStyle}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed z-40 w-[320px] max-w-[calc(100vw-32px)] bg-[#FCFAF7]/95 backdrop-blur-md border border-stone-300/80 rounded-lg shadow-xl shadow-stone-900/15 overflow-hidden text-stone-900 font-sans animate-in fade-in zoom-in-95 duration-150 ${
        !screenPos && !isMobile ? 'bottom-6 right-6' : ''
      }`}
    >
      {/* Top Header Row — name first, then compact difficulty symbol / lift type */}
      <div className="flex items-start justify-between px-3.5 py-2.5 border-b border-stone-200/70 bg-stone-50/60 gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="font-serif font-bold text-[15px] text-stone-900 tracking-tight leading-tight break-words">
              {trail.name}
            </h3>
            {renderSymbol()}
          </div>
          {trail.romaji && (
            <div className="text-[11px] italic text-stone-500 leading-tight mt-0.5">
              {trail.romaji}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          aria-label="Close trail inspection"
          className="text-stone-400 hover:text-stone-800 p-1 -mr-1 -mt-0.5 rounded transition-colors hover:bg-stone-200/50 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Editorial Elevation Profile + Compact Data Strip */}
      <div className="px-3.5 py-3 space-y-2.5 text-xs text-stone-700">
        {/* Elevation profile: y = elevation (top / base, with vertical drop), x = distance along the run */}
        {(() => {
          const stat = (trail.lengthKm ?? 0) * 1000;
          const pts: Array<[number, number]> =
            trail.profilePoints && trail.profilePoints.length >= 2
              ? trail.profilePoints
              : isLift
              ? [[0, trail.baseElevationFt ?? 0], [stat || 1, trail.topElevationFt ?? 0]]
              : [[0, trail.topElevationFt ?? 0], [stat || 1, trail.baseElevationFt ?? 0]];
          const totalM = trail.profilePoints && trail.profilePoints.length >= 2 ? pts[pts.length - 1][0] : stat;
          const zs = pts.map((q) => q[1]);
          const minZ = Math.min(...zs);
          const maxZ = Math.max(...zs);
          const span = Math.max(1, maxZ - minZ);

          // Consistent X-axis units matching Y-axis (always ft on imperial, always m on metric)
          const totalDisplay = Math.max(1, unitsMetric ? totalM : totalM * 3.28084);
          const unitLabel = unitsMetric ? 'm' : 'ft';
          const steps = unitsMetric
            ? [100, 200, 250, 500, 1000, 2000, 2500, 5000]
            : [200, 250, 500, 1000, 2000, 2500, 5000, 10000];
          const step = steps.find((s) => Math.floor(totalDisplay / s) <= 3) ?? steps[steps.length - 1];
          const ticks: number[] = [0];
          for (let v = step; v <= totalDisplay; v += step) {
            ticks.push(v);
          }

          const maxD = Math.max(1, pts[pts.length - 1][0]);
          const w = 240;
          const h = 88;
          const coords = pts.map(([d, z]) => {
            const x = (d / maxD) * w;
            const y = (1 - (z - minZ) / span) * h;
            return { x, y };
          });
          const linePath = `M ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L ')}`;
          const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
          const strokeColor = getProfileColor();
          const lowFt = trail.baseElevationFt;
          const highFt = trail.topElevationFt;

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
          const bandTopY = (1 - (maxZInBand - minZ) / span) * h;
          const labelBottomY = Math.max(14, bandTopY - 4);

          return (
            <div aria-label="Trail elevation profile">
              <div className="flex gap-1.5">
                {/* Y axis: elevations */}
                <div className="relative w-[46px] shrink-0 h-[88px] font-mono text-[10px] leading-none text-right">
                  <span className="absolute right-0 top-0 -translate-y-1/2 text-stone-600">
                    {formatVert(highFt, unitsMetric)}
                  </span>
                  <span className="absolute right-0 bottom-0 translate-y-1/2 text-stone-600">
                    {formatVert(lowFt, unitsMetric)}
                  </span>
                </div>
                <div className="flex-1 min-w-0 pr-4">
                  <div className="relative h-[88px]">
                    <span
                      className="absolute left-1/2 font-mono text-[10.5px] font-semibold leading-none pointer-events-none select-none px-1 z-10 whitespace-nowrap"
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
                    <svg
                      viewBox={`0 0 ${w} ${h}`}
                      className="w-full h-[88px] overflow-visible block"
                      preserveAspectRatio="none"
                    >
                    <line x1="0" y1="0" x2={w} y2="0" stroke="#A8A299" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
                    <line x1="0" y1={h} x2={w} y2={h} stroke="#78716C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                    <line x1="0" y1="0" x2="0" y2={h} stroke="#78716C" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                    {ticks.map((t) => {
                      const tx = (t / totalDisplay) * w;
                      return (
                        <line
                          key={t}
                          x1={tx.toFixed(1)}
                          y1={h}
                          x2={tx.toFixed(1)}
                          y2={h + 3.5}
                          stroke="#78716C"
                          strokeWidth="1"
                          vectorEffect="non-scaling-stroke"
                        />
                      );
                    })}
                      <path d={areaPath} fill={strokeColor} fillOpacity="0.12" />
                      <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  </div>
                  {/* X axis: proportional tick labels aligned directly beneath each tick mark */}
                  <div className="relative h-3.5 font-mono text-[10px] leading-none text-stone-600 mt-1.5">
                    {ticks.map((t, idx) => {
                      const pct = (t / totalDisplay) * 100;
                      const isFirst = idx === 0;
                      const isLast = idx === ticks.length - 1;
                      const alignClass = isFirst ? '' : '-translate-x-1/2';
                      return (
                        <span
                          key={t}
                          style={{ left: `${pct.toFixed(2)}%` }}
                          className={`absolute top-0 whitespace-nowrap ${alignClass}`}
                        >
                          {t.toLocaleString()}
                          {isLast && (
                            <span className={pct <= 85 ? 'absolute left-full ml-1' : 'ml-0.5'}>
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

        {/* Single Compact Data Strip (Trails only; lifts omit capacity) */}
        {!isLift && (
          <div className="flex items-center justify-between pt-2 border-t border-stone-200/70 font-mono text-[11px] text-stone-800 gap-2">
            <>
                <div className="flex items-center gap-2.5">
                  <div>
                    <span className="text-[10px] uppercase text-stone-400 mr-1">Avg</span>
                    <span className="font-semibold">
                      {trail.avgSlopeDeg !== undefined ? `${trail.avgSlopeDeg}°` : '—'}
                    </span>
                  </div>
                  {trail.maxSlopeDeg !== undefined && trail.maxSlopeDeg > 0 && (
                    <div>
                      <span className="text-[10px] uppercase text-stone-400 mr-1">Max</span>
                      <span className="font-semibold">{trail.maxSlopeDeg}°</span>
                    </div>
                  )}
                </div>
                {trail.aspect && (
                  <div className="text-stone-500 text-[10.5px]">
                    {trail.aspect}
                  </div>
                )}
              </>
          </div>
        )}
      </div>
    </div>
  );
};
