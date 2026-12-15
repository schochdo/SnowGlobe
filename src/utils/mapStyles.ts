import type { StyleSpecification } from 'maplibre-gl';
import type { EarthProjectionMode, BasemapMode, TerrainOverlayMode } from '../types';

export const OSM_VECTOR_LAYER_IDS = [
  'osm-vector-landcover-wood',
  'osm-vector-landcover-grass',
  'osm-vector-landcover-ice',
  'osm-vector-park',
  'osm-vector-water',
  'osm-vector-waterway',
  'osm-vector-building',
  'osm-vector-road-minor',
  'osm-vector-road-major',
  'osm-vector-road-highway',
  'osm-vector-road-label',
  'osm-vector-water-label',
  'osm-vector-place-label',
] as const;

export const createMapStyle = (
  earthProjection: EarthProjectionMode,
  basemapMode: BasemapMode,
  terrainOverlay: TerrainOverlayMode = 'none',
  terrainOverlayOpacity: number = 0.65,
  showCountryOutlines: boolean = false,
  showHillshade: boolean = true
): StyleSpecification => {
  const osmVis = basemapMode === 'osm' ? 'visible' : 'none';

  return {
    version: 8,
    projection: { type: earthProjection },
    glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
    sources: {
      // 1. Esri World Imagery (Standard) — High-res sub-meter resort orthoimagery (pre-warmed from z10 underneath Cloudless)
      'satellite-tiles': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        minzoom: 10,
        maxzoom: 17,
        attribution: 'Esri Satellite',
      },
      // 1b. EOX Sentinel-2 Cloudless 2024 — Seamless global summer satellite mosaic (zero patchwork seams)
      'cloudless-tiles': {
        type: 'raster',
        tiles: [
          'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',
        ],
        tileSize: 256,
        maxzoom: 14,
        attribution: '© EOX Sentinel-2 Cloudless 2024',
      },
      // 2. OpenFreeMap Global Vector Tiles (OpenMapTiles schema — crisp roads, water, parks & upright labels at all 360° bearings)
      'openfreemap': {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution: '© OpenFreeMap © OpenMapTiles © OpenStreetMap',
      },
      // 3. Esri World Topo Map (Real topographic contours, passes, and terrain detail from z=0 to z=19)
      'topo-tiles': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 17,
        attribution: 'Esri Topo',
      },
      // 4. Mapterhorn Global DEM (Copernicus GLO-30 + JAXA void-free 3D elevation mesh)
      // Unified source for both 3D terrain extrusion and 2D hillshade relief shading
      'terrain-dem': {
        type: 'raster-dem',
        tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
        encoding: 'terrarium',
        tileSize: 512,
        maxzoom: 15,
        attribution: '© Mapterhorn',
      },
      // 5. Dynamic Client-Side Slope Angle Overlay (CalTopo Avalanche Grade 0° - 90°)
      'slope-tiles': {
        type: 'raster',
        tiles: ['slope://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
        tileSize: 512,
        maxzoom: 15,
        attribution: '© Snow Globe Terrain Analysis',
      },
      // 8. Dynamic Client-Side Aspect Compass Solar Exposure Overlay (N, E, S, W)
      'aspect-tiles': {
        type: 'raster',
        tiles: ['aspect://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
        tileSize: 512,
        maxzoom: 15,
        attribution: '© Snow Globe Terrain Analysis',
      },
    },
    layers: [
      // Base Canvas Background — prevents harsh white rectangular flashes while raster tiles load or swap
      {
        id: 'base-canvas-background',
        type: 'background',
        paint: {
          'background-color': (basemapMode === 'satellite' || basemapMode === 'cloudless') ? '#1e2824' : '#e6e2d8',
        },
      },
      // Base 1a: Satellite 3D High-Res Ortho (Esri World Imagery, z10–z18)
      // Tonally converged with Sentinel-2 across z11.8–z13.6 so the cross-fade has zero hue or luminance jump,
      // then further chroma-compressed at z15+ to soften seasonal flightline differences under bright ski pistes.
      {
        id: 'basemap-satellite',
        type: 'raster',
        source: 'satellite-tiles',
        minzoom: 10,
        layout: { visibility: (basemapMode === 'satellite' || basemapMode === 'cloudless') ? 'visible' : 'none' },
        paint: {
          'raster-saturation': [
            'interpolate', ['linear'], ['zoom'],
            11.0, -0.26,
            13.6, -0.33,
            15.5, -0.42,
          ],
          'raster-contrast': [
            'interpolate', ['linear'], ['zoom'],
            11.0, 0.02,
            13.6, -0.05,
            15.5, -0.09,
          ],
          'raster-brightness-min': [
            'interpolate', ['linear'], ['zoom'],
            11.0, 0.12,
            15.0, 0.12,
          ],
          'raster-brightness-max': 0.91,
          'raster-fade-duration': 0,
        },
      },
      // Base 1b: Satellite 3D Seamless Macro/Regional Mosaic (EOX Sentinel-2 Cloudless 2024, z0–z13.6)
      // Zero patchwork seams from globe to mountain-range scale; glides out before its native z14 ceiling
      // while matching Esri's exact black-point (0.12), white-point (0.91), contrast (-0.05), and saturation (-0.33).
      {
        id: 'basemap-cloudless',
        type: 'raster',
        source: 'cloudless-tiles',
        maxzoom: 14,
        layout: { visibility: (basemapMode === 'satellite' || basemapMode === 'cloudless') ? 'visible' : 'none' },
        paint: {
          'raster-saturation': [
            'interpolate', ['linear'], ['zoom'],
            4.0, -0.08,
            9.0, -0.16,
            11.8, -0.26,
            13.6, -0.33,
          ],
          'raster-contrast': [
            'interpolate', ['linear'], ['zoom'],
            4.0, 0.08,
            9.0, 0.04,
            11.8, 0.01,
            13.6, -0.05,
          ],
          'raster-brightness-min': [
            'interpolate', ['linear'], ['zoom'],
            4.0, 0.11,
            11.8, 0.13,
            13.6, 0.12,
          ],
          'raster-brightness-max': [
            'interpolate', ['linear'], ['zoom'],
            4.0, 0.96,
            11.8, 0.92,
            13.6, 0.91,
          ],
          'raster-opacity': [
            'interpolate', ['linear'], ['zoom'],
            11.8, 1.0,
            12.4, 0.80,
            13.0, 0.42,
            13.6, 0.0,
          ],
          'raster-fade-duration': 0,
        },
      },
      // Base 2: OpenStreetMap Vector (OpenFreeMap — crisp roads, water, parks & upright labels at every 360° bearing)
      {
        id: 'osm-vector-landcover-wood',
        type: 'fill',
        source: 'openfreemap',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'wood'],
        layout: { visibility: osmVis },
        paint: { 'fill-color': '#d7e2cf', 'fill-opacity': 0.7 },
      },
      {
        id: 'osm-vector-landcover-grass',
        type: 'fill',
        source: 'openfreemap',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'grass'],
        layout: { visibility: osmVis },
        paint: { 'fill-color': '#e2ebd9', 'fill-opacity': 0.55 },
      },
      {
        id: 'osm-vector-landcover-ice',
        type: 'fill',
        source: 'openfreemap',
        'source-layer': 'landcover',
        filter: ['==', ['get', 'class'], 'ice'],
        layout: { visibility: osmVis },
        paint: { 'fill-color': '#f1f6f9', 'fill-opacity': 0.85 },
      },
      {
        id: 'osm-vector-park',
        type: 'fill',
        source: 'openfreemap',
        'source-layer': 'park',
        layout: { visibility: osmVis },
        paint: { 'fill-color': '#d2e2c8', 'fill-opacity': 0.45 },
      },
      {
        id: 'osm-vector-water',
        type: 'fill',
        source: 'openfreemap',
        'source-layer': 'water',
        layout: { visibility: osmVis },
        paint: { 'fill-color': '#b7d4e8' },
      },
      {
        id: 'osm-vector-waterway',
        type: 'line',
        source: 'openfreemap',
        'source-layer': 'waterway',
        layout: { visibility: osmVis, 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#9dc3de',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 2],
        },
      },
      {
        id: 'osm-vector-building',
        type: 'fill',
        source: 'openfreemap',
        'source-layer': 'building',
        minzoom: 13,
        layout: { visibility: osmVis },
        paint: { 'fill-color': '#d8d2c5', 'fill-opacity': 0.75, 'fill-outline-color': '#c4bdb0' },
      },
      {
        id: 'osm-vector-road-minor',
        type: 'line',
        source: 'openfreemap',
        'source-layer': 'transportation',
        minzoom: 11,
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]],
        layout: { visibility: osmVis, 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#ffffff',
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.7, 15, 2.5],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'osm-vector-road-major',
        type: 'line',
        source: 'openfreemap',
        'source-layer': 'transportation',
        minzoom: 7,
        filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary', 'primary']]],
        layout: { visibility: osmVis, 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#f7e3a8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.8, 12, 2.5, 16, 5.5],
        },
      },
      {
        id: 'osm-vector-road-highway',
        type: 'line',
        source: 'openfreemap',
        'source-layer': 'transportation',
        minzoom: 5,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]],
        layout: { visibility: osmVis, 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#e9b775',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.0, 10, 2.5, 15, 6.5],
        },
      },
      {
        id: 'osm-vector-road-label',
        type: 'symbol',
        source: 'openfreemap',
        'source-layer': 'transportation_name',
        minzoom: 11,
        layout: {
          visibility: osmVis,
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Open Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 9.5, 15, 11.5],
          'text-keep-upright': true,
          'text-rotation-alignment': 'map',
          'text-pitch-alignment': 'viewport',
        },
        paint: {
          'text-color': '#4a463f',
          'text-halo-color': '#f7f4ed',
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'osm-vector-water-label',
        type: 'symbol',
        source: 'openfreemap',
        'source-layer': 'water_name',
        minzoom: 8,
        layout: {
          visibility: osmVis,
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Open Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 13, 12],
          'text-rotation-alignment': 'viewport',
          'text-pitch-alignment': 'map',
        },
        paint: {
          'text-color': '#457194',
          'text-halo-color': '#edf4f9',
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'osm-vector-place-label',
        type: 'symbol',
        source: 'openfreemap',
        'source-layer': 'place',
        minzoom: 5,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'hamlet']]],
        layout: {
          visibility: osmVis,
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
          'text-font': ['Open Sans Bold'],
          'text-size': [
            'match', ['get', 'class'],
            'city', 13,
            'town', 11.5,
            10,
          ],
          'text-rotation-alignment': 'viewport',
          'text-pitch-alignment': 'viewport',
        },
        paint: {
          'text-color': '#2c2a27',
          'text-halo-color': '#faf8f3',
          'text-halo-width': 1.8,
        },
      },
      // Base 3: Alpine Topo Map (Clean contours, summits, elevations & passes from z=0 to z=19)
      {
        id: 'basemap-topo',
        type: 'raster',
        source: 'topo-tiles',
        layout: { visibility: basemapMode === 'topo' ? 'visible' : 'none' },
        paint: {
          'raster-contrast': 0.1,
          'raster-saturation': 0.12,
          'raster-brightness-min': 0.05,
          'raster-opacity': 1.0,
          'raster-fade-duration': 0,
        },
      },
      // Berann Alpine Tint Wash — subtle continental atmospheric wash; clears completely by z10.5 before cross-fade
      {
        id: 'berann-tint-wash',
        type: 'background',
        layout: { visibility: (basemapMode === 'satellite' || basemapMode === 'cloudless') ? 'visible' : 'none' },
        paint: {
          'background-color': '#1c2a24',
          'background-opacity': [
            'interpolate', ['linear'], ['zoom'],
            4, 0.08,
            8, 0.04,
            10.5, 0.0,
          ],
        },
      },
      // Satellite DEM Hillshade Glaze — continuous 3D Mapterhorn relief shading across both Sentinel-2 & Esri
      // Binds the z11.8–z13.6 cross-fade under one light source and masks ortho flightline exposure seams
      {
        id: 'satellite-hillshade-glaze',
        type: 'hillshade',
        source: 'terrain-dem',
        minzoom: 6,
        layout: {
          visibility: (basemapMode === 'satellite' || basemapMode === 'cloudless') && showHillshade ? 'visible' : 'none',
        },
        paint: {
          'hillshade-exaggeration': [
            'interpolate', ['linear'], ['zoom'],
            6, 0.12,
            11, 0.18,
            13.5, 0.16,
            16, 0.11,
          ],
          'hillshade-illumination-anchor': 'viewport',
          'hillshade-illumination-direction': 325,
          'hillshade-shadow-color': '#0b1d30',
          'hillshade-highlight-color': '#fff8e7',
          'hillshade-accent-color': '#1a302b',
        },
      },
      // Alpine Berann-Glazed Hillshade — warm sunlit ridges, Prussian-blue shadows, oblique upper-left light
      {
        id: 'alpine-painted-hillshade',
        type: 'hillshade',
        source: 'terrain-dem',
        layout: { visibility: basemapMode === 'topo' ? 'visible' : 'none' },
        paint: {
          // Zoom-scaled exaggeration: macro ranges look sculpted; close-up resort views stay clean
          'hillshade-exaggeration': [
            'interpolate', ['linear'], ['zoom'],
            5, 0.45,
            12, 0.35,
            15, 0.20,
          ],
          // Viewport-anchored: light always rakes from upper-left regardless of camera bearing
          'hillshade-illumination-anchor': 'viewport',
          'hillshade-illumination-direction': 325,
          // Prussian blue shadows (Berann signature)
          'hillshade-shadow-color': '#0b1d30',
          // Warm golden-cream alpenglow on lit ridges
          'hillshade-highlight-color': '#fff3d1',
          // Subtle steep-rock/gully accent in dark alpine green
          'hillshade-accent-color': '#1a302b',
        },
      },
      // Berann Glaze for OSM Vector mode
      {
        id: 'hillshade-relief',
        type: 'hillshade',
        source: 'terrain-dem',
        layout: { visibility: basemapMode === 'osm' && showHillshade ? 'visible' : 'none' },
        paint: {
          'hillshade-exaggeration': [
            'interpolate', ['linear'], ['zoom'],
            5, 0.40,
            12, 0.30,
            15, 0.18,
          ],
          'hillshade-illumination-anchor': 'viewport',
          'hillshade-illumination-direction': 325,
          'hillshade-shadow-color': '#0b1d30',
          'hillshade-highlight-color': '#fff3d1',
          'hillshade-accent-color': '#1a302b',
        },
      },
    // Overlay 1: Dynamic Slope Angle Layer
    {
      id: 'overlay-slope',
      type: 'raster',
      source: 'slope-tiles',
      layout: { visibility: terrainOverlay === 'slope' ? 'visible' : 'none' },
      paint: {
        'raster-opacity': terrainOverlayOpacity,
        'raster-fade-duration': 150,
      },
    },
    // Overlay 2: Dynamic Aspect Compass Exposure Layer
    {
      id: 'overlay-aspect',
      type: 'raster',
      source: 'aspect-tiles',
      layout: { visibility: terrainOverlay === 'aspect' ? 'visible' : 'none' },
      paint: {
        'raster-opacity': terrainOverlayOpacity,
        'raster-fade-duration': 150,
      },
    },
  ],
  };
};
