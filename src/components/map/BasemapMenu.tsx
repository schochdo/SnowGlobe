import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Menu, X, Layers, Mountain, Globe, Flame, Route, Satellite, Map, Signpost, Compass, Home, ArrowLeftRight, Landmark, TreePine } from 'lucide-react';
import type { BasemapMode, TerrainOverlayMode, EarthProjectionMode } from '../../types';

interface BasemapMenuProps {
  mapMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  // Basemap & Cartography props
  basemapMode: BasemapMode;
  onSelectBasemap: (mode: BasemapMode) => void;
  earthProjection?: EarthProjectionMode;
  onSelectProjection?: (mode: EarthProjectionMode) => void;
  showPeaks: boolean;
  onTogglePeaks: () => void;
  showPasses?: boolean;
  onTogglePasses?: () => void;
  showHuts?: boolean;
  onToggleHuts?: () => void;
  showHeritage?: boolean;
  onToggleHeritage?: () => void;
  showLookouts?: boolean;
  onToggleLookouts?: () => void;
  showTouring?: boolean;
  onToggleTouring?: () => void;
  showHighways?: boolean;
  onToggleHighways?: () => void;
  showLongTrails?: boolean;
  onToggleLongTrails?: () => void;
  showCountryOutlines: boolean;
  onToggleCountryOutlines: () => void;
  showNationalParks?: boolean;
  onToggleNationalParks?: () => void;
  terrainExaggeration: number;
  onChangeTerrainExaggeration: (val: number) => void;
  terrainOverlay: TerrainOverlayMode;
  onSelectTerrainOverlay: (mode: TerrainOverlayMode) => void;
  terrainOverlayOpacity: number;
  onChangeTerrainOverlayOpacity: (val: number) => void;
  isMobile?: boolean;
}

