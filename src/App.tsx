/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Search, Sliders, Layers, X, ArrowLeft } from 'lucide-react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(workerUrl);

import {
  TopNavBar,
} from './components/header/TopNavBar';
import { FilterPanel } from './components/header/FilterModal';
import { LeftDock } from './components/sidebar/LeftDock';
import { DirectoryList } from './components/sidebar/DirectoryList';
import { MobileSheet } from './components/sidebar/MobileSheet';
import { MountainProfile } from './components/profile/MountainProfile';
import { NavigationControls } from './components/map/NavigationControls';
import { RegionalLocator } from './components/map/RegionalLocator';
import { BasemapMenu } from './components/map/BasemapMenu';
import { CartographicLegend } from './components/map/CartographicLegend';
import { CompassGimbal } from './components/map/CompassGimbal';
import { AttributionBadge } from './components/map/AttributionBadge';
import { TrailProfileCard } from './components/map/TrailProfileCard';
import { analyzeTrailFeature, aggregateConnectedTrailFeatures } from './utils/trailAnalysis';
import { classifySkiAreaTopology, type AtlasCategory } from './utils/pisteTopologyGraph';
import { createMapStyle, OSM_VECTOR_LAYER_IDS } from './utils/mapStyles';
import { registerTerrainAnalysisProtocols } from './utils/terrainAnalysis';
import type {
  PassNetwork,
  SkiActivityCategory,
  EarthProjectionMode,
  BasemapMode,
  TerrainOverlayMode,
  SortBy,
  SortOrder,
  DirectoryScope,
  PanelView,
  MobileSheetState,
  DailyForecast,
  ResortWeatherData,
  SkiResort,
  Resort,
  PisteFeature,
  TrailInspectionData,
  MajorPeak,
  FireLookout,
} from './types';
export type {
  PassNetwork,
  SkiActivityCategory,
  EarthProjectionMode,
  BasemapMode,
  SortBy,
  SortOrder,
  DirectoryScope,
  PanelView,
  MobileSheetState,
  DailyForecast,
  ResortWeatherData,
  SkiResort,
  Resort,
  PisteFeature,
  TrailInspectionData,
};
import { formatSnow, formatVert, formatAcres, formatDistance, formatCoords } from './utils/formatters';
import {
  safeFlyTo,
  safeEaseTo,
  isProgrammaticFlightActive,
  setIsProgrammaticFlightActive,
  cameraStateMachine,
  computeGlobeFitZoom,
  clampPitch,
  normalizeBearing,
  jumpToPreservingFrozenElevation,
  getMinZoomAtLatitude,
  DEFAULT_NORTH_AMERICA_CENTER,
  useKeyboardFlight,
} from './camera';
import { extractPointCoordinates, haversineDistanceKm } from './utils/geometry';
import {
  PASS_COLORS,
  PASS_DISPLAY_NAMES,
  PASS_SHORT_LABELS,
  classifySkiFeature,
  getEquivalentResortSize,
  getPassNetworksForSkiArea,
  getResortStats,
  getResortWebsite,
  getCategoryBadge,
} from './utils/classification';
import {
  buildInitialResorts,
  fetchGlobalSkiAreas,
  mergeResortsWithWeather,
  filterResortCatalog,
  filterResortsInBounds,
  syncDynamicMapSources,
  updateSelectedResortPin,
} from './services/resorts';
import {
  getNeutralWeather,
  getInitialWeather,
  fetchLiveWeather,
  fetchLiveWeatherBatch,
  isWeatherCircuitTripped,
} from './services/weather';

export {
  formatSnow,
  formatVert,
  formatAcres,
  formatDistance,
  formatCoords,
  safeFlyTo,
  safeEaseTo,
  extractPointCoordinates,
  haversineDistanceKm,
  PASS_COLORS,
  PASS_DISPLAY_NAMES,
  PASS_SHORT_LABELS,
  classifySkiFeature,
  getPassNetworksForSkiArea,
  getResortStats,
  getResortWebsite,
  getCategoryBadge,
};

/* =========================================================================
   APP COMPONENT
   ========================================================================= */

import { getStaticDataUrl } from './utils/url';
export { getStaticDataUrl };
import {
  SOURCE_IDS,
  registerAllVectorLayers,
  syncGeoReferenceTheme,
  syncNationalParksLayers,
  syncHighwaysLayers,
  syncPassesLayers,
  syncLongTrailsLayers,
  syncPeakLayers,
  syncAlpineHutsLayers,
  syncWorldHeritageLayers,
  syncLookoutLayers,
  syncTrailFilterAndVisibility,
  syncResortPointFilters,
} from './layers';

const isPhoneViewport = (): boolean =>
  typeof window !== 'undefined' && (window.innerWidth < 768 || window.innerHeight < 500);

