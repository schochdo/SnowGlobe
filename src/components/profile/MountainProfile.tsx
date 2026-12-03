import React from 'react';
import { ArrowLeft, Globe, ExternalLink, Snowflake } from 'lucide-react';
import type { SkiResort } from '../../types';
import { formatSnow, formatVert, formatAcres, formatDistance } from '../../utils/formatters';
import {
  PASS_COLORS,
  PASS_DISPLAY_NAMES,
  PASS_SHORT_LABELS,
  getResortStats,
  getResortWebsite,
} from '../../utils/classification';

interface MountainProfileProps {
  resort: SkiResort;
  unitsMetric: boolean;
  onDeselect: () => void;
}

export const MountainProfile: React.FC<MountainProfileProps> = ({
  resort,
  unitsMetric,
  onDeselect,
}) => {
  const stats = getResortStats(resort);
  const url = getResortWebsite(resort);
  const snow72 = resort.weather?.snowfall_72h_in ?? 0;
  const snow7d = resort.weather?.daily_forecast
    ? Math.round(
        resort.weather.daily_forecast.reduce(
          (sum, d) => sum + (unitsMetric ? d.snowfall_cm / 2.54 : d.snowfall_in),
          0
        ) * 10
      ) / 10
    : 0;

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#F7F4ED] overflow-hidden">
      {/* Mountain Profile Header */}
      <div className="p-3.5 border-b border-[#D6D0C2] bg-[#FAF8F3] shrink-0">
        <div className="mb-2">
          <button
            type="button"
            onClick={onDeselect}
            className="inline-flex items-center gap-1 px-2 py-1 -ml-2 text-xs font-bold text-[#1C1B18] hover:bg-[#EFECE4] rounded-md transition-colors cursor-pointer"
            title="Back to directory"
            aria-label="Back to directory"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C5852] font-medium leading-tight">
              <span>{resort.region ? `${resort.region}, ` : ''}{resort.country}</span>
            </div>
            <h2 className="text-lg font-bold text-[#1C1B18] tracking-tight mt-0.5 break-words leading-snug">
              {resort.name}
            </h2>
          </div>
        </div>

        {/* Official Website Link */}
        {url && (
          <div className="mt-1.5">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E5A44] hover:text-[#1C1B18] hover:underline transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Official Website</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>
          </div>
        )}

        {/* Pass Affiliations */}
        {resort.pass_networks && resort.pass_networks.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mt-2">
            {resort.pass_networks.map((pass) => (
              <span
                key={pass}
                className="inline-flex items-center gap-1.5 text-[10.5px] font-bold px-2 py-0.5 rounded-md border bg-[#FAF8F3] text-[#1C1B18] border-[#D6D0C2] shadow-2xs"
                title={PASS_DISPLAY_NAMES[pass]}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: PASS_COLORS[pass] || '#8A847C' }}
                />
                <span>{PASS_SHORT_LABELS[pass] || pass}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Mountain Profile Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5 bg-[#F7F4ED]">
        {/* Metric Tables */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#5C5852]">
            Mountain Profile
          </div>
          <div className="bg-[#FAF8F3] border border-[#D6D0C2] rounded-md overflow-hidden text-center shadow-2xs">
          {/* Row 1: Infrastructure */}
          <div className="grid grid-cols-3 divide-x divide-[#D6D0C2] border-b border-[#D6D0C2] p-2.5">
            {resort.category === 'nordic' ? (
              <>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Trails</div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">{resort.run_count ?? stats.pistes ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Network</div>
                  <div className="text-sm font-bold text-[#2E5A44] mt-0.5">{resort.trail_km ? formatDistance(resort.trail_km, unitsMetric) : '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Type</div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">Nordic XC</div>
                </div>
              </>
            ) : resort.category === 'heli_cat' ? (
              <>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Access</div>
                  <div className="text-sm font-bold text-[#B84A39] mt-0.5">
                    {resort.archetype === 'Cat & Heli' || resort.archetype === 'Heli & Cat'
                      ? 'Cat & Heli'
                      : resort.operation_type === 'cat_ski'
                      ? 'Snowcat'
                      : 'Helicopter'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Terrain</div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">Guided BC</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Tenure</div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">
                    {resort.tenure_acres && resort.tenure_acres > 0
                      ? formatAcres(resort.tenure_acres, unitsMetric)
                      : '—'}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Lifts</div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">{stats.lifts ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Pistes</div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">{stats.pistes ?? resort.run_count ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">
                    {!stats.isEuropean && stats.acres && stats.acres > 0 ? 'Acres' : 'Piste Length'}
                  </div>
                  <div className="text-sm font-bold text-[#1C1B18] mt-0.5">
                    {!stats.isEuropean && stats.acres && stats.acres > 0
                      ? formatAcres(stats.acres, unitsMetric)
                      : stats.trailKm && stats.trailKm > 0
                      ? formatDistance(stats.trailKm, unitsMetric)
                      : resort.run_count
                      ? `${resort.run_count} pistes`
                      : '—'}
                  </div>
                </div>
              </>
            )}
          </div>
          {/* Row 2: Elevations */}
          <div className="grid grid-cols-3 divide-x divide-[#D6D0C2] p-2.5 bg-[#F7F4ED]">
            <div>
              <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Vertical</div>
              <div className="text-sm font-bold text-[#1C1B18] mt-0.5">{formatVert(resort.vertical_drop_ft, unitsMetric)}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Summit</div>
              <div className="text-sm font-bold text-[#1C1B18] mt-0.5">{formatVert(resort.summit_elev_ft, unitsMetric)}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider">Base</div>
              <div className="text-sm font-bold text-[#1C1B18] mt-0.5">{formatVert(resort.base_elev_ft, unitsMetric)}</div>
            </div>
          </div>
        </div>
        </div>

        {/* Summit Weather Forecast */}
        <div className="bg-[#FAF8F3] p-3.5 rounded-md border border-[#D6D0C2] space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#1C1B18]">
              <Snowflake className="w-3.5 h-3.5 text-[#3B627E]" />
              <span>Summit Meteorology</span>
            </div>
            {resort.weather?.is_live && (
              <span className="text-[10px] font-medium text-[#8A847C]">{resort.weather.last_updated}</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs text-center">
            <div className="bg-[#F7F4ED] p-2.5 border border-[#D6D0C2] rounded-md">
              <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider truncate">72h Snow</div>
              <div className="text-base font-bold text-[#3B627E] mt-0.5">
                {resort.weather?.is_live ? formatSnow(snow72, unitsMetric) : '—'}
              </div>
            </div>
            <div className="bg-[#F7F4ED] p-2.5 border border-[#D6D0C2] rounded-md">
              <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider truncate">7-Day Snow</div>
              <div className="text-base font-bold text-[#3B627E] mt-0.5">
                {resort.weather?.is_live && resort.weather?.daily_forecast?.length ? formatSnow(snow7d, unitsMetric) : '—'}
              </div>
            </div>
            <div className="bg-[#F7F4ED] p-2.5 border border-[#D6D0C2] rounded-md">
              <div className="text-[10px] font-semibold text-[#5C5852] uppercase tracking-wider truncate">Avg Annual</div>
              <div className="text-base font-bold text-[#1C1B18] mt-0.5">
                {resort.avg_snowfall_in ? formatSnow(resort.avg_snowfall_in, unitsMetric) : '—'}
              </div>
            </div>
          </div>

          {/* 7-Day Snowfall Forecast & Daily Bars */}
          {resort.weather?.daily_forecast && resort.weather.daily_forecast.length > 0 && (
            <div className="bg-[#FAF8F3] p-2.5 border border-[#D6D0C2] rounded-md space-y-1.5">
              <div className="flex items-center justify-between text-[10px] uppercase font-semibold tracking-wider text-[#8A847C]">
                <span>7-Day Snowfall Forecast</span>
                <span className="text-[9px] text-[#5C5852] font-medium lowercase">
                  daily amounts
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1 h-20 items-end bg-[#F7F4ED] p-2 border border-[#E8E4DA] rounded-sm">
                {(() => {
                  const now = new Date();
                  // Identify the single day index that represents Today (defaults to index 0 if not matched)
                  const matchedIdx = resort.weather.daily_forecast.findIndex((d) => {
                    const [y, m, dayNum] = d.date.split('-').map(Number);
                    return (
                      y === now.getFullYear() &&
                      m === now.getMonth() + 1 &&
                      dayNum === now.getDate()
                    );
                  });
                  const activeTodayIdx = matchedIdx >= 0 ? matchedIdx : 0;

                  return resort.weather.daily_forecast.map((day, idx) => {
                    const val = unitsMetric ? day.snowfall_cm : day.snowfall_in;
                    const maxVal = Math.max(1, ...resort.weather!.daily_forecast.map((d) => (unitsMetric ? d.snowfall_cm : d.snowfall_in)));
                    const heightPercent = Math.max(6, Math.min(100, Math.round((val / maxVal) * 100)));

                    // Safe calendar date parsing: splits YYYY-MM-DD directly into year/month/day
                    // to prevent UTC midnight date shift across local timezones
                    const [y, m, d] = day.date.split('-').map(Number);
                    const dateObj = new Date(y, m - 1, d);
                    const isToday = idx === activeTodayIdx;
                    const dayName = isToday ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'short' });

                    return (
                      <div key={idx} className="flex flex-col items-center h-full justify-end group">
                        {/* Numeric snowfall value above bar */}
                        <span className={`text-[8px] font-bold tabular-nums mb-1 tracking-tighter ${
                          val > 0 ? (isToday ? 'text-[#2E5A44]' : 'text-[#3B627E]') : 'text-transparent'
                        }`}>
                          {val > 0 ? formatSnow(day.snowfall_in, unitsMetric) : '—'}
                        </span>

                        {/* Bar */}
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            style={{ height: `${heightPercent}%` }}
                            className={`w-full rounded-xs transition-all ${
                              val > 0
                                ? isToday ? 'bg-[#2E5A44]' : 'bg-[#3B627E]'
                                : 'bg-[#D6D0C2]'
                            } ${isToday ? 'ring-1 ring-[#2E5A44]/40' : ''}`}
                            title={`${isToday ? 'Today, ' : ''}${dateObj.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}: ${formatSnow(day.snowfall_in, unitsMetric)} snow`}
                          />
                        </div>

                        {/* Weekday label with Today highlight */}
                        <div className="mt-1 flex flex-col items-center">
                          <span
                            className={`text-[9px] tracking-tight transition-colors ${
                              isToday
                                ? 'text-[#1C1B18] font-extrabold bg-[#EAE5D9] px-1 py-0.5 rounded-[2px] border border-[#A8A299]'
                                : 'text-[#736E67] font-semibold'
                            }`}
                          >
                            {dayName}
                          </span>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* Data credit */}
          <div className="text-right">
            <span className="text-[9px] text-[#8A847C]">Weather data: Open-Meteo</span>
          </div>
        </div>
      </div>
    </div>
  );
};
