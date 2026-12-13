import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import type { PathOptions } from 'leaflet';
import {
  GeoJSON,
  MapContainer,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Crosshair,
  MapPinPlus,
  Clock,
  Construction,
  Infinity as InfinityIcon,
  Ban,
  ChevronRight,
  Navigation,
  OctagonAlert,
  ShieldAlert,
} from 'lucide-react';
import { SABAC_ZONES_GEOJSON } from '../data/sabacZonesGeoJson';
import { getSpotExpiresAtIso } from '../hooks/useParkingSpots';
import {
  isAlertStatus,
  SPOT_STATUS_LABELS,
  type CreateSpotPayload,
  type ParkingSpot,
  type SpotFilterMode,
} from '../types/parking';
import { detectSabacParkingZone } from '../utils/detectParkingZone';
import { SABAC_ZONES, type ParkingZoneId } from '../utils/sabacZones';
import {
  calculateDistanceMeters,
  formatDistance,
  formatMinutesAgo,
  formatRemainingDuration,
  getRemainingMinutes,
} from '../utils/session';
import { DraftSpotPin, ParkingPin, UserLocationBeacon } from './ParkingPin';
import { CreateSpotSheet } from './CreateSpotSheet';

interface ParkingMapViewProps {
  spots: ParkingSpot[];
  nowMs: number;
  isLoading: boolean;
  serverError: string | null;
  onCreateSpot: (payload: CreateSpotPayload) => Promise<ParkingSpot>;
  onConfirmSpot: (spotId: string) => Promise<ParkingSpot>;
  onMarkTaken: (spotId: string) => Promise<ParkingSpot>;
}

// Default center: Šabac, Serbia
const DEFAULT_CENTER: [number, number] = [44.7553, 19.6923];
const DEFAULT_ZOOM = 15;

interface MapControllerProps {
  onMapReady: (map: L.Map) => void;
  onMapTap: (coords: { lat: number; lng: number }) => void;
}

