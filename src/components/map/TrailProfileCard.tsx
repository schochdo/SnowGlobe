import React from 'react';
import { X, TrendingDown, ArrowUpRight, Compass, Gauge, CableCar } from 'lucide-react';
import { TrailInspectionData } from '../../types';
import { formatVert, formatRunLength } from '../../utils/formatters';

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
      {/* Top Header Row */}
      <div className="flex items-start justify-between px-3.5 pt-3 pb-2 border-b border-stone-200/70 bg-stone-50/60">
        <div className="flex flex-col gap-1 pr-2">
          <div className="flex items-center gap-2">
            {renderBadge()}
            {trail.gladed && (
              <span className="text-[10px] font-mono uppercase text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                Glades
              </span>
            )}
            {trail.lit && (
              <span className="text-[10px] font-mono uppercase text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                Night Skiing
              </span>
            )}
          </div>
          <h3 className="font-serif font-bold text-base text-stone-900 tracking-tight leading-snug line-clamp-2">
            {trail.name}
            {isLift && trail.occupancy && (
              <span className="font-sans font-normal text-xs text-stone-500 ml-1.5">
                · {trail.occupancy}-person
              </span>
            )}
          </h3>
          {trail.romaji && (
            <div className="text-[11px] italic text-stone-500 leading-tight">
              {trail.romaji}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          aria-label="Close trail inspection"
          className="text-stone-400 hover:text-stone-800 p-1 -mr-1 -mt-0.5 rounded transition-colors hover:bg-stone-200/50"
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
          const maxD = Math.max(1, pts[pts.length - 1][0]);
          const w = 240;
          const h = 88;
          const coords = pts.map(([d, z]) => {
            const x = (d / maxD) * w;
            const y = (1 - (z - minZ) / span) * h;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          });
          const linePath = `M ${coords.join(' L ')}`;
          const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
          const strokeColor = isLift ? '#B84A39' : '#1C1B18';
          const lowFt = trail.baseElevationFt;
          const highFt = trail.topElevationFt;

          return (
            <div aria-label="Trail elevation profile">
              <div className="flex gap-1.5">
                {/* Y axis: elevations and vertical drop */}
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
                    className={`absolute left-1/2 -translate-x-1/2 top-[22%] font-mono text-[10px] font-semibold pointer-events-none select-none ${
                      isLift ? 'text-[#B84A39]' : 'text-stone-900'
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
                    <path d={areaPath} fill={strokeColor} fillOpacity="0.08" />
                    <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                  {/* X axis: distance along the run */}
                  <div className="flex justify-between font-mono text-[10px] leading-none text-stone-600 mt-1.5">
                    <span>0</span>
                    <span>{formatRunLength(totalM / 2, unitsMetric)}</span>
                    <span>{formatRunLength(totalM, unitsMetric)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Single Compact Data Strip (No 2x2 SaaS Boxes, No Filler Subtitles) */}
        <div className="flex items-center justify-between pt-2 border-t border-stone-200/70 font-mono text-[11px] text-stone-800 gap-2">
          {!isLift ? (
            <>
              <div>
                <span className="text-[10px] uppercase text-stone-400 mr-1">Pitch</span>
                <span className="font-semibold">
                  {trail.avgSlopeDeg !== undefined ? `${trail.avgSlopeDeg}°` : '—'}
                </span>
                {trail.avgSlopeGrade !== undefined && (
                  <span className="text-stone-500 ml-0.5">({trail.avgSlopeGrade}%)</span>
                )}
              </div>
              {trail.aspect && (
                <div>
                  <span className="text-[10px] uppercase text-stone-400 mr-1">Aspect</span>
                  <span className="font-semibold">{trail.aspect}</span>
                </div>
              )}
            </>
          ) : (
            <>
              {trail.capacity && (
                <div>
                  <span className="text-[10px] uppercase text-stone-400 mr-1">Cap</span>
                  <span className="font-semibold">{Number(trail.capacity).toLocaleString()}/hr</span>
                </div>
              )}
              {!trail.occupancy && (
                <div>
                  <span className="font-semibold capitalize">
                    {trail.aerialway?.replace(/_/g, ' ') || 'Lift'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
