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

  // Format difficulty badge
  const renderBadge = () => {
    if (isLift) {
      const liftType = (trail.aerialway || 'lift').replace(/_/g, ' ');
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-stone-100 text-stone-800 border border-stone-200">
          <CableCar className="w-3 h-3 text-[#B84A39]" />
          <span>{liftType}</span>
        </span>
      );
    }

    const d = (trail.difficulty || '').toLowerCase();
    if (d === 'novice' || d === 'easy') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <span className="text-xs">●</span>
          <span>{d === 'novice' ? 'Novice' : 'Easy'}</span>
        </span>
      );
    }
    if (d === 'intermediate') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-blue-50 text-blue-800 border border-blue-200">
          <span className="text-xs">■</span>
          <span>Intermediate</span>
        </span>
      );
    }
    if (d === 'expert') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-zinc-900 text-white border border-zinc-700 shadow-sm">
          <span className="text-[10px] tracking-tighter">◆◆</span>
          <span>Expert</span>
        </span>
      );
    }
    if (d === 'advanced') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-zinc-900 text-white border border-zinc-700 shadow-sm">
          <span className="text-[10px]">◆</span>
          <span>Advanced</span>
        </span>
      );
    }
    if (d === 'freeride') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-amber-50 text-amber-900 border border-amber-300">
          <span className="text-[10px]">⬢</span>
          <span>Freeride</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider font-semibold bg-stone-100 text-stone-700 border border-stone-200">
        <span>Ski Trail</span>
      </span>
    );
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
      {/* Top Header Row — single compact inline row */}
      <div className="flex items-start justify-between px-3.5 py-2.5 border-b border-stone-200/70 bg-stone-50/60 gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {renderBadge()}
            <h3 className="font-serif font-bold text-[15px] text-stone-900 tracking-tight leading-tight truncate">
              {trail.name}
            </h3>
            {isLift && trail.occupancy && (
              <span className="font-sans font-normal text-[11px] text-stone-500 shrink-0">
                · {trail.occupancy}-person
              </span>
            )}
            {trail.gladed && (
              <span className="text-[9.5px] font-mono uppercase text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200 shrink-0">
                Glades
              </span>
            )}
            {trail.lit && (
              <span className="text-[9.5px] font-mono uppercase text-amber-700 bg-amber-50 px-1 py-0.2 rounded border border-amber-200 shrink-0">
                Night
              </span>
            )}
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
          const strokeColor = isLift ? '#B84A39' : '#1C1B18';
          const lowFt = trail.baseElevationFt;
          const highFt = trail.topElevationFt;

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
                <div className="relative flex-1 min-w-0">
                  <span
                    className={`absolute top-1.5 font-mono text-[10px] font-semibold pointer-events-none select-none bg-[#FAF8F3]/85 px-1 rounded-xs z-10 ${
                      isLift ? 'left-2 text-[#B84A39]' : 'right-2 text-stone-900'
                    }`}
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
                    <path d={areaPath} fill={strokeColor} fillOpacity="0.08" />
                    <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                  {/* X axis: proportional tick labels aligned directly beneath each tick mark */}
                  <div className="relative h-3.5 font-mono text-[10px] leading-none text-stone-600 mt-1.5">
                    {ticks.map((t, idx) => {
                      const pct = (t / totalDisplay) * 100;
                      const isFirst = idx === 0;
                      const isLast = idx === ticks.length - 1;
                      const alignClass = isFirst
                        ? ''
                        : pct > 88
                        ? '-translate-x-full'
                        : '-translate-x-1/2';
                      return (
                        <span
                          key={t}
                          style={{ left: `${pct.toFixed(2)}%` }}
                          className={`absolute top-0 whitespace-nowrap ${alignClass}`}
                        >
                          {t.toLocaleString()}{isLast ? ` ${unitLabel}` : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Single Compact Data Strip (Omitted for lifts without capacity) */}
        {(!isLift || trail.capacity) && (
          <div className="flex items-center justify-between pt-2 border-t border-stone-200/70 font-mono text-[11px] text-stone-800 gap-2">
            {!isLift ? (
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
            ) : (
              <div>
                <span className="text-[10px] uppercase text-stone-400 mr-1">Cap</span>
                <span className="font-semibold">{Number(trail.capacity).toLocaleString()}/hr</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
