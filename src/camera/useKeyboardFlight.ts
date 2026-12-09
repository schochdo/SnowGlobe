import { useEffect, useRef } from 'react';
import { LngLat } from 'maplibre-gl';
import type { UseKeyboardFlightOptions } from './types';
import { NAVIGATION_KEY_SET, CAMERA_CONSTANTS } from './types';
import {
  normalizeBearing,
  clampPitch,
  isInputElementFocused,
  computeGeographicDisplacement,
  sampleTerrainObstacle,
  planetScaleAtLat,
  getLatitudeZoomAdjustment,
  getMinZoomAtLatitude,
} from './cameraUtils';
import { cameraStateMachine } from './cameraStateMachine';

const INPUT_SMOOTH_RATE = 28.0; // ~35ms overdamped time constant (zero overshoot, crisp response)
const RESIDUAL_EPSILON = 0.008;
const REF_COS_LAT = Math.cos((39 * Math.PI) / 180);

/**
 * 60 FPS Keyboard Camera Flight Hook
 *
 * Unified single-pass 3D camera kinematics:
 * - Commits at most ONE atomic `map.jumpTo` per animation frame so rotation (A/D),
 *   pitch (W/S), zoom (Z/X), vertical elevator (Q/E), and horizontal panning (Arrows)
 *   never clobber `centerElevation` or fight each other mid-frame.
 * - Maintains a continuous `gesture` elevation hold across all active flight axes so
 *   tapping or releasing arrow keys while rotating with A/D produces zero vertical bounce.
 * - Probes the true 3D camera-eye trajectory (including orbital swing from A/D and
 *   translational glide from Arrow keys) to lift smoothly over ridges without mutating
 *   user zoom or pitch.
 * - Settles center back onto the terrain surface along the exact camera ray ONLY when
 *   verified to preserve 3D camera-eye position (< 0.5m) and pitch (< 0.05°).
 */