export default function App() {
  const [resorts, setResorts] = useState<SkiResort[]>(buildInitialResorts);

  const [selectedResortId, setSelectedResortId] = useState<string | null>(null);
  const [panelView, setPanelView] = useState<'directory' | 'profile'>('directory');
  const [mobileSheetState, setMobileSheetState] = useState<'peek' | 'half' | 'full'>('peek');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileFilterPopoverOpen, setMobileFilterPopoverOpen] = useState(false);
  const mobileFilterPopoverRef = useRef<HTMLDivElement | null>(null);
  const mobileFilterBtnRef = useRef<HTMLButtonElement | null>(null);
  const [userLocation, setUserLocation] = useState<{ lng: number; lat: number; accuracy: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isMobile, setIsMobile] = useState(isPhoneViewport);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(isPhoneViewport());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Close mobile filter popover when tapping outside
  useEffect(() => {
    if (!mobileFilterPopoverOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        mobileFilterPopoverRef.current &&
        !mobileFilterPopoverRef.current.contains(target) &&
        mobileFilterBtnRef.current &&
        !mobileFilterBtnRef.current.contains(target)
      ) {
        setMobileFilterPopoverOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [mobileFilterPopoverOpen]);

  // Ensure filter popover closes if the bottom sheet is opened to full
  useEffect(() => {
    if (mobileSheetState === 'full') {
      setMobileFilterPopoverOpen(false);
    }
  }, [mobileSheetState]);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileHeaderRef = useRef<HTMLElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  const [earthProjection, setEarthProjection] = useState<EarthProjectionMode>('globe');
  const [basemapMode, setBasemapMode] = useState<BasemapMode>('satellite');
  const [terrainOverlay, setTerrainOverlay] = useState<TerrainOverlayMode>('none');
  const [terrainOverlayOpacity, setTerrainOverlayOpacity] = useState<number>(0.65);
  const [unitsMetric, setUnitsMetric] = useState(false);
  const unitsMetricRef = useRef(unitsMetric);
  unitsMetricRef.current = unitsMetric;
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const doc = document as any;
      const isNative = !!(
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      );
      setIsFullscreen(isNative);
      setTimeout(() => {
        if (mapRef.current) mapRef.current.resize();
      }, 100);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = () => {
    // Suppress native HTML5 requestFullscreen on all iOS/iPadOS devices:
    // Calling requestFullscreen/webkitRequestFullscreen on iOS triggers Apple's modal overlay,
    // which shows an enormous floating 'X' close button and automatically aborts fullscreen
    // the instant the user drags or pans the 3D map.
    const isIOSDevice =
      typeof navigator !== 'undefined' &&
      (/iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

    if (isIOSDevice) {
      // On iOS/iPadOS, simply toggle the clean full-viewport edge-to-edge UI state without native modal overlay
      setIsFullscreen((prev) => !prev);
      setTimeout(() => {
        if (mapRef.current) mapRef.current.resize();
      }, 150);
      return;
    }

    const doc = document as any;
    const docEl = document.documentElement as any;

    const isNativeFull = !!(
      doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement
    );

    if (isFullscreen || isNativeFull) {
      if (isNativeFull) {
        if (doc.exitFullscreen) {
          doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        } else if (doc.webkitCancelFullScreen) {
          doc.webkitCancelFullScreen();
        } else if (doc.mozCancelFullScreen) {
          doc.mozCancelFullScreen();
        } else if (doc.msExitFullscreen) {
          doc.msExitFullscreen();
        }
      }
      setIsFullscreen(false);
      setTimeout(() => {
        if (mapRef.current) mapRef.current.resize();
      }, 100);
    } else {
      const enterNative = () => {
        if (docEl.requestFullscreen) {
          return docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          docEl.webkitRequestFullscreen();
          return Promise.resolve();
        } else if (docEl.webkitRequestFullScreen) {
          docEl.webkitRequestFullScreen();
          return Promise.resolve();
        } else if (docEl.mozRequestFullScreen) {
          docEl.mozRequestFullScreen();
          return Promise.resolve();
        } else if (docEl.msRequestFullscreen) {
          docEl.msRequestFullscreen();
          return Promise.resolve();
        }
        return Promise.reject(new Error('Fullscreen API not supported'));
      };

      enterNative()
        .then(() => {
          setIsFullscreen(true);
        })
        .catch(() => {
          setIsFullscreen(true);
          try { window.scrollTo(0, 1); } catch (_) {}
        })
        .finally(() => {
          setTimeout(() => {
            if (mapRef.current) mapRef.current.resize();
          }, 150);
        });
    }
  };
  // Auto-collapse LeftDock on short landscape phones (<560px tall) and portrait tablets (<1024px wide)
  const [leftDockOpen, setLeftDockOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024 && window.innerHeight >= 560;
  });
  const leftDockOpenRef = useRef(leftDockOpen);
  useEffect(() => {
    leftDockOpenRef.current = leftDockOpen;
  }, [leftDockOpen]);

  useEffect(() => {
    const handleOrientationResize = () => {
      if (window.innerWidth < 1024 || window.innerHeight < 560) {
        setLeftDockOpen(false);
      }
    };
    window.addEventListener('resize', handleOrientationResize);
    return () => window.removeEventListener('resize', handleOrientationResize);
  }, []);
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const [mapLegendOpen, setMapLegendOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);

  // Basemap & Layer Overlays State
  const [show3DTerrain, setShow3DTerrain] = useState(true);
  const [terrainExaggeration, setTerrainExaggeration] = useState<number>(0.70);
  const [showHillshade, setShowHillshade] = useState(true);
  const [showPeaks, setShowPeaks] = useState<boolean>(true);
  const [showHuts, setShowHuts] = useState<boolean>(false);
  const [showHeritage, setShowHeritage] = useState<boolean>(false);
  const [showLookouts, setShowLookouts] = useState<boolean>(false);
  const [showCountryOutlines, setShowCountryOutlines] = useState<boolean>(true);
  const [showNationalParks, setShowNationalParks] = useState<boolean>(false);
  const [showHighways, setShowHighways] = useState<boolean>(false);
  const [showPasses, setShowPasses] = useState<boolean>(false);
  const [showLongTrails, setShowLongTrails] = useState<boolean>(false);
  const [attributionOpen, setAttributionOpen] = useState(false);

  const handleTerrainExaggerationChange = (val: number) => {
    const num = Number(val);
    setTerrainExaggeration(num);
    if (mapRef.current && mapLoaded && show3DTerrain) {
      try {
        if (num <= 0) {
          mapRef.current.setTerrain(null);
        } else {
          mapRef.current.setTerrain({ source: 'terrain-dem', exaggeration: num });
        }
      } catch (_) {}
    }
  };

  // Category Individual Toggles (Default: Downhill only)
  // Controls all associated points, clusters, trails, and infrastructure
  const [showDownhill, setShowDownhill] = useState(true);
  const [showNordic, setShowNordic] = useState(false);
  const [showHeliCat, setShowHeliCat] = useState(false);
  const [showTouring, setShowTouring] = useState(false);

  // Dedicated Imperial and Metric Filter Slider States
  // Defaults: 0 (show all resorts regardless of missing stats)
  const [minVerticalFt, setMinVerticalFt] = useState(0);
  const [minAreaAcres, setMinAreaAcres] = useState(0);
  const [minNordicMi, setMinNordicMi] = useState(0);

  const [minVerticalM, setMinVerticalM] = useState(0);
  const [minAreaHa, setMinAreaHa] = useState(0);
  const [minNordicKm, setMinNordicKm] = useState(0);

  // Unified Effective Filtering Thresholds (derived from active unit system)
  const effectiveMinVerticalFt = useMemo(() => {
    if (unitsMetric) {
      return minVerticalM > 0 ? Math.round(minVerticalM * 3.28084) : 0;
    }
    return minVerticalFt;
  }, [unitsMetric, minVerticalM, minVerticalFt]);

  const effectiveMinAcreage = useMemo(() => {
    if (unitsMetric) {
      return minAreaHa > 0 ? Math.round(minAreaHa * 2.47105) : 0;
    }
    return minAreaAcres;
  }, [unitsMetric, minAreaHa, minAreaAcres]);

  const effectiveMinNordicKm = useMemo(() => {
    if (!unitsMetric) {
      return minNordicMi > 0 ? Math.round(minNordicMi * 1.60934) : 0;
    }
    return minNordicKm;
  }, [unitsMetric, minNordicMi, minNordicKm]);

  // Navigation Instrument (Compass/Gyro HUD)
  const [mapBearing, setMapBearing] = useState(0);
  const [mapPitch, setMapPitch] = useState(0);
  // Derived 3D perspective state based on camera tilt angle (> 3° is oblique 3D perspective)
  const is3D = mapPitch > 3;
  const [mapScale, setMapScale] = useState({ distStr: '500 km', barWidth: 80 });
  const [cameraAltitudeMeters, setCameraAltitudeMeters] = useState<number | null>(null);
  const isDraggingCompassRef = useRef(false);
  const didDragCompassRef = useRef(false);
  const [isCompassDragging, setIsCompassDragging] = useState(false);
  const isDraggingTiltRef = useRef(false);
  const didDragTiltRef = useRef(false);
  const [isTiltDragging, setIsTiltDragging] = useState(false);

  // Mountain Directory Scope & Sorting
  const [directoryScope, setDirectoryScope] = useState<'in_frame' | 'all'>('all');
  const [sortBy, setSortBy] = useState<'vert' | 'acres' | 'name' | 'snow'>('snow');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Pass Network filters
  const [selectedPasses, setSelectedPasses] = useState<PassNetwork[]>([
    'Ikon',
    'Epic',
    'Indy',
    'Mountain Collective',
    'Independent',
  ]);

  // Viewport bounds for In Viewport listing
  const [viewportBounds, setViewportBounds] = useState<[number, number, number, number] | null>(null);

  // Collapsible Cartographic Regional Locator Inset Map (starts collapsed by default)
  const [locatorOpen, setLocatorOpen] = useState<boolean>(false);
  const [locatorZoomPreset, setLocatorZoomPreset] = useState<'regional' | 'continental' | 'global'>('regional');
  const locatorMenuRef = useRef<HTMLDivElement | null>(null);
  const locatorContainerRef = useRef<HTMLDivElement | null>(null);
  const locatorMapRef = useRef<maplibregl.Map | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_NORTH_AMERICA_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(2.2);

  // Global Points Ref & Features
  const [showGlobalPoints, setShowGlobalPoints] = useState(true);
  const [categoryCounts, setCategoryCounts] = useState({ downhill: 0, nordic: 0, heli_cat: 0, touring: 0 });
  const allGlobalFeaturesRef = useRef<any[]>([]);
  const globalFeaturesRef = useRef<any[]>([]);
  const touringManifestRef = useRef<Set<string> | null>(null);
  const loadedTouringCellsRef = useRef<Set<string>>(new Set());
  const inFlightTouringCellsRef = useRef<Set<string>>(new Set());

  // Localhost SQLite Trails Cache & Refs
  const liveFeaturesMapRef = useRef<Map<string, any>>(new Map());
  const activeOverpassAbortRef = useRef<AbortController | null>(null);
  const lastFetchedBboxKeyRef = useRef<string>('');
  const handleDeselectResortRef = useRef<() => void>(() => {});
  const lookoutPopupRef = useRef<maplibregl.Popup | null>(null);

  // Clicked Trail / Slope Inspection State
  const [selectedTrail, setSelectedTrail] = useState<TrailInspectionData | null>(null);
  const [selectedTrailScreenPos, setSelectedTrailScreenPos] = useState<{ x: number; y: number } | null>(null);
  const selectedTrailRef = useRef<TrailInspectionData | null>(null);
  selectedTrailRef.current = selectedTrail;

  const handleDeselectTrail = useCallback(() => {
    setSelectedTrail(null);
    setSelectedTrailScreenPos(null);
    if (mapRef.current) {
      const src = mapRef.current.getSource('selected-trail-source') as GeoJSONSource;
      if (src) {
        src.setData({
          type: 'FeatureCollection',
          features: [],
        });
      }
    }
  }, []);
  const handleDeselectTrailRef = useRef<() => void>(handleDeselectTrail);
  handleDeselectTrailRef.current = handleDeselectTrail;

  const handleSelectTrail = useCallback(
    (feature: any, clickedLngLat: [number, number], screenPoint: { x: number; y: number }) => {
      if (!mapRef.current) return;
      const aggregated = aggregateConnectedTrailFeatures(
        feature,
        liveFeaturesMapRef.current.values(),
        clickedLngLat
      );
      const analysis = analyzeTrailFeature(aggregated, mapRef.current, clickedLngLat);
      setSelectedTrail(analysis);
      setSelectedTrailScreenPos(screenPoint);

      const src = mapRef.current.getSource('selected-trail-source') as GeoJSONSource;
      if (src) {
        src.setData({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: aggregated.geometry,
              properties: aggregated.properties || {},
            },
          ],
        });
      }
    },
    []
  );
  const handleSelectTrailRef = useRef<
    (feature: any, clickedLngLat: [number, number], screenPoint: { x: number; y: number }) => void
  >(handleSelectTrail);
  handleSelectTrailRef.current = handleSelectTrail;

  useEffect(() => {
    if (
      !showTouring &&
      selectedTrail &&
      (selectedTrail.feature?.properties?.atlas_category === 'touring' ||
        selectedTrail.feature?.properties?.['piste:type'] === 'skitour' ||
        selectedTrail.feature?.properties?.is_touring)
    ) {
      handleDeselectTrail();
    }
  }, [showTouring, selectedTrail, handleDeselectTrail]);

  // Android Back button / gesture support: close open mobile overlays instead of leaving the page
  const hasOverlayHistoryRef = useRef(false);
  const hasMobileOverlayOpen =
    isMobile && (mobileSheetState === 'full' || mapMenuOpen || locatorOpen);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hasMobileOverlayOpen && !hasOverlayHistoryRef.current) {
      try {
        window.history.pushState({ snowGlobeOverlay: true }, '');
        hasOverlayHistoryRef.current = true;
      } catch (_) {}
    } else if (!hasMobileOverlayOpen && hasOverlayHistoryRef.current) {
      hasOverlayHistoryRef.current = false;
      if (window.history.state?.snowGlobeOverlay) {
        try {
          window.history.back();
        } catch (_) {}
      }
    }
  }, [hasMobileOverlayOpen]);

  useEffect(() => {
    const onPopState = () => {
      if (!hasOverlayHistoryRef.current) return;
      hasOverlayHistoryRef.current = false;
      if (mapMenuOpen) {
        setMapMenuOpen(false);
      } else if (locatorOpen) {
        setLocatorOpen(false);
      } else if (mobileSheetState === 'full') {
        setMobileSheetState('peek');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [mapMenuOpen, locatorOpen, mobileSheetState]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedPasses.length < 5) count++;
    if (unitsMetric) {
      if (minVerticalM !== 0) count++;
      if (minAreaHa !== 0) count++;
      if (minNordicKm !== 0) count++;
    } else {
      if (minVerticalFt !== 0) count++;
      if (minAreaAcres !== 0) count++;
      if (minNordicMi !== 0) count++;
    }
    if (!showDownhill || showNordic || showHeliCat) count++;
    return count;
  }, [selectedPasses, unitsMetric, minVerticalFt, minVerticalM, minAreaAcres, minAreaHa, minNordicMi, minNordicKm, showDownhill, showNordic, showHeliCat]);

  // Dynamic Category Counts Matching Sliders & Pass Network Filters
  const categoryFilterCounts = useMemo(() => {
    let downhill = 0;
    let nordic = 0;
    let heli_cat = 0;
    let touring = 0;
    for (const r of resorts) {
      if (r.is_closed) continue;
      const passMatch = r.pass_networks ? r.pass_networks.some((p) => selectedPasses.includes(p)) : true;
      if (!passMatch) continue;
      const cat = r.category || 'downhill';
      if (cat === 'downhill') {
        const vert = r.vertical_drop_ft || 0;
        if (effectiveMinVerticalFt > 0 && vert < effectiveMinVerticalFt) continue;
        if (effectiveMinAcreage > 0 && getEquivalentResortSize(r) < effectiveMinAcreage) continue;
        downhill++;
      } else if (cat === 'nordic') {
        if (effectiveMinNordicKm > 0 && ((r.trail_km || 0) < effectiveMinNordicKm)) continue;
        nordic++;
      } else if (cat === 'heli_cat') {
        heli_cat++;
      } else if (cat === 'touring') {
        touring++;
      }
    }
    return { downhill, nordic, heli_cat, touring };
  }, [resorts, effectiveMinVerticalFt, effectiveMinAcreage, effectiveMinNordicKm, selectedPasses]);

  const ALL_PASS_NETWORKS: PassNetwork[] = useMemo(
    () => ['Ikon', 'Epic', 'Indy', 'Mountain Collective', 'Independent'],
    []
  );

  const handleTogglePass = useCallback(
    (pass: PassNetwork) => {
      setSelectedPasses((prev) => {
        // Intuitive selection mechanic:
        // If all passes are currently active (default unrestricted state),
        // clicking a pass isolates/selects that specific pass.
        if (prev.length === ALL_PASS_NETWORKS.length) {
          return [pass];
        }

        // If the pass is already selected
        if (prev.includes(pass)) {
          const next = prev.filter((p) => p !== pass);
          // If deselecting leaves 0 passes, restore all passes (no dead empty filter)
          return next.length === 0 ? ALL_PASS_NETWORKS : next;
        }

        // If the pass is not selected, add it to the active selection
        const next = [...prev, pass];
        // If all are now selected, it naturally returns the full roster
        return next;
      });
    },
    [ALL_PASS_NETWORKS]
  );

  const handleResetFilters = () => {
    setSelectedPasses(ALL_PASS_NETWORKS);
    setMinVerticalFt(0);
    setMinVerticalM(0);
    setMinAreaAcres(0);
    setMinAreaHa(0);
    setMinNordicMi(0);
    setMinNordicKm(0);
    setShowDownhill(true);
    setShowNordic(false);
    setShowHeliCat(false);
    setShowTouring(false);
  };

  const handleOpenMobileSearch = () => {
    setPanelView('directory');
    setMobileFiltersOpen(false);
    setMobileFilterPopoverOpen(false);
    setMobileSheetState('full');
  };

  const handleOpenMobileFilters = () => {
    if (mobileSheetState === 'full') {
      setMobileFiltersOpen((prev) => !prev);
    } else {
      setMobileFilterPopoverOpen((prev) => !prev);
      setMapMenuOpen(false);
      setLocatorOpen(false);
    }
  };

  // Filtered Resorts across entire world dataset
  const filteredResorts = useMemo(() => {
    return filterResortCatalog(
      resorts,
      {
        showDownhill,
        showNordic,
        showHeliCat,
        showTouring,
        selectedPasses,
        effectiveMinVerticalFt,
        effectiveMinAcreage,
        effectiveMinNordicKm,
        searchQuery,
      },
      {
        sortBy,
        sortOrder,
      }
    );
  }, [resorts, selectedPasses, effectiveMinVerticalFt, effectiveMinAcreage, effectiveMinNordicKm, searchQuery, showDownhill, showNordic, showHeliCat, showTouring, sortBy, sortOrder]);

  // Resorts in current map viewport bounds
  const inViewResorts = useMemo(() => {
    return filterResortsInBounds(filteredResorts, viewportBounds);
  }, [filteredResorts, viewportBounds]);

  // Ski Areas Directory: In Frame vs All Matching Filters
  const displayedResorts = useMemo(() => {
    const source = directoryScope === 'in_frame' ? inViewResorts : filteredResorts;
    return source.slice(0, 200);
  }, [directoryScope, inViewResorts, filteredResorts]);

  const selectedResort = useMemo(() => {
    if (!selectedResortId) return null;
    return displayedResorts.find((r) => r.id === selectedResortId) || resorts.find((r) => r.id === selectedResortId) || null;
  }, [displayedResorts, resorts, selectedResortId]);

  /* =========================================================================
     MAJOR MOUNTAIN SUMMITS (PEAKFINDER HORIZON ENGINE & SEARCH FLIGHT)
     ========================================================================= */

  const [peaks, setPeaks] = useState<MajorPeak[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(getStaticDataUrl('data/major_peaks.geojson?v=20261108_dem_apex_reconciled'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.features) {
          const loaded: MajorPeak[] = data.features.map((f: any) => ({
            id: f.id || f.properties?.id,
            name: f.properties?.name || '',
            elevation_ft: f.properties?.elevation_ft || 0,
            elevation_m: f.properties?.elevation_m || 0,
            coordinates: f.geometry?.coordinates as [number, number],
            continent: f.properties?.continent,
            tier: f.properties?.tier,
          }));
          setPeaks(loaded);
        }
      })
      .catch((err) => {
        console.warn('Could not load major peaks for search:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const matchingPeaks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return peaks
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [peaks, searchQuery]);

  const handleSelectPeak = useCallback((peak: MajorPeak) => {
    if (!mapRef.current) return;
    setShowPeaks(true);
    handleDeselectTrail();
    setSelectedResortId(null);
    if (isPhoneViewport()) {
      setMobileSheetState('peek');
    }

    const isMob = isPhoneViewport();
    const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
    const bottomPad = 0;
    const topPad = isMob ? 0 : 60;

    safeFlyTo(mapRef.current, {
      center: peak.coordinates,
      zoom: 12.8,
      pitch: 56,
      bearing: -15,
      padding: { top: topPad, bottom: bottomPad, left: leftPad, right: 0 },
      duration: 2200,
      essential: true,
    });
  }, [leftDockOpen, handleDeselectTrail]);

  /* =========================================================================
     FIRE LOOKOUTS & WATCHTOWERS (SEARCH & CARTOGRAPHIC INSPECTION)
     ========================================================================= */

  const [lookouts, setLookouts] = useState<FireLookout[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(getStaticDataUrl('data/fire_lookouts.geojson?v=20261108_v4'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.features) {
          const loaded: FireLookout[] = data.features.map((f: any) => ({
            id: f.id || f.properties?.id,
            name: f.properties?.name || '',
            elevation_ft: f.properties?.elevation_ft || 0,
            elevation_m: f.properties?.elevation_m || 0,
            coordinates: f.geometry?.coordinates as [number, number],
            agency: f.properties?.agency,
            state: f.properties?.state,
            status: f.properties?.status,
            tier: f.properties?.tier,
          }));
          setLookouts(loaded);
        }
      })
      .catch((err) => {
        console.warn('Could not load fire lookouts for search:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const matchingLookouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return lookouts
      .filter((l) => l.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [lookouts, searchQuery]);

  const buildLookoutPopupHTML = useCallback((
    name: string,
    elevFt: number | null | undefined,
    rawAgency: string | undefined,
    state: string | undefined,
    rawStatus: string | undefined
  ) => {
    const elev = elevFt && elevFt > 0 ? formatVert(elevFt, unitsMetric) : '—';

    // Format agency cleanly, eliminating long scrape placeholders
    let displayAgency = (rawAgency || 'USFS').trim();
    if (displayAgency.includes('USFS / NPS / State') || displayAgency === 'NHLR') {
      displayAgency = 'Historic Registry (NHLR)';
    } else if (displayAgency.includes('State of NH')) {
      displayAgency = 'NH State Parks';
    } else if (displayAgency.includes('NYS DEC')) {
      displayAgency = 'NY DEC';
    }
    const stateSuffix = state ? ` · ${state.trim()}` : '';

    // Only render status badges for genuinely distinctive states (omit redundant "Standing" and unreliable/neon "Active Watchtower")
    const status = (rawStatus || '').trim().toLowerCase();
    let statusBadge = '';
    if (status === 'rental' || status === 'cabin rental' || status === 'recreation rental') {
      statusBadge = `
        <div style="margin-top: 4px; margin-bottom: 2px;">
          <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #9A3412; background: #FFEDD5; border: 1px solid #FED7AA; padding: 1.5px 6px; border-radius: 3px;">
            <span style="font-size: 8px;">⌂</span> Cabin Rental
          </span>
        </div>`;
    } else if (status.includes('ruin') || status.includes('foundation') || status.includes('remnant')) {
      statusBadge = `
        <div style="margin-top: 4px; margin-bottom: 2px;">
          <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #57534E; background: #F5F5F4; border: 1px solid #D6D3D1; padding: 1.5px 6px; border-radius: 3px;">
            Historic Ruins
          </span>
        </div>`;
    } else if (status === 'historic' || status === 'historical' || status === 'retired') {
      statusBadge = `
        <div style="margin-top: 4px; margin-bottom: 2px;">
          <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #78350F; background: #FEF3C7; border: 1px solid #FDE68A; padding: 1.5px 6px; border-radius: 3px;">
            Historic Site
          </span>
        </div>`;
    } else if (status === 'abandoned' || status === 'unstaffed') {
      statusBadge = `
        <div style="margin-top: 4px; margin-bottom: 2px;">
          <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #713F12; background: #FEF9C3; border: 1px solid #FEF08A; padding: 1.5px 6px; border-radius: 3px;">
            Abandoned Tower
          </span>
        </div>`;
    }

    return `
      <div style="font-family: system-ui, -apple-system, sans-serif; padding: 11px 14px 10px; min-width: 220px; max-width: 320px; background: #FAF8F3; color: #1C1B18; border-radius: 6px; position: relative; box-sizing: border-box;">
        <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #D96B27; margin-bottom: 4px; padding-right: 28px; display: flex; align-items: center; gap: 5px;">
          <span style="font-size: 12px; line-height: 1;">⌂</span>
          <span>Fire Lookout</span>
        </div>
        <div style="font-family: Georgia, serif; font-size: 14px; font-weight: 700; line-height: 1.25; color: #1C1B18; padding-right: 20px; margin-bottom: 4px; word-break: break-word;">
          ${name}
        </div>
        ${statusBadge}
        <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 11px; padding-top: 7px; margin-top: 6px; border-top: 1px solid #EAE5D9;">
          <span style="font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; color: #1C1B18; white-space: nowrap; flex-shrink: 0;">${elev}</span>
          <span style="font-size: 10.5px; color: #736E67; text-align: right; line-height: 1.35; white-space: normal; flex-grow: 1;">
            ${displayAgency}${stateSuffix}
          </span>
        </div>
      </div>
    `;
  }, [unitsMetric]);

  const buildLongTrailPopupHTML = useCallback((
    name: string,
    region: string | undefined,
    lengthMi: number | undefined,
    lengthKm: number | undefined,
    summary: string | undefined,
    isMetric: boolean
  ) => {
    const lengthLabel = isMetric
      ? (lengthKm ? `${lengthKm.toLocaleString()} km` : '—')
      : (lengthMi ? `${lengthMi.toLocaleString()} mi` : '—');
    const regionLabel = region || '';
    const summaryHTML = summary
      ? `<div style="font-size: 11.5px; color: #44403C; line-height: 1.45; margin-top: 6px; padding-top: 7px; border-top: 1px solid #EAE5D9;">${summary}</div>`
      : '';

    return `
      <div style="font-family: system-ui, -apple-system, sans-serif; padding: 11px 14px 10px; min-width: 230px; max-width: 320px; background: #FAF8F3; color: #1C1B18; border-radius: 6px; position: relative; box-sizing: border-box;">
        <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #9A5B13; margin-bottom: 4px; padding-right: 28px;">
          Long-Distance Trail
        </div>
        <div style="font-family: Georgia, serif; font-size: 14px; font-weight: 700; line-height: 1.25; color: #1C1B18; padding-right: 20px; margin-bottom: 4px; word-break: break-word;">
          ${name}
        </div>
        <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 11px; margin-top: 4px;">
          <span style="font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; color: #1C1B18; white-space: nowrap; flex-shrink: 0;">${lengthLabel}</span>
          <span style="font-size: 10.5px; color: #736E67; text-align: right; line-height: 1.35; white-space: normal; flex-grow: 1;">
            ${regionLabel}
          </span>
        </div>
        ${summaryHTML}
      </div>
    `;
  }, []);

  const buildAlpineHutPopupHTML = useCallback((
    name: string,
    elevFt: number | null | undefined,
    operator: string | undefined,
    country: string | undefined,
    website: string | undefined,
    wikipedia: string | undefined,
    isMetric: boolean
  ) => {
    const elev = elevFt && elevFt > 0 ? formatVert(elevFt, isMetric) : '—';
    const metaParts = [operator, country].filter(Boolean).join(' · ');
    const safeUrl = website && /^https?:\/\//i.test(website) ? website : '';
    const safeWiki = !safeUrl && wikipedia && /^https?:\/\//i.test(wikipedia) ? wikipedia : '';
    const linkHTML = safeUrl
      ? `<div style="margin-top: 6px;"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="font-size: 10.5px; font-weight: 600; color: #2B5B84; text-decoration: none;">Official Hut Site ↗</a></div>`
      : safeWiki
        ? `<div style="margin-top: 6px;"><a href="${safeWiki}" target="_blank" rel="noopener noreferrer" style="font-size: 10.5px; font-weight: 600; color: #5C5852; text-decoration: none;">Wikipedia ↗</a></div>`
        : '';

    return `
      <div style="font-family: system-ui, -apple-system, sans-serif; padding: 11px 14px 10px; min-width: 220px; max-width: 320px; background: #FAF8F3; color: #1C1B18; border-radius: 6px; position: relative; box-sizing: border-box;">
        <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #2B5B84; margin-bottom: 4px; padding-right: 28px;">
          Alpine Hut
        </div>
        <div style="font-family: Georgia, serif; font-size: 14px; font-weight: 700; line-height: 1.25; color: #1C1B18; padding-right: 20px; margin-bottom: 4px; word-break: break-word;">
          ${name}
        </div>
        <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: 11px; padding-top: 7px; margin-top: 6px; border-top: 1px solid #EAE5D9;">
          <span style="font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; color: #1C1B18; white-space: nowrap; flex-shrink: 0;">${elev}</span>
          <span style="font-size: 10.5px; color: #736E67; text-align: right; line-height: 1.35; white-space: normal; flex-grow: 1;">
            ${metaParts}
          </span>
        </div>
        ${linkHTML}
      </div>
    `;
  }, []);

  const buildWorldHeritagePopupHTML = useCallback((
    name: string,
    category: string | undefined,
    year: number | undefined,
    countries: string | undefined,
    summary: string | undefined,
    url: string | undefined,
    danger: boolean | undefined
  ) => {
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const cat = category === 'Natural' || category === 'Mixed' ? category : 'Cultural';
    const catColor = cat === 'Natural' ? '#15803D' : cat === 'Mixed' ? '#B45309' : '#7C3AED';
    const eyebrowParts = [`UNESCO ${cat} Heritage`];
    if (year) eyebrowParts.push(String(year));
    if (danger) eyebrowParts.push('In Danger');
    const safeUrl = url && /^https?:\/\//i.test(url) ? url : '';
    const safeCountries = countries ? esc(String(countries)) : '';
    const safeSummary = summary ? esc(String(summary)) : '';

    return `
      <div style="font-family: system-ui, -apple-system, sans-serif; padding: 11px 14px 10px; min-width: 230px; max-width: 330px; background: #FAF8F3; color: #1C1B18; border-radius: 6px; position: relative; box-sizing: border-box;">
        <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: ${catColor}; margin-bottom: 4px; padding-right: 28px;">
          ${eyebrowParts.join(' · ')}
        </div>
        <div style="font-family: Georgia, serif; font-size: 14px; font-weight: 700; line-height: 1.25; color: #1C1B18; padding-right: 20px; margin-bottom: 4px; word-break: break-word;">
          ${esc(name)}
        </div>
        ${safeCountries ? `<div style="font-size: 10.5px; font-weight: 600; color: #5C5852; margin-bottom: 6px;">${safeCountries}</div>` : ''}
        ${safeSummary ? `<div style="font-size: 11px; line-height: 1.45; color: #3F3B36; padding-top: 6px; border-top: 1px solid #EAE5D9;">${safeSummary}</div>` : ''}
        ${safeUrl ? `<div style="margin-top: 7px;"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="font-size: 10.5px; font-weight: 600; color: ${catColor}; text-decoration: none;">UNESCO World Heritage List ↗</a></div>` : ''}
      </div>
    `;
  }, []);

  const handleSelectLookout = useCallback((lookout: FireLookout) => {
    if (!mapRef.current) return;
    setShowLookouts(true);
    handleDeselectTrail();
    setSelectedResortId(null);
    if (isPhoneViewport()) {
      setMobileSheetState('peek');
    }

    const isMob = isPhoneViewport();
    const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
    const bottomPad = 0;
    const topPad = isMob ? 0 : 60;

    safeFlyTo(mapRef.current, {
      center: lookout.coordinates,
      zoom: 13.5,
      pitch: 58,
      bearing: -20,
      padding: { top: topPad, bottom: bottomPad, left: leftPad, right: 0 },
      duration: 2200,
      essential: true,
    });

    if (lookoutPopupRef.current) {
      lookoutPopupRef.current.remove();
      lookoutPopupRef.current = null;
    }

    let elevVal = lookout.elevation_ft;
    if (!elevVal || elevVal === 0) {
      try {
        const liveM = mapRef.current.queryTerrainElevation(lookout.coordinates);
        if (liveM !== null && liveM !== undefined && isFinite(liveM)) {
          elevVal = Math.round(liveM * 3.28084);
        }
      } catch (_) {}
    }
    const popup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: false,
      offset: [0, -12],
      maxWidth: '340px',
      className: 'lookout-editorial-popup',
    })
      .setLngLat(lookout.coordinates)
      .setHTML(buildLookoutPopupHTML(lookout.name, elevVal, lookout.agency, lookout.state, lookout.status))
      .addTo(mapRef.current);

    lookoutPopupRef.current = popup;
  }, [leftDockOpen, unitsMetric, handleDeselectTrail]);

  /* =========================================================================
     TRAILS STREAMING & STATIC PRE-BAKED ENGINE
     ========================================================================= */

  const loadedResortTrailsRef = useRef<Set<string>>(new Set());
  const inFlightResortTrailsRef = useRef<Set<string>>(new Set());
  const permanentTrailIdsRef = useRef<Set<string>>(new Set());
  const fetchedBboxKeysSetRef = useRef<Set<string>>(new Set());
  const hasLocalServerRef = useRef(true);

  const ingestTrailFeatures = useCallback((features: any[], isPermanent: boolean = false, resortCategory?: string) => {
    if (!features || !features.length || !mapRef.current) return;

    // 1. If any incoming piste lacks pre-baked `atlas_category` (e.g. local SQLite dev server),
    //    classify via the single canonical `classifySkiAreaTopology` engine (ARCHITECTURE.md §14.2).
    const unbakedPistes = features.filter(
      (f) => f.properties?.kind === 'piste' && !f.properties?.atlas_category
    );
    if (unbakedPistes.length > 0) {
      const availableLifts: any[] = [];
      for (const f of features) {
        if (f.properties?.kind === 'lift' || f.properties?.aerialway) availableLifts.push(f);
      }
      for (const existing of liveFeaturesMapRef.current.values()) {
        if (existing.properties?.kind === 'lift' || existing.properties?.aerialway) {
          availableLifts.push(existing);
        }
      }
      classifySkiAreaTopology(unbakedPistes, availableLifts);
    }

    // 2. Second pass: ingest features with authoritative `atlas_category`
    for (const f of features) {
      const p = f.properties;
      if (resortCategory) {
        p.resort_category = resortCategory;
        if (resortCategory === 'nordic') {
          p['piste:type'] = 'nordic';
        }
      }
      if (p?.kind === 'lift') {
        if (p.status && p.status !== 'operating') continue;
        const n = (p.name || '').toLowerCase();
        if (
          n.includes('proposed') ||
          n.includes('planned') ||
          n.includes('abandoned') ||
          n.includes('disused') ||
          n.includes('in project')
        ) {
          continue;
        }
      } else if (p?.kind === 'piste') {
        if (p.atlas_category === 'ignore') continue;
        const category = (p.atlas_category || 'downhill') as AtlasCategory;

        // Preserve original OSM type if not already saved
        if (!p.osm_piste_type && p['piste:type']) {
          p.osm_piste_type = p['piste:type'];
        }

        // Backward compatibility
        if (category === 'touring' && (!p['piste:type'] || p['piste:type'] === 'backcountry' || p['piste:type'] === 'downhill')) {
          p['piste:type'] = 'skitour';
        } else if (category === 'downhill' && p['piste:type'] === 'skitour') {
          p['piste:type'] = 'downhill';
        }
      }
      const fid = String(p?.id ?? f.id ?? '');
      if (p && fid && !p.id) {
        p.id = fid;
      }
      if ('id' in f) {
        delete f.id;
      }
      // Never let transient viewport bbox queries overwrite curated permanent resort trails
      if (!isPermanent && permanentTrailIdsRef.current.has(fid)) {
        continue;
      }
      liveFeaturesMapRef.current.set(fid, f);
      if (isPermanent) {
        permanentTrailIdsRef.current.add(fid);
      }
    }

    // Limit transient bbox features while strictly preserving all loaded resort trails
    if (liveFeaturesMapRef.current.size > 5000) {
      const keys = Array.from(liveFeaturesMapRef.current.keys());
      const toDelete: string[] = [];
      for (const k of keys) {
        if (!permanentTrailIdsRef.current.has(k)) {
          toDelete.push(k);
          if (liveFeaturesMapRef.current.size - toDelete.length <= 4000) break;
        }
      }
      toDelete.forEach((k) => liveFeaturesMapRef.current.delete(k));
    }

    const src = mapRef.current.getSource('live-pistes-vector') as GeoJSONSource;
    if (src) {
      src.setData({
        type: 'FeatureCollection',
        features: Array.from(liveFeaturesMapRef.current.values()),
      });
    }
  }, []);

  const fetchResortStaticTrails = useCallback(async (resortId: string, knownCategory?: string) => {
    if (loadedResortTrailsRef.current.has(resortId) || inFlightResortTrailsRef.current.has(resortId)) return;
    inFlightResortTrailsRef.current.add(resortId);
    try {
      let category = knownCategory;
      if (!category) {
        const gFeat = allGlobalFeaturesRef.current?.find((f) => f.properties?.id === resortId);
        if (gFeat) {
          category = gFeat.properties?.category;
        }
      }
      category = category || 'downhill';

      if (hasLocalServerRef.current) {
        try {
          // 1. Try local SQLite API first (instant query from trails.db)
          const apiRes = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/trails?resort=${resortId}`);
          if (apiRes.ok) {
            const data = await apiRes.json();
            if (data.features && data.features.length) {
              ingestTrailFeatures(data.features, true, category);
              loadedResortTrailsRef.current.add(resortId);
              return;
            }
          } else if (apiRes.status === 404) {
            hasLocalServerRef.current = false;
          }
        } catch (_) {
          hasLocalServerRef.current = false;
        }
      }
      try {
        // 2. Try static pre-exported file in public/data/trails/
        const res = await fetch(getStaticDataUrl(`data/trails/${resortId}.json`));
        if (res.ok) {
          const data = await res.json();
          if (data.features && data.features.length) {
            ingestTrailFeatures(data.features, true, category);
            loadedResortTrailsRef.current.add(resortId);
          }
        }
      } catch (_) {}
    } finally {
      inFlightResortTrailsRef.current.delete(resortId);
    }
  }, [ingestTrailFeatures]);

  const fetchOverpassBbox = useCallback(async (south: number, west: number, north: number, east: number) => {
    if (north - south > 0.35 || east - west > 0.45) return;
    const bboxKey = `${south.toFixed(2)},${west.toFixed(2)},${north.toFixed(2)},${east.toFixed(2)}`;
    if (fetchedBboxKeysSetRef.current.has(bboxKey)) return;

    if (activeOverpassAbortRef.current) {
      activeOverpassAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeOverpassAbortRef.current = controller;

    let apiSuccess = false;
    if (hasLocalServerRef.current) {
      try {
        const apiUrl = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/trails?bbox=${west},${south},${east},${north}`;
        const res = await fetch(apiUrl, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          if (data.features && data.features.length) {
            const rawPistes = data.features.filter((f: any) => f.properties?.kind === 'piste' && !f.properties?.atlas_category);
            if (rawPistes.length > 0) {
              const opLifts = data.features.filter((f: any) => f.properties?.kind === 'lift');
              classifySkiAreaTopology(rawPistes, opLifts);
            }
            const valid = data.features.filter((f: any) => f.properties?.kind !== 'piste' || f.properties?.atlas_category !== 'ignore');
            if (valid.length) {
              ingestTrailFeatures(valid);
              fetchedBboxKeysSetRef.current.add(bboxKey);
              apiSuccess = true;
            }
          }
        } else if (res.status === 404) {
          hasLocalServerRef.current = false;
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        hasLocalServerRef.current = false;
      }
    }

    // Static local loading: find ANY ski area in this bounding box area (±0.12° margin)
    if (!apiSuccess) {
      let matchedAny = false;

      // All unified ski areas worldwide (including merged flagships)
      if (allGlobalFeaturesRef.current && allGlobalFeaturesRef.current.length > 0) {
        for (const f of allGlobalFeaturesRef.current) {
          const pt = f.geometry?.coordinates;
          if (pt && pt[1] >= south - 0.12 && pt[1] <= north + 0.12 && pt[0] >= west - 0.12 && pt[0] <= east + 0.12) {
            if (f.properties?.id) {
              const cat = f.properties?.category || 'downhill';
              const hasNordic = (f.properties?.nordic_km || 0) >= 15;
              if (cat === 'nordic' && !showNordic) continue;
              if (cat === 'downhill' && !showDownhill && !(showNordic && hasNordic)) continue;
              if (cat === 'heli_cat' && !showHeliCat) continue;
              if (cat === 'touring' && !showTouring) continue;
              fetchResortStaticTrails(f.properties.id, cat);
              matchedAny = true;
            }
          }
        }
      }

      if (matchedAny) {
        if (allGlobalFeaturesRef.current && allGlobalFeaturesRef.current.length > 0) {
          fetchedBboxKeysSetRef.current.add(bboxKey);
        }
        return;
      }

      // 3. Fallback for wild backcountry terrain outside any known ski area
      try {
        const q = `[out:json][timeout:20];(way["piste:type"](${south},${west},${north},${east});relation["piste:type"](${south},${west},${north},${east});relation["route"="piste"](${south},${west},${north},${east});relation["route"="ski"](${south},${west},${north},${east});way["aerialway"](${south},${west},${north},${east}););out body;>;out skel qt;`;
        const overpassRes = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(q)}`,
          signal: controller.signal,
        });
        if (overpassRes.ok) {
          const opData = await overpassRes.json();
          if (opData.elements && opData.elements.length) {
            // Build node coordinate map
            const nodeMap = new Map<number, { lat: number; lon: number }>();
            for (const el of opData.elements) {
              if (el.type === 'node') {
                nodeMap.set(el.id, { lat: el.lat, lon: el.lon });
              }
            }

            // Propagate parent relation tags to member ways (route=piste, route=ski, piste:type)
            const wayTagOverrides = new Map<number, Record<string, string>>();
            for (const el of opData.elements) {
              if (
                el.type === 'relation' &&
                (el.tags?.route === 'piste' || el.tags?.route === 'ski' || el.tags?.['piste:type'])
              ) {
                if (!el.members) continue;
                const relTags = el.tags || {};
                for (const member of el.members) {
                  if (member.type !== 'way') continue;
                  const existing = wayTagOverrides.get(member.ref) || {};
                  for (const key of [
                    'name',
                    'name:en',
                    'piste:name',
                    'piste:name:en',
                    'piste:type',
                    'piste:grooming',
                    'piste:difficulty',
                    'patrolled',
                  ]) {
                    if (!existing[key] && relTags[key]) {
                      existing[key] = relTags[key];
                    }
                  }
                  wayTagOverrides.set(member.ref, existing);
                }
              }
            }

            const feats: any[] = [];
            for (const el of opData.elements) {
              if (el.type !== 'way') continue;
              if (!el.nodes || el.nodes.length < 2) continue;

              const tags: Record<string, string> = { ...(el.tags || {}) };
              // Apply relation tag propagation
              const overrides = wayTagOverrides.get(el.id);
              if (overrides) {
                for (const [k, v] of Object.entries(overrides)) {
                  if (!tags[k]) tags[k] = v;
                }
              }

              const isAerialway = !!tags.aerialway;
              const isPiste = !!tags['piste:type'];

              if (!isAerialway && !isPiste) continue;

              // Resolve coordinates
              const coords: [number, number][] = [];
              for (const nid of el.nodes) {
                const nd = nodeMap.get(nid);
                if (nd) coords.push([nd.lon, nd.lat]);
              }
              if (coords.length < 2) continue;

              const isClosed =
                coords.length > 2 &&
                coords[0][0] === coords[coords.length - 1][0] &&
                coords[0][1] === coords[coords.length - 1][1];

              const feat: any = {
                type: 'Feature',
                geometry:
                  isClosed && isPiste
                    ? { type: 'Polygon', coordinates: [coords] }
                    : { type: 'LineString', coordinates: coords },
                properties: {
                  id: String(el.id),
                  name: tags['name:en'] || tags['piste:name:en'] || tags.name || tags['piste:name'] || '',
                  'name:en': tags['name:en'] || '',
                  kind: isAerialway ? 'lift' : 'piste',
                  'piste:type': tags['piste:type'] || (isAerialway ? undefined : 'downhill'),
                  'piste:difficulty': tags['piste:difficulty'] || 'intermediate',
                  'piste:grooming': tags['piste:grooming'] || '',
                  patrolled: tags.patrolled || '',
                  aerialway: tags.aerialway || undefined,
                  highway: tags.highway || undefined,
                },
              };
              feats.push(feat);
            }

            if (feats.length) {
              const opLifts = feats.filter(f => f.properties?.kind === 'lift');
              const opPistes = feats.filter(f => f.properties?.kind === 'piste');
              classifySkiAreaTopology(opPistes, opLifts);
              const validFeats = feats.filter(
                f => f.properties?.kind !== 'piste' || f.properties?.atlas_category !== 'ignore'
              );
              if (validFeats.length) {
                ingestTrailFeatures(validFeats);
                fetchedBboxKeysSetRef.current.add(bboxKey);
              }
            }
          }
        }
      } catch (_) {}
    }
  }, [fetchResortStaticTrails, ingestTrailFeatures, showDownhill, showNordic, showHeliCat, showTouring]);

  const fetchOverpassBboxRef = useRef(fetchOverpassBbox);
  useEffect(() => {
    fetchOverpassBboxRef.current = fetchOverpassBbox;
  }, [fetchOverpassBbox]);

  /* =========================================================================
     BACKGROUND WEATHER PREFETCH — load 7-day snow for all resorts on mount
     Batched (5 concurrent) to avoid hammering the API.
     Protected by 24-hour cache TTL and 24-hour circuit breaker.
     ========================================================================= */

  const weatherPrefetchedRef = useRef(false);

  useEffect(() => {
    if (weatherPrefetchedRef.current) return;
    const allResorts = resorts.filter((r) => r.is_flagship);
    if (allResorts.length === 0) return;
    weatherPrefetchedRef.current = true;

    let cancelled = false;
    const BATCH = 40;

    async function prefetchAll() {
      // If the circuit breaker is active, skip all network queries immediately
      if (isWeatherCircuitTripped()) return;

      for (let i = 0; i < allResorts.length; i += BATCH) {
        if (cancelled) break;
        if (isWeatherCircuitTripped()) break; // Halt immediately if breaker trips mid-run

        const batch = allResorts.slice(i, i + BATCH);
        const weatherMap = await fetchLiveWeatherBatch(batch);
        if (cancelled) break;
        if (weatherMap.size > 0) {
          setResorts((prev) =>
            prev.map((r) => {
              const wx = weatherMap.get(r.id);
              return wx ? { ...r, weather: wx } : r;
            })
          );
        }
        // Small delay between batches to be polite to the API
        if (i + BATCH < allResorts.length) await new Promise((res) => setTimeout(res, 250));
      }
    }

    prefetchAll();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resorts]);

  // Secondary viewport/directory weather prefetch for non-curated resorts
  const fetchedWeatherIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (isWeatherCircuitTripped()) return;

    const pending = displayedResorts
      .slice(0, 20)
      .filter((r) => !r.weather?.is_live && !fetchedWeatherIdsRef.current.has(r.id));

    if (pending.length === 0) return;

    let cancelled = false;

    async function prefetchDisplayed() {
      if (cancelled || isWeatherCircuitTripped()) return;
      pending.forEach((r) => fetchedWeatherIdsRef.current.add(r.id));

      const weatherMap = await fetchLiveWeatherBatch(pending);
      if (cancelled || weatherMap.size === 0) return;

      setResorts((prev) =>
        prev.map((r) => {
          const wx = weatherMap.get(r.id);
          return wx ? { ...r, weather: wx } : r;
        })
      );
    }

    prefetchDisplayed();
    return () => { cancelled = true; };
  }, [displayedResorts]);

  /* =========================================================================
     MAP INITIALIZATION (MapLibre GL)
     ========================================================================= */

  useEffect(() => {
    if (!mapContainerRef.current) return;

    const initialIsMobile = isPhoneViewport();
    const initialLeftPad = initialIsMobile ? 0 : (leftDockOpen ? 404 : 20);
    const initialRightPad = 0;
    const initialTopPad = initialIsMobile
      ? Math.round(mobileHeaderRef.current?.getBoundingClientRect().height || 44)
      : 44;
    const initialBottomPad = initialIsMobile ? 56 : 0;

    const initialW = mapContainerRef.current.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1440);
    const initialH = mapContainerRef.current.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 900);
    const initialZoom = computeGlobeFitZoom(
      initialW,
      initialH,
      initialIsMobile,
      leftDockOpen,
      DEFAULT_NORTH_AMERICA_CENTER[1],
      0.84
    );

    registerTerrainAnalysisProtocols();

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      attributionControl: false,
      renderWorldCopies: false,
      style: createMapStyle(earthProjection, basemapMode, terrainOverlay, terrainOverlayOpacity, showCountryOutlines, showHillshade),
      center: DEFAULT_NORTH_AMERICA_CENTER, // North America alpine focus
      zoom: initialZoom,
      minZoom: 1.0,
      maxZoom: 18, // Cap zoom so imagery overzooms cleanly without hitting empty placeholder tiles
      pitch: 0,
      bearing: 0,
      maxPitch: 85,
      keyboard: false, // Handled exclusively by 60fps useKeyboardFlight engine
      dragRotate: true,
      boxZoom: false, // Prevents Shift-key from hijacking left-click panning into a box-zoom box
      maxTileCacheSize: initialIsMobile ? 96 : 120, // Balanced mobile tile cache (reduces unloaded tile flashes while staying VRAM-safe)
      zoomLevelsToOverscale: 6, // Overscale DEM tiles seamlessly past source maxzoom (z15 -> z21) so terrain mesh remains continuous
      centerClampedToGround: true, // Anchor focal center to 3D ground so zooming and terrain inspection operate smoothly at all altitudes
    });

    // Calibrate TileManager in-memory retention for smooth panning without memory exhaustion
    const calibrateTileCaches = () => {
      try {
        const tm = (map as any).style?.tileManagers;
        if (!tm) return;
        const cacheLimit = initialIsMobile ? 60 : 120;
        for (const id in tm) {
          if (id === 'live-pistes-vector' || id === 'selected-trail-source') continue;
          const manager = tm[id];
          manager._maxTileCacheSize = cacheLimit;
          manager._maxTileCacheZoomLevels = 5;
          manager._outOfViewCache?.setMaxSize(cacheLimit);
        }
      } catch (_) {}
    };

    map.on('style.load', calibrateTileCaches);
    map.on('styledata', calibrateTileCaches);

    // Disable boxZoom explicitly to prevent Shift-key conflicts
    try { map.boxZoom.disable(); } catch (_) {}

    // Apply viewport padding synchronously before first render so globe never slides on start
    map.setPadding({ left: initialLeftPad, right: initialRightPad, top: initialTopPad, bottom: initialBottomPad });

    // Keep MapLibre canvas synced with dynamic mobile browser chrome (e.g. Brave/Safari toolbars)
    // and iOS Standalone PWA orientation changes (where WebKit can leave scrollY != 0 or a stale
    // WebGL canvas height after landscape -> portrait rotation).
    let lastObservedW = initialW;
    let lastObservedH = initialH;
    let mapResizeObserver: ResizeObserver | null = null;
    const orientationTimers: number[] = [];

    const syncMapViewportAfterRotation = () => {
      try { window.scrollTo(0, 0); } catch (_) {}
      if (!mapContainerRef.current) return;
      const w = Math.round(mapContainerRef.current.clientWidth);
      const h = Math.round(mapContainerRef.current.clientHeight);
      if (w > 0 && h > 0) {
        lastObservedW = w;
        lastObservedH = h;
      }
      map.resize();
    };

    const handleViewportSettle = () => {
      syncMapViewportAfterRotation();
      orientationTimers.forEach((id) => window.clearTimeout(id));
      orientationTimers.length = 0;
      orientationTimers.push(
        window.setTimeout(syncMapViewportAfterRotation, 150),
        window.setTimeout(syncMapViewportAfterRotation, 450)
      );
    };

    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      mapResizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        if (w > 0 && h > 0 && (w !== lastObservedW || h !== lastObservedH)) {
          lastObservedW = w;
          lastObservedH = h;
          map.resize();
        }
      });
      mapResizeObserver.observe(mapContainerRef.current);
    }

    window.addEventListener('orientationchange', handleViewportSettle);
    window.addEventListener('pageshow', handleViewportSettle);
    window.visualViewport?.addEventListener('resize', handleViewportSettle);

    mapRef.current = map;
    if (typeof window !== 'undefined') {
      (window as any).__SNOWGLOBE_MAP__ = map;
    }
    (window as any)._skiMap = map;
    (window as any).__snowGlobeMap = map;

    // Enable native linear drag-to-rotate around center with ground clamping
    try {
      (map as any).setCenterClampedToGround?.(true);
      map.dragRotate.enable({ around: 'center', movement: 'linear' });
      // Tighten dragPan inertia on touchscreens so panning stops crisply without trailing "settle"
      if (initialIsMobile) {
        map.dragPan.enable({
          linearity: 0.1,
          maxSpeed: 400,
          deceleration: 8000,
        });
      }
    } catch (_) {}

    // Enable smooth scroll wheel zoom anchored around center (prevents cursor raycast terrain kick)
    try {
      map.scrollZoom.enable({ around: 'center' });
    } catch (_) {}

    // Use MapLibre's native two-finger touch handlers (pinch zoom, rotate, and two-finger vertical pitch)
    // coordinated inside HandlerManager so gestures never fight each other or stairstep.
    try {
      map.touchZoomRotate.enable();
      map.touchPitch.enable();
    } catch (_) {}

    // MapLibre GL JS fix: MapLibre's HandlerManager listens to 'mouseup' on document and dispatches 'mouseupWindow'.
    // However, assignEvents in mouse.ts only assigned handler.mouseup, omitting handler.mouseupWindow.
    // When the mouse was released outside the map canvas (over the header, left drawer, or window edge),
    // mousePan was never notified, leaving _lastPoint orphaned and locking dragPan until page refresh.
    const bindWindowMouseUp = (handler: any) => {
      if (handler && typeof handler.dragEnd === 'function') {
        handler.mouseupWindow = handler.dragEnd;
      }
    };
    bindWindowMouseUp(map.dragPan?._mousePan);
    bindWindowMouseUp(map.dragRotate?._mouseRotate);
    bindWindowMouseUp(map.dragRotate?._mousePitch);
    bindWindowMouseUp((map.dragRotate as any)?._mouseRoll);

    // Failsafe Watchdog: Cleans up any orphaned drag state if mouseup was swallowed outside browser window
    const resetOrphanedDragHandlers = () => {
      const handlers = [
        map.dragPan?._mousePan,
        map.dragPan?._touchPan,
        map.dragRotate?._mouseRotate,
        map.dragRotate?._mousePitch,
      ];
      handlers.forEach((h: any) => {
        if (h && (h._lastPoint || h._active)) {
          try { h.reset(); } catch (_) {}
        }
      });
    };

    // Mac Trackpad Gestures (Twist to rotate, Pinch to zoom, Shift + Scroll to tilt)
    const container = map.getContainer();
    let gestureStartBearing = 0;
    let gestureStartZoom = 0;
    let isGestureActive = false;
    let gestureWatchdogTimeout: any = null;

    // Prevent iOS Safari page-level scaling while allowing MapLibre touchZoomRotate
    const onDocGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };
    document.addEventListener('gesturestart', onDocGesture, { passive: false });
    document.addEventListener('gesturechange', onDocGesture, { passive: false });

    // Detect actual iOS touch devices (iPhone, iPad) — NOT Mac laptops with trackpads.
    // iPads report navigator.platform === 'MacIntel' with maxTouchPoints > 1, same as Mac laptops.
    // We disambiguate by checking for real touch event support ('ontouchend' in document) which
    // is true on iOS but false on macOS, ensuring Mac trackpad twist-to-rotate still works.
    const isIosDevice = typeof navigator !== 'undefined' && (
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && 'ontouchend' in document)
    );

    const onGestureStart = (e: any) => {
      e.preventDefault();
      // On iOS devices, MapLibre's built-in touchZoomRotate handles touch pinch/rotate natively
      if (isIosDevice) return;
      gestureStartBearing = map.getBearing();
      gestureStartZoom = map.getZoom();
      isGestureActive = true;
      // Disable MapLibre's scrollZoom during Safari gesture events to prevent double-zoom:
      // Safari fires both gesturechange and wheel events for trackpad pinch, so both handlers
      // would independently adjust zoom if scrollZoom stays enabled.
      try { map.scrollZoom.disable(); } catch (_) {}
    };

    const onGestureChange = (e: any) => {
      e.preventDefault();
      if (!isGestureActive || isIosDevice) return;

      if (gestureWatchdogTimeout) clearTimeout(gestureWatchdogTimeout);
      gestureWatchdogTimeout = setTimeout(() => {
        if (isGestureActive) {
          isGestureActive = false;
          resetOrphanedDragHandlers();
          try { map.scrollZoom.enable({ around: 'center' }); } catch (_) {}
        }
      }, 400);

      const gestureJump: Record<string, any> = {};

      // 1. Twist to rotate heading (4° deadzone prevents unintentional bearing wobble during pinch-to-zoom)
      // Clockwise trackpad twist (positive e.rotation) rotates terrain clockwise by decreasing camera bearing
      const ROTATION_DEADZONE_DEG = 4.0;
      if (typeof e.rotation === 'number' && isFinite(e.rotation) && Math.abs(e.rotation) > ROTATION_DEADZONE_DEG) {
        const effectiveRot = e.rotation > 0 ? e.rotation - ROTATION_DEADZONE_DEG : e.rotation + ROTATION_DEADZONE_DEG;
        const nextBearing = normalizeBearing(gestureStartBearing - effectiveRot);
        gestureJump.bearing = nextBearing;
        setMapBearing(Math.round(nextBearing));
      }

      // 2. Continuous pinch to zoom
      if (typeof e.scale === 'number' && e.scale > 0 && isFinite(e.scale)) {
        const nextZoom = gestureStartZoom + Math.log2(e.scale);
        const minZoomNow = getMinZoomAtLatitude(map, map.getCenter().lat, 1.2);
        const clampedZoom = Math.max(minZoomNow, Math.min(20.5, nextZoom));
        gestureJump.zoom = clampedZoom;
        const curPitch = map.getPitch();
        const maxPitchForZoom = clampPitch(curPitch, clampedZoom);
        if (curPitch > maxPitchForZoom) {
          gestureJump.pitch = maxPitchForZoom;
          setMapPitch(Math.round(maxPitchForZoom));
        }
      }

      if (Object.keys(gestureJump).length > 0) {
        jumpToPreservingFrozenElevation(map, gestureJump);
      }
    };

    const onGestureEnd = (e: any) => {
      e.preventDefault();
      if (gestureWatchdogTimeout) clearTimeout(gestureWatchdogTimeout);
      isGestureActive = false;
      if (!isIosDevice) {
        setMapBearing(Math.round(map.getBearing()));
        resetOrphanedDragHandlers();
        // Re-enable scrollZoom after gesture completes (was disabled in onGestureStart)
        try { map.scrollZoom.enable({ around: 'center' }); } catch (_) {}
      }
    };

    // Trackpad & Mouse Wheel Controller (Pinch Zoom, Shift-Tilt, Option-Rotate)
    // Works across Brave, Chrome, Safari, and Firefox
    const onWheel = (e: WheelEvent) => {
      // 1. Pinch-to-Zoom (Brave & Chrome on Mac dispatch wheel with e.ctrlKey = true)
      if (e.ctrlKey) {
        // Prevent Chromium browser tab zoom, while letting MapLibre's scrollZoom handle smooth centered zoom
        e.preventDefault();
        return;
      }

      // 2. Shift + Two-Finger Scroll: Tilt 3D Camera Pitch directly
      if (e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const curPitch = map.getPitch();
        const pitchDelta = e.deltaY * 0.15;
        const newPitch = clampPitch(curPitch - pitchDelta, map.getZoom());
        jumpToPreservingFrozenElevation(map, { pitch: newPitch });
        setMapPitch(Math.round(newPitch));
        return;
      }

      // 3. Option (⌥) / Alt + Two-Finger Scroll: Rotate Camera Heading in Brave/Chrome
      if (e.altKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const curBearing = map.getBearing();
        const rotDelta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.25;
        const nextBearing = normalizeBearing(curBearing + rotDelta);
        jumpToPreservingFrozenElevation(map, { bearing: nextBearing });
        setMapBearing(Math.round(nextBearing));
        return;
      }
    };

    container.addEventListener('gesturestart', onGestureStart as any, { passive: false });
    container.addEventListener('gesturechange', onGestureChange as any, { passive: false });
    container.addEventListener('gestureend', onGestureEnd as any, { passive: false });
    container.addEventListener('wheel', onWheel, { passive: false, capture: true });

    const canvas = map.getCanvas();
    const canvasContainer = map.getCanvasContainer();

    // 1. Intercept mousedown at capture phase on canvasContainer:
    // If a new click begins (left, middle, right), ensure dragRotate is properly calibrated
    // and any orphaned drag is cleared.
    const onCanvasMouseDown = (e: MouseEvent) => {
      if (map.dragRotate && (map.dragRotate.around !== 'center' || map.dragRotate.movement !== 'linear')) {
        map.dragRotate.enable({ around: 'center', movement: 'linear' });
      }
      resetOrphanedDragHandlers();
    };

    canvasContainer.addEventListener('mousedown', onCanvasMouseDown, { capture: true });

    // 2. Window-level cleanup when mouse button is released outside canvas or window
    const onGlobalPointerUp = (e: PointerEvent | MouseEvent) => {
      const noButtons = e.buttons === 0 || (e.buttons === undefined && (e.button === 0 || e.button === 1 || e.button === 2));
      if (noButtons) {
        setTimeout(() => {
          resetOrphanedDragHandlers();
        }, 16);
      }
    };

    window.addEventListener('mouseup', onGlobalPointerUp, { capture: true });
    window.addEventListener('pointerup', onGlobalPointerUp, { capture: true });

    // 3. Window blur / visibility change: reset stuck drag state on Alt-Tab or switching windows
    const onWindowBlur = () => {
      resetOrphanedDragHandlers();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        resetOrphanedDragHandlers();
      }
    };
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // 4. Mouse re-enters window with no buttons pressed: heal orphaned drag
    const onWindowMouseEnter = (e: MouseEvent) => {
      if (e.buttons === 0) {
        resetOrphanedDragHandlers();
      }
    };
    window.addEventListener('mouseenter', onWindowMouseEnter);

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    canvas.addEventListener('contextmenu', onContextMenu);
    canvasContainer.addEventListener('contextmenu', onContextMenu);

    map.on('rotate', () => setMapBearing(Math.round(map.getBearing())));
    map.on('pitch', () => {
      setMapPitch(Math.round(map.getPitch()));
      map.setRenderWorldCopies(false);
    });

    const updateScale = () => {
      try {
        const center = map.getCenter();
        const zoom = map.getZoom();
        const latRad = (center.lat * Math.PI) / 180;
        const metersPerPixel = (156543.03392 * Math.cos(latRad)) / Math.pow(2, zoom);
        const targetPixels = 90;
        const targetMeters = metersPerPixel * targetPixels;
        if (targetMeters >= 1000) {
          const km = Math.round(targetMeters / 1000);
          setMapScale({ distStr: `${km} km`, barWidth: Math.round(km * 1000 / metersPerPixel) });
        } else {
          const m = Math.round(targetMeters / 10) * 10;
          setMapScale({ distStr: `${m} m`, barWidth: Math.round(m / metersPerPixel) });
        }
      } catch (_) {}
    };

    const updateBounds = () => {
      try {
        const b = map.getBounds();
        setViewportBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
        const c = map.getCenter();
        setMapCenter([c.lng, c.lat]);
        setMapZoom(map.getZoom());
      } catch (_) {}
    };

    const getCamAltitude = (): number | null => {
      try {
        const tr = (map as any)._camera?.transform;
        const alt = tr?.getCameraAltitude?.();
        if (alt !== null && alt !== undefined && isFinite(alt)) return alt;
        return map.getCenterElevation?.() || null;
      } catch (_) {
        return null;
      }
    };

    let lastMoveThrottleTime = 0;
    const handleMapMove = () => {
      const now = performance.now();
      if (now - lastMoveThrottleTime > 50) {
        lastMoveThrottleTime = now;
        updateBounds();
        setMapBearing(Math.round(map.getBearing()));
        setMapPitch(Math.round(map.getPitch()));
        const alt = getCamAltitude();
        if (alt !== null) setCameraAltitudeMeters(alt);
        if (selectedTrailRef.current) {
          try {
            const pt = map.project(selectedTrailRef.current.anchorLngLat);
            setSelectedTrailScreenPos({ x: pt.x, y: pt.y });
          } catch (_) {}
        }
      }
    };

    const handleMapMoveEnd = () => {
      // During active 60fps keyboard flight, jumpTo() emits moveend every frame;
      // defer heavy React state sync and Overpass bbox checks until flight stops.
      if (cameraStateMachine.getMode() === 'flight') return;
      updateBounds();
      updateScale();
      setMapBearing(Math.round(map.getBearing()));
      setMapPitch(Math.round(map.getPitch()));
      const alt = getCamAltitude();
      if (alt !== null) setCameraAltitudeMeters(alt);
      if (selectedTrailRef.current) {
        try {
          const pt = map.project(selectedTrailRef.current.anchorLngLat);
          setSelectedTrailScreenPos({ x: pt.x, y: pt.y });
        } catch (_) {}
      }
      const z = map.getZoom();
      if (z >= 9.2 && fetchOverpassBboxRef.current) {
        try {
          const center = map.getCenter();
          const b = map.getBounds();
          const rawHalfLng = Math.abs(b.getEast() - b.getWest()) / 2;
          const rawHalfLat = Math.abs(b.getNorth() - b.getSouth()) / 2;
          const halfLng = Math.min(0.12, rawHalfLng * 1.15);
          const halfLat = Math.min(0.10, rawHalfLat * 1.15);
          fetchOverpassBboxRef.current(
            center.lat - halfLat,
            center.lng - halfLng,
            center.lat + halfLat,
            center.lng + halfLng
          );
        } catch (_) {}
      }
    };

    map.on('move', handleMapMove);
    map.on('moveend', handleMapMoveEnd);

    let rttRevCounter = 0;
    let rttBumpRaf: number | null = null;
    const pendingRttSources = new Set<string>();

    map.on('load', () => {
      // Strictly enforce SINGLE planet - zero repeating earths in 2D or 3D
      map.setRenderWorldCopies(false);
      map.on('projectiontransition', () => map.setRenderWorldCopies(false));
      map.on('styledata', () => map.setRenderWorldCopies(false));
      map.on('style.load', () => map.setRenderWorldCopies(false));

      // Ensure canvas is 100% painted immediately on start
      map.resize();
      updateBounds();
      updateScale();
      const initialAlt = getCamAltitude();
      if (initialAlt !== null) setCameraAltitudeMeters(initialAlt);

      // Enable 3D Terrain mesh (calibrated mountain relief)
      try {
        if (show3DTerrain && Number(terrainExaggeration) > 0) {
          map.setTerrain({ source: 'terrain-dem', exaggeration: Number(terrainExaggeration) });
        } else {
          map.setTerrain(null);
        }
      } catch (e) {
        console.warn('SetTerrain error:', e);
      }

      // Calibrate unified Level-of-Detail (LOD) across all active raster sources
      // Applying identical LOD parameters ensures the draped basemap imagery and the 3D elevation mesh
      // decay towards the horizon at the exact same rate, eliminating tile-level mismatches.
      // A balanced horizon decay (6.0 maxZoomLevels, 2.5 maxMinRatio) prevents requesting heavy high-zoom
      // tiles in the far distance while keeping immediate mountain terrain crisp and performant.
      try {
        map.setSourceTileLodParams(6.0, 2.5);
      } catch (e) {
        console.warn('setSourceTileLodParams error:', e);
      }

      // Vector Layers Subsystem: Trails, Boundaries, Unified Resorts, Summits & Lookouts
      const curatedFeatures: any[] = [];

      registerAllVectorLayers(map, {
        showDownhill,
        showCountryOutlines,
        showNationalParks,
        showHighways,
        showPasses,
        showLongTrails,
        showPeaks,
        showHuts,
        showHeritage,
        showLookouts,
        unitsMetric,
        basemapMode,
        curatedFeatures,
        globalFeatures: allGlobalFeaturesRef.current,
      });

      // Work around MapLibre 6.14 OverscaledTileID.isChildOf RTT cache bug at z > 15:
      // bump source feature-state revision so TerrainTileManager invalidates stale drapes.
      map.on('sourcedata', (e: any) => {
        if (
          (e.sourceId === 'live-pistes-vector' || e.sourceId === 'selected-trail-source') &&
          e.tile &&
          e.tile.tileID?.isOverscaled?.() &&
          map.getTerrain()
        ) {
          pendingRttSources.add(e.sourceId);
          if (rttBumpRaf === null) {
            rttBumpRaf = requestAnimationFrame(() => {
              rttBumpRaf = null;
              rttRevCounter++;
              for (const sid of pendingRttSources) {
                try {
                  if (map.getSource(sid)) {
                    map.setFeatureState({ source: sid, id: 0 }, { _rttRev: rttRevCounter });
                  }
                } catch (_) {}
              }
              pendingRttSources.clear();
            });
          }
        }
      });

      // Click on curated resort
      const onResortClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const id = e.features[0].properties?.id;
        if (id) handleSelectResort(id);
      };

      const curatedResortLayers = [
        'resorts-outer-ring',
        'resorts-inner-dot',
        'resorts-labels',
        'resorts-heli-cat-ring',
        'resorts-heli-cat-dot',
        'resorts-heli-cat-labels',
        'selected-resort-pulse',
        'selected-resort-dot',
        'selected-resort-label',
      ];

      // Click on global ski area
      const onGlobalClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const p = e.features[0].properties;
        const coords = (e.features[0].geometry as any).coordinates;
        handleSelectGlobalResort(p, coords);
      };

      const globalResortLayers = [
        'global-unclustered-outer-ring',
        'global-unclustered-point',
        'global-unclustered-label',
      ];

      // Click on cluster to zoom in
      const onClusterClick = (feat: any) => {
        const clusterId = feat?.properties?.cluster_id;
        const source = map.getSource('global-ski-areas-source') as any;
        if (source && clusterId != null) {
          source.getClusterExpansionZoom(clusterId, (err: any, zoom: number) => {
            if (err || zoom == null) return;
            const geom = feat.geometry as any;
            safeEaseTo(map, {
              center: geom.coordinates,
              zoom: Math.min(zoom + 0.5, 14),
              duration: 600,
            });
          });
        }
      };

      // Click on mountain peak marker / label to pan and zoom
      const onPeakClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const coords = (e.features[0].geometry as any).coordinates as [number, number];
        if (!coords) return;
        const isMob = isPhoneViewport();
        const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
        const bottomPad = 0;
        const topPad = isMob ? 0 : 60;
        safeFlyTo(map, {
          center: coords,
          zoom: Math.max(map.getZoom(), 12.8),
          pitch: 56,
          bearing: -15,
          padding: { top: topPad, bottom: bottomPad, left: leftPad, right: 0 },
          duration: 1800,
          essential: true,
        });
      };

      const peakLayers = [
        'major-peaks-marker-tier1',
        'major-peaks-marker-tier2',
        'major-peaks-marker-tier3',
        'major-peaks-label',
      ];

      // Click on fire lookout marker / label to pan and zoom
      const onLookoutClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const feat = e.features[0];
        const coords = (feat.geometry as any).coordinates as [number, number];
        if (!coords) return;
        const isMob = isPhoneViewport();
        const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
        const bottomPad = 0;
        const topPad = isMob ? 0 : 60;
        safeFlyTo(map, {
          center: coords,
          zoom: Math.max(map.getZoom(), 13.5),
          pitch: 58,
          bearing: -20,
          padding: { top: topPad, bottom: bottomPad, left: leftPad, right: 0 },
          duration: 1800,
          essential: true,
        });

        if (lookoutPopupRef.current) {
          lookoutPopupRef.current.remove();
          lookoutPopupRef.current = null;
        }

        const p = feat.properties || {};
        const name = p.name || 'Fire Lookout';
        let elevVal = p.elevation_ft;
        if (!elevVal || elevVal === 0) {
          try {
            const liveM = map.queryTerrainElevation(coords);
            if (liveM !== null && liveM !== undefined && isFinite(liveM)) {
              elevVal = Math.round(liveM * 3.28084);
            }
          } catch (_) {}
        }
        const popup = new maplibregl.Popup({
          closeButton: true,
          closeOnClick: false,
          offset: [0, -12],
          maxWidth: '340px',
          className: 'lookout-editorial-popup',
        })
          .setLngLat(coords)
          .setHTML(buildLookoutPopupHTML(name, elevVal, p.agency, p.state, p.status))
          .addTo(map);

        lookoutPopupRef.current = popup;
      };

      const lookoutLayers = [
        'fire-lookouts-marker-tier1',
        'fire-lookouts-marker-tier2',
        'fire-lookouts-marker-tier3',
        'fire-lookouts-label',
      ];

      // Click on alpine hut marker / label to inspect elevation, club operator & official link
      const onHutClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const feat = e.features[0];
        const coords = (feat.geometry as any).coordinates as [number, number];
        if (!coords) return;

        if (lookoutPopupRef.current) {
          lookoutPopupRef.current.remove();
          lookoutPopupRef.current = null;
        }

        const p = feat.properties || {};
        const name = p.name || 'Alpine Hut';
        let elevVal = Number(p.elevation_ft) || 0;
        if (!elevVal || elevVal <= 0) {
          try {
            const liveM = map.queryTerrainElevation(coords);
            if (liveM !== null && liveM !== undefined && isFinite(liveM)) {
              elevVal = Math.round(liveM * 3.28084);
            }
          } catch (_) {}
        }

        const popup = new maplibregl.Popup({
          closeButton: true,
          closeOnClick: false,
          offset: [0, -10],
          maxWidth: '340px',
          className: 'lookout-editorial-popup',
        })
          .setLngLat(coords)
          .setHTML(
            buildAlpineHutPopupHTML(
              name,
              elevVal,
              p.operator,
              p.country,
              p.website,
              p.wikipedia,
              unitsMetricRef.current
            )
          )
          .addTo(map);

        lookoutPopupRef.current = popup;
      };

      const hutLayers = [
        'alpine-huts-marker-tier1',
        'alpine-huts-marker-tier2',
        'alpine-huts-marker-tier3',
        'alpine-huts-label',
      ];

      // Click on UNESCO World Heritage site marker / label to inspect category, inscription & summary
      const onHeritageClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const feat = e.features[0];
        const coords = (feat.geometry as any).coordinates as [number, number];
        if (!coords) return;

        if (lookoutPopupRef.current) {
          lookoutPopupRef.current.remove();
          lookoutPopupRef.current = null;
        }

        const p = feat.properties || {};
        const name = p.name || 'World Heritage Site';
        const popup = new maplibregl.Popup({
          closeButton: true,
          closeOnClick: false,
          offset: [0, -10],
          maxWidth: '340px',
          className: 'lookout-editorial-popup',
        })
          .setLngLat(coords)
          .setHTML(
            buildWorldHeritagePopupHTML(
              name,
              p.category,
              p.year ? Number(p.year) : undefined,
              p.countries,
              p.summary,
              p.url,
              p.danger === true || p.danger === 'true'
            )
          )
          .addTo(map);

        lookoutPopupRef.current = popup;
      };

      const heritageLayers = [
        'world-heritage-marker-tier1',
        'world-heritage-marker-tier2',
        'world-heritage-marker-tier3',
        'world-heritage-label',
      ];

      // Click on curated long-distance trail line or label to show editorial description popup
      const onLongTrailClick = (e: any) => {
        if (!e.features || !e.features[0]) return;
        const feat = e.features[0];
        const p = feat.properties || {};
        const name = p.name || 'Long-Distance Trail';

        if (lookoutPopupRef.current) {
          lookoutPopupRef.current.remove();
          lookoutPopupRef.current = null;
        }

        const popup = new maplibregl.Popup({
          closeButton: true,
          closeOnClick: false,
          offset: [0, -8],
          maxWidth: '340px',
          className: 'lookout-editorial-popup',
        })
          .setLngLat(e.lngLat)
          .setHTML(
            buildLongTrailPopupHTML(
              name,
              p.region,
              Number(p.length_mi) || undefined,
              Number(p.length_km) || undefined,
              p.summary,
              unitsMetricRef.current
            )
          )
          .addTo(map);

        lookoutPopupRef.current = popup;
      };

      const longTrailLayers = [
        'long-trails-lines',
        'long-trails-labels',
      ];

      // Unified, pointer-aware click dispatcher with standardized non-stacking hit buffers:
      // - Touch: 44x44px (radius 22px) for points/markers, 28px width (radius 14px) for linear trails
      // - Mouse/trackpad: 24x24px (radius 12px) for points/markers, 14px width (radius 7px) for linear trails
      map.on('click', (e) => {
        const orig = e.originalEvent as any;
        const isTouchInput =
          orig?.pointerType === 'touch' ||
          (typeof TouchEvent !== 'undefined' && orig instanceof TouchEvent) ||
          (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches);

        const pointRadius = isTouchInput ? 22 : 12;
        const lineRadius = isTouchInput ? 14 : 7;

        const makeBbox = (r: number): [maplibregl.PointLike, maplibregl.PointLike] => [
          [e.point.x - r, e.point.y - r],
          [e.point.x + r, e.point.y + r],
        ];
        const pointBbox = makeBbox(pointRadius);
        const lineBbox = makeBbox(lineRadius);

        const pickNearestPoint = (feats: any[]) => {
          if (feats.length <= 1) return feats[0];
          let best = feats[0];
          let bestDist = Infinity;
          for (const f of feats) {
            const coords = (f.geometry as any)?.coordinates;
            if (Array.isArray(coords) && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
              const projected = map.project([coords[0], coords[1]]);
              const d = Math.hypot(projected.x - e.point.x, projected.y - e.point.y);
              if (d < bestDist) {
                bestDist = d;
                best = f;
              }
            }
          }
          return best;
        };

        const activeLayers = (ids: string[]) => ids.filter((id) => map.getLayer(id));

        // 1. Global Clusters
        const clusterLayers = activeLayers(['global-clusters']);
        if (clusterLayers.length > 0) {
          const clusterHits = map.queryRenderedFeatures(pointBbox, { layers: clusterLayers });
          if (clusterHits.length > 0) {
            handleDeselectTrailRef.current();
            onClusterClick(pickNearestPoint(clusterHits));
            return;
          }
        }

        // 2. Curated / Selected Resorts
        const curatedLayersActive = activeLayers(curatedResortLayers);
        if (curatedLayersActive.length > 0) {
          const curatedHits = map.queryRenderedFeatures(pointBbox, { layers: curatedLayersActive });
          if (curatedHits.length > 0) {
            handleDeselectTrailRef.current();
            onResortClick({ ...e, features: [pickNearestPoint(curatedHits)] });
            return;
          }
        }

        // 3. Global Unclustered Resorts
        const globalLayersActive = activeLayers(globalResortLayers);
        if (globalLayersActive.length > 0) {
          const globalHits = map.queryRenderedFeatures(pointBbox, { layers: globalLayersActive });
          if (globalHits.length > 0) {
            handleDeselectTrailRef.current();
            onGlobalClick({ ...e, features: [pickNearestPoint(globalHits)] });
            return;
          }
        }

        // 4. POI Landmarks (World Heritage, Alpine Huts, Fire Lookouts, Mountain Peaks)
        const poiLayerIds = activeLayers([
          ...heritageLayers,
          ...hutLayers,
          ...lookoutLayers,
          ...peakLayers,
        ]);
        if (poiLayerIds.length > 0) {
          const poiHits = map.queryRenderedFeatures(pointBbox, { layers: poiLayerIds });
          if (poiHits.length > 0) {
            const winner = pickNearestPoint(poiHits);
            const winnerLayerId = String(winner?.layer?.id || '');
            handleDeselectTrailRef.current();
            if (heritageLayers.includes(winnerLayerId)) {
              onHeritageClick({ ...e, features: [winner] });
            } else if (hutLayers.includes(winnerLayerId)) {
              onHutClick({ ...e, features: [winner] });
            } else if (lookoutLayers.includes(winnerLayerId)) {
              onLookoutClick({ ...e, features: [winner] });
            } else if (peakLayers.includes(winnerLayerId)) {
              onPeakClick({ ...e, features: [winner] });
            }
            return;
          }
        }

        // 5. Long-Distance Trails (visible line/label only — no double-stacked hit buffer)
        const activeLongTrailLayers = activeLayers(longTrailLayers);
        if (activeLongTrailLayers.length > 0) {
          const longTrailHits = map.queryRenderedFeatures(lineBbox, { layers: activeLongTrailLayers });
          if (longTrailHits.length > 0) {
            handleDeselectTrailRef.current();
            onLongTrailClick({ ...e, features: [longTrailHits[0]] });
            return;
          }
        }

        if (lookoutPopupRef.current) {
          lookoutPopupRef.current.remove();
          lookoutPopupRef.current = null;
        }

        // 6. Ski Trails & Lifts (visible lines/labels/polygons only — no double-stacked hit targets)
        const trailLayers = activeLayers([
          'live-pistes-lines',
          'live-pistes-casing',
          'live-pistes-lifts',
          'live-pistes-labels',
          'live-pistes-lifts-labels',
          'live-pistes-polygons-fill',
          'live-pistes-polygons-outline',
          'live-pistes-polygons-labels',
        ]);

        if (trailLayers.length > 0) {
          const trailFeats = map.queryRenderedFeatures(lineBbox, { layers: trailLayers });

          if (trailFeats && trailFeats.length > 0) {
            // Resolve candidate features against liveFeaturesMapRef so features clicked via labels
            // or tile clips have their full canonical geometry and properties
            const resolvedFeats = trailFeats.map((f: any) => {
              const fid = String(f.properties?.id ?? f.id ?? '');
              const canonical = liveFeaturesMapRef.current.get(fid);
              return canonical || f;
            });

            // Ground-truth geodesic distance on the 3D mountain surface (in meters).
            // Uses e.lngLat directly (which MapLibre raycasts precisely onto the 3D terrain mesh),
            // completely avoiding 2D screen projection errors caused by sea-level datum assumptions.
            const clickLng = e.lngLat.lng;
            const clickLat = e.lngLat.lat;
            const cosLat = Math.cos((clickLat * Math.PI) / 180);

            const distToFeatureMeters = (feat: any): number => {
              const geom = feat.geometry;
              if (!geom) return Infinity;

              const distToSegMeters = (pLng: number, pLat: number, aLng: number, aLat: number, bLng: number, bLat: number) => {
                const px = pLng * cosLat * 111320;
                const py = pLat * 110540;
                const ax = aLng * cosLat * 111320;
                const ay = aLat * 110540;
                const bx = bLng * cosLat * 111320;
                const by = bLat * 110540;
                const dx = bx - ax;
                const dy = by - ay;
                const lenSq = dx * dx + dy * dy;
                if (lenSq === 0) return Math.hypot(px - ax, py - ay);
                const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
                return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
              };

              let minM = Infinity;

              const testCoords = (coords: any[]) => {
                if (!coords || coords.length < 2) return;
                for (let i = 0; i < coords.length - 1; i++) {
                  const d = distToSegMeters(clickLng, clickLat, coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]);
                  if (d < minM) minM = d;
                }
              };

              if (geom.type === 'LineString') {
                testCoords(geom.coordinates);
              } else if (geom.type === 'MultiLineString') {
                for (const line of geom.coordinates || []) testCoords(line);
              } else if (geom.type === 'Polygon') {
                for (const ring of geom.coordinates || []) testCoords(ring);
              } else if (geom.type === 'MultiPolygon') {
                for (const poly of geom.coordinates || []) {
                  for (const ring of poly || []) testCoords(ring);
                }
              } else if (geom.type === 'Point') {
                const px = (clickLng - geom.coordinates[0]) * cosLat * 111320;
                const py = (clickLat - geom.coordinates[1]) * 110540;
                minM = Math.hypot(px, py);
              }

              return minM;
            };

            let bestLineFeat: any = null;
            let bestLineDist = Infinity;
            let bestLiftFeat: any = null;
            let bestLiftDist = Infinity;
            let bestPolyFeat: any = null;
            let bestPolyDist = Infinity;

            for (const f of resolvedFeats) {
              const geom = f.geometry;
              if (!geom) continue;
              const isLine = geom.type === 'LineString' || geom.type === 'MultiLineString' || geom.type === 'Point';
              const isLift = f.properties?.kind === 'lift' || !!f.properties?.aerialway;
              const dist = distToFeatureMeters(f);

              if (isLift) {
                if (dist < bestLiftDist) {
                  bestLiftDist = dist;
                  bestLiftFeat = f;
                }
              } else if (isLine) {
                if (dist < bestLineDist) {
                  bestLineDist = dist;
                  bestLineFeat = f;
                }
              } else {
                if (dist < bestPolyDist) {
                  bestPolyDist = dist;
                  bestPolyFeat = f;
                }
              }
            }

            // Prioritize linear tracks (lifts or runs) over broad freeride terrain polygons
            let selectedFeat: any = null;
            if (bestLiftFeat && bestLineFeat) {
              selectedFeat = bestLiftDist <= bestLineDist ? bestLiftFeat : bestLineFeat;
            } else if (bestLiftFeat) {
              selectedFeat = bestLiftFeat;
            } else if (bestLineFeat) {
              selectedFeat = bestLineFeat;
            } else {
              selectedFeat = bestPolyFeat || resolvedFeats[0];
            }

            if (selectedFeat) {
              handleSelectTrailRef.current(selectedFeat, [clickLng, clickLat], e.point);
              return;
            }
          }
        }

        // Empty canvas click
        handleDeselectResortRef.current();
        handleDeselectTrailRef.current();
      });

      // Double-click any ski area, mountain, pass, heritage site, place, water body, or country/state name to zoom in cleanly
      map.on('dblclick', (e) => {
        const hitBox: [maplibregl.PointLike, maplibregl.PointLike] = [
          [e.point.x - 8, e.point.y - 8],
          [e.point.x + 8, e.point.y + 8],
        ];

        const skiAreaLayers = [
          'resorts-labels',
          'resorts-outer-ring',
          'resorts-inner-dot',
          'resorts-heli-cat-labels',
          'resorts-heli-cat-ring',
          'resorts-heli-cat-dot',
          'selected-resort-label',
          'selected-resort-dot',
          'selected-resort-pulse',
          'global-unclustered-label',
          'global-unclustered-point',
          'global-unclustered-outer-ring',
        ].filter((id) => map.getLayer(id));

        if (skiAreaLayers.length > 0) {
          const skiHits = map.queryRenderedFeatures(hitBox, { layers: skiAreaLayers });
          if (skiHits.length > 0) {
            e.preventDefault();
            const feat = skiHits[0];
            const id = feat.properties?.id;
            const layerId = feat.layer?.id || '';
            if (layerId.startsWith('global-') && feat.geometry?.type === 'Point') {
              handleSelectGlobalResort(feat.properties, (feat.geometry as any).coordinates as [number, number]);
            } else if (id) {
              handleSelectResort(id);
            }
            return;
          }
        }

        const geoGroups: Array<{ layers: string[]; minZoom: number; delta: number; pitch: number; useClickCoord?: boolean }> = [
          { layers: hutLayers, minZoom: 13.2, delta: 2.0, pitch: 50 },
          { layers: lookoutLayers, minZoom: 13.5, delta: 2.0, pitch: 56 },
          { layers: peakLayers, minZoom: 12.8, delta: 2.0, pitch: 54 },
          { layers: ['major-passes-labels', 'mountain-passes-labels'], minZoom: 12.6, delta: 2.0, pitch: 48 },
          { layers: heritageLayers, minZoom: 12.2, delta: 2.0, pitch: 45 },
          { layers: ['major-national-parks-label'], minZoom: 10.5, delta: 2.0, pitch: 40 },
          { layers: ['geo-reference-alpine-hubs', 'geo-reference-regional-cities', 'osm-vector-place-label'], minZoom: 11.6, delta: 2.0, pitch: 32 },
          { layers: ['geo-reference-major-cities', 'geo-reference-megacities'], minZoom: 10.2, delta: 2.0, pitch: 24 },
          { layers: ['water-lake-labels'], minZoom: 10.8, delta: 2.0, pitch: 28, useClickCoord: true },
          { layers: ['geo-reference-states'], minZoom: 7.2, delta: 2.0, pitch: 0 },
          { layers: ['water-sea-labels'], minZoom: 6.0, delta: 1.8, pitch: 0 },
          {
            layers: [
              'world-country-border-labels',
              'world-country-border-labels-left',
              'world-country-border-labels-right',
              'world-country-border-labels-fallback-left',
              'world-country-border-labels-fallback-right',
            ],
            minZoom: 6.2,
            delta: 1.8,
            pitch: 0,
            useClickCoord: true,
          },
          { layers: ['water-ocean-labels'], minZoom: 4.2, delta: 1.5, pitch: 0 },
        ];

        const curZoom = map.getZoom();
        for (const group of geoGroups) {
          const activeLayers = group.layers.filter((id) => map.getLayer(id));
          if (activeLayers.length === 0) continue;
          const hits = map.queryRenderedFeatures(hitBox, { layers: activeLayers });
          if (hits.length === 0) continue;

          e.preventDefault();
          const feat = hits[0];
          const center: [number, number] =
            !group.useClickCoord && feat.geometry?.type === 'Point' && Array.isArray((feat.geometry as any).coordinates)
              ? ((feat.geometry as any).coordinates as [number, number])
              : [e.lngLat.lng, e.lngLat.lat];
          const isMob = isPhoneViewport();
          const leftPad = isMob ? 0 : (leftDockOpenRef.current ? 404 : 20);
          const topPad = isMob ? 0 : 60;
          const targetZoom = Math.min(Math.max(curZoom + group.delta, group.minZoom), 15.5);

          safeFlyTo(map, {
            center,
            zoom: targetZoom,
            pitch: group.pitch,
            padding: { top: topPad, bottom: 0, left: leftPad, right: 0 },
            duration: 1400,
            essential: true,
          });
          setMapPitch(group.pitch);
          return;
        }
      });

      // Unified Pointer Hover Cursor — matches the exact non-stacking desktop hit buffers (12px points, 7px lines)
      let lastCursorThrottle = 0;
      const onMapMouseMove = (e: maplibregl.MapMouseEvent) => {
        const now = performance.now();
        if (now - lastCursorThrottle < 40) return;
        lastCursorThrottle = now;

        const cPointRadius = 12;
        const pointCursorBbox: [maplibregl.PointLike, maplibregl.PointLike] = [
          [e.point.x - cPointRadius, e.point.y - cPointRadius],
          [e.point.x + cPointRadius, e.point.y + cPointRadius],
        ];
        const pointHoverLayers = [
          'resorts-outer-ring',
          'resorts-inner-dot',
          'resorts-labels',
          'resorts-heli-cat-ring',
          'resorts-heli-cat-dot',
          'resorts-heli-cat-labels',
          'selected-resort-pulse',
          'selected-resort-dot',
          'selected-resort-label',
          'global-clusters',
          'global-unclustered-outer-ring',
          'global-unclustered-point',
          'global-unclustered-label',
          'major-peaks-marker-tier1',
          'major-peaks-marker-tier2',
          'major-peaks-marker-tier3',
          'major-peaks-label',
          'fire-lookouts-marker-tier1',
          'fire-lookouts-marker-tier2',
          'fire-lookouts-marker-tier3',
          'fire-lookouts-label',
          'alpine-huts-marker-tier1',
          'alpine-huts-marker-tier2',
          'alpine-huts-marker-tier3',
          'alpine-huts-label',
          'world-heritage-marker-tier1',
          'world-heritage-marker-tier2',
          'world-heritage-marker-tier3',
          'world-heritage-label',
        ].filter((id) => map.getLayer(id));

        const pointFeats = pointHoverLayers.length > 0
          ? map.queryRenderedFeatures(pointCursorBbox, { layers: pointHoverLayers })
          : [];
        if (pointFeats && pointFeats.length > 0) {
          map.getCanvas().style.cursor = 'pointer';
          return;
        }

        const cLineRadius = 7;
        const lineCursorBbox: [maplibregl.PointLike, maplibregl.PointLike] = [
          [e.point.x - cLineRadius, e.point.y - cLineRadius],
          [e.point.x + cLineRadius, e.point.y + cLineRadius],
        ];
        const lineHoverLayers = [
          'long-trails-lines',
          'long-trails-labels',
          'live-pistes-lines',
          'live-pistes-casing',
          'live-pistes-lifts',
          'live-pistes-labels',
          'live-pistes-lifts-labels',
          'live-pistes-polygons-labels',
        ].filter((id) => map.getLayer(id));

        const lineFeats = lineHoverLayers.length > 0
          ? map.queryRenderedFeatures(lineCursorBbox, { layers: lineHoverLayers })
          : [];
        map.getCanvas().style.cursor = lineFeats && lineFeats.length > 0 ? 'pointer' : '';
      };

      map.on('mousemove', onMapMouseMove);
      map.on('mouseout', () => {
        map.getCanvas().style.cursor = '';
      });

      setMapLoaded(true);
    });

    return () => {
      document.removeEventListener('gesturestart', onDocGesture as any);
      document.removeEventListener('gesturechange', onDocGesture as any);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvasContainer.removeEventListener('contextmenu', onContextMenu);
      container.removeEventListener('gesturestart', onGestureStart as any);
      container.removeEventListener('gesturechange', onGestureChange as any);
      container.removeEventListener('gestureend', onGestureEnd as any);
      container.removeEventListener('wheel', onWheel as any, { capture: true } as any);
      canvasContainer.removeEventListener('mousedown', onCanvasMouseDown as any, { capture: true } as any);
      window.removeEventListener('mouseup', onGlobalPointerUp, { capture: true } as any);
      window.removeEventListener('pointerup', onGlobalPointerUp, { capture: true } as any);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('mouseenter', onWindowMouseEnter);
      if (rttBumpRaf !== null) cancelAnimationFrame(rttBumpRaf);
      orientationTimers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('orientationchange', handleViewportSettle);
      window.removeEventListener('pageshow', handleViewportSettle);
      window.visualViewport?.removeEventListener('resize', handleViewportSettle);
      if (mapResizeObserver) mapResizeObserver.disconnect();
      map.remove();
    };
  }, []);

  /* =========================================================================
     VIEWPORT CENTERING VIA PADDING (Ensures globe is always dead-center)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    if (isProgrammaticFlightActive) return;
    const isMob = isPhoneViewport();
    const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
    const rightPad = 0;
    const bottomPad = isMob ? 56 : 0;
    const topPad = isMob
      ? Math.round(mobileHeaderRef.current?.getBoundingClientRect().height || 44)
      : 44;

    try {
      const curPad = mapRef.current.getPadding();
      if (
        curPad &&
        Math.abs((curPad.left ?? 0) - leftPad) < 2 &&
        Math.abs((curPad.right ?? 0) - rightPad) < 2 &&
        Math.abs((curPad.top ?? 0) - topPad) < 2 &&
        Math.abs((curPad.bottom ?? 0) - bottomPad) < 2
      ) {
        return; // Already at target padding, prevent unwanted sliding on start
      }
    } catch (_) {}

    mapRef.current.easeTo({
      padding: { left: leftPad, right: rightPad, top: topPad, bottom: bottomPad },
      duration: 300,
    });
  }, [leftDockOpen, mobileSheetState, isMobile, mapLoaded]);

  /* =========================================================================
     TRAILS & INFRASTRUCTURE OVERLAY VISIBILITY
     Directly tied to the 3 category master toggles:
     - Downhill: alpine pistes (green/blue/black) + aerialway lifts
     - Nordic: cross-country & skate ski trails (piste:type == 'nordic')
     - Heli/Cat: backcountry ski tours & freeride routes
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncTrailFilterAndVisibility(mapRef.current, showDownhill, showNordic, showHeliCat, showTouring);
  }, [showDownhill, showNordic, showHeliCat, showTouring, mapLoaded]);

  // Lazy-load 5°×5° global backcountry touring route tiles when Backcountry Touring layer is active
  useEffect(() => {
    if (!showTouring || !mapLoaded || !viewportBounds || mapZoom < 7.5) return;
    let cancelled = false;

    const loadVisibleTouringTiles = async () => {
      if (!touringManifestRef.current) {
        try {
          const res = await fetch(getStaticDataUrl('data/touring/manifest.json'));
          if (!res.ok) return;
          const json = await res.json();
          touringManifestRef.current = new Set<string>(json.cells || []);
        } catch (_) {
          return;
        }
      }
      if (cancelled || !touringManifestRef.current) return;

      const [west, south, east, north] = viewportBounds;
      const minLat = Math.floor(south / 5) * 5;
      const maxLat = Math.floor(north / 5) * 5;
      const minLng = Math.floor(west / 5) * 5;
      const maxLng = Math.floor(east / 5) * 5;

      const cellsToLoad: string[] = [];
      for (let lat5 = minLat; lat5 <= maxLat; lat5 += 5) {
        for (let lng5 = minLng; lng5 <= maxLng; lng5 += 5) {
          const key = `${lat5}_${lng5}`;
          if (
            touringManifestRef.current.has(key) &&
            !loadedTouringCellsRef.current.has(key) &&
            !inFlightTouringCellsRef.current.has(key)
          ) {
            cellsToLoad.push(key);
          }
        }
      }

      // Guard against huge tile fans at low zoom
      for (const cellKey of cellsToLoad.slice(0, 6)) {
        inFlightTouringCellsRef.current.add(cellKey);
        fetch(getStaticDataUrl(`data/touring/${cellKey}.json`))
          .then((r) => (r.ok ? r.json() : null))
          .then((fc) => {
            if (!cancelled && fc?.features?.length) {
              loadedTouringCellsRef.current.add(cellKey);
              ingestTrailFeatures(fc.features, true, 'touring');
            }
          })
          .catch(() => {})
          .finally(() => {
            inFlightTouringCellsRef.current.delete(cellKey);
          });
      }
    };

    loadVisibleTouringTiles();
    return () => {
      cancelled = true;
    };
  }, [showTouring, mapLoaded, viewportBounds, mapZoom, ingestTrailFeatures]);

  /* =========================================================================
     MAP POINTS GPU FILTERING (Keeps map markers strictly in sync with filters)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncResortPointFilters(mapRef.current, {
      showDownhill,
      showNordic,
      showHeliCat,
      showTouring,
      effectiveMinVerticalFt,
      effectiveMinAcreage,
      effectiveMinNordicKm,
      selectedResort,
    });
  }, [showDownhill, showNordic, showHeliCat, showTouring, effectiveMinVerticalFt, effectiveMinAcreage, effectiveMinNordicKm, selectedResort, mapLoaded]);

  /* =========================================================================
     DYNAMIC MAP GEOJSON SOURCES FILTER SYNC
     Ensures clusters and map markers dynamically re-calculate counts on filter changes!
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncDynamicMapSources(mapRef.current, {
      allGlobalFeatures: allGlobalFeaturesRef.current,
      showDownhill,
      showNordic,
      showHeliCat,
      showTouring,
      effectiveMinVerticalFt,
      effectiveMinAcreage,
      effectiveMinNordicKm,
      selectedPasses,
      searchQuery,
    });
  }, [showDownhill, showNordic, showHeliCat, showTouring, effectiveMinVerticalFt, effectiveMinAcreage, effectiveMinNordicKm, selectedPasses, searchQuery, mapLoaded, resorts]);

  /* =========================================================================
     SELECTED RESORT PIN & TARGET RING
     Guarantees the selected resort/lodge location is always distinctly highlighted
     at every zoom level without disappearing.
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    updateSelectedResortPin(mapRef.current, selectedResort);
  }, [selectedResort, mapLoaded]);

  /* =========================================================================
     EARTH PROJECTION TOGGLE (3D Spherical Globe vs 2D Planar Mercator)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;
    try {
      if (earthProjection === 'globe') {
        map.setProjection({ type: 'globe' });
        // If at low zoom, ensure camera is facing perpendicularly so globe stays centered
        if (map.getZoom() < 5 && map.getPitch() > 0) {
          safeEaseTo(map, { pitch: 0, duration: 400 });
          setMapPitch(0);
        }
      } else {
        map.setProjection({ type: 'mercator' });
      }
      if (show3DTerrain && Number(terrainExaggeration) > 0) {
        try { map.setTerrain({ source: 'terrain-dem', exaggeration: Number(terrainExaggeration) }); } catch (_) {}
      } else {
        try { map.setTerrain(null); } catch (_) {}
      }
      map.setRenderWorldCopies(false);
    } catch (err) {
      console.warn('Projection transition error:', err);
    }
  }, [earthProjection, show3DTerrain, terrainExaggeration, mapLoaded]);

  /* =========================================================================
     SINGLE PLANET ENFORCEMENT (ZERO REPEATING EARTHS IN 2D OR 3D)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    mapRef.current.setRenderWorldCopies(false);
  }, [mapPitch, earthProjection, mapLoaded]);



  /* =========================================================================
     3D TERRAIN ELEVATION MESH TOGGLE
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;
    try {
      if (show3DTerrain && Number(terrainExaggeration) > 0) {
        map.setTerrain({ source: 'terrain-dem', exaggeration: Number(terrainExaggeration) });
      } else {
        map.setTerrain(null);
      }
      map.setRenderWorldCopies(false);
    } catch (err) {
      console.warn('SetTerrain toggle error:', err);
    }
  }, [show3DTerrain, terrainExaggeration, mapLoaded]);

  /* =========================================================================
     HILLSHADE RELIEF TOGGLE
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;
    if (map.getLayer('alpine-painted-hillshade')) {
      map.setLayoutProperty(
        'alpine-painted-hillshade',
        'visibility',
        basemapMode === 'topo' && showHillshade ? 'visible' : 'none'
      );
    }
    if (map.getLayer('hillshade-relief')) {
      map.setLayoutProperty(
        'hillshade-relief',
        'visibility',
        basemapMode === 'osm' && showHillshade ? 'visible' : 'none'
      );
    }
  }, [showHillshade, basemapMode, mapLoaded]);

  /* =========================================================================
     BASEMAP STYLE TOGGLE
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;

    // Base canvas background — matches basemap tone so unloaded tiles never flash glaring white
    if (map.getLayer('base-canvas-background')) {
      const isDarkBase = basemapMode === 'satellite' || basemapMode === 'cloudless';
      map.setPaintProperty('base-canvas-background', 'background-color', isDarkBase ? '#1e2824' : '#e6e2d8');
    }
    // Satellite (Standard) — also stays active underneath Cloudless for z13→z14 high-res cross-fade
    if (map.getLayer('basemap-satellite')) {
      map.setLayoutProperty(
        'basemap-satellite',
        'visibility',
        (basemapMode === 'satellite' || basemapMode === 'cloudless') ? 'visible' : 'none'
      );
    }
    // Satellite (Cloudless EOX)
    if (map.getLayer('basemap-cloudless')) {
      map.setLayoutProperty('basemap-cloudless', 'visibility', basemapMode === 'cloudless' ? 'visible' : 'none');
    }
    // OpenStreetMap Vector (OpenFreeMap)
    const osmVis = basemapMode === 'osm' ? 'visible' : 'none';
    for (const layerId of OSM_VECTOR_LAYER_IDS) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', osmVis);
      }
    }
    if (map.getLayer('hillshade-relief')) {
      map.setLayoutProperty(
        'hillshade-relief',
        'visibility',
        basemapMode === 'osm' && showHillshade ? 'visible' : 'none'
      );
    }
    // Alpine Topo
    if (map.getLayer('basemap-topo')) {
      map.setLayoutProperty('basemap-topo', 'visibility', basemapMode === 'topo' ? 'visible' : 'none');
    }
    if (map.getLayer('alpine-painted-hillshade')) {
      map.setLayoutProperty(
        'alpine-painted-hillshade',
        'visibility',
        basemapMode === 'topo' && showHillshade ? 'visible' : 'none'
      );
    }
    // Berann tint wash — only on satellite/cloudless
    if (map.getLayer('berann-tint-wash')) {
      map.setLayoutProperty(
        'berann-tint-wash',
        'visibility',
        (basemapMode === 'satellite' || basemapMode === 'cloudless') ? 'visible' : 'none'
      );
    }
  }, [basemapMode, showHillshade, mapLoaded]);

  /* =========================================================================
     TERRAIN ANALYSIS OVERLAYS (DYNAMIC SLOPE ANGLE & ASPECT LAYERS)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;

    // Slope Angle (CalTopo avalanche gradient 0° - 90°)
    if (map.getLayer('overlay-slope')) {
      map.setLayoutProperty('overlay-slope', 'visibility', terrainOverlay === 'slope' ? 'visible' : 'none');
      map.setPaintProperty('overlay-slope', 'raster-opacity', terrainOverlayOpacity);
    }
    // Compass Aspect (Solar radiation / fall-line)
    if (map.getLayer('overlay-aspect')) {
      map.setLayoutProperty('overlay-aspect', 'visibility', terrainOverlay === 'aspect' ? 'visible' : 'none');
      map.setPaintProperty('overlay-aspect', 'raster-opacity', terrainOverlayOpacity);
    }
  }, [terrainOverlay, terrainOverlayOpacity, mapLoaded]);

  /* =========================================================================
     MAJOR MOUNTAIN SUMMITS (PEAKFINDER HORIZON MODE)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncPeakLayers(mapRef.current, showPeaks, unitsMetric);
  }, [showPeaks, unitsMetric, mapLoaded]);

  /* =========================================================================
     FIRE LOOKOUTS & TOWERS
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncLookoutLayers(mapRef.current, showLookouts, unitsMetric, lookoutPopupRef);
  }, [showLookouts, unitsMetric, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncAlpineHutsLayers(mapRef.current, showHuts, unitsMetric, basemapMode);
  }, [showHuts, unitsMetric, basemapMode, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncWorldHeritageLayers(mapRef.current, showHeritage, basemapMode);
  }, [showHeritage, basemapMode, mapLoaded]);

  /* =========================================================================
     GEOGRAPHIC REFERENCE: BORDERS & PLACES (AUTO-CONTRAST BY BASEMAP)
     ========================================================================= */

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncGeoReferenceTheme(mapRef.current, showCountryOutlines, basemapMode);
  }, [showCountryOutlines, basemapMode, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncNationalParksLayers(mapRef.current, showNationalParks, basemapMode);
  }, [showNationalParks, basemapMode, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncHighwaysLayers(mapRef.current, showHighways, basemapMode);
  }, [showHighways, basemapMode, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncPassesLayers(mapRef.current, showPasses, unitsMetric, basemapMode);
  }, [showPasses, unitsMetric, basemapMode, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    syncLongTrailsLayers(mapRef.current, showLongTrails, basemapMode);
  }, [showLongTrails, basemapMode, mapLoaded]);

  /* =========================================================================
     MODULAR 60 FPS KEYBOARD CAMERA FLIGHT SUBSYSTEM (WASD + QE + ARROW KEYS)
     ========================================================================= */

  useKeyboardFlight({
    map: mapRef.current,
    isLoaded: mapLoaded,
    onAltitudeChange: setCameraAltitudeMeters,
    onBearingChange: setMapBearing,
    onPitchChange: setMapPitch,
  });

  /* =========================================================================
     INGEST OPENSKIDATA & DEDUPLICATE AGAINST CURATED SEED RESORTS
     (Guarantees ZERO double names on the map!)
     ========================================================================= */

  useEffect(() => {
    let cancelled = false;
    const fetchGlobal = async () => {
      try {
        const { features, resorts: globalResorts, counts } = await fetchGlobalSkiAreas();
        if (cancelled) return;

        allGlobalFeaturesRef.current = features;
        globalFeaturesRef.current = features;
        setCategoryCounts(counts);

        setResorts((prev) => mergeResortsWithWeather(prev, globalResorts));
      } catch (err) {
        console.warn('Could not load global ski areas:', err);
      }
    };

    fetchGlobal();
    return () => {
      cancelled = true;
    };
  }, []);

  /* =========================================================================
     CARTOGRAPHIC CONCENTRIC NAVIGATION INSTRUMENT HANDLERS
     - Outer Bezel: Rotary Compass heading & True North snap
     - Inner Core: 3D Horizon perspective gimbal & 2D/3D toggle
     ========================================================================= */

  const handleCompassMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!mapRef.current) return;

    if (cameraStateMachine.getMode() === 'flight') {
      cameraStateMachine.cancelProgrammaticFlight(mapRef.current);
    }

    isDraggingCompassRef.current = true;
    didDragCompassRef.current = false;
    setIsCompassDragging(true);

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);
    const startBearing = mapRef.current.getBearing();

    const onMouseMove = (ev: MouseEvent) => {
      if (!isDraggingCompassRef.current || !mapRef.current) return;
      const currentAngle = Math.atan2(ev.clientY - centerY, ev.clientX - centerX) * (180 / Math.PI);
      const deltaAngle = currentAngle - startAngle;

      if (Math.abs(deltaAngle) > 2) {
        didDragCompassRef.current = true;
      }

      const newBearing = normalizeBearing(startBearing - deltaAngle);

      jumpToPreservingFrozenElevation(mapRef.current, { bearing: newBearing });
      setMapBearing(Math.round(newBearing));
    };

    const onMouseUp = () => {
      isDraggingCompassRef.current = false;
      setIsCompassDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      setTimeout(() => {
        didDragCompassRef.current = false;
      }, 100);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, []);

  const handleResetNorth = useCallback((e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (didDragCompassRef.current) return;
    if (!mapRef.current) return;
    const currentZoom = mapRef.current.getZoom?.() ?? 3;
    const targetPitch = currentZoom < 5 ? 0 : mapRef.current.getPitch();
    safeEaseTo(mapRef.current, {
      bearing: 0,
      pitch: targetPitch,
      duration: 350,
    });
    setMapBearing(0);
    if (currentZoom < 5) setMapPitch(0);
  }, []);

  const handleZoomIn = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!mapRef.current) return;
    // Cancel keyboard flight if active, then use safeEaseTo so it coordinates with the state machine
    if (cameraStateMachine.getMode() === 'flight') {
      cameraStateMachine.cancelProgrammaticFlight(mapRef.current);
    }
    const cur = mapRef.current.getZoom();
    safeEaseTo(mapRef.current, { zoom: Math.min(20.5, cur + 1), duration: 250, freezeElevation: true });
  }, []);

  const handleZoomOut = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!mapRef.current) return;
    if (cameraStateMachine.getMode() === 'flight') {
      cameraStateMachine.cancelProgrammaticFlight(mapRef.current);
    }
    const cur = mapRef.current.getZoom();
    const minZoomNow = getMinZoomAtLatitude(mapRef.current, mapRef.current.getCenter().lat, 1.0);
    safeEaseTo(mapRef.current, { zoom: Math.max(minZoomNow, cur - 1), duration: 250, freezeElevation: true });
  }, []);

  const handleLocateUser = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      console.warn('[Snow Globe] Geolocation is not supported by this browser.');
      return;
    }

    if (userLocation && mapRef.current) {
      safeFlyTo(mapRef.current, {
        center: [userLocation.lng, userLocation.lat],
        zoom: Math.max(mapRef.current.getZoom(), 12),
        duration: 1200,
      });
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { longitude, latitude, accuracy } = pos.coords;
        setUserLocation({ lng: longitude, lat: latitude, accuracy });
        if (mapRef.current) {
          safeFlyTo(mapRef.current, {
            center: [longitude, latitude],
            zoom: 12,
            duration: 1500,
          });
        }
      },
      (err) => {
        setIsLocating(false);
        console.warn('[Snow Globe] Geolocation error:', err.message);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }, [userLocation]);

  // User GPS location (native WebGL circle layers draped onto 3D DEM terrain)
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const src = mapRef.current.getSource(SOURCE_IDS.USER_LOCATION) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!userLocation) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    src.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [userLocation.lng, userLocation.lat],
          },
          properties: {
            accuracy: userLocation.accuracy,
          },
        },
      ],
    });
  }, [userLocation, mapLoaded]);

  const handleTiltMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!mapRef.current) return;

    if (cameraStateMachine.getMode() === 'flight') {
      cameraStateMachine.cancelProgrammaticFlight(mapRef.current);
    }

    isDraggingTiltRef.current = true;
    didDragTiltRef.current = false;
    setIsTiltDragging(true);

    const startX = e.clientX;
    const startY = e.clientY;
    const startBearing = mapRef.current.getBearing();
    const startPitch = mapRef.current.getPitch();

    const onMouseMove = (ev: MouseEvent) => {
      if (!isDraggingTiltRef.current || !mapRef.current) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (Math.hypot(dx, dy) > 2) {
        didDragTiltRef.current = true;
      }

      // Horizontal Drag (dx): Rotates camera heading / bearing left and right
      const newBearing = normalizeBearing(startBearing + dx * 0.65);

      // Vertical Drag (dy): Tilts 3D pitch / perspective up and down using unified progressive ceiling
      const curZ = mapRef.current.getZoom();
      const newPitch = clampPitch(startPitch - dy * 0.5, curZ);

      jumpToPreservingFrozenElevation(mapRef.current, {
        bearing: newBearing,
        pitch: newPitch,
      });
      setMapBearing(Math.round(newBearing));
      setMapPitch(Math.round(newPitch));
    };

    const onMouseUp = () => {
      isDraggingTiltRef.current = false;
      setIsTiltDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      setTimeout(() => {
        didDragTiltRef.current = false;
      }, 100);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, []);

  const handleToggle3D = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (didDragTiltRef.current) return;
    if (!mapRef.current) return;
    const curPitch = mapRef.current.getPitch();

    if (curPitch > 10) {
      safeEaseTo(mapRef.current, {
        pitch: 0,
        duration: 500,
      });
      setMapPitch(0);
      mapRef.current.setRenderWorldCopies(false);
    } else {
      safeEaseTo(mapRef.current, {
        pitch: 62,
        duration: 600,
      });
      setMapPitch(62);
      mapRef.current.setRenderWorldCopies(false);
    }
  }, []);

  /* =========================================================================
     SELECTION HANDLERS WITH HEMISPHERE-AWARE 65° 3D SUN ANGLE
     ========================================================================= */

  const handleSelectResort = async (id: string) => {
    handleDeselectTrail();
    setSelectedResortId(id);
    if (isPhoneViewport()) {
      setMobileSheetState((prev) => (prev === 'full' ? 'full' : 'peek'));
    }
    const resort = displayedResorts.find((r) => r.id === id) || resorts.find((r) => r.id === id);
    if (!resort || !mapRef.current) return;

    const isMob = isPhoneViewport();
    const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
    const rightPad = 0;
    const bottomPad = 0;
    const topPad = isMob ? 0 : 60;

    const isNordic = resort.category === 'nordic';
    const isHeliCat = resort.category === 'heli_cat';
    // Bearing: use resort's calibrated default_bearing (fall-line looking up from valley to peak)
    const bearing = isNordic ? 0 : (resort.default_bearing ?? (resort.lat < 0 ? 0 : 180));

    // Zoom: scale with both vertical drop and skiable acreage so sprawling resorts (Vail, Zermatt)
    // pull back appropriately, while maintaining an intimate, framed view of the ski network.
    let zoom: number;
    if (isNordic) {
      const km = Math.max(resort.trail_km || 20, 5);
      zoom = Math.max(11.0, Math.min(14.0, 13.8 - Math.log2(km / 10) * 0.65));
    } else if (isHeliCat) {
      // Heli/Cat operations have vast tenures centered on a remote lodge
      // Zoom 12.2 frames the lodge clearing/lake and surrounding alpine peaks perfectly
      zoom = 12.2;
    } else {
      const vert = Math.max(resort.vertical_drop_ft || 1500, 500);
      const acres = Math.max(resort.skiable_acres || 500, 200);
      zoom = Math.max(10.8, Math.min(14.5, 13.6 - Math.log2(vert / 1000) * 0.45 - Math.log2(acres / 1000) * 0.35));
    }

    // Midpoint calculation:
    // Curated flagships in GLOBAL_SKI_ATLAS have base lodge / village coordinates.
    // Advancing along default_bearing centers the physical mountain between base and summit.
    // Global ski areas & heli/cat operations are already centered on the lodge or mountain polygon centroid.
    let targetCenter: [number, number] = [resort.lng, resort.lat];
    if (!isNordic && !isHeliCat) {
      const isCuratedBase = !!resort.is_flagship;
      if (isCuratedBase) {
        const vert = Math.max(resort.vertical_drop_ft || 1500, 500);
        const midpointKm = Math.min(1.6, Math.max(0.5, (vert * 0.3048) / (2 * Math.tan(22 * Math.PI / 180)) / 1000));
        const bearingRad = (bearing * Math.PI) / 180;
        const dLat = (midpointKm / 111.32) * Math.cos(bearingRad);
        const dLng = (midpointKm / (111.32 * Math.cos((resort.lat * Math.PI) / 180))) * Math.sin(bearingRad);
        targetCenter = [resort.lng + dLng, resort.lat + dLat];
      }
    }

    // 46° pitch gives an authentic alpine skier perspective: standing at base looking up into the peaks
    const pitch = isNordic ? 28 : (isHeliCat ? 42 : 46);

    // Compute dynamic duration based on flight distance across the globe so transcontinental jumps don't stall
    const curCenter = mapRef.current.getCenter();
    const distDeg = Math.hypot(resort.lng - curCenter.lng, resort.lat - curCenter.lat);
    const flightDuration = distDeg > 40 ? 2800 : (distDeg > 15 ? 2200 : 1600);

    safeFlyTo(mapRef.current, {
      center: targetCenter,
      zoom,
      pitch,
      bearing,
      padding: { left: leftPad, right: rightPad, top: topPad, bottom: bottomPad },
      duration: flightDuration,
      essential: true,
    });
    setMapPitch(pitch);
    setMapBearing(bearing);

    // Stream trails for this mountain with tight resort bounding box
    fetchResortStaticTrails(resort.id);
    if (fetchOverpassBboxRef.current) {
      fetchOverpassBboxRef.current(
        resort.lat - 0.05,
        resort.lng - 0.06,
        resort.lat + 0.05,
        resort.lng + 0.06
      );
    }

    // Fetch deep weather for profile
    const live = await fetchLiveWeather(resort);
    if (live) {
      setResorts((prev) => prev.map((r) => (r.id === id ? { ...r, weather: live } : r)));
    }
  };

  const handleSelectGlobalResort = async (p: any, coords: [number, number]) => {
    handleDeselectTrail();
    const id = p.id || `global-${Math.round(coords[0] * 1000)}-${Math.round(coords[1] * 1000)}`;
    setSelectedResortId(id);
    if (isPhoneViewport()) {
      setMobileSheetState((prev) => (prev === 'full' ? 'full' : 'peek'));
    }

    // If already in resorts master state, forward to handleSelectResort for unified weather and geometry
    const existing = resorts.find((r) => r.id === id);
    if (existing) {
      handleSelectResort(id);
      return;
    }

    const isMob = isPhoneViewport();
    const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
    const rightPad = 0;
    const bottomPad = 0;
    const topPad = isMob ? 0 : 60;

    const isNordic = p.category === 'nordic';
    const isHeliCat = p.category === 'heli_cat';
    const bearing = isNordic ? 0 : (Number(p.default_bearing) || (coords[1] < 0 ? 0 : 180));

    let gZoom: number;
    if (isNordic) {
      const km = Math.max(p.trail_km || 20, 5);
      gZoom = Math.max(11.0, Math.min(14.0, 13.8 - Math.log2(km / 10) * 0.65));
    } else if (isHeliCat) {
      gZoom = 12.2;
    } else {
      const gVert = Math.max(p.vertical_ft || 1500, 500);
      const gAcres = Math.max(p.skiable_acres || 500, 200);
      gZoom = Math.max(10.8, Math.min(14.5, 13.6 - Math.log2(gVert / 1000) * 0.45 - Math.log2(gAcres / 1000) * 0.35));
    }

    const pitch = isNordic ? 28 : (isHeliCat ? 42 : 46);

    safeFlyTo(mapRef.current, {
      center: [coords[0], coords[1]],
      zoom: gZoom,
      pitch,
      bearing,
      padding: { left: leftPad, right: rightPad, top: topPad, bottom: bottomPad },
      duration: 1800,
      essential: true,
    });
    setMapPitch(pitch);
    setMapBearing(bearing);

    if (p.id) {
      fetchResortStaticTrails(p.id);
    }
    if (fetchOverpassBboxRef.current) {
      fetchOverpassBboxRef.current(
        coords[1] - 0.05,
        coords[0] - 0.06,
        coords[1] + 0.05,
        coords[0] + 0.06
      );
    }
  };

  const handleResetToGlobalExtent = useCallback(() => {
    handleDeselectTrail();
    setSelectedResortId(null);
    setPanelView('directory');
    setSearchQuery('');
    if (isPhoneViewport()) {
      setMobileSheetState('peek');
    }
    try {
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (_) {}
    if (mapRef.current) {
      const isMob = isPhoneViewport();
      const winW = mapContainerRef.current?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1440);
      const winH = mapContainerRef.current?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 900);
      const targetZoom = earthProjection === 'globe'
        ? computeGlobeFitZoom(winW, winH, isMob, leftDockOpen, DEFAULT_NORTH_AMERICA_CENTER[1], 0.84)
        : 1.8;
      const targetCenter: [number, number] = earthProjection === 'globe'
        ? DEFAULT_NORTH_AMERICA_CENTER
        : [12, 28];

      safeFlyTo(mapRef.current, {
        center: targetCenter,
        zoom: targetZoom,
        pitch: 0,
        bearing: 0,
        duration: 1400,
        essential: true,
      });
      setMapPitch(0);
      setMapBearing(0);
    }
  }, [handleDeselectTrail, earthProjection, leftDockOpen]);

  const handleDeselectResort = () => {
    handleDeselectTrail();
    setSelectedResortId(null);
    setPanelView('directory');
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore
    }
    if (mapRef.current) {
      const isMob = isPhoneViewport();
      const leftPad = isMob ? 0 : (leftDockOpen ? 404 : 20);
      const bottomPad = isMob ? 56 : 0;
      const topPad = isMob
        ? Math.round(mobileHeaderRef.current?.getBoundingClientRect().height || 44)
        : 44;
      mapRef.current.easeTo({
        padding: { left: leftPad, right: 0, top: topPad, bottom: bottomPad },
        duration: 300,
      });
    }
  };
  handleDeselectResortRef.current = handleDeselectResort;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedTrailRef.current) {
          handleDeselectTrail();
        } else if (selectedResortId) {
          handleDeselectResort();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedResortId, handleDeselectTrail]);

  // On page load/refresh, ensure all existing selections are cleared and URL is clean
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (_) {}
  }, []);

  const handleSortClick = (type: 'vert' | 'acres' | 'name' | 'snow') => {
    if (sortBy === type) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(type);
      setSortOrder(type === 'name' ? 'asc' : 'desc');
    }
  };







  const handleSetUnitsMetric = (toMetric: boolean) => {
    if (toMetric === unitsMetric) return;
    if (toMetric) {
      // Switching to Metric: cleanly snap to nearest round metric increments
      const newM = minVerticalFt > 0 ? Math.max(50, Math.round((minVerticalFt * 0.3048) / 50) * 50) : 0;
      const newHa = minAreaAcres > 0 ? Math.max(25, Math.round((minAreaAcres * 0.404686) / 25) * 25) : 0;
      const newKm = minNordicMi > 0 ? Math.max(5, Math.round((minNordicMi * 1.60934) / 5) * 5) : 0;
      setMinVerticalM(newM);
      setMinAreaHa(newHa);
      setMinNordicKm(newKm);
      setUnitsMetric(true);
    } else {
      // Switching to Imperial: cleanly snap to nearest round imperial increments
      const newFt = minVerticalM > 0 ? Math.max(100, Math.round((minVerticalM * 3.28084) / 100) * 100) : 0;
      const newAc = minAreaHa > 0 ? Math.max(100, Math.round((minAreaHa * 2.47105) / 100) * 100) : 0;
      const newMi = minNordicKm > 0 ? Math.max(5, Math.round((minNordicKm * 0.621371) / 5) * 5) : 0;
      setMinVerticalFt(newFt);
      setMinAreaAcres(newAc);
      setMinNordicMi(newMi);
      setUnitsMetric(false);
    }
  };

  const handleToggleProjection = useCallback(() => {
    setEarthProjection((prev) => {
      const next = prev === 'globe' ? 'mercator' : 'globe';
      if (next === 'globe' && mapRef.current && mapRef.current.getZoom() < 5) {
        safeEaseTo(mapRef.current, { pitch: 0, duration: 400 });
        setMapPitch(0);
      }
      return next;
    });
  }, []);

  /* =========================================================================
     RENDER: EDWARD TUFTE × BERANN DAYLIGHT CARTOGRAPHY
     ========================================================================= */

  return (
    <div
      className={`fixed inset-0 ${
        isFullscreen ? 'z-50' : ''
      } overflow-hidden bg-[#FAF8F3] text-[#1C1B18] font-sans select-none`}
    >
      {/* 3D MAP CANVAS (ALWAYS 100% INSET-0, NEVER BLANK ON START) */}
      <div
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full z-0 bg-[#E8EFF2]"
      />

      {/* EDITORIAL TOP BAR (Desktop / iPad) */}
      {!isMobile && (
        <TopNavBar
          onResetToGlobal={handleResetToGlobalExtent}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          earthProjection={earthProjection}
          onToggleProjection={handleToggleProjection}
          mapMenuOpen={mapMenuOpen}
          onToggleMapMenu={() => {
            setMapMenuOpen((prev) => !prev);
            if (!mapMenuOpen) setLocatorOpen(false);
          }}
        />
      )}

      {/* MOBILE FULL-WIDTH TOP TITLE BAR (Phone portrait & landscape) */}
      {isMobile && (
      <header ref={mobileHeaderRef} className="fixed top-0 inset-x-0 z-20 h-[calc(44px+max(0px,env(safe-area-inset-top,0px)))] pt-[max(0px,env(safe-area-inset-top,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))] bg-[#F7F4ED] border-b border-[#D6D0C2] flex items-center justify-between select-none">
        <button
          type="button"
          onClick={handleResetToGlobalExtent}
          className="inline-flex items-center select-none shrink-0 cursor-pointer group p-0 bg-transparent border-0 focus:outline-hidden"
          title="Reset to Global Extent"
          aria-label="Snow Globe: Reset to Global Extent"
        >
          <span className="font-bold tracking-[0.16em] text-[15px] uppercase text-[#1C1B18] group-hover:text-[#B84A39] transition-colors leading-none">
            SNOW
          </span>
          <svg
            className="w-5 h-5 mx-1.5 shrink-0 -mt-0.5 group-hover:scale-105 transition-transform"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="12" cy="10.5" r="8" stroke="#1C1B18" strokeWidth="1.3" />
            <path d="M7 20H17" stroke="#1C1B18" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M8.5 18.5L7 20M15.5 18.5L17 20" stroke="#1C1B18" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M6 16L10.5 10L13.5 14L15 12L18 16" stroke="#5C5852" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            <polygon points="10.5,10 12,12 9,12" fill="#B84A39" />
            <circle cx="10" cy="6" r="0.75" fill="#B84A39" />
            <circle cx="14.5" cy="7.2" r="0.65" fill="#8A847C" />
            <circle cx="7.5" cy="9.5" r="0.5" fill="#8A847C" />
          </svg>
          <span className="font-bold tracking-[0.16em] text-[15px] uppercase text-[#1C1B18] group-hover:text-[#B84A39] transition-colors leading-none">
            GLOBE
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              setMapMenuOpen((prev) => !prev);
              if (!mapMenuOpen) {
                setMobileFilterPopoverOpen(false);
              }
            }}
            className="w-8 h-8 bg-[#FAF8F3] border border-[#D6D0C2] hover:border-[#2C2A27] rounded-md flex items-center justify-center text-[#1C1B18] cursor-pointer hover:bg-[#EFECE4] transition-colors shrink-0"
            title="Map basemaps & layers"
            aria-label="Toggle map layers and basemaps"
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>
      </header>
      )}

      {/* MOBILE COMPACT FILTER POPOVER (LIGHT SLIDING, SIMPLE EDITORIAL APPEARANCE) */}
      {isMobile && mobileFilterPopoverOpen && mobileSheetState !== 'full' && (
        <div
          ref={mobileFilterPopoverRef}
          className="fixed top-[calc(max(12px,env(safe-area-inset-top,0px))+86px)] left-[max(12px,env(safe-area-inset-left,0px))] right-[max(12px,env(safe-area-inset-right,0px))] sm:left-auto sm:right-3 sm:w-92 z-30 bg-[#FAF8F3] border border-[#2C2A27] rounded-md p-3.5 shadow-xl max-h-[calc(100dvh-7.5rem-max(0px,env(safe-area-inset-top,0px)))] overflow-y-auto animate-slide-down select-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-[#D6D0C2]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFilterPopoverOpen(false)}
                className="inline-flex items-center gap-1 px-2 py-1 -ml-1 text-xs font-bold text-[#1C1B18] hover:bg-[#EAE5D9] rounded-md cursor-pointer transition-colors"
                aria-label="Back to map"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span className="h-3.5 w-px bg-[#D6D0C2]" aria-hidden="true" />
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1B18] uppercase tracking-wider">
                <Sliders className="w-3.5 h-3.5 text-[#1C1B18]" />
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <span className="bg-[#B84A39] text-[#FAF8F3] text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums">
                    {activeFiltersCount}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs text-[#B84A39] font-bold hover:underline cursor-pointer mr-1"
                >
                  Reset All
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSetUnitsMetric(!unitsMetric)}
                className="px-2 py-1 text-xs font-bold text-[#1C1B18] bg-[#EAE5D9] hover:bg-[#DDD9CF] border border-[#D6D0C2] rounded-md cursor-pointer transition-colors select-none tabular-nums"
                title={
                  unitsMetric
                    ? 'Metric units active (°C, m, cm, ha, km). Click for Imperial (°F, ft)'
                    : 'Imperial units active (°F, ft, in, ac, mi). Click for Metric (°C, m)'
                }
                aria-label={
                  unitsMetric
                    ? 'Metric units active. Click to switch to Imperial (°F/ft)'
                    : 'Imperial units active. Click to switch to Metric (°C/m)'
                }
              >
                {unitsMetric ? '°C/m' : '°F/ft'}
              </button>
            </div>
          </div>

          {/* Filter Panel Content */}
          <FilterPanel
            activeFiltersCount={activeFiltersCount}
            onResetFilters={handleResetFilters}
            filteredCount={filteredResorts.length}
            showDownhill={showDownhill}
            onToggleDownhill={() => setShowDownhill(!showDownhill)}
            showNordic={showNordic}
            onToggleNordic={() => setShowNordic(!showNordic)}
            showHeliCat={showHeliCat}
            onToggleHeliCat={() => setShowHeliCat(!showHeliCat)}
            showTouring={showTouring}
            onToggleTouring={() => setShowTouring(!showTouring)}
            categoryFilterCounts={categoryFilterCounts}
            selectedPasses={selectedPasses}
            onTogglePass={handleTogglePass}
            onSetAllPasses={() => setSelectedPasses(ALL_PASS_NETWORKS)}
            onClearPasses={() => setSelectedPasses([])}
            unitsMetric={unitsMetric}
            minVerticalM={minVerticalM}
            onChangeMinVerticalM={setMinVerticalM}
            minVerticalFt={minVerticalFt}
            onChangeMinVerticalFt={setMinVerticalFt}
            minAreaHa={minAreaHa}
            onChangeMinAreaHa={setMinAreaHa}
            minAreaAcres={minAreaAcres}
            onChangeMinAreaAcres={setMinAreaAcres}
            minNordicKm={minNordicKm}
            onChangeMinNordicKm={setMinNordicKm}
            minNordicMi={minNordicMi}
            onChangeMinNordicMi={setMinNordicMi}
          />
        </div>
      )}

      {/* DESKTOP / IPAD DIRECTORY DOCK */}
      {!isMobile && (
      <LeftDock isOpen={leftDockOpen} onToggle={() => setLeftDockOpen(!leftDockOpen)}>
        {panelView === 'profile' && selectedResort ? (
          <MountainProfile
            resort={selectedResort}
            unitsMetric={unitsMetric}
            onDeselect={handleDeselectResort}
          />
        ) : (
          <DirectoryList
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortClick={handleSortClick}
            showNordic={showNordic}
            showDownhill={showDownhill}
            showHeliCat={showHeliCat}
            showTouring={showTouring}
            directoryScope={directoryScope}
            onScopeChange={setDirectoryScope}
            filteredResortsCount={filteredResorts.length}
            inViewResortsCount={inViewResorts.length}
            displayedResorts={displayedResorts}
            selectedResort={selectedResort}
            selectedResortId={selectedResortId}
            unitsMetric={unitsMetric}
            onSetUnitsMetric={handleSetUnitsMetric}
            matchingPeaks={matchingPeaks}
            onSelectPeak={handleSelectPeak}
            matchingLookouts={matchingLookouts}
            onSelectLookout={handleSelectLookout}
            onSelectResort={handleSelectResort}
            onDeselectResort={handleDeselectResort}
            onViewProfile={() => setPanelView('profile')}
            activeFiltersCount={activeFiltersCount}
            onResetFilters={handleResetFilters}
            onToggleDownhill={() => setShowDownhill(!showDownhill)}
            onToggleNordic={() => setShowNordic(!showNordic)}
            onToggleHeliCat={() => setShowHeliCat(!showHeliCat)}
            onToggleTouring={() => setShowTouring(!showTouring)}
            categoryFilterCounts={categoryFilterCounts}
            selectedPasses={selectedPasses}
            onTogglePass={handleTogglePass}
            onSetAllPasses={() => setSelectedPasses(ALL_PASS_NETWORKS)}
            onClearPasses={() => setSelectedPasses([])}
            minVerticalM={minVerticalM}
            onChangeMinVerticalM={setMinVerticalM}
            minVerticalFt={minVerticalFt}
            onChangeMinVerticalFt={setMinVerticalFt}
            minAreaHa={minAreaHa}
            onChangeMinAreaHa={setMinAreaHa}
            minAreaAcres={minAreaAcres}
            onChangeMinAreaAcres={setMinAreaAcres}
            minNordicKm={minNordicKm}
            onChangeMinNordicKm={setMinNordicKm}
            minNordicMi={minNordicMi}
            onChangeMinNordicMi={setMinNordicMi}
          />
        )}
      </LeftDock>
      )}

      {/* MOBILE UNIFIED MOUNTAIN GUIDE (BOTTOM SHEET - Phone portrait & landscape) */}
      {isMobile && (
      <MobileSheet
        mobileSheetState={mobileSheetState}
        onSetMobileSheetState={setMobileSheetState}
        selectedResort={selectedResort}
        selectedTrail={selectedTrail}
        panelView={panelView}
        filteredResortsCount={filteredResorts.length}
        inViewResortsCount={inViewResorts.length}
        activeFiltersCount={activeFiltersCount}
        unitsMetric={unitsMetric}
      >
        {panelView === 'profile' && selectedResort ? (
          <MountainProfile
            resort={selectedResort}
            unitsMetric={unitsMetric}
            onDeselect={handleDeselectResort}
          />
        ) : (
          <DirectoryList
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortClick={handleSortClick}
            showNordic={showNordic}
            showDownhill={showDownhill}
            showHeliCat={showHeliCat}
            showTouring={showTouring}
            directoryScope={directoryScope}
            onScopeChange={setDirectoryScope}
            filteredResortsCount={filteredResorts.length}
            inViewResortsCount={inViewResorts.length}
            displayedResorts={displayedResorts}
            selectedResort={selectedResort}
            selectedResortId={selectedResortId}
            unitsMetric={unitsMetric}
            onSetUnitsMetric={handleSetUnitsMetric}
            matchingPeaks={matchingPeaks}
            onSelectPeak={handleSelectPeak}
            matchingLookouts={matchingLookouts}
            onSelectLookout={handleSelectLookout}
            onSelectResort={handleSelectResort}
            onDeselectResort={handleDeselectResort}
            onViewProfile={() => setPanelView('profile')}
            onResetToGlobal={handleResetToGlobalExtent}
            isFiltersOpen={mobileFiltersOpen}
            onToggleFilters={() => setMobileFiltersOpen((prev) => !prev)}
            onCloseFilters={() => setMobileFiltersOpen(false)}
            activeFiltersCount={activeFiltersCount}
            onResetFilters={handleResetFilters}
            onToggleDownhill={() => setShowDownhill(!showDownhill)}
            onToggleNordic={() => setShowNordic(!showNordic)}
            onToggleHeliCat={() => setShowHeliCat(!showHeliCat)}
            onToggleTouring={() => setShowTouring(!showTouring)}
            categoryFilterCounts={categoryFilterCounts}
            selectedPasses={selectedPasses}
            onTogglePass={handleTogglePass}
            onSetAllPasses={() => setSelectedPasses(ALL_PASS_NETWORKS)}
            onClearPasses={() => setSelectedPasses([])}
            minVerticalM={minVerticalM}
            onChangeMinVerticalM={setMinVerticalM}
            minVerticalFt={minVerticalFt}
            onChangeMinVerticalFt={setMinVerticalFt}
            minAreaHa={minAreaHa}
            onChangeMinAreaHa={setMinAreaHa}
            minAreaAcres={minAreaAcres}
            onChangeMinAreaAcres={setMinAreaAcres}
            minNordicKm={minNordicKm}
            onChangeMinNordicKm={setMinNordicKm}
            minNordicMi={minNordicMi}
            onChangeMinNordicMi={setMinNordicMi}
          />
        )}
      </MobileSheet>
      )}

      {/* FLOATING TOP-LEFT REGIONAL LOCATOR */}
      <div
        className={`${isMobile ? 'fixed' : 'absolute'} top-[calc(max(0px,env(safe-area-inset-top,0px))+56px)] ${
          isMobile
            ? 'left-[max(12px,env(safe-area-inset-left,0px))]'
            : leftDockOpen
            ? 'left-[calc(max(0px,env(safe-area-inset-left,0px))+356px)] lg:left-[calc(max(0px,env(safe-area-inset-left,0px))+420px)]'
            : 'left-[calc(max(12px,env(safe-area-inset-left,0px))+24px)]'
        } z-20 flex items-start gap-2 transition-[left,opacity] duration-200 ease-out select-none ${
          mobileSheetState === 'full' ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <div className="[@media(max-height:500px)]:hidden">
          <RegionalLocator
            locatorOpen={locatorOpen}
            onToggleLocator={() => {
              setLocatorOpen(!locatorOpen);
              if (!locatorOpen) setMapMenuOpen(false);
            }}
            onCloseLocator={() => setLocatorOpen(false)}
            selectedResort={selectedResort}
            mapCenter={mapCenter}
            mapZoom={mapZoom}
            mapBearing={mapBearing}
            viewportBounds={viewportBounds}
            resorts={resorts}
          />
        </div>
      </div>

      {/* FLOATING TOP-RIGHT NAVIGATION CONTROLS (ZOOM, NORTH, LOCATE — Mobile & Desktop) */}
      <div
        className={`${
          isMobile
            ? 'fixed top-[calc(max(0px,env(safe-area-inset-top,0px))+56px)] right-[max(12px,env(safe-area-inset-right,0px))]'
            : 'absolute top-[calc(max(0px,env(safe-area-inset-top,0px))+56px)] right-[max(16px,env(safe-area-inset-right,0px))]'
        } z-20 transition-opacity duration-200 select-none ${
          mobileSheetState === 'full' ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <NavigationControls
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetNorth={handleResetNorth}
          mapBearing={mapBearing}
          onLocateUser={handleLocateUser}
          isLocating={isLocating}
          hasLocation={!!userLocation}
        />
      </div>

      {/* FLOATING TOP-RIGHT CARTO & MAP SETTINGS */}
      <BasemapMenu
        mapMenuOpen={mapMenuOpen}
        onToggleMenu={() => {
          setMapMenuOpen(!mapMenuOpen);
          if (!mapMenuOpen) setLocatorOpen(false);
        }}
        onCloseMenu={() => setMapMenuOpen(false)}
        basemapMode={basemapMode}
        onSelectBasemap={setBasemapMode}
        earthProjection={earthProjection}
        onSelectProjection={(mode) => {
          setEarthProjection(mode);
          if (mode === 'globe' && mapRef.current && mapRef.current.getZoom() < 5) {
            safeEaseTo(mapRef.current, { pitch: 0, duration: 400 });
            setMapPitch(0);
          }
        }}
        showPeaks={showPeaks}
        onTogglePeaks={() => setShowPeaks((prev) => !prev)}
        showPasses={showPasses}
        onTogglePasses={() => setShowPasses((prev) => !prev)}
        showHuts={showHuts}
        onToggleHuts={() => setShowHuts((prev) => !prev)}
        showHeritage={showHeritage}
        onToggleHeritage={() => setShowHeritage((prev) => !prev)}
        showLookouts={showLookouts}
        onToggleLookouts={() => setShowLookouts((prev) => !prev)}
        showTouring={showTouring}
        onToggleTouring={() => setShowTouring((prev) => !prev)}
        showHighways={showHighways}
        onToggleHighways={() => setShowHighways((prev) => !prev)}
        showLongTrails={showLongTrails}
        onToggleLongTrails={() => setShowLongTrails((prev) => !prev)}
        showCountryOutlines={showCountryOutlines}
        onToggleCountryOutlines={() => setShowCountryOutlines((prev) => !prev)}
        showNationalParks={showNationalParks}
        onToggleNationalParks={() => setShowNationalParks((prev) => !prev)}
        terrainExaggeration={terrainExaggeration}
        onChangeTerrainExaggeration={handleTerrainExaggerationChange}
        terrainOverlay={terrainOverlay}
        onSelectTerrainOverlay={setTerrainOverlay}
        terrainOverlayOpacity={terrainOverlayOpacity}
        onChangeTerrainOverlayOpacity={setTerrainOverlayOpacity}
        isMobile={isMobile}
      />

      {/* CARTOGRAPHIC MAP FURNITURE: ALTERNATING BAR SCALE & LEGEND */}
      {!isMobile && (
        <CartographicLegend
          mapLegendOpen={mapLegendOpen}
          onToggleLegend={() => setMapLegendOpen(!mapLegendOpen)}
          onCloseLegend={() => setMapLegendOpen(false)}
          leftDockOpen={leftDockOpen}
          mapScale={mapScale}
          cameraAltitudeMeters={cameraAltitudeMeters}
          unitsMetric={unitsMetric}
        />
      )}

      {/* UNIFIED CARTOGRAPHIC NAVIGATION GIMBAL & COMPASS INSTRUMENT */}
      {!isMobile && (
        <CompassGimbal
          mapBearing={mapBearing}
          mapPitch={mapPitch}
          is3D={is3D}
          isCompassDragging={isCompassDragging}
          isTiltDragging={isTiltDragging}
          onCompassMouseDown={handleCompassMouseDown}
          onResetNorth={handleResetNorth}
          onTiltMouseDown={handleTiltMouseDown}
          onToggle3D={handleToggle3D}
          onFlattenMap={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!mapRef.current) return;
            safeEaseTo(mapRef.current, { bearing: 0, pitch: 0, duration: 400 });
            setMapBearing(0);
            setMapPitch(0);
            mapRef.current.setRenderWorldCopies(false);
          }}
        />
      )}

      {/* MAP DATA ATTRIBUTION */}
      <AttributionBadge
        isOpen={attributionOpen}
        onToggle={() => setAttributionOpen(!attributionOpen)}
        onClose={() => setAttributionOpen(false)}
      />

      {/* CLICK-ACTIVATED RUN & LIFT INSPECTION CARD */}
      {selectedTrail && (
        <TrailProfileCard
          trail={selectedTrail}
          unitsMetric={unitsMetric}
          onClose={handleDeselectTrail}
          screenPos={selectedTrailScreenPos}
          leftDockOpen={leftDockOpen}
          isMobile={isMobile}
        />
      )}
    </div>
  );
}
