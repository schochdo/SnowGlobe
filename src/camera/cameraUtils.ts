import type { Map as MapLibreMap } from 'maplibre-gl';
import { CAMERA_CONSTANTS } from './types';

export const DEFAULT_NORTH_AMERICA_CENTER: [number, number] = [-105.55, 39.0];
export const MAX_VALID_LAT = 85.051129;

export function planetScaleAtLat(latDeg: number): number {
  return Math.cos((Math.min(Math.abs(latDeg), MAX_VALID_LAT) * Math.PI) / 180);
}

export function getLatitudeZoomAdjustment(fromLatDeg: number, toLatDeg: number): number {
  return Math.log2(planetScaleAtLat(toLatDeg) / planetScaleAtLat(fromLatDeg));
}

export function getMinZoomAtLatitude(
  map: MapLibreMap,
  latDeg: number,
  baseMinZoom: number = 1.0
): number {
  const isGlobe = (map as any).getProjection?.()?.type === 'globe';
  return isGlobe ? baseMinZoom + Math.log2(planetScaleAtLat(latDeg)) : baseMinZoom;
}

/**
 * Normalizes bearing in degrees to [0, 360)
 */
export function normalizeBearing(bearing: number): number {
  const mod = bearing % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Clamps pitch angle to MapLibre's supported 3D range [0°, 85°].
 */
export function clampPitch(pitch: number, _zoom?: number): number {
  return Math.max(CAMERA_CONSTANTS.MIN_PITCH_DEG, Math.min(CAMERA_CONSTANTS.MAX_PITCH_DEG, pitch));
}

/**
 * Checks if the currently focused DOM element is an editable form field
 */
export function isInputElementFocused(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable;
}

/**
 * Calculates geographic lat/lng displacement given bearing, forward/strafe inputs, speed, and dt
 */
export function computeGeographicDisplacement(
  center: { lng: number; lat: number },
  bearingDeg: number,
  moveForward: number,
  moveStrafe: number,
  speedMps: number,
  dt: number
): { deltaLat: number; deltaLng: number; nextLat: number; nextLng: number } {
  const len = Math.hypot(moveForward, moveStrafe);
  if (len === 0) {
    return { deltaLat: 0, deltaLng: 0, nextLat: center.lat, nextLng: center.lng };
  }

  // Clamp diagonal magnitude to 1 while preserving proportional sub-unit smoothed inputs
  const invScale = len > 1 ? 1 / len : 1;
  const normForward = moveForward * invScale;
  const normStrafe = moveStrafe * invScale;
  const bearingRad = (bearingDeg * Math.PI) / 180;
  const distMeters = speedMps * dt;

  const sinB = Math.sin(bearingRad);
  const cosB = Math.cos(bearingRad);
  const deltaEastMeters = (sinB * normForward + cosB * normStrafe) * distMeters;
  const deltaNorthMeters = (cosB * normForward - sinB * normStrafe) * distMeters;

  const latRad = (center.lat * Math.PI) / 180;
  const metersPerDegLat = CAMERA_CONSTANTS.METERS_PER_DEG_LAT;
  const metersPerDegLng = metersPerDegLat * Math.max(0.1, Math.cos(latRad));

  const deltaLat = deltaNorthMeters / metersPerDegLat;
  const deltaLng = deltaEastMeters / metersPerDegLng;

  const nextLat = Math.max(-85, Math.min(85, center.lat + deltaLat));
  const nextLng = center.lng + deltaLng;

  return { deltaLat, deltaLng, nextLat, nextLng };
}

/**
 * Samples terrain elevation under camera and ahead along trajectory to detect terrain collisions
 */
export function sampleTerrainObstacle(
  map: MapLibreMap,
  camLng: number,
  camLat: number,
  lookaheadLng: number,
  lookaheadLat: number
): number {
  const groundCam = map.queryTerrainElevation([camLng, camLat]);
  const groundAheadCam = map.queryTerrainElevation([lookaheadLng, lookaheadLat]);

  let maxGround = -Infinity;
  if (groundCam !== null && groundCam !== undefined && isFinite(groundCam)) {
    maxGround = Math.max(maxGround, groundCam);
  }
  if (groundAheadCam !== null && groundAheadCam !== undefined && isFinite(groundAheadCam)) {
    maxGround = Math.max(maxGround, groundAheadCam);
  }
  return maxGround;
}

/**
 * Calculates the exact MapLibre zoom level required for the 3D globe sphere to fill
 * a given target percentage (default ~84%) of the visible unpadded viewport area without
 * touching or overlapping UI chrome (left directory dock, top navbar, control buttons).
 *
 * @param windowWidth - Window inner width in CSS pixels
 * @param windowHeight - Window inner height in CSS pixels
 * @param isMobile - Whether running on a mobile viewport (<768px)
 * @param dockOpen - Whether the desktop left dock is open (404px width)
 * @param centerLat - Center latitude in degrees (defaults to 39.0 for Colorado focus)
 * @param targetRatio - Target ratio of the constraining viewport dimension (defaults to 0.84)
 */
export function computeGlobeFitZoom(
  windowWidth: number,
  windowHeight: number,
  isMobile: boolean,
  dockOpen: boolean,
  centerLat: number = 39.0,
  targetRatio: number = 0.84
): number {
  const leftPad = isMobile ? 0 : (dockOpen ? 404 : 20);
  const rightPad = 0;
  const topPad = 44;
  const bottomPad = isMobile ? 56 : 0;

  const availW = Math.max(300, windowWidth - leftPad - rightPad);
  const availH = Math.max(300, windowHeight - topPad - bottomPad);
  const availDim = Math.min(availW, availH);

  // MapLibre vertical perspective globe geometry:
  // fov is 36.87 degrees (0.643501 rad)
  // cameraToCenterDistance = 0.5 / tan(fov / 2) * availDim
  const fov = 36.87 * (Math.PI / 180);
  const c2c = (0.5 / Math.tan(fov / 2)) * availDim;

  const targetDiameter = availDim * targetRatio;
  const targetScreenRadius = targetDiameter / 2;

  // Screen projection: tan(theta) = targetScreenRadius / c2c
  const tanTheta = targetScreenRadius / c2c;
  const sinTheta = Math.sin(Math.atan(tanTheta));

  // Sphere geometry: sin(theta) = R / (c2c + R) => R = (c2c * sinTheta) / (1 - sinTheta)
  const R = (c2c * sinTheta) / Math.max(0.001, 1 - sinTheta);

  // MapLibre globe radius formula: R = worldSize / (2 * PI) / cos(centerLat)
  // worldSize = 512 * 2^zoom => zoom = log2(worldSize / 512)
  const clampedLat = Math.min(Math.abs(centerLat), 85);
  const cosLat = Math.cos(clampedLat * (Math.PI / 180));
  const worldSize = R * 2 * Math.PI * cosLat;
  const calculatedZoom = Math.log2(worldSize / 512);

  return Math.max(1.0, Math.min(3.0, Math.round(calculatedZoom * 100) / 100));
}

/**
 * Performs an atomic `map.jumpTo` while preserving `centerElevation` whenever MapLibre's
 * `elevationFreeze` is currently active over 3D Mercator terrain.
 *
 * MapLibre's `Camera.jumpTo` unconditionally overwrites `tr.elevation` with `DEM(center)`
 * whenever `options.elevation` is omitted — even when `elevationFreeze === true`. Passing
 * the current center elevation prevents trackpad twists, Shift/Alt wheel scrolls, and
 * compass/gimbal drags from snapping vertically if the camera is looking above the horizon.
 */
export function jumpToPreservingFrozenElevation(
  map: MapLibreMap,
  options: Record<string, any>
): void {
  const cam = (map as any)._camera;
  const tr = cam?.transform;
  if (
    options.elevation === undefined &&
    cam?.elevationFreeze &&
    map.terrain &&
    tr
  ) {
    const curElev = map.getCenterElevation?.();
    if (curElev !== null && curElev !== undefined && isFinite(curElev)) {
      map.jumpTo({ ...options, elevation: curElev });
      return;
    }
  }
  map.jumpTo(options);
}
