'use client';

import { LatitudeSchema, LongitudeSchema } from '@ccs/core/schemas';
import type { InteractiveStatus, Latitude, Locale, Longitude } from '@ccs/core/types';
import {
  AppBadge,
  AppButton,
  AppErrorBanner,
  AppIcon,
  AppText,
  AppTextInput,
} from '@ccs/ui/adaptive';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AttributionControl,
  Circle,
  LayersControl,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
  ZoomControl,
} from 'react-leaflet';
import { formatMapAccuracyMeters, getPortalCopy } from '../../shared/messages';
import classes from './MapPinPicker.module.css';

export interface MapCoordinates {
  readonly lat: Latitude;
  readonly lon: Longitude;
}

export interface MapPinPickerProps {
  readonly locale: Locale;
  readonly value: MapCoordinates | null;
  readonly onChange?: ((coords: MapCoordinates) => void) | undefined;
  readonly autoLocate?: boolean | undefined;
  readonly error?: string | undefined;
}

const CAIRO_CENTER: readonly [number, number] = [30.0444, 31.2357];
const MAX_ZOOM = 19;
const GOOD_ACCURACY_METERS = 15;
const WATCH_TIMEOUT_MS = 25000;

type GpsStatus = 'idle' | 'locating' | 'done' | 'denied' | 'unsupported';
type AccuracyLevel = 'excellent' | 'good' | 'poor';

function isWithinEgypt(coords: MapCoordinates): boolean {
  return coords.lat >= 21.9 && coords.lat <= 31.9 && coords.lon >= 24.6 && coords.lon <= 37.0;
}

function getAccuracyLevel(meters: number): AccuracyLevel {
  if (meters <= 15) {
    return 'excellent';
  }
  if (meters <= 50) {
    return 'good';
  }
  return 'poor';
}