export const BasemapMenu: React.FC<BasemapMenuProps> = ({
  mapMenuOpen,
  onToggleMenu,
  onCloseMenu,
  basemapMode,
  onSelectBasemap,
  earthProjection,
  onSelectProjection,
  showPeaks,
  onTogglePeaks,
  showPasses = false,
  onTogglePasses,
  showHuts = false,
  onToggleHuts,
  showHeritage = false,
  onToggleHeritage,
  showLookouts = false,
  onToggleLookouts,
  showTouring = false,
  onToggleTouring,
  showHighways = false,
  onToggleHighways,
  showLongTrails = false,
  onToggleLongTrails,
  showCountryOutlines,
  onToggleCountryOutlines,
  showNationalParks = false,
  onToggleNationalParks,
  terrainExaggeration,
  onChangeTerrainExaggeration,
  terrainOverlay,
  onSelectTerrainOverlay,
  terrainOverlayOpacity,
  onChangeTerrainOverlayOpacity,
  isMobile = false,
}) => {
  const basemapMenuRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'basemap' | 'layers'>('layers');
  const [isSticky, setIsSticky] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const hoverOpenTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const leaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Detect coarse pointer or touch screen (iPad, phone, tablet)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isCoarse = window.matchMedia('(pointer: coarse)').matches;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(isCoarse || (hasTouch && !window.matchMedia('(pointer: fine)').matches));
    }
  }, []);

  const handleClose = useCallback(() => {
    setIsSticky(false);
    setIsHovered(false);
    if (hoverOpenTimeoutRef.current) clearTimeout(hoverOpenTimeoutRef.current);
    if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    onCloseMenu();
  }, [onCloseMenu]);

  // Click/tap outside and Escape key handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (basemapMenuRef.current && !basemapMenuRef.current.contains(event.target as Node)) {
        handleClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    if (mapMenuOpen) {
      document.addEventListener('pointerdown', handleClickOutside);
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mapMenuOpen, handleClose]);

  // If menu is closed externally, reset sticky and hover state
  useEffect(() => {
    if (!mapMenuOpen) {
      setIsSticky(false);
      setIsHovered(false);
      if (hoverOpenTimeoutRef.current) clearTimeout(hoverOpenTimeoutRef.current);
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    }
  }, [mapMenuOpen]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (hoverOpenTimeoutRef.current) clearTimeout(hoverOpenTimeoutRef.current);
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    };
  }, []);

  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hoverOpenTimeoutRef.current) clearTimeout(hoverOpenTimeoutRef.current);
    if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);

    if (mapMenuOpen && isSticky) {
      handleClose();
    } else {
      setIsSticky(true);
      setIsHovered(true);
      if (!mapMenuOpen) {
        onToggleMenu();
      }
    }
  };

  const handleMouseEnter = () => {
    if (isTouchDevice) return;
    if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    setIsHovered(true);

    if (!mapMenuOpen && !isSticky) {
      hoverOpenTimeoutRef.current = setTimeout(() => {
        onToggleMenu();
      }, 120);
    }
  };

  const handleMouseLeave = () => {
    if (isTouchDevice) return;
    if (hoverOpenTimeoutRef.current) clearTimeout(hoverOpenTimeoutRef.current);

    if (!isSticky) {
      leaveTimeoutRef.current = setTimeout(() => {
        handleClose();
      }, 200);
    }
  };

  return (
    <div
      ref={basemapMenuRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`absolute top-[calc(max(12px,env(safe-area-inset-top,0px))+56px)] md:top-[calc(max(0px,env(safe-area-inset-top,0px))+56px)] right-[max(12px,env(safe-area-inset-right,0px))] md:right-4 ${
        mapMenuOpen ? 'z-35' : 'z-20'
      } flex items-center select-none`}
    >
      <div className="relative">
        {mapMenuOpen && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setIsSticky(true);
            }}
            className={`${
              isMobile
                ? 'fixed top-[calc(max(0px,env(safe-area-inset-top,0px))+52px)] left-[max(12px,env(safe-area-inset-left,0px))] right-[max(12px,env(safe-area-inset-right,0px))] mx-auto max-w-sm'
                : 'absolute left-auto right-0 top-0 mx-0 w-88 max-w-[calc(100vw-1.5rem)]'
            } bg-[#FAF8F3] border border-[#D6D0C2] rounded-md p-3.5 space-y-3 z-35 text-xs shadow-xl animate-slide-down max-h-[calc(100dvh-5rem-max(0px,env(safe-area-inset-top,0px)))] overflow-y-auto`}
          >
            {/* Header: Segmented Tabs (Layers | Basemap) + Close button */}
            <div className="flex items-center justify-between border-b border-[#D6D0C2] pb-2.5 gap-2">
              <div className="flex items-center gap-1 bg-[#F2EFE8] p-0.5 rounded-md border border-[#D6D0C2] flex-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTab('layers');
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-[4px] text-xs font-bold transition-colors duration-150 cursor-pointer ${
                    activeTab === 'layers'
                      ? 'bg-[#FAF8F3] text-[#1C1B18] shadow-2xs border border-[#A8A299]'
                      : 'text-[#736E67] hover:text-[#1C1B18]'
                  }`}
                  title="Overlays, Horizon Summits, Fire Lookouts & 3D Relief"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Layers</span>
                  {(showPasses || showHuts || showHeritage || showLookouts || showTouring || showHighways || showLongTrails || terrainOverlay !== 'none') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D96B27]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTab('basemap');
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-[4px] text-xs font-bold transition-colors duration-150 cursor-pointer ${
                    activeTab === 'basemap'
                      ? 'bg-[#FAF8F3] text-[#1C1B18] shadow-2xs border border-[#A8A299]'
                      : 'text-[#736E67] hover:text-[#1C1B18]'
                  }`}
                  title="Cartographic Basemap & Earth Projection"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Basemap</span>
                </button>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleClose();
                }}
                className="p-1 rounded text-[#8A847C] hover:text-[#1C1B18] hover:bg-[#EFECE4] transition-colors cursor-pointer shrink-0"
                title="Close (Esc)"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* TAB CONTENT */}
            {activeTab === 'basemap' ? (
              <div className="space-y-3">
                {/* BASEMAP STYLE SELECTION */}
                <div>
                  <div className="text-[10px] uppercase text-[#8A847C] font-semibold tracking-wider mb-1.5">
                    Cartographic Base
                  </div>
                  <div className="space-y-1">
                    {[
                      { id: 'satellite', label: 'Satellite 3D', icon: Satellite },
                      { id: 'osm', label: 'OpenStreetMap (Vector)', icon: Map },
                      { id: 'topo', label: 'Alpine Topo', icon: Mountain },
                    ].map((item) => {
                      const isSelected =
                        item.id === 'satellite'
                          ? basemapMode === 'satellite' || basemapMode === 'cloudless'
                          : basemapMode === item.id;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          onClick={() => onSelectBasemap(item.id as BasemapMode)}
                          className={`w-full flex items-center justify-between p-2 rounded-md border text-xs transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#EAE5D9] text-[#1C1B18] border-[#A8A299] shadow-2xs font-bold'
                              : 'bg-[#F7F4ED] text-[#1C1B18] border-[#D6D0C2] hover:bg-[#EFECE4] font-medium'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#1C1B18]' : 'text-[#5C5852]'}`} />
                            <span>{item.label}</span>
                          </span>
                          {isSelected && (
                            <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-[#EAE5D9] text-[#1C1B18] border border-[#A8A299]">
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Earth Projection (3D Globe vs 2D Flat Map) */}
                {onSelectProjection && (
                  <div className="pt-2.5 border-t border-[#D6D0C2] space-y-1.5">
                    <span className="text-[10px] uppercase text-[#8A847C] font-semibold tracking-wider block">
                      Projection
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectProjection('globe')}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border text-xs transition-all cursor-pointer ${
                          earthProjection === 'globe'
                            ? 'bg-[#EAE5D9] text-[#1C1B18] border-[#A8A299] shadow-2xs font-bold'
                            : 'bg-[#F7F4ED] text-[#5C5852] border-[#D6D0C2] hover:bg-[#EFECE4] font-medium'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>3D Globe</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProjection('mercator')}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border text-xs transition-all cursor-pointer ${
                          earthProjection === 'mercator'
                            ? 'bg-[#EAE5D9] text-[#1C1B18] border-[#A8A299] shadow-2xs font-bold'
                            : 'bg-[#F7F4ED] text-[#5C5852] border-[#D6D0C2] hover:bg-[#EFECE4] font-medium'
                        }`}
                      >
                        <Map className="w-3.5 h-3.5" />
                        <span>2D Flat</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {/* TERRAIN ANALYSIS OVERLAYS (SLOPE & ASPECT) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase text-[#8A847C] font-semibold tracking-wider">
                      Terrain Overlay
                    </span>
                  </div>

                  {/* Segmented Toggles: None / Slope / Aspect */}
                  <div className="grid grid-cols-3 gap-1 bg-[#F2EFE8] border border-[#D6D0C2] rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectTerrainOverlay('none')}
                      className={`py-1.5 px-2 rounded-[4px] text-xs font-bold transition-all cursor-pointer text-center ${
                        terrainOverlay === 'none'
                          ? 'bg-[#FAF8F3] text-[#1C1B18] border border-[#A8A299] shadow-2xs'
                          : 'border border-transparent text-[#736E67] hover:text-[#1C1B18]'
                      }`}
                    >
                      None
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTerrainOverlay('slope')}
                      className={`py-1.5 px-2 rounded-[4px] text-xs font-bold transition-all cursor-pointer text-center ${
                        terrainOverlay === 'slope'
                          ? 'bg-[#FAF8F3] text-[#1C1B18] border border-[#A8A299] shadow-2xs'
                          : 'border border-transparent text-[#736E67] hover:text-[#1C1B18]'
                      }`}
                      title="CalTopo / Avalanche Grade Slope Incline (0° - 90°)"
                    >
                      Slope Angle
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTerrainOverlay('aspect')}
                      className={`py-1.5 px-2 rounded-[4px] text-xs font-bold transition-all cursor-pointer text-center ${
                        terrainOverlay === 'aspect'
                          ? 'bg-[#FAF8F3] text-[#1C1B18] border border-[#A8A299] shadow-2xs'
                          : 'border border-transparent text-[#736E67] hover:text-[#1C1B18]'
                      }`}
                      title="Compass Fall Line & Solar Exposure (N, E, S, W)"
                    >
                      Aspect
                    </button>
                  </div>

                  {/* Opacity Slider & Micro-Legend (when overlay is active) */}
                  {terrainOverlay !== 'none' && (
                    <div className="space-y-2 pt-1 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase text-[#8A847C] font-semibold tracking-wider">
                          Overlay Opacity
                        </span>
                        <span className="text-xs font-bold text-[#1C1B18] tabular-nums">
                          {Math.round(terrainOverlayOpacity * 100)}%
                        </span>
                      </div>
                      {(() => {
                        const pct = Math.min(100, Math.max(0, ((terrainOverlayOpacity - 0.10) / 0.90) * 100));
                        return (
                          <input
                            type="range"
                            min="0.10"
                            max="1.0"
                            step="0.05"
                            value={terrainOverlayOpacity}
                            onChange={(e) => onChangeTerrainOverlayOpacity(parseFloat(e.target.value))}
                            style={{
                              background: `linear-gradient(to right, #1C1B18 0%, #1C1B18 ${pct}%, #D6D0C2 ${pct}%, #D6D0C2 100%)`,
                            }}
                            className="w-full tufte-slider cursor-pointer"
                            aria-label="Terrain overlay opacity"
                          />
                        );
                      })()}

                      {/* Micro-Legend */}
                      {terrainOverlay === 'slope' && (
                        <div className="pt-1.5 border-t border-[#E8E4DA] space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-[#5C5852] font-semibold">
                            <span>Slope Incline Key</span>
                            <span className="text-[9px] text-[#8A847C]">Avalanche Grade</span>
                          </div>
                          <div className="h-2 rounded-xs overflow-hidden flex shadow-2xs border border-[#D6D0C2]">
                            <div className="h-full bg-[#A0C850] flex-1" title="<27° Low / Mild" />
                            <div className="h-full bg-[#F5D13B] flex-1" title="27-30° Caution" />
                            <div className="h-full bg-[#E87722] flex-1" title="30-35° Prime Avalanche Release" />
                            <div className="h-full bg-[#D2232D] flex-1" title="35-40° Steep Release Zone" />
                            <div className="h-full bg-[#91143C] flex-1" title="40-45° Extreme Steep" />
                            <div className="h-full bg-[#4A154B] flex-1" title="45-60° Couloir / Cliff" />
                          </div>
                          <div className="flex justify-between text-[8.5px] text-[#736E67] font-medium px-0.5">
                            <span>&lt;27°</span>
                            <span>30°</span>
                            <span className="text-[#C82333] font-bold">35°</span>
                            <span>40°</span>
                            <span>45°+</span>
                          </div>
                        </div>
                      )}

                      {terrainOverlay === 'aspect' && (
                        <div className="pt-1.5 border-t border-[#E8E4DA] space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-[#5C5852] font-semibold">
                            <span>Compass Exposure Key</span>
                            <span className="text-[9px] text-[#8A847C]">Solar / Wind</span>
                          </div>
                          <div className="h-2 rounded-xs overflow-hidden flex shadow-2xs border border-[#D6D0C2]">
                            <div className="h-full bg-[#1E5FAF] flex-1" title="North (Cold / Shaded Powder)" />
                            <div className="h-full bg-[#00A896] flex-1" title="Northeast" />
                            <div className="h-full bg-[#41AA8C] flex-1" title="East (Morning Sun)" />
                            <div className="h-full bg-[#91BE6E] flex-1" title="Southeast" />
                            <div className="h-full bg-[#F5C84B] flex-1" title="South (Solar Warmth / Corn)" />
                            <div className="h-full bg-[#F5911E] flex-1" title="Southwest" />
                            <div className="h-full bg-[#EB5032] flex-1" title="West (Afternoon Sun)" />
                            <div className="h-full bg-[#6455A0] flex-1" title="Northwest" />
                          </div>
                          <div className="flex justify-between text-[8.5px] text-[#736E67] font-medium px-0.5">
                            <span className="text-[#1E5FAF] font-bold">N</span>
                            <span>E</span>
                            <span className="text-[#E87722] font-bold">S</span>
                            <span>W</span>
                            <span className="text-[#1E5FAF] font-bold">N</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3D TERRAIN RELIEF (DEM EXAGGERATION MULTIPLIER) */}
                <div className="pt-2.5 border-t border-[#D6D0C2] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase text-[#8A847C] font-semibold tracking-wider">
                      Terrain Relief Multiplier
                    </span>
                    <span className="text-xs font-bold text-[#1C1B18] tabular-nums">
                      {terrainExaggeration.toFixed(2)}×
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {(() => {
                      const pct = Math.min(100, Math.max(0, (terrainExaggeration / 2.5) * 100));
                      return (
                        <input
                          type="range"
                          min="0"
                          max="2.5"
                          step="0.05"
                          value={terrainExaggeration}
                          onChange={(e) => onChangeTerrainExaggeration(parseFloat(e.target.value))}
                          style={{
                            background: `linear-gradient(to right, #1C1B18 0%, #1C1B18 ${pct}%, #D6D0C2 ${pct}%, #D6D0C2 100%)`,
                          }}
                          className="w-full tufte-slider cursor-pointer"
                          aria-label="3D terrain relief vertical exaggeration multiplier"
                        />
                      );
                    })()}

                    {/* Preset Quick Toggles */}
                    <div className="grid grid-cols-4 gap-1 pt-0.5">
                      {[
                        { label: 'Flat (0×)', val: 0.0 },
                        { label: '0.7×', val: 0.7 },
                        { label: '1.0×', val: 1.0 },
                        { label: 'Alpine (2×)', val: 2.0 },
                      ].map((preset) => {
                        const isActive = Math.abs(terrainExaggeration - preset.val) < 0.04;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => onChangeTerrainExaggeration(preset.val)}
                            className={`py-1 px-1 text-center rounded-[4px] border text-[10px] transition-all cursor-pointer ${
                              isActive
                                ? 'bg-[#EAE5D9] text-[#1C1B18] border-[#A8A299] shadow-2xs font-bold'
                                : 'bg-[#F7F4ED] text-[#5C5852] border-[#D6D0C2] hover:bg-[#EFECE4] hover:text-[#1C1B18] font-medium'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* THEMATIC MAP LAYERS */}
                <div className="pt-2.5 border-t border-[#D6D0C2] space-y-2.5">
                  {[
                    {
                      theme: 'Reference',
                      items: [
                        {
                          key: 'borders',
                          label: 'Borders & Places',
                          active: showCountryOutlines,
                          onClick: onToggleCountryOutlines,
                          icon: <Globe className="w-3.5 h-3.5 text-[#2C4C64] shrink-0" />,
                          title: 'Toggle international political borders, provinces, settlements, and major bodies of water with auto-contrast styling',
                        },
                        ...(onToggleHighways
                          ? [
                              {
                                key: 'highways',
                                label: 'Major Highways',
                                active: showHighways,
                                onClick: onToggleHighways,
                                icon: <Signpost className="w-3.5 h-3.5 text-[#5C5852] shrink-0" />,
                                title: 'Toggle major highways and route shields',
                              },
                            ]
                          : []),
                      ],
                    },
                    {
                      theme: 'Landmarks',
                      items: [
                        {
                          key: 'peaks',
                          label: 'Mountain Summits',
                          active: showPeaks,
                          onClick: onTogglePeaks,
                          icon: <Mountain className="w-3.5 h-3.5 text-[#B84A39] shrink-0" />,
                          title: 'Toggle prominent mountain summits and elevations on the 3D horizon',
                        },
                        ...(onToggleNationalParks
                          ? [
                              {
                                key: 'parks',
                                label: 'National Parks',
                                active: showNationalParks,
                                onClick: onToggleNationalParks,
                                icon: <TreePine className="w-3.5 h-3.5 text-[#15803D] shrink-0" />,
                                title: 'Toggle major national park labels worldwide',
                              },
                            ]
                          : []),
                        ...(onTogglePasses
                          ? [
                              {
                                key: 'passes',
                                label: 'Passes & Gaps',
                                active: showPasses,
                                onClick: onTogglePasses,
                                icon: <ArrowLeftRight className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />,
                                title: 'Toggle named mountain passes, cols, saddles, and gaps with elevations',
                              },
                            ]
                          : []),
                        ...(onToggleHuts
                          ? [
                              {
                                key: 'huts',
                                label: 'Alpine Huts',
                                active: showHuts,
                                onClick: onToggleHuts,
                                icon: <Home className="w-3.5 h-3.5 text-[#2B5B84] shrink-0" />,
                                title: 'Toggle major alpine huts & mountain refuges worldwide (Alps, Norway, Sweden, NH, CO, Canada, Japan, NZ)',
                              },
                            ]
                          : []),
                        ...(onToggleHeritage
                          ? [
                              {
                                key: 'heritage',
                                label: 'World Heritage Sites',
                                active: showHeritage,
                                onClick: onToggleHeritage,
                                icon: <Landmark className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />,
                                title: 'Toggle UNESCO World Heritage Sites worldwide (Cultural, Natural & Mixed)',
                              },
                            ]
                          : []),
                        ...(onToggleLookouts
                          ? [
                              {
                                key: 'lookouts',
                                label: 'Fire Lookouts',
                                active: showLookouts,
                                onClick: onToggleLookouts,
                                icon: <Flame className="w-3.5 h-3.5 text-[#D96B27] shrink-0" />,
                                title: 'Toggle historic and standing fire lookouts and watchtowers across North America',
                              },
                            ]
                          : []),
                      ],
                    },
                    {
                      theme: 'Routes',
                      items: [
                        ...(onToggleTouring
                          ? [
                              {
                                key: 'touring',
                                label: 'Ski Touring Routes',
                                active: showTouring,
                                onClick: onToggleTouring,
                                icon: <Route className="w-3.5 h-3.5 text-[#D97706] shrink-0" />,
                                title: 'Toggle mapped backcountry ski touring routes and skin tracks worldwide',
                              },
                            ]
                          : []),
                        ...(onToggleLongTrails
                          ? [
                              {
                                key: 'longTrails',
                                label: 'Long-Distance Trails',
                                active: showLongTrails,
                                onClick: onToggleLongTrails,
                                icon: <Compass className="w-3.5 h-3.5 text-[#9A5B13] shrink-0" />,
                                title: 'Toggle flagship national, alpine & pilgrimage trails (PCT, CDT, AT, ADT, Colorado Trail, Pennine Way, Rennsteig, E5, GR10, Camino Francés, Milford Track, Te Araroa, Annapurna & more)',
                              },
                            ]
                          : []),
                      ],
                    },
                  ].map((group) => (
                    <div key={group.theme} className="space-y-1">
                      <span className="text-[9.5px] uppercase text-[#8A847C] font-semibold tracking-wider block">
                        {group.theme}
                      </span>
                      <div className="space-y-1">
                        {group.items.map((layer) => (
                          <button
                            key={layer.key}
                            type="button"
                            onClick={layer.onClick}
                            title={layer.title}
                            className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md border text-xs transition-all cursor-pointer ${
                              layer.active
                                ? 'bg-[#EAE5D9] text-[#1C1B18] border-[#A8A299] shadow-2xs font-bold'
                                : 'bg-[#F7F4ED] text-[#736E67] border-[#D6D0C2] hover:bg-[#EFECE4] hover:text-[#1C1B18] font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              {layer.icon}
                              <span>{layer.label}</span>
                            </span>
                            <span
                              className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${
                                layer.active
                                  ? 'bg-[#FAF8F3] text-[#1C1B18] border-[#A8A299]'
                                  : 'bg-transparent text-[#8A847C] border-transparent'
                              }`}
                            >
                              {layer.active ? 'On' : 'Off'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