const MapController: React.FC<MapControllerProps> = ({ onMapReady, onMapTap }) => {
  const map = useMap();

  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);

  useMapEvents({
    click: (e) => {
      const target = e.originalEvent?.target as HTMLElement | null;
      if (target?.closest('.leaflet-popup') || target?.closest('.leaflet-control')) {
        return;
      }
      onMapTap({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  return null;
};

export const ParkingMapView: React.FC<ParkingMapViewProps> = ({
  spots,
  nowMs,
  isLoading,
  serverError,
  onCreateSpot,
  onConfirmSpot,
  onMarkTaken,
}) => {
  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef<Record<string, L.Marker | null>>({});

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [geoWarning, setGeoWarning] = useState<string | null>(null);

  const [filterMode, setFilterMode] = useState<SpotFilterMode>('all');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [draftPin, setDraftPin] = useState<{
    lat: number;
    lng: number;
    zone: ParkingZoneId;
    sourceLabel: string;
  } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const hasCenteredOnUserRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const handleMapReady = useCallback((mapInstance: L.Map) => {
    mapRef.current = mapInstance;
  }, []);

  const registerMarkerRef = useCallback((spotId: string, marker: L.Marker | null) => {
    if (marker) {
      markerRefs.current[spotId] = marker;
    } else {
      delete markerRefs.current[spotId];
    }
  }, []);

  const flyToCoords = useCallback((coords: { lat: number; lng: number }, minZoom?: number) => {
    const map = mapRef.current;
    if (!map) return;
    const targetZoom = minZoom ? Math.max(map.getZoom(), minZoom) : map.getZoom();
    map.flyTo([coords.lat, coords.lng], targetZoom, { duration: 0.45 });
  }, []);

  const requestUserLocation = useCallback(
    (recenter: boolean) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoWarning('GPS location unavailable in this browser. Tap the map to drop a pin.');
        return;
      }

      setIsLocating(true);
      setGeoWarning(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setUserLocation(coords);
          setIsLocating(false);

          if (recenter || !hasCenteredOnUserRef.current) {
            hasCenteredOnUserRef.current = true;
            flyToCoords(coords, 16);
          }
        },
        () => {
          setIsLocating(false);
          if (recenter) {
            setGeoWarning('Location access denied. Tap anywhere on the map to mark a spot.');
          }
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );
    },
    [flyToCoords]
  );

  useEffect(() => {
    requestUserLocation(false);
  }, [requestUserLocation]);

  const handleMapTap = useCallback((coords: { lat: number; lng: number }) => {
    mapRef.current?.closePopup();
    setSelectedSpotId(null);
    setActionError(null);
    setFormError(null);
    setDraftPin({
      lat: coords.lat,
      lng: coords.lng,
      zone: detectSabacParkingZone(coords.lat, coords.lng),
      sourceLabel: 'Tapped map pin',
    });
  }, []);

  const handleMarkHereClick = useCallback(() => {
    mapRef.current?.closePopup();
    setSelectedSpotId(null);
    setActionError(null);
    setFormError(null);

    if (userLocation) {
      setDraftPin({
        lat: userLocation.lat,
        lng: userLocation.lng,
        zone: detectSabacParkingZone(userLocation.lat, userLocation.lng),
        sourceLabel: 'Current GPS location',
      });
      flyToCoords(userLocation);
      return;
    }

    const fallbackCenter = mapRef.current?.getCenter();
    const centerCoords = fallbackCenter
      ? { lat: fallbackCenter.lat, lng: fallbackCenter.lng }
      : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(coords);
          setIsLocating(false);
          setDraftPin({
            lat: coords.lat,
            lng: coords.lng,
            zone: detectSabacParkingZone(coords.lat, coords.lng),
            sourceLabel: 'Current GPS location',
          });
          flyToCoords(coords);
        },
        () => {
          setIsLocating(false);
          setDraftPin({
            lat: centerCoords.lat,
            lng: centerCoords.lng,
            zone: detectSabacParkingZone(centerCoords.lat, centerCoords.lng),
            sourceLabel: 'Map center',
          });
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      setDraftPin({
        lat: centerCoords.lat,
        lng: centerCoords.lng,
        zone: detectSabacParkingZone(centerCoords.lat, centerCoords.lng),
        sourceLabel: 'Map center',
      });
    }
  }, [flyToCoords, userLocation]);

  const filteredSpots = useMemo(() => {
    const list = spots.filter((s) => {
      if (filterMode === 'free_now') return s.status === 'free_now';
      if (filterMode === 'always_free') return s.status === 'always_free';
      if (filterMode === 'alerts') return isAlertStatus(s.status);
      return true;
    });

    if (userLocation) {
      return [...list].sort(
        (a, b) =>
          calculateDistanceMeters(userLocation, a) - calculateDistanceMeters(userLocation, b)
      );
    }
    return list;
  }, [spots, filterMode, userLocation]);

  // Sort markers south-last for clean depth overlap
  const mapOrderedSpots = useMemo(() => {
    return [...filteredSpots].sort((a, b) => b.lat - a.lat);
  }, [filteredSpots]);

  const handleSelectSpot = useCallback(
    (spot: ParkingSpot, openPopup = false) => {
      setDraftPin(null);
      setFormError(null);
      setActionError(null);
      setSelectedSpotId(spot.id);
      flyToCoords({ lat: spot.lat, lng: spot.lng });
      if (openPopup) {
        setTimeout(() => {
          markerRefs.current[spot.id]?.openPopup();
        }, 120);
      }
    },
    [flyToCoords]
  );

  const handlePopupClose = useCallback((spotId: string) => {
    setSelectedSpotId((curr) => (curr === spotId ? null : curr));
    setActionError(null);
  }, []);

  const handleCreateSubmit = useCallback(
    async (payload: CreateSpotPayload) => {
      setIsSubmitting(true);
      setFormError(null);
      try {
        const created = await onCreateSpot(payload);
        setDraftPin(null);
        setSelectedSpotId(created.id);
        const toastByStatus: Record<CreateSpotPayload['status'], string> = {
          free_now: 'Free spot published for 45 minutes.',
          always_free: 'Always-free zone published.',
          do_not_park: 'Privatni ulaz / Ne parkiraj pin objavljen.',
          no_parking: 'Zabranjeno parkiranje pin objavljen.',
          roadworks: 'Radovi prijavljeni (ističe za 24h).',
          police: 'Policija prijavljena (ističe za 60 min).',
        };
        showToast(toastByStatus[payload.status]);
        setTimeout(() => {
          markerRefs.current[created.id]?.openPopup();
        }, 180);
      } catch (err: unknown) {
        setFormError(err instanceof Error ? err.message : 'Unable to save pin.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [onCreateSpot, showToast]
  );

  const handleConfirmFree = useCallback(
    async (spotId: string) => {
      setIsUpdating(true);
      setActionError(null);
      try {
        const updated = await onConfirmSpot(spotId);
        if (updated.status === 'roadworks') {
          showToast('Confirmed still active. Timer refreshed for 24h.');
        } else if (updated.status === 'police') {
          showToast('Confirmed still active. Timer refreshed for 60m.');
        } else if (isAlertStatus(updated.status)) {
          showToast('Alert confirmed still active.');
        } else if (updated.status === 'always_free') {
          showToast('Always-free zone confirmed.');
        } else {
          showToast('Spot timer refreshed for 45 minutes.');
        }
      } catch (err: unknown) {
        setActionError(err instanceof Error ? err.message : 'Unable to confirm pin.');
      } finally {
        setIsUpdating(false);
      }
    },
    [onConfirmSpot, showToast]
  );

  const handleMarkTaken = useCallback(
    async (spotId: string) => {
      setIsUpdating(true);
      setActionError(null);
      const targetSpot = spots.find((s) => s.id === spotId);
      const wasAlert = targetSpot ? isAlertStatus(targetSpot.status) : false;
      try {
        await onMarkTaken(spotId);
        showToast(
          wasAlert
            ? 'Marked as resolved. Alert will clear shortly.'
            : 'Marked as taken. Pin will fade shortly.'
        );
      } catch (err: unknown) {
        setActionError(err instanceof Error ? err.message : 'Unable to update pin.');
      } finally {
        setIsUpdating(false);
      }
    },
    [onMarkTaken, showToast, spots]
  );

  const counts = useMemo(() => {
    let freeNow = 0;
    let alwaysFree = 0;
    let alerts = 0;
    for (const s of spots) {
      if (s.status === 'free_now') freeNow += 1;
      else if (s.status === 'always_free') alwaysFree += 1;
      else if (isAlertStatus(s.status)) alerts += 1;
    }
    return { all: spots.length, freeNow, alwaysFree, alerts };
  }, [spots]);

  return (
    <div className="relative flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden bg-slate-100">
      {/* Desktop Nearby Spots Sidebar */}
      <aside className="hidden lg:flex lg:w-[400px] lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              Nearby Parking &amp; Alerts
            </h1>
            <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
              {filteredSpots.length} active
            </span>
          </div>

          <div
            className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1"
            role="tablist"
            aria-label="Filter parking spots and alerts"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`min-h-[36px] rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'free_now'}
              onClick={() => setFilterMode('free_now')}
              className={`min-h-[36px] rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'free_now'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Free ({counts.freeNow})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'always_free'}
              onClick={() => setFilterMode('always_free')}
              className={`min-h-[36px] rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'always_free'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Zones ({counts.alwaysFree})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'alerts'}
              onClick={() => setFilterMode('alerts')}
              className={`min-h-[36px] rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'alerts'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Alerts ({counts.alerts})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              Free (45m)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
              Always Free
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-red-600" />
              Ne parkiraj
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" />
              Zabrana
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              Radovi (24h)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
              Policija (60m)
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {isLoading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading live parking map...
            </div>
          ) : serverError ? (
            <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
              {serverError}
            </div>
          ) : filteredSpots.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-semibold text-slate-800">
                {filterMode === 'alerts'
                  ? 'No active alerts reported yet'
                  : 'No active free spots reported yet'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Tap anywhere on the map or click Mark Free Spot Here to drop a parking or alert pin.
              </p>
            </div>
          ) : (
            filteredSpots.map((spot) => {
              const remaining = getRemainingMinutes(getSpotExpiresAtIso(spot), nowMs);
              const updatedAgo = formatMinutesAgo(spot.updatedAt || spot.createdAt, nowMs);
              const dist = userLocation
                ? calculateDistanceMeters(userLocation, { lat: spot.lat, lng: spot.lng })
                : null;
              const isSelected = selectedSpotId === spot.id;

              const badgeStyle =
                spot.status === 'free_now'
                  ? 'bg-emerald-50 text-emerald-700'
                  : spot.status === 'always_free'
                    ? 'bg-blue-50 text-blue-700'
                    : spot.status === 'do_not_park'
                      ? 'bg-red-50 text-red-600'
                      : spot.status === 'no_parking'
                        ? 'bg-orange-50 text-orange-600'
                        : spot.status === 'roadworks'
                          ? 'bg-amber-50 text-amber-600'
                          : spot.status === 'police'
                            ? 'bg-indigo-50 text-indigo-600'
                            : 'bg-slate-100 text-slate-500';

              const timerColorClass =
                spot.status === 'roadworks'
                  ? 'text-amber-700'
                  : spot.status === 'police'
                    ? 'text-indigo-700'
                    : 'text-emerald-700';

              const fallbackTitle =
                spot.status === 'free_now'
                  ? 'Open street space'
                  : spot.status === 'always_free'
                    ? 'Permanent free zone'
                    : SPOT_STATUS_LABELS[spot.status];

              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => handleSelectSpot(spot, true)}
                  className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${badgeStyle}`}
                  >
                    {spot.status === 'free_now' && <Clock className="h-4 w-4" aria-hidden="true" />}
                    {spot.status === 'always_free' && (
                      <InfinityIcon className="h-4 w-4" aria-hidden="true" />
                    )}
                    {spot.status === 'do_not_park' && (
                      <OctagonAlert className="h-4 w-4" aria-hidden="true" />
                    )}
                    {spot.status === 'no_parking' && <Ban className="h-4 w-4" aria-hidden="true" />}
                    {spot.status === 'roadworks' && (
                      <Construction className="h-4 w-4" aria-hidden="true" />
                    )}
                    {spot.status === 'police' && (
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    )}
                    {spot.status === 'taken' && <Ban className="h-4 w-4" aria-hidden="true" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {spot.title || spot.description || fallbackTitle}
                      </span>
                      {dist !== null && (
                        <span className="font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
                          {formatDistance(dist)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span>{updatedAgo}</span>
                      {remaining !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={`font-mono font-semibold tabular-nums ${timerColorClass}`}>
                            {formatRemainingDuration(remaining)} left
                          </span>
                        </>
                      )}
                      {(spot.status === 'free_now' || spot.status === 'always_free') &&
                        spot.zone &&
                        spot.zone !== 'free' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-slate-700">
                              {SABAC_ZONES[spot.zone].label}
                            </span>
                          </>
                        )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{spot.confirmations}x</span>
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-slate-100 p-4">
          <button
            type="button"
            onClick={handleMarkHereClick}
            className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.98] cursor-pointer"
          >
            <MapPinPlus className="h-4 w-4" aria-hidden="true" />
            Mark Spot or Alert Here
          </button>
        </div>
      </aside>

      {/* Interactive Leaflet + OpenStreetMap Canvas */}
      <div className="relative flex-1 min-h-0 h-full w-full">
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          zoomControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <GeoJSON
            data={SABAC_ZONES_GEOJSON}
            interactive={false}
            style={(feature): PathOptions => ({
              color: (feature?.properties as { color?: string } | undefined)?.color || '#2563eb',
              weight: 2,
              fillColor:
                (feature?.properties as { color?: string } | undefined)?.color || '#2563eb',
              fillOpacity: 0.12,
            })}
          />
          <ZoomControl position="bottomleft" />
          <MapController onMapReady={handleMapReady} onMapTap={handleMapTap} />

          {userLocation && <UserLocationBeacon position={userLocation} />}

          {mapOrderedSpots.map((spot, idx) => (
            <ParkingPin
              key={spot.id}
              spot={spot}
              isSelected={selectedSpotId === spot.id}
              userLocation={userLocation}
              nowMs={nowMs}
              zIndexOffset={idx + 1}
              isUpdating={isUpdating}
              actionError={actionError}
              registerMarkerRef={registerMarkerRef}
              onSelect={(selected) => handleSelectSpot(selected, false)}
              onPopupClose={handlePopupClose}
              onConfirmFree={handleConfirmFree}
              onMarkTaken={handleMarkTaken}
            />
          ))}

          {draftPin && <DraftSpotPin position={{ lat: draftPin.lat, lng: draftPin.lng }} />}
        </MapContainer>

        {/* Mobile Floating Filter Strip (top overlay, compact) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[1001] flex items-center justify-between gap-2 lg:hidden">
          <div
            className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-white/95 p-1 shadow-md backdrop-blur-md"
            role="tablist"
            aria-label="Filter mobile spots and alerts"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterMode === 'all' ? 'bg-slate-900 text-white' : 'text-slate-700'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'free_now'}
              onClick={() => setFilterMode('free_now')}
              className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterMode === 'free_now' ? 'bg-emerald-600 text-white' : 'text-slate-700'
              }`}
            >
              Free ({counts.freeNow})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'always_free'}
              onClick={() => setFilterMode('always_free')}
              className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterMode === 'always_free' ? 'bg-blue-600 text-white' : 'text-slate-700'
              }`}
            >
              Zones ({counts.alwaysFree})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'alerts'}
              onClick={() => setFilterMode('alerts')}
              className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterMode === 'alerts' ? 'bg-red-600 text-white' : 'text-slate-700'
              }`}
            >
              Alerts ({counts.alerts})
            </button>
          </div>
        </div>

        {/* Mobile Supabase / Query Error Notice */}
        {serverError && (
          <div className="pointer-events-none absolute inset-x-3 top-16 z-[1001] lg:hidden">
            <div className="pointer-events-auto rounded-xl border border-rose-200 bg-rose-50/95 px-3.5 py-2 text-xs font-medium text-rose-800 shadow-md backdrop-blur-md">
              {serverError}
            </div>
          </div>
        )}

        {/* Map Hint Pill (Desktop top-left) */}
        <div className="pointer-events-none absolute top-4 left-4 z-[1001] hidden lg:block">
          <div className="rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-md">
            Tap anywhere on the map to report a parking spot or alert
          </div>
        </div>

        {/* Recenter GPS Button */}
        <button
          type="button"
          onClick={() => requestUserLocation(true)}
          aria-label="Center map on my current location"
          className={`absolute right-4 z-[1001] flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-lg transition-transform hover:bg-slate-50 active:scale-95 cursor-pointer ${
            draftPin ? 'bottom-[340px] sm:bottom-6 sm:right-[452px]' : 'bottom-24 lg:bottom-8'
          }`}
        >
          {isLocating ? (
            <Navigation className="h-5 w-5 animate-pulse text-blue-600" aria-hidden="true" />
          ) : (
            <Crosshair className="h-5 w-5" aria-hidden="true" />
          )}
        </button>

        {/* Mobile Bottom Thumb-Zone Primary CTA */}
        {!draftPin && (
          <div className="fixed inset-x-4 bottom-5 z-[1002] lg:hidden">
            <button
              type="button"
              onClick={handleMarkHereClick}
              className="flex w-full min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-950/25 transition-transform active:scale-[0.98] cursor-pointer"
            >
              <MapPinPlus className="h-5 w-5" aria-hidden="true" />
              Mark Spot or Alert Here
            </button>
          </div>
        )}

        {/* Toast / Geo Warning */}
        {(toastMessage || geoWarning) && (
          <div className="pointer-events-none fixed top-16 left-1/2 z-[1150] -translate-x-1/2">
            <div className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg whitespace-nowrap">
              {toastMessage || geoWarning}
            </div>
          </div>
        )}

        {/* Create Spot Bottom Sheet */}
        {draftPin && (
          <CreateSpotSheet
            coordinates={{ lat: draftPin.lat, lng: draftPin.lng }}
            initialZone={draftPin.zone}
            sourceLabel={draftPin.sourceLabel}
            isSubmitting={isSubmitting}
            errorMessage={formError}
            onClose={() => {
              setDraftPin(null);
              setFormError(null);
            }}
            onSubmit={handleCreateSubmit}
          />
        )}
      </div>
    </div>
  );
};