const ACCURACY_TONE_MAP: Readonly<Record<AccuracyLevel, 'success' | 'warning' | 'danger'>> = {
  excellent: 'success',
  good: 'warning',
  poor: 'danger',
};

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: classes['pinMarker'] ?? 'ccs-map-pin',
    html: `<span class="${classes['pinMarkerDot'] ?? ''}"></span>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function RecenterOnChange({
  lat,
  lon,
  accuracy,
  animate,
}: {
  readonly lat: number | null;
  readonly lon: number | null;
  readonly accuracy: number | null;
  readonly animate: boolean;
}) {
  const map = useMap();

  // Depend on primitive lat/lon (not a tuple/array identity). The parent
  // re-renders on every form keystroke, so an array-derived dependency would
  // re-run this effect and call fitBounds/flyTo on each character typed.
  useEffect(() => {
    if (lat === null || lon === null) {
      return;
    }
    if (accuracy !== null && accuracy > 8) {
      const bounds = L.latLng(lat, lon).toBounds(accuracy * 2.6);
      map.fitBounds(bounds, { maxZoom: MAX_ZOOM - 1, animate });
      if (map.getZoom() < 15) {
        map.setView([lat, lon], 15);
      }
    } else if (animate) {
      map.flyTo([lat, lon], Math.max(map.getZoom(), 17), { duration: 0.5 });
    } else {
      map.setView([lat, lon], Math.max(map.getZoom(), 16));
    }
  }, [lat, lon, accuracy, animate, map]);

  return null;
}

function ClickHandler({ onPick }: { readonly onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click: (event) => {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export default function MapPinPicker({
  locale,
  value,
  onChange,
  autoLocate = true,
  error,
}: MapPinPickerProps) {
  const copy = getPortalCopy(locale);
  const interactive = onChange !== undefined;

  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('idle');
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [coordsInput, setCoordsInput] = useState<string>(() =>
    value ? `${value.lat.toFixed(6)}, ${value.lon.toFixed(6)}` : '',
  );
  const [coordsError, setCoordsError] = useState<string | undefined>(undefined);

  const watchIdRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestAccuracyRef = useRef<number>(Number.POSITIVE_INFINITY);

  const pinIcon = useMemo(() => createPinIcon(), []);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    watchIdRef.current = null;
    timerRef.current = null;
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  const commitCoordinates = useCallback(
    (rawLat: number, rawLon: number) => {
      if (!onChange) {
        return;
      }
      const parsedLat = LatitudeSchema.safeParse(rawLat);
      const parsedLon = LongitudeSchema.safeParse(rawLon);
      if (!parsedLat.success || !parsedLon.success) {
        setCoordsError(copy.mapCoordsError);
        return;
      }
      setCoordsError(undefined);
      setCoordsInput(`${parsedLat.data.toFixed(6)}, ${parsedLon.data.toFixed(6)}`);
      onChange({ lat: parsedLat.data, lon: parsedLon.data });
    },
    [onChange, copy.mapCoordsError],
  );

  const handleManualPick = useCallback(
    (lat: number, lon: number) => {
      stopWatching();
      setAccuracy(null);
      // A manual pin supersedes any earlier denied/unsupported GPS state so the
      // hint reflects the pinned location instead of the stale permission error.
      setGpsStatus('idle');
      commitCoordinates(lat, lon);
    },
    [stopWatching, commitCoordinates],
  );

  const startLocate = useCallback(() => {
    if (!interactive) {
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unsupported');
      return;
    }
    stopWatching();
    bestAccuracyRef.current = Number.POSITIVE_INFINITY;
    setGpsStatus('locating');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = pos.coords.accuracy;
        if (acc <= bestAccuracyRef.current) {
          bestAccuracyRef.current = acc;
          setAccuracy(acc);
          commitCoordinates(pos.coords.latitude, pos.coords.longitude);
        }
        if (acc <= GOOD_ACCURACY_METERS) {
          stopWatching();
          setGpsStatus('done');
        }
      },
      () => {
        stopWatching();
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );

    timerRef.current = setTimeout(() => {
      stopWatching();
      setGpsStatus((prev) => (prev === 'locating' ? 'done' : prev));
    }, WATCH_TIMEOUT_MS);
  }, [interactive, stopWatching, commitCoordinates]);

  useEffect(() => {
    if (interactive && autoLocate && !value) {
      startLocate();
    }
  }, [interactive, autoLocate, value, startLocate]);

  const applyManualCoords = (): void => {
    const match = coordsInput
      .trim()
      .match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,،;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (!match) {
      setCoordsError(copy.mapCoordsError);
      return;
    }
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (Number.isNaN(lat) || Number.isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setCoordsError(copy.mapCoordsError);
      return;
    }
    stopWatching();
    setAccuracy(null);
    setGpsStatus('idle');
    commitCoordinates(lat, lon);
  };

  // Keep tuple identities stable across unrelated re-renders (e.g. typing in
  // sibling form fields) so Marker/Circle do not thrash on every keystroke.
  const centerTuple = useMemo<[number, number]>(
    () => (value ? [value.lat, value.lon] : [CAIRO_CENTER[0], CAIRO_CENTER[1]]),
    [value],
  );
  const positionTuple = useMemo<[number, number] | null>(
    () => (value ? [value.lat, value.lon] : null),
    [value],
  );
  const accuracyLevel = accuracy !== null ? getAccuracyLevel(accuracy) : null;

  const accuracyLabel =
    accuracyLevel === 'excellent'
      ? copy.mapAccuracyExcellent
      : accuracyLevel === 'good'
        ? copy.mapAccuracyGood
        : copy.mapAccuracyPoor;

  const hintText =
    gpsStatus === 'locating'
      ? copy.mapHintLocating
      : gpsStatus === 'denied'
        ? copy.mapHintDenied
        : gpsStatus === 'unsupported'
          ? copy.mapHintUnsupported
          : gpsStatus === 'done' && accuracyLevel === 'poor'
            ? copy.mapHintPoor
            : value
              ? copy.mapHintReady
              : copy.mapHintIdle;

  const locateStatus: InteractiveStatus =
    gpsStatus === 'locating'
      ? 'working'
      : gpsStatus === 'denied' || gpsStatus === 'unsupported'
        ? 'failure'
        : gpsStatus === 'done'
          ? 'success'
          : 'idle';

  return (
    <div className={classes['wrapper']}>
      {interactive ? (
        <div className={classes['toolbar']}>
          <AppButton
            variant="secondary"
            size="xs"
            onClick={startLocate}
            status={locateStatus}
            workingLabel={copy.mapLocating}
            leftSection={<AppIcon name="locateFixed" size={14} />}
          >
            {copy.mapUseLocation}
          </AppButton>

          {accuracy !== null && accuracyLevel !== null ? (
            <AppBadge tone={ACCURACY_TONE_MAP[accuracyLevel]}>
              {`${copy.mapAccuracyLabel} ${formatMapAccuracyMeters(accuracy, locale)} — ${accuracyLabel}`}
            </AppBadge>
          ) : null}
        </div>
      ) : null}

      <div className={classes['mapFrame']} dir="ltr">
        <MapContainer
          center={centerTuple}
          zoom={value ? 16 : 11}
          maxZoom={MAX_ZOOM}
          className={classes['mapCanvas'] ?? ''}
          scrollWheelZoom={interactive}
          zoomControl={false}
          attributionControl={false}
        >
          <ZoomControl position="topleft" />
          <AttributionControl prefix="Leaflet" />
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name={copy.mapStreetLayer}>
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={MAX_ZOOM}
                maxNativeZoom={19}
              />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name={copy.mapSatelliteLayer}>
              <TileLayer
                attribution="Tiles &copy; Esri"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                maxZoom={MAX_ZOOM}
                maxNativeZoom={19}
              />
            </LayersControl.BaseLayer>
          </LayersControl>

          {interactive ? <ClickHandler onPick={handleManualPick} /> : null}

          {positionTuple && accuracy !== null && accuracy > 0 ? (
            <Circle
              center={positionTuple}
              radius={accuracy}
              pathOptions={{
                className: classes['accuracyCircle'] ?? '',
                weight: 1.5,
              }}
            />
          ) : null}

          {positionTuple ? (
            <Marker
              position={positionTuple}
              icon={pinIcon}
              draggable={interactive}
              {...(interactive
                ? {
                    eventHandlers: {
                      dragend: (event) => {
                        const latLng = event.target.getLatLng();
                        handleManualPick(latLng.lat, latLng.lng);
                      },
                    },
                  }
                : {})}
            />
          ) : null}

          <RecenterOnChange
            lat={value?.lat ?? null}
            lon={value?.lon ?? null}
            accuracy={accuracy}
            animate={interactive}
          />
        </MapContainer>
      </div>

      {interactive ? (
        <>
          <AppText size="xs" tone="muted">
            {hintText}
          </AppText>

          {value && !isWithinEgypt(value) ? (
            <AppErrorBanner tone="warning" message={copy.mapOutsideEgypt} />
          ) : null}

          <div className={classes['coordsRow']}>
            <div className={classes['coordsInputWrap']}>
              <AppTextInput
                label={copy.mapCoordsLabel}
                placeholder="30.044400, 31.235700"
                value={coordsInput}
                onChange={(event) => setCoordsInput(event.currentTarget.value)}
                dir="ltr"
                inputMode="decimal"
                {...(coordsError !== undefined ? { error: coordsError } : {})}
              />
            </div>
            <AppButton variant="ghost" size="sm" onClick={applyManualCoords}>
              {copy.mapCoordsApply}
            </AppButton>
          </div>
        </>
      ) : null}

      {error ? <AppErrorBanner tone="danger" message={error} /> : null}
    </div>
  );
}