export function useKeyboardFlight({
  map,
  isLoaded,
  onAltitudeChange,
  onBearingChange,
  onPitchChange,
  onModeChange,
}: UseKeyboardFlightOptions): void {
  const callbacksRef = useRef({
    onAltitudeChange,
    onBearingChange,
    onPitchChange,
    onModeChange,
  });

  useEffect(() => {
    callbacksRef.current = {
      onAltitudeChange,
      onBearingChange,
      onPitchChange,
      onModeChange,
    };
  });

  useEffect(() => {
    if (!isLoaded || !map) return;

    try {
      map.keyboard.disable();
    } catch (_) {}

    const activeKeys = new Set<string>();
    let animationFrameId: number | null = null;
    let lastTimestamp: number | null = null;
    let isElevationHeld = false;
    let heldElevation: number | null = null;
    let hadHorizontalPanSinceAnchor = false;
    let wasRotatingLastFrame = false;
    let isStoppingInternally = false;

    const smoothed = {
      pitch: 0,
      bearing: 0,
      zoom: 0,
      altitude: 0,
      forward: 0,
      strafe: 0,
      sprint: 0,
    };

    const resetSmoothed = () => {
      smoothed.pitch = 0;
      smoothed.bearing = 0;
      smoothed.zoom = 0;
      smoothed.altitude = 0;
      smoothed.forward = 0;
      smoothed.strafe = 0;
      smoothed.sprint = 0;
    };

    /**
     * Re-projects `(center, elevation, zoom)` onto the 3D terrain surface along the exact
     * current camera ray ONLY when doing so keeps the 3D camera eye motionless (< 0.5m)
     * and preserves pitch without triggering zoom-ceiling pitch clamps.
     */
    const settleOrReanchorAlongRay = (releaseHold: boolean) => {
      const cam = (map as any)._camera;
      const tr = cam?.transform;
      const hasTerrain = Boolean(map.terrain && tr);

      if (!hasTerrain) {
        if (releaseHold && isElevationHeld) {
          try {
            cam?.releaseElevation?.();
          } catch (_) {}
          isElevationHeld = false;
          heldElevation = null;
        }
        hadHorizontalPanSinceAnchor = false;
        return;
      }

      try {
        const beforeLngLat = tr.getCameraLngLat();
        const beforeAlt = tr.getCameraAltitude();
        const beforePitch = tr.pitch;

        if (!isFinite(beforeAlt) || beforePitch >= 86) {
          throw new Error('Ray near or above horizon');
        }

        // Find exact first intersection of the optical center ray with loaded DEM terrain
        // via ray-march + 18-step bisection along `_helper.recalculateZoomAndCenter(zRay)`.
        // Preserves 3D camera eye (lng, lat, alt) to ~1e-11m while matching DEM(center, tileZoom) to < 1cm.
        const cosPitch = Math.max(0.05, Math.cos((beforePitch * Math.PI) / 180));
        const zTop = beforeAlt - 2;
        const zBottom = Math.max(-450, beforeAlt - 30000 * cosPitch);
        const rayProbe = tr.clone();
        const recalcOnProbe = (zRay: number): boolean => {
          if (typeof (rayProbe as any)._helper?.recalculateZoomAndCenter === 'function') {
            (rayProbe as any)._helper.recalculateZoomAndCenter(zRay);
            return true;
          }
          const loc = tr.screenPointToLocationAtElevation?.(tr.centerPoint, zRay);
          if (!loc || !isFinite(loc.lng) || !isFinite(loc.lat)) return false;
          const solved = rayProbe.calculateCameraOptionsFromTo(beforeLngLat, beforeAlt, loc, zRay);
          rayProbe.setCenter(solved.center);
          rayProbe.setZoom(solved.zoom);
          rayProbe.setElevation(solved.elevation);
          return true;
        };

        const evalRayClearance = (zRay: number): number | null => {
          if (!recalcOnProbe(zRay)) return null;
          if (Math.abs(rayProbe.elevation - zRay) > 0.5) return null;
          const { elevation: demZ, demState } = map.terrain!.getElevationAndDEMStateForLngLat(
            rayProbe.center,
            rayProbe.tileZoom
          );
          if (demState === 'loading' || !isFinite(demZ)) return null;
          return zRay - demZ;
        };

        let prevZ = zTop;
        let prevClearance = evalRayClearance(prevZ);
        let hitZ: number | null = null;

        if (prevClearance !== null && prevClearance > 0 && zTop > zBottom) {
          const numSteps = 48;
          const stepZ = (zTop - zBottom) / numSteps;
          for (let i = 1; i <= numSteps; i++) {
            const curZ = zTop - i * stepZ;
            const curClearance = evalRayClearance(curZ);
            if (curClearance === null) break;
            if (curClearance <= 0) {
              let hi = prevZ;
              let lo = curZ;
              for (let b = 0; b < 18; b++) {
                const mid = 0.5 * (hi + lo);
                const cMid = evalRayClearance(mid);
                if (cMid === null) break;
                if (cMid > 0) hi = mid;
                else lo = mid;
              }
              hitZ = 0.5 * (hi + lo);
              break;
            }
            prevZ = curZ;
            prevClearance = curClearance;
          }
        }

        const candidate = tr.clone();
        if (hitZ !== null && isFinite(hitZ)) {
          if (typeof (candidate as any)._helper?.recalculateZoomAndCenter === 'function') {
            (candidate as any)._helper.recalculateZoomAndCenter(hitZ);
          } else {
            const hitLoc = tr.screenPointToLocationAtElevation(tr.centerPoint, hitZ);
            const solved = candidate.calculateCameraOptionsFromTo(
              beforeLngLat,
              beforeAlt,
              hitLoc,
              hitZ
            );
            candidate.setCenter(solved.center);
            candidate.setZoom(solved.zoom);
            candidate.setElevation(solved.elevation);
          }
        } else {
          candidate.recalculateZoomAndCenter(map.terrain);
        }

        // Match exact DEM elevation at candidate.tileZoom that MapLibre's _render() loop applies when elevationFreeze is false
        if (map.getCenterClampedToGround?.() !== false) {
          const { elevation: demElev, demState } = map.terrain.getElevationAndDEMStateForLngLat(
            candidate.center,
            candidate.tileZoom
          );
          if (demState !== 'loading' && isFinite(demElev)) {
            if (
              Math.abs(demElev - candidate.elevation) > 0.005 &&
              typeof (candidate as any)._helper?.recalculateZoomAndCenter === 'function'
            ) {
              (candidate as any)._helper.recalculateZoomAndCenter(demElev);
            }
            candidate.setElevation(demElev);
          }
        }

        const postCheck =
          typeof cam._raiseCameraByPitchAndZoom === 'function'
            ? cam._raiseCameraByPitchAndZoom(candidate)
            : candidate;

        const afterLngLat = postCheck.getCameraLngLat();
        const afterAlt = postCheck.getCameraAltitude();
        const dAlt = Math.abs(afterAlt - beforeAlt);
        const cosLat = Math.max(0.1, Math.cos((beforeLngLat.lat * Math.PI) / 180));
        const dHoriz = Math.hypot(
          (afterLngLat.lat - beforeLngLat.lat) * CAMERA_CONSTANTS.METERS_PER_DEG_LAT,
          (afterLngLat.lng - beforeLngLat.lng) * CAMERA_CONSTANTS.METERS_PER_DEG_LAT * cosLat
        );
        const dPitch = Math.abs(postCheck.pitch - beforePitch);
        const maxPitchAtCandidateZoom = clampPitch(CAMERA_CONSTANTS.MAX_PITCH_DEG, postCheck.zoom);

        if (
          isFinite(afterAlt) &&
          dAlt < 0.5 &&
          dHoriz < 0.5 &&
          dPitch < 0.05 &&
          beforePitch <= maxPitchAtCandidateZoom + 0.05
        ) {
          if (releaseHold) {
            cam.releaseElevation?.();
            isElevationHeld = false;
            heldElevation = null;
          } else {
            heldElevation = postCheck.elevation;
            cam.holdElevation?.(postCheck, 'gesture');
            isElevationHeld = true;
          }
          tr.apply(postCheck, false);
          delete cam._requestedCameraState;
          hadHorizontalPanSinceAnchor = false;
          map.triggerRepaint();
          return;
        }
      } catch (_) {}

      // Looking above the horizon / sky raycast miss:
      // Keep current exact transform without releasing elevationFreeze onto a mismatched ground DEM
      // (which would cause MapLibre's next render frame to snap camera altitude vertically).
      if (releaseHold) {
        isElevationHeld = false;
        heldElevation = null;
        hadHorizontalPanSinceAnchor = false;
      }
    };

    const stopFlight = (immediate = false) => {
      if (immediate) {
        activeKeys.clear();
      }
      resetSmoothed();
      wasRotatingLastFrame = false;

      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      lastTimestamp = null;

      if (isElevationHeld) {
        settleOrReanchorAlongRay(true);
      }

      if (cameraStateMachine.getMode() === 'flight') {
        isStoppingInternally = true;
        cameraStateMachine.setMode('idle');
        isStoppingInternally = false;
        // Emit one final moveend so bounds, scale bar, and trail loaders sync once after flight ends
        try {
          map.fire('moveend');
        } catch (_) {}
      }
    };

    // Listen for external mode changes (e.g. safeFlyTo or UI zoom/reset safeEaseTo preempting flight)
    const unsubscribeState = cameraStateMachine.subscribe((newMode) => {
      callbacksRef.current.onModeChange?.(newMode);
      if (!isStoppingInternally && newMode !== 'flight' && (animationFrameId !== null || isElevationHeld)) {
        stopFlight(true);
      }
    });

    const flightStep = (timestamp: number) => {
      if (!map) {
        stopFlight(true);
        return;
      }

      if (cameraStateMachine.isProgrammaticActive()) {
        stopFlight(true);
        return;
      }

      const rawDt = lastTimestamp === null ? 1 / 60 : (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;
      const dt = Math.max(0.001, Math.min(rawDt, 0.05));

      const hasNavKey = Array.from(activeKeys).some((k) => NAVIGATION_KEY_SET.has(k));
      const isShift = activeKeys.has('ShiftLeft') || activeKeys.has('ShiftRight');

      let rawPitch = 0;
      let rawBearing = 0;
      let rawZoom = 0;
      let rawForward = 0;
      let rawStrafe = 0;
      let rawAltitude = 0;

      // W/S: Tilt pitch (up towards 3D horizon / down towards 2D nadir)
      if (activeKeys.has('KeyW')) rawPitch += 1;
      if (activeKeys.has('KeyS')) rawPitch -= 1;

      // A/D: Rotate bearing (spin camera heading left / right)
      if (activeKeys.has('KeyA')) rawBearing -= 1;
      if (activeKeys.has('KeyD')) rawBearing += 1;

      // Q/E or PageDown/PageUp: Pure Vertical Helicopter Elevator
      if (activeKeys.has('KeyE') || activeKeys.has('PageUp')) rawAltitude += 1;
      if (activeKeys.has('KeyQ') || activeKeys.has('PageDown')) rawAltitude -= 1;

      // Arrow Keys: Horizontal Ground Cruising
      if (activeKeys.has('ArrowUp')) rawForward += 1;
      if (activeKeys.has('ArrowDown')) rawForward -= 1;
      if (activeKeys.has('ArrowRight')) rawStrafe += 1;
      if (activeKeys.has('ArrowLeft')) rawStrafe -= 1;

      // Zoom In / Out: + / - (or Z / X)
      if (activeKeys.has('Equal') || activeKeys.has('NumpadAdd') || activeKeys.has('KeyZ')) rawZoom += 1;
      if (activeKeys.has('Minus') || activeKeys.has('NumpadSubtract') || activeKeys.has('KeyX')) rawZoom -= 1;

      // First-order overdamped input smoothing (eliminates step-jerk on taps without floaty overshoot)
      const alpha = 1 - Math.exp(-dt * INPUT_SMOOTH_RATE);
      const stepAxis = (cur: number, target: number): number => {
        const next = cur + (target - cur) * alpha;
        return target === 0 && Math.abs(next) < RESIDUAL_EPSILON ? 0 : next;
      };

      smoothed.pitch = stepAxis(smoothed.pitch, rawPitch);
      smoothed.bearing = stepAxis(smoothed.bearing, rawBearing);
      smoothed.zoom = stepAxis(smoothed.zoom, rawZoom);
      smoothed.altitude = stepAxis(smoothed.altitude, rawAltitude);
      smoothed.forward = stepAxis(smoothed.forward, rawForward);
      smoothed.strafe = stepAxis(smoothed.strafe, rawStrafe);
      smoothed.sprint = stepAxis(smoothed.sprint, isShift ? 1 : 0);

      const anyActiveMotion =
        smoothed.pitch !== 0 ||
        smoothed.bearing !== 0 ||
        smoothed.zoom !== 0 ||
        smoothed.altitude !== 0 ||
        smoothed.forward !== 0 ||
        smoothed.strafe !== 0;

      if (!hasNavKey && !anyActiveMotion) {
        stopFlight(false);
        return;
      }

      const cam = (map as any)._camera;
      const tr = cam?.transform;
      const hasTerrain = Boolean(map.terrain && tr);

      // Maintain continuous elevation hold across ALL flight axes on 3D terrain (Globe & Mercator)
      if (hasTerrain && !isElevationHeld) {
        heldElevation = map.getCenterElevation?.() ?? 0;
        if (typeof cam.holdElevation === 'function') {
          cam.holdElevation(tr, 'gesture');
        }
        isElevationHeld = true;
      } else if (!hasTerrain && isElevationHeld) {
        try {
          cam?.releaseElevation?.();
        } catch (_) {}
        isElevationHeld = false;
        heldElevation = null;
      }

      // If transitioning from pure horizontal cruising into a fresh stationary A/D orbit,
      // silently re-anchor center onto the visible terrain surface before starting to orbit.
      const hasHorizontalMotion = smoothed.forward !== 0 || smoothed.strafe !== 0;
      const isStartingFreshStationaryOrbit =
        hasTerrain &&
        isElevationHeld &&
        !hasHorizontalMotion &&
        rawBearing !== 0 &&
        !wasRotatingLastFrame &&
        hadHorizontalPanSinceAnchor;

      if (isStartingFreshStationaryOrbit) {
        settleOrReanchorAlongRay(false);
      }

      if (hasHorizontalMotion) {
        hadHorizontalPanSinceAnchor = true;
      }
      wasRotatingLastFrame = rawBearing !== 0;

      const rotSprintMult = 1.0 + smoothed.sprint * 1.0;  // 1.0x -> 2.0x
      const panSprintMult = 1.0 + smoothed.sprint * 1.5;  // 1.0x -> 2.5x

      const curCenter = map.getCenter();
      let nextCenterLng = curCenter.lng;
      let nextCenterLat = curCenter.lat;
      let nextZoom = map.getZoom();
      let nextBearing = map.getBearing();
      let nextPitch = map.getPitch();
      let nextElevation: number | undefined = hasTerrain
        ? (heldElevation ?? map.getCenterElevation?.() ?? 0)
        : undefined;
      const curCosLat = planetScaleAtLat(curCenter.lat);
      const curEqZoom = nextZoom - Math.log2(curCosLat);

      // 1. BEARING ROTATION (A / D)
      if (smoothed.bearing !== 0) {
        const bearingSpeed = rotSprintMult * CAMERA_CONSTANTS.BEARING_SPEED_DEG_PER_SEC;
        nextBearing = normalizeBearing(nextBearing + smoothed.bearing * bearingSpeed * dt);
      }

      // 2. PITCH TILT (W / S)
      if (smoothed.pitch !== 0) {
        const pitchSpeed = rotSprintMult * CAMERA_CONSTANTS.PITCH_SPEED_DEG_PER_SEC;
        nextPitch = clampPitch(nextPitch + smoothed.pitch * pitchSpeed * dt);
      }

      // 3. FOCAL ZOOM (Z / X or + / -)
      // Zooms along a straight optical ray at constant heldElevation so high-altitude zooms
      // never bounce or zigzag over ridges underneath.
      if (smoothed.zoom !== 0) {
        const zoomSpeed = rotSprintMult * CAMERA_CONSTANTS.ZOOM_SPEED_PER_SEC;
        const zoomDelta = smoothed.zoom * zoomSpeed * dt;
        const minZoomNow = getMinZoomAtLatitude(map, nextCenterLat, 1.0);
        nextZoom = Math.max(minZoomNow, Math.min(20.5, nextZoom + zoomDelta));
      }

      // 4. VERTICAL HELICOPTER ELEVATOR (Q / E or PageDown / PageUp)
      // In regional/mountain views (curEqZoom >= 7), shifting centerElevation while holding (center, zoom,
      // bearing, pitch) translates the 3D camera eye purely vertically. At continental/orbital
      // globe views (curEqZoom < 7), zoom smoothly instead.
      if (smoothed.altitude !== 0) {
        if (hasTerrain && curEqZoom >= 7 && nextElevation !== undefined) {
          const curCamLngLat = tr?.getCameraLngLat?.() || curCenter;
          const curCamAlt = tr?.getCameraAltitude?.();
          const groundUnderCam = map.queryTerrainElevation(curCamLngLat) ?? 0;
          const vertSpeedMps =
            CAMERA_CONSTANTS.BASE_SPEED_MPS *
            0.75 *
            Math.pow(2, 14 - nextZoom) *
            (curCosLat / REF_COS_LAT) *
            panSprintMult;
          let deltaAltMeters = smoothed.altitude * vertSpeedMps * dt;

          if (deltaAltMeters > 0) {
            // Sync with rendered elevation if MapLibre's near-plane guard lifted tr.elevation
            const renderedElev = map.getCenterElevation?.() ?? nextElevation;
            if (renderedElev > nextElevation) {
              nextElevation = renderedElev;
            }
          } else if (deltaAltMeters < 0 && curCamAlt !== null && curCamAlt !== undefined && isFinite(curCamAlt)) {
            const minAllowedCamAlt = groundUnderCam + CAMERA_CONSTANTS.MIN_CAMERA_CLEARANCE_METERS;
            const maxDescent = Math.min(0, minAllowedCamAlt - curCamAlt);
            deltaAltMeters = Math.max(deltaAltMeters, maxDescent);
          }

          nextElevation += deltaAltMeters;
        } else {
          const altSpeed = panSprintMult * CAMERA_CONSTANTS.ALTITUDE_SPEED_PER_SEC;
          const minZoomNow = getMinZoomAtLatitude(map, nextCenterLat, 1.0);
          nextZoom = Math.max(minZoomNow, Math.min(20.5, nextZoom - smoothed.altitude * altSpeed * dt));
          nextPitch = Math.min(nextPitch, clampPitch(nextPitch, nextZoom));
        }
      }

      // 5. HORIZONTAL GROUND CRUISING (Arrow Keys)
      if (hasHorizontalMotion) {
        const speedMps =
          CAMERA_CONSTANTS.BASE_SPEED_MPS *
          Math.pow(2, 14 - nextZoom) *
          (curCosLat / REF_COS_LAT) *
          panSprintMult;
        const { nextLat, nextLng } = computeGeographicDisplacement(
          { lng: nextCenterLng, lat: nextCenterLat },
          nextBearing,
          smoothed.forward,
          smoothed.strafe,
          speedMps,
          dt
        );
        const latZoomAdj = getLatitudeZoomAdjustment(curCenter.lat, nextLat);
        nextCenterLng = nextLng;
        nextCenterLat = nextLat;
        nextZoom = Math.max(
          getMinZoomAtLatitude(map, nextCenterLat, 1.0),
          Math.min(20.5, nextZoom + latZoomAdj)
        );
      }

      // 6. UNIFIED 3D CAMERA-EYE OBSTACLE CLEARANCE (Panning + A/D Orbital Swing + W Pitch + Z/X Zoom)
      // Only intervenes when the camera eye comes within MIN_CAMERA_CLEARANCE_METERS (25 m) of terrain;
      // at high altitude (e.g. 10,000+ ft AGL), totalClimb === 0 so altitude stays rock-steady.
      const nextEqZoom = nextZoom - Math.log2(planetScaleAtLat(nextCenterLat));
      if (
        hasTerrain &&
        nextEqZoom >= 7 &&
        nextElevation !== undefined &&
        (hasHorizontalMotion || smoothed.bearing !== 0 || smoothed.pitch !== 0 || smoothed.zoom !== 0)
      ) {
        try {
          const curCamLngLat = tr.getCameraLngLat();
          const probe = tr.clone();
          probe.setCenter(new LngLat(nextCenterLng, nextCenterLat));
          probe.setZoom(nextZoom);
          probe.setBearing(nextBearing);
          probe.setPitch(nextPitch);
          probe.setElevation(nextElevation);

          const probeCamLngLat = probe.getCameraLngLat();
          const probeCamAlt = probe.getCameraAltitude();

          const dCamLat = probeCamLngLat.lat - curCamLngLat.lat;
          const dCamLng = probeCamLngLat.lng - curCamLngLat.lng;
          const lookaheadMultiplier = dt > 0 ? (CAMERA_CONSTANTS.LOOKAHEAD_SECONDS * 0.75) / dt : 1;
          const lookCamLat = Math.max(-85, Math.min(85, probeCamLngLat.lat + dCamLat * lookaheadMultiplier));
          const lookCamLng = probeCamLngLat.lng + dCamLng * lookaheadMultiplier;

          const maxGroundCam = sampleTerrainObstacle(
            map,
            probeCamLngLat.lng,
            probeCamLngLat.lat,
            lookCamLng,
            lookCamLat
          );

          if (maxGroundCam > -Infinity && isFinite(probeCamAlt)) {
            const minAllowedCamAlt = maxGroundCam + CAMERA_CONSTANTS.MIN_CAMERA_CLEARANCE_METERS;
            let totalClimb = 0;
            if (minAllowedCamAlt > probeCamAlt) {
              const climbDiff = minAllowedCamAlt - probeCamAlt;
              // Smooth exponential climb driven by lookahead (zero step discontinuity)
              totalClimb = climbDiff * (1 - Math.exp(-dt * 8.0));
            }
            // Immediate hard collision floor applies ONLY to ground directly beneath the camera eye right now
            const groundNow = map.queryTerrainElevation(probeCamLngLat);
            if (groundNow !== null && groundNow !== undefined && isFinite(groundNow)) {
              const immediateFloorDiff = Math.max(0, groundNow + 10 - (probeCamAlt + totalClimb));
              totalClimb += immediateFloorDiff;
            }
            nextElevation += totalClimb;
          }
        } catch (_) {}
      }

      // 7. SINGLE ATOMIC CAMERA COMMIT PER FRAME
      if (nextElevation !== undefined && isFinite(nextElevation)) {
        heldElevation = nextElevation;
      }

      const jumpOptions: Record<string, any> = {
        center: [nextCenterLng, nextCenterLat],
        zoom: nextZoom,
        bearing: nextBearing,
        pitch: nextPitch,
      };
      if (nextElevation !== undefined && isFinite(nextElevation)) {
        jumpOptions.elevation = nextElevation;
      }

      map.jumpTo(jumpOptions);

      // Sync heldElevation with MapLibre's actual post-commit elevation so any terrain
      // near-plane lift applied by _keepCameraAboveTerrain is preserved on the next frame
      // instead of being overwritten back down.
      if (hasTerrain) {
        const committedElev = map.getCenterElevation?.();
        if (committedElev !== null && committedElev !== undefined && isFinite(committedElev)) {
          heldElevation = committedElev;
        }
      }

      if (smoothed.bearing !== 0) {
        callbacksRef.current.onBearingChange?.(Math.round(nextBearing));
      }
      if (smoothed.pitch !== 0 || smoothed.zoom !== 0 || smoothed.altitude !== 0) {
        callbacksRef.current.onPitchChange?.(Math.round(nextPitch));
      }

      try {
        const alt = tr?.getCameraAltitude?.() ?? map.getCenterElevation?.();
        if (alt !== null && alt !== undefined && isFinite(alt)) {
          callbacksRef.current.onAltitudeChange?.(alt);
        }
      } catch (_) {}

      animationFrameId = requestAnimationFrame(flightStep);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isInputElementFocused()) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        activeKeys.add(e.code);
        return;
      }

      if (NAVIGATION_KEY_SET.has(e.code)) {
        e.preventDefault();
        activeKeys.add(e.code);
        if (e.shiftKey) activeKeys.add('ShiftLeft');

        if (cameraStateMachine.isProgrammaticActive()) {
          cameraStateMachine.cancelProgrammaticFlight(map);
        }
        cameraStateMachine.setMode('flight');

        if (animationFrameId === null) {
          lastTimestamp = null;
          animationFrameId = requestAnimationFrame(flightStep);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      activeKeys.delete(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        activeKeys.delete('ShiftLeft');
        activeKeys.delete('ShiftRight');
      }
    };

    const stopFlightOnBlur = () => stopFlight(true);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', stopFlightOnBlur);
    window.addEventListener('focus', stopFlightOnBlur);
    document.addEventListener('visibilitychange', stopFlightOnBlur);

    // Yield flight engine immediately in 0ms when user interacts via mouse, wheel, or touch
    const canvasContainer = map.getCanvasContainer();
    const onCanvasPointerOrWheel = () => {
      if (animationFrameId !== null || activeKeys.size > 0 || isElevationHeld) {
        stopFlight(true);
      }
    };
    canvasContainer.addEventListener('mousedown', onCanvasPointerOrWheel, { capture: true });
    canvasContainer.addEventListener('pointerdown', onCanvasPointerOrWheel, { capture: true });
    canvasContainer.addEventListener('wheel', onCanvasPointerOrWheel, { capture: true });
    canvasContainer.addEventListener('touchstart', onCanvasPointerOrWheel, { capture: true, passive: true });

    return () => {
      unsubscribeState();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', stopFlightOnBlur);
      window.removeEventListener('focus', stopFlightOnBlur);
      document.removeEventListener('visibilitychange', stopFlightOnBlur);
      canvasContainer.removeEventListener('mousedown', onCanvasPointerOrWheel, { capture: true } as any);
      canvasContainer.removeEventListener('pointerdown', onCanvasPointerOrWheel, { capture: true } as any);
      canvasContainer.removeEventListener('wheel', onCanvasPointerOrWheel, { capture: true } as any);
      canvasContainer.removeEventListener('touchstart', onCanvasPointerOrWheel, { capture: true } as any);
      stopFlight(true);
    };
  }, [map, isLoaded]);
}
