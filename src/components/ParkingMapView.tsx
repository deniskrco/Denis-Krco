import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CircleMarker,
  MapContainer,
  Pane,
  Polyline,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Accessibility,
  Bus,
  Car,
  CarTaxiFront,
  Crosshair,
  Home,
  Layers,
  MapPinPlus,
  MessageSquare,
  Clock,
  Construction,
  Infinity as InfinityIcon,
  Ban,
  ChevronRight,
  Navigation,
  OctagonAlert,
  Plus,
  ShieldCheck,
  Siren,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { PoliceIcon } from './PoliceIcon';
import { getSpotExpiresAtIso } from '../hooks/useParkingSpots';
import { useActiveTaxis } from '../hooks/useActiveTaxis';
import { useLiveBuses } from '../hooks/useLiveBuses';
import { getBusRouteById, type LiveBusPacket } from '../data/busRoutes';
import { useLanguage } from '../i18n/LanguageContext';
import { getFriendlyErrorMessage } from '../utils/networkError';
import {
  getSavedPlates,
  hashPlate,
  MAX_SAVED_PLATES,
  MY_PLATES_STORAGE_KEY,
  normalizePlate,
  PLATES_CHANGED_EVENT,
  removePlate,
  savePlate,
} from '../utils/plateHash';
import {
  isAlertStatus,
  type CreateSpotPayload,
  type ParkingSpot,
  type SpotFilterMode,
  type TaxiDriverLocation,
} from '../types/parking';
import {
  calculateDistanceMeters,
  clearSavedCar,
  formatDistance,
  formatElapsedTime,
  formatRemainingDuration,
  formatUpdatedAgo,
  getRemainingMinutes,
  readSavedCar,
  saveCarLocation,
  unlockVenuePin,
  type SavedCarLocation,
} from '../utils/session';
import { getCurrentPositionWithFallback } from '../utils/geoProximity';
import { DraftSpotPin, ParkingPin, SavedCarPin, UserLocationBeacon } from './ParkingPin';
import { CreateSpotSheet } from './CreateSpotSheet';
import { SosPlateModal } from './SosPlateModal';
import { TaxiMarkerLayer } from './TaxiMarkerLayer';
import { TaxiRadarDrawer } from './TaxiRadarDrawer';
import { BusMarkerLayer } from './BusMarkerLayer';
import { BusLinesDrawer } from './BusLinesDrawer';
import { MapLayerLegend } from './MapLayerLegend';
import { OsiParkingLayer } from './OsiParkingLayer';
import { OSI_TOTAL_SPACES, osiParkingSpots } from '../data/osiParkingSpots';
import { ParkingZonesLayer } from './ParkingZonesLayer';
import { ParkingZonesDrawer } from './ParkingZonesDrawer';
import { parkingZonesSabac, type ParkingZoneStreet } from '../data/parkingZonesSabac';
import {
  RoutePreviewCard,
  getRouteKindColor,
  isWithinRoutePreviewBounds,
  type RouteTargetKind,
} from './RoutePreviewCard';

type ActiveRouteTarget =
  | { kind: 'parking'; spotId: string }
  | { kind: 'taxi'; driverCode: string }
  | {
      kind: 'bus';
      busId: string | null;
      fallbackCoords: { lat: number; lng: number };
      fallbackLabel: string;
    };

interface ParkingMapViewProps {
  spots: ParkingSpot[];
  nowMs: number;
  isLoading: boolean;
  serverError: string | null;
  onCreateSpot: (payload: CreateSpotPayload) => Promise<ParkingSpot>;
  onConfirmSpot: (spotId: string) => Promise<ParkingSpot>;
  onMarkTaken: (spotId: string) => Promise<ParkingSpot>;
  onUpdateVenueAvailability: (spotId: string, nextAvailable: number) => Promise<ParkingSpot>;
  onUpdateVenueOffer: (spotId: string, nextOffer: string | null) => Promise<ParkingSpot>;
  onTogglePrivateAvailability: (spotId: string, nextFree: boolean) => Promise<ParkingSpot>;
  onDeleteSpot: (spotId: string) => Promise<void>;
  onAdminUpdateSpot: (
    spotId: string,
    updates: Partial<{
      title: string;
      description: string | null;
      status: ParkingSpot['status'];
      is_free: boolean;
      venue_name: string | null;
      capacity: number;
      available_spots: number;
      access_note: string | null;
      daily_offer: string | null;
    }>
  ) => Promise<ParkingSpot>;
  onAdminDeleteSpot: (spotId: string) => Promise<boolean>;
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
  onUpdateVenueAvailability,
  onUpdateVenueOffer,
  onTogglePrivateAvailability,
  onDeleteSpot,
  onAdminUpdateSpot,
  onAdminDeleteSpot,
}) => {
  const { lang, t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;

  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const zoneMarkerRefs = useRef<Record<string, L.Marker | null>>({});

  const [tileStatus, setTileStatus] = useState<'loading' | 'ready' | 'slow'>('loading');
  const hasLoadedAnyTileRef = useRef(false);
  const tileErrorCountRef = useRef(0);
  const tileTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    tileTimeoutRef.current = window.setTimeout(() => {
      if (!hasLoadedAnyTileRef.current) {
        setTileStatus('slow');
      }
    }, 4000);

    return () => {
      if (tileTimeoutRef.current !== null) {
        window.clearTimeout(tileTimeoutRef.current);
        tileTimeoutRef.current = null;
      }
    };
  }, []);

  const tileEventHandlers = useMemo<L.LeafletEventHandlerFnMap>(
    () => ({
      tileload: () => {
        hasLoadedAnyTileRef.current = true;
        tileErrorCountRef.current = 0;
        if (tileTimeoutRef.current !== null) {
          window.clearTimeout(tileTimeoutRef.current);
          tileTimeoutRef.current = null;
        }
        setTileStatus('ready');
      },
      load: () => {
        if (hasLoadedAnyTileRef.current) {
          if (tileTimeoutRef.current !== null) {
            window.clearTimeout(tileTimeoutRef.current);
            tileTimeoutRef.current = null;
          }
          setTileStatus('ready');
        }
      },
      tileerror: () => {
        tileErrorCountRef.current += 1;
        if (!hasLoadedAnyTileRef.current || tileErrorCountRef.current >= 4) {
          setTileStatus('slow');
        }
      },
    }),
    []
  );

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [geoWarning, setGeoWarning] = useState<string | null>(null);

  const [savedCar, setSavedCar] = useState<SavedCarLocation | null>(() => readSavedCar());
  const [isCarCardOpen, setIsCarCardOpen] = useState<boolean>(() => Boolean(readSavedCar()));
  const [isSavingCar, setIsSavingCar] = useState(false);

  const [savedPlates, setSavedPlates] = useState<string[]>(() => getSavedPlates());
  const [carPlateInput, setCarPlateInput] = useState('');
  const [carPlateError, setCarPlateError] = useState<string | null>(null);
  const [isAddingCarPlate, setIsAddingCarPlate] = useState(false);

  const [filterMode, setFilterMode] = useState<SpotFilterMode>('all');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [draftPin, setDraftPin] = useState<{
    lat: number;
    lng: number;
    sourceKind: 'tapped' | 'gps' | 'center';
  } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSosModalOpen, setIsSosModalOpen] = useState(false);

  // [DEV-ONLY] Temporary coordinate picker for fine-tuning bus stop coordinates in src/data/busRoutes.ts
  const [isDevCoordPickerActive, setIsDevCoordPickerActive] = useState(false);
  const [devPickedPin, setDevPickedPin] = useState<{
    lat: number;
    lng: number;
    snippet: string;
  } | null>(null);

  const [isTaxiDrawerOpen, setIsTaxiDrawerOpen] = useState(false);
  const [showParkingLayer, setShowParkingLayer] = useState(true);
  const [showOsiLayer, setShowOsiLayer] = useState(true);
  const [selectedOsiSpotId, setSelectedOsiSpotId] = useState<string | null>(null);
  const [showZonesLayer, setShowZonesLayer] = useState(false);
  const [isZonesDrawerOpen, setIsZonesDrawerOpen] = useState(false);
  const [selectedZoneStreetId, setSelectedZoneStreetId] = useState<string | null>(null);
  const [showTaxiLayer, setShowTaxiLayer] = useState(true);
  const [showPoliceLayer, setShowPoliceLayer] = useState(true);
  const [isLegendOpen, setIsLegendOpen] = useState(true);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [selectedTaxiCode, setSelectedTaxiCode] = useState<string | null>(null);

  const {
    taxis,
    isLoading: isLoadingTaxis,
    error: taxiError,
    errorInfo: taxiErrorInfo,
    schemaMissing: taxiSchemaMissing,
    refresh: refreshTaxis,
    applyLocalTaxiUpdate,
  } = useActiveTaxis(nowMs);

  const [isBusDrawerOpen, setIsBusDrawerOpen] = useState(false);
  const [showBusLayer, setShowBusLayer] = useState(true);
  const [selectedBusRouteId, setSelectedBusRouteId] = useState<string | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [routeTarget, setRouteTarget] = useState<ActiveRouteTarget | null>(null);

  const {
    buses,
    busNowMs,
    connectionStatus: busConnectionStatus,
    isBroadcasting: isBusBroadcasting,
    wakeLockActive: busWakeLockActive,
    lastBroadcastAt: lastBusBroadcastAt,
    lastDriverCoords: lastBusDriverCoords,
    geoError: busGeoError,
    isTrackingDisabled: isBusTrackingDisabled,
    startBroadcast: startBusBroadcast,
    stopBroadcast: stopBusBroadcast,
    updateBroadcastDirection: updateBusBroadcastDirection,
    isRealtimeReady: isBusRealtimeReady,
  } = useLiveBuses();

  const hasCenteredOnUserRef = useRef(false);
  const locationRequestInFlightRef = useRef(false);
  const locationRequestSeqRef = useRef(0);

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

  const registerZoneMarkerRef = useCallback((id: string, marker: L.Marker | null) => {
    if (marker) {
      zoneMarkerRefs.current[id] = marker;
    } else {
      delete zoneMarkerRefs.current[id];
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
      const centerFallback = { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setIsLocating(false);
        setGeoWarning(tRef.current.map.gpsUnavailable);
        if (recenter || !hasCenteredOnUserRef.current) {
          hasCenteredOnUserRef.current = true;
          flyToCoords(centerFallback, DEFAULT_ZOOM);
        }
        return;
      }

      if (locationRequestInFlightRef.current) {
        return;
      }

      const reqId = ++locationRequestSeqRef.current;
      locationRequestInFlightRef.current = true;
      setIsLocating(true);
      setGeoWarning(null);
      getCurrentPositionWithFallback(
        (pos) => {
          if (reqId !== locationRequestSeqRef.current) return;
          locationRequestInFlightRef.current = false;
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
        (err) => {
          if (reqId !== locationRequestSeqRef.current) return;
          locationRequestInFlightRef.current = false;
          setIsLocating(false);
          if (recenter || !hasCenteredOnUserRef.current) {
            hasCenteredOnUserRef.current = true;
            flyToCoords(centerFallback, DEFAULT_ZOOM);
          }
          if (recenter) {
            setGeoWarning(
              err.code === 1 ? tRef.current.map.gpsDenied : tRef.current.map.gpsUnavailable
            );
          }
        }
      );
    },
    [flyToCoords]
  );

  // Geolocation is triggered exclusively by explicit user actions (recenter button, save car, mark spot)

  const handleSaveCarOrOpen = useCallback(() => {
    if (savedCar) {
      setIsCarCardOpen((prev) => !prev);
      flyToCoords({ lat: savedCar.lat, lng: savedCar.lng }, 16);
      return;
    }

    if (isSavingCar) {
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoWarning(tRef.current.map.gpsCarUnavailable);
      return;
    }

    setIsSavingCar(true);
    setGeoWarning(null);
    getCurrentPositionWithFallback(
      (pos) => {
        const nextCar: SavedCarLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          savedAt: Date.now(),
        };
        saveCarLocation(nextCar);
        setSavedCar(nextCar);
        setIsCarCardOpen(true);
        setUserLocation({ lat: nextCar.lat, lng: nextCar.lng });
        setIsSavingCar(false);
        flyToCoords({ lat: nextCar.lat, lng: nextCar.lng }, 16);
        showToast(tRef.current.map.car.savedToast);
      },
      (err) => {
        setIsSavingCar(false);
        setGeoWarning(
          err.code === 1 ? tRef.current.map.gpsCarDenied : tRef.current.map.gpsCarUnavailable
        );
      }
    );
  }, [flyToCoords, isSavingCar, savedCar, showToast]);

  const handleRemoveSavedCar = useCallback(() => {
    clearSavedCar();
    setSavedCar(null);
    setIsCarCardOpen(false);
    showToast(tRef.current.map.car.removedToast);
  }, [showToast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncPlates = () => {
      setSavedPlates(getSavedPlates());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === MY_PLATES_STORAGE_KEY || e.key === null) {
        syncPlates();
      }
    };
    window.addEventListener(PLATES_CHANGED_EVENT, syncPlates);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PLATES_CHANGED_EVENT, syncPlates);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const normalizedCarPlate = normalizePlate(carPlateInput);

  const handleSaveCarPlate = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setCarPlateError(null);

      if (savedPlates.length >= MAX_SAVED_PLATES) {
        setCarPlateError(tRef.current.sos.myPlatesTab.limitReached(MAX_SAVED_PLATES));
        return;
      }

      const normalized = normalizePlate(carPlateInput);
      if (normalized.length < 3) {
        setCarPlateError(tRef.current.sos.myPlatesTab.invalidPlate);
        return;
      }

      if (savedPlates.includes(normalized)) {
        setCarPlateError(tRef.current.sos.myPlatesTab.duplicatePlate);
        return;
      }

      const next = savePlate(normalized);
      setSavedPlates(next);
      setCarPlateInput('');
      setIsAddingCarPlate(false);
      void hashPlate(normalized).catch(() => {});
      showToast(tRef.current.map.car.plateSavedToast(normalized));
    },
    [carPlateInput, savedPlates, showToast]
  );

  const handleRemoveCarPlate = useCallback((plate: string) => {
    setCarPlateError(null);
    setSavedPlates(removePlate(plate));
  }, []);

  const handleMapTap = useCallback(
    (coords: { lat: number; lng: number }) => {
      if (import.meta.env.DEV && isDevCoordPickerActive) {
        const lat = Number(coords.lat.toFixed(5));
        const lng = Number(coords.lng.toFixed(5));
        const snippet = `{ lat: ${lat.toFixed(5)}, lng: ${lng.toFixed(5)} },`;
        setDevPickedPin({ lat, lng, snippet });
        console.log(snippet);
        void navigator.clipboard?.writeText(snippet).catch(() => {
          // Clipboard may be blocked without focus; snippet is logged and shown in badge
        });
        showToast(`Copied: ${snippet}`);
        return;
      }

      mapRef.current?.closePopup();
      setSelectedSpotId(null);
      setActionError(null);
      setFormError(null);
      setDraftPin({
        lat: coords.lat,
        lng: coords.lng,
        sourceKind: 'tapped',
      });
    },
    [isDevCoordPickerActive, showToast]
  );

  const handleMarkHereClick = useCallback(() => {
    mapRef.current?.closePopup();
    setSelectedSpotId(null);
    setActionError(null);
    setFormError(null);

    if (userLocation) {
      setDraftPin({
        lat: userLocation.lat,
        lng: userLocation.lng,
        sourceKind: 'gps',
      });
      flyToCoords(userLocation);
      return;
    }

    const fallbackCenter = mapRef.current?.getCenter();
    const centerCoords = fallbackCenter
      ? { lat: fallbackCenter.lat, lng: fallbackCenter.lng }
      : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };

    if (
      typeof navigator !== 'undefined' &&
      navigator.geolocation &&
      !locationRequestInFlightRef.current
    ) {
      const reqId = ++locationRequestSeqRef.current;
      locationRequestInFlightRef.current = true;
      setIsLocating(true);
      getCurrentPositionWithFallback(
        (pos) => {
          if (reqId !== locationRequestSeqRef.current) return;
          locationRequestInFlightRef.current = false;
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(coords);
          setIsLocating(false);
          setDraftPin({
            lat: coords.lat,
            lng: coords.lng,
            sourceKind: 'gps',
          });
          flyToCoords(coords);
        },
        () => {
          if (reqId !== locationRequestSeqRef.current) return;
          locationRequestInFlightRef.current = false;
          setIsLocating(false);
          setDraftPin({
            lat: centerCoords.lat,
            lng: centerCoords.lng,
            sourceKind: 'center',
          });
        }
      );
    } else {
      setDraftPin({
        lat: centerCoords.lat,
        lng: centerCoords.lng,
        sourceKind: 'center',
      });
    }
  }, [flyToCoords, userLocation]);

  const filteredSpots = useMemo(() => {
    const list = spots.filter((s) => {
      if (filterMode === 'free_now') {
        return s.status === 'free_now' || s.status === 'disabled_spot';
      }
      if (filterMode === 'always_free') {
        return s.status === 'always_free';
      }
      if (filterMode === 'venues') {
        return s.status === 'venue_parking';
      }
      if (filterMode === 'private') {
        return s.status === 'private_parking';
      }
      if (filterMode === 'alerts') {
        return isAlertStatus(s.status);
      }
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
      setRouteTarget({ kind: 'parking', spotId: spot.id });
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
        if (
          (payload.status === 'venue_parking' || payload.status === 'private_parking') &&
          payload.venue_pin
        ) {
          unlockVenuePin(created.id);
        }
        setDraftPin(null);
        setSelectedSpotId(created.id);
        showToast(tRef.current.map.toasts.created[payload.status]);
        setTimeout(() => {
          markerRefs.current[created.id]?.openPopup();
        }, 180);
      } catch (err: unknown) {
        setFormError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.savePin
          )
        );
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
        const toasts = tRef.current.map.toasts;
        if (updated.status === 'roadworks') {
          showToast(toasts.confirmedRoadworks);
        } else if (updated.status === 'police') {
          showToast(toasts.confirmedPolice);
        } else if (isAlertStatus(updated.status)) {
          showToast(toasts.confirmedAlert);
        } else if (updated.status === 'venue_parking') {
          showToast(toasts.confirmedVenue);
        } else if (updated.status === 'private_parking') {
          showToast(toasts.confirmedPrivate);
        } else if (updated.status === 'always_free' || updated.status === 'disabled_spot') {
          showToast(toasts.confirmedAlwaysFree);
        } else {
          showToast(toasts.confirmedFreeNow);
        }
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.confirmPin
          )
        );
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
      const wasVenue = targetSpot?.status === 'venue_parking';
      try {
        const updated = await onMarkTaken(spotId);
        const toasts = tRef.current.map.toasts;
        if (wasVenue) {
          const cap = Math.max(1, Number(updated.capacity ?? 10));
          const avail = Math.max(0, Number(updated.available_spots ?? 0));
          showToast(toasts.venueReportedTaken(avail, cap));
        } else {
          showToast(wasAlert ? toasts.alertResolved : toasts.markedTaken);
        }
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.updatePin
          )
        );
      } finally {
        setIsUpdating(false);
      }
    },
    [onMarkTaken, showToast, spots]
  );

  const handleUpdateVenueAvailability = useCallback(
    async (spotId: string, nextAvailable: number) => {
      setIsUpdating(true);
      setActionError(null);
      try {
        const updated = await onUpdateVenueAvailability(spotId, nextAvailable);
        const cap = Math.max(1, Number(updated.capacity ?? 10));
        const avail = Math.max(0, Number(updated.available_spots ?? 0));
        const toasts = tRef.current.map.toasts;
        showToast(avail === 0 ? toasts.venueFullToast : toasts.venueUpdatedToast(avail, cap));
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.updateVenueCount
          )
        );
      } finally {
        setIsUpdating(false);
      }
    },
    [onUpdateVenueAvailability, showToast]
  );

  const handleUpdateVenueOffer = useCallback(
    async (spotId: string, nextOffer: string | null) => {
      setIsUpdating(true);
      setActionError(null);
      try {
        await onUpdateVenueOffer(spotId, nextOffer);
        const toasts = tRef.current.map.toasts;
        showToast(nextOffer ? toasts.offerUpdated : toasts.offerRemoved);
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.updateOffer
          )
        );
      } finally {
        setIsUpdating(false);
      }
    },
    [onUpdateVenueOffer, showToast]
  );

  const handleTogglePrivateAvailability = useCallback(
    async (spotId: string, nextFree: boolean) => {
      setIsUpdating(true);
      setActionError(null);
      try {
        await onTogglePrivateAvailability(spotId, nextFree);
        const toasts = tRef.current.map.toasts;
        showToast(nextFree ? toasts.privateFreeToast : toasts.privateTakenToast);
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.updatePrivateStatus
          )
        );
      } finally {
        setIsUpdating(false);
      }
    },
    [onTogglePrivateAvailability, showToast]
  );

  const handleDeleteSpot = useCallback(
    async (spotId: string) => {
      setIsUpdating(true);
      setActionError(null);
      try {
        await onDeleteSpot(spotId);
        setSelectedSpotId((curr) => (curr === spotId ? null : curr));
        showToast(tRef.current.map.toasts.spotDeletedToast);
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.deleteSpot
          )
        );
      } finally {
        setIsUpdating(false);
      }
    },
    [onDeleteSpot, showToast]
  );

  const handleAdminUpdateSpot = useCallback(
    async (
      spotId: string,
      updates: Partial<{
        title: string;
        description: string | null;
        status: ParkingSpot['status'];
        is_free: boolean;
        venue_name: string | null;
        capacity: number;
        available_spots: number;
        access_note: string | null;
        daily_offer: string | null;
      }>
    ): Promise<boolean> => {
      setIsUpdating(true);
      setActionError(null);
      try {
        await onAdminUpdateSpot(spotId, updates);
        showToast(tRef.current.map.toasts.adminUpdatedSpot);
        return true;
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.adminUpdateFailed
          )
        );
        return false;
      } finally {
        setIsUpdating(false);
      }
    },
    [onAdminUpdateSpot, showToast]
  );

  const handleAdminDeleteSpot = useCallback(
    async (spotId: string): Promise<boolean> => {
      setIsUpdating(true);
      setActionError(null);
      try {
        const ok = await onAdminDeleteSpot(spotId);
        if (!ok) {
          setActionError(tRef.current.map.errors.adminDeleteFailed);
          return false;
        }
        setSelectedSpotId((curr) => (curr === spotId ? null : curr));
        showToast(tRef.current.map.toasts.adminDeletedSpot);
        return true;
      } catch (err: unknown) {
        setActionError(
          getFriendlyErrorMessage(
            err,
            tRef.current.hooks.networkError,
            tRef.current.map.errors.adminDeleteFailed
          )
        );
        return false;
      } finally {
        setIsUpdating(false);
      }
    },
    [onAdminDeleteSpot, showToast]
  );

  const counts = useMemo(() => {
    let free = 0;
    let freeParking = 0;
    let venues = 0;
    let privateCount = 0;
    let alerts = 0;
    let policeCount = 0;
    for (const s of spots) {
      if (s.status === 'free_now' || s.status === 'disabled_spot') {
        free += 1;
      } else if (s.status === 'always_free') {
        freeParking += 1;
      } else if (s.status === 'venue_parking') {
        venues += 1;
      } else if (s.status === 'private_parking') {
        privateCount += 1;
      } else if (isAlertStatus(s.status)) {
        alerts += 1;
        if (s.status === 'police') {
          policeCount += 1;
        }
      }
    }
    return { all: spots.length, free, freeParking, venues, privateCount, alerts, policeCount };
  }, [spots]);

  const resolvedRoute = useMemo((): {
    kind: RouteTargetKind;
    origin: { lat: number; lng: number };
    dest: { lat: number; lng: number };
    label: string;
    usedUserLocation: boolean;
    distanceMeters: number;
    color: string;
  } | null => {
    if (!routeTarget) return null;

    let destLat: number | null = null;
    let destLng: number | null = null;
    let label = '';

    if (routeTarget.kind === 'parking') {
      const spot = spots.find((s) => s.id === routeTarget.spotId);
      if (!spot) return null;
      destLat = spot.lat;
      destLng = spot.lng;
      label =
        spot.venue_name ||
        spot.title ||
        (spot.status === 'free_now'
          ? t.map.openStreetFallback
          : spot.status === 'always_free'
            ? t.map.alwaysFreeFallback
            : t.statusLabels[spot.status]);
    } else if (routeTarget.kind === 'taxi') {
      const taxi = taxis.find((tx) => tx.driver_code === routeTarget.driverCode);
      if (!taxi) return null;
      destLat = taxi.lat;
      destLng = taxi.lng;
      const assoc = (taxi.association_name ?? '').trim();
      label = assoc || `${t.taxi.nearest.markerPrefix} · ${taxi.driver_code}`;
    } else {
      const liveBus = routeTarget.busId
        ? buses.find((b) => b.busId === routeTarget.busId)
        : undefined;
      if (liveBus) {
        destLat = liveBus.lat;
        destLng = liveBus.lng;
        label = liveBus.lineName || liveBus.lineCode || t.buses.legendLabel;
      } else {
        destLat = routeTarget.fallbackCoords.lat;
        destLng = routeTarget.fallbackCoords.lng;
        label = routeTarget.fallbackLabel;
      }
    }

    if (destLat === null || destLng === null) return null;
    if (!isWithinRoutePreviewBounds(destLat, destLng)) return null;

    const userInsideBounds =
      userLocation !== null && isWithinRoutePreviewBounds(userLocation.lat, userLocation.lng);
    const origin = userInsideBounds
      ? userLocation
      : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
    const dest = { lat: destLat, lng: destLng };

    return {
      kind: routeTarget.kind,
      origin,
      dest,
      label,
      usedUserLocation: userInsideBounds,
      distanceMeters: calculateDistanceMeters(origin, dest),
      color: getRouteKindColor(routeTarget.kind),
    };
  }, [buses, routeTarget, spots, t.buses.legendLabel, t.map.alwaysFreeFallback, t.map.openStreetFallback, t.statusLabels, t.taxi.nearest.markerPrefix, taxis, userLocation]);

  const savedCarWalkingUrl = savedCar
    ? `https://www.google.com/maps/dir/?api=1&destination=${savedCar.lat},${savedCar.lng}&travelmode=walking`
    : null;

  const draftSourceLabel = draftPin
    ? draftPin.sourceKind === 'gps'
      ? t.map.sourceGps
      : draftPin.sourceKind === 'center'
        ? t.map.sourceCenter
        : t.map.sourceTapped
    : '';

  return (
    <div className="relative flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden bg-slate-100">
      {/* Desktop Nearby Spots Sidebar */}
      <aside className="hidden lg:flex lg:w-[400px] lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              {t.map.sidebarTitle}
            </h1>
            <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
              {t.map.activeCount(filteredSpots.length)}
            </span>
          </div>

          <div
            className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
            role="tablist"
            aria-label={t.map.filtersAria}
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`min-h-[34px] flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.map.filters.all} ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'free_now'}
              onClick={() => setFilterMode('free_now')}
              className={`min-h-[34px] flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'free_now'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.map.filters.free} ({counts.free})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'always_free'}
              onClick={() => setFilterMode('always_free')}
              className={`min-h-[34px] flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'always_free'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.map.filters.freeParking} ({counts.freeParking})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'venues'}
              onClick={() => setFilterMode('venues')}
              className={`min-h-[34px] flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'venues'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.map.filters.venues} ({counts.venues})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'private'}
              onClick={() => setFilterMode('private')}
              className={`min-h-[34px] flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'private'
                  ? 'bg-white text-violet-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.map.filters.private} ({counts.privateCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'alerts'}
              onClick={() => setFilterMode('alerts')}
              className={`min-h-[34px] flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'alerts'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.map.filters.alerts} ({counts.alerts})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              {t.map.legend.free45}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
              {t.map.legend.alwaysFree}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
              {t.map.legend.venues}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-violet-600" />
              {t.map.legend.private}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-red-600" />
              {t.map.legend.doNotPark}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" />
              {t.map.legend.noParking}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              {t.map.legend.roadworks24h}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-[linear-gradient(90deg,#ef4444_50%,#2563eb_50%)]" />
              {t.map.legend.police60m}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-slate-900/40 bg-yellow-400" />
              {t.taxi.nearest.legendLabel}
            </span>
            {!isBusTrackingDisabled && (
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-600" />
                {t.buses.legendLabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {serverError && (
            <div
              role="alert"
              className="m-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {serverError}
            </div>
          )}
          {isLoading && filteredSpots.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">{t.map.loading}</div>
          ) : filteredSpots.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-semibold text-slate-800">
                {filterMode === 'alerts'
                  ? t.map.emptyTitle.alerts
                  : filterMode === 'always_free'
                    ? t.map.emptyTitle.freeParking
                    : filterMode === 'venues'
                      ? t.map.emptyTitle.venues
                      : filterMode === 'private'
                        ? t.map.emptyTitle.private
                        : t.map.emptyTitle.default}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{t.map.emptySubtitle}</p>
            </div>
          ) : (
            filteredSpots.map((spot) => {
              const remaining = getRemainingMinutes(getSpotExpiresAtIso(spot), nowMs);
              const updatedAgo = formatUpdatedAgo(
                spot.updated_at || spot.updatedAt || spot.createdAt,
                nowMs,
                t.time
              );
              const dist = userLocation
                ? calculateDistanceMeters(userLocation, { lat: spot.lat, lng: spot.lng })
                : null;
              const isSelected = selectedSpotId === spot.id;
              const isVenue = spot.status === 'venue_parking';
              const isPrivate = spot.status === 'private_parking';
              const isDisabledSpot = spot.status === 'disabled_spot';
              const venueCap = Math.max(1, Number(spot.capacity ?? 10));
              const venueAvail = Math.max(
                0,
                Math.min(venueCap, Number(spot.available_spots ?? (spot.isFree ? venueCap : 0)))
              );
              const isVenueFull = isVenue && venueAvail === 0;
              const confCount = Math.max(
                1,
                Number(spot.confirmations_count ?? spot.confirmations ?? 1)
              );

              const badgeStyle =
                spot.status === 'free_now'
                  ? 'bg-emerald-50 text-emerald-700'
                  : spot.status === 'always_free'
                    ? 'bg-blue-50 text-blue-700'
                    : isDisabledSpot
                      ? 'bg-sky-50 text-sky-700'
                      : isVenue
                        ? isVenueFull
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-teal-50 text-teal-700'
                        : isPrivate
                          ? spot.isFree
                            ? 'bg-violet-50 text-violet-700'
                            : 'bg-slate-100 text-slate-500'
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
                  ? t.map.openStreetFallback
                  : spot.status === 'always_free'
                    ? t.map.alwaysFreeFallback
                    : t.statusLabels[spot.status];

              const rowTitle = isVenue
                ? spot.venue_name || spot.title || fallbackTitle
                : spot.title || spot.description || fallbackTitle;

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
                    {isDisabledSpot && <Accessibility className="h-4 w-4" aria-hidden="true" />}
                    {isVenue && <Store className="h-4 w-4" aria-hidden="true" />}
                    {isPrivate && <Home className="h-4 w-4" aria-hidden="true" />}
                    {spot.status === 'do_not_park' && (
                      <OctagonAlert className="h-4 w-4" aria-hidden="true" />
                    )}
                    {spot.status === 'no_parking' && <Ban className="h-4 w-4" aria-hidden="true" />}
                    {spot.status === 'roadworks' && (
                      <Construction className="h-4 w-4" aria-hidden="true" />
                    )}
                    {spot.status === 'police' && (
                      <PoliceIcon className="h-[18px] w-[18px] text-indigo-700" />
                    )}
                    {spot.status === 'taken' && <Ban className="h-4 w-4" aria-hidden="true" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {rowTitle}
                      </span>
                      {dist !== null && (
                        <span className="font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
                          {formatDistance(dist)}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      {spot.status === 'free_now' && (
                        <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200/80">
                          {t.pinLabels.availableCompact}
                        </span>
                      )}
                      {spot.status === 'always_free' && (
                        <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200/80">
                          {t.pinLabels.freeParkingCompact}
                        </span>
                      )}
                      <span>{updatedAgo}</span>
                      {isVenue ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              isVenueFull ? 'text-rose-700' : 'text-teal-700'
                            }`}
                          >
                            {isVenueFull
                              ? t.pinLabels.full
                              : t.pinLabels.freeCount(venueAvail, venueCap)}
                          </span>
                        </>
                      ) : isPrivate ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-bold ${
                              spot.isFree ? 'text-violet-700' : 'text-rose-700'
                            }`}
                          >
                            {spot.isFree
                              ? `${t.pin.privateBadge} · ${t.pin.privateStatusFree}`
                              : `${t.pin.privateBadge} · ${t.pin.privateStatusTaken}`}
                          </span>
                        </>
                      ) : (
                        <>
                          {remaining !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className={`font-mono font-semibold tabular-nums ${timerColorClass}`}>
                                {t.time.remaining(formatRemainingDuration(remaining))}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{confCount}x</span>
                        </>
                      )}
                    </div>
                    {isVenue && spot.daily_offer && (
                      <div className="mt-1 inline-flex max-w-full items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200/80">
                        <Tag className="h-3 w-3 text-amber-600 shrink-0" aria-hidden="true" />
                        <span className="truncate">{spot.daily_offer}</span>
                      </div>
                    )}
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
            {t.map.markHereBtn}
          </button>
        </div>
      </aside>

      {/* Interactive Leaflet + OpenStreetMap Canvas (0 API keys) */}
      <div className="relative flex-1 min-h-0 h-full w-full bg-[#e5e7eb]">
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          zoomControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
            eventHandlers={tileEventHandlers}
          />
          <ZoomControl position="bottomleft" />
          <MapController onMapReady={handleMapReady} onMapTap={handleMapTap} />

          <Pane name="userLocationPane" style={{ zIndex: 450, pointerEvents: 'none' }}>
            {userLocation && <UserLocationBeacon position={userLocation} />}
          </Pane>

          {savedCar && (
            <SavedCarPin
              position={{ lat: savedCar.lat, lng: savedCar.lng }}
              onSelect={() => {
                setIsCarCardOpen(true);
                flyToCoords({ lat: savedCar.lat, lng: savedCar.lng }, 16);
              }}
            />
          )}

          {mapOrderedSpots
            .filter((spot) => (spot.status === 'police' ? showPoliceLayer : showParkingLayer))
            .map((spot, idx) => (
              <ParkingPin
                key={spot.id}
                spot={spot}
                isSelected={selectedSpotId === spot.id}
                userLocation={userLocation}
                nowMs={nowMs}
                zIndexOffset={spot.status === 'police' ? 500 + idx : 100 + idx}
                isUpdating={isUpdating}
                actionError={actionError}
                registerMarkerRef={registerMarkerRef}
                onSelect={(selected) => handleSelectSpot(selected, false)}
                onPopupClose={handlePopupClose}
                onConfirmFree={handleConfirmFree}
                onMarkTaken={handleMarkTaken}
                onUpdateVenueAvailability={handleUpdateVenueAvailability}
                onUpdateVenueOffer={handleUpdateVenueOffer}
                onTogglePrivateAvailability={handleTogglePrivateAvailability}
                onDeleteSpot={handleDeleteSpot}
                onAdminUpdateSpot={handleAdminUpdateSpot}
                onAdminDeleteSpot={handleAdminDeleteSpot}
              />
            ))}

          {showOsiLayer && (
            <OsiParkingLayer
              selectedSpotId={selectedOsiSpotId}
              onSelectSpot={(spot) => {
                setSelectedSpotId(null);
                setSelectedZoneStreetId(null);
                setSelectedOsiSpotId(spot.id);
              }}
            />
          )}

          {showZonesLayer && (
            <ParkingZonesLayer
              selectedZoneStreetId={selectedZoneStreetId}
              registerMarkerRef={registerZoneMarkerRef}
              onSelectStreet={(street: ParkingZoneStreet) => {
                setSelectedSpotId(null);
                setSelectedOsiSpotId(null);
                setSelectedZoneStreetId(street.id);
              }}
            />
          )}

          {showTaxiLayer && (
            <TaxiMarkerLayer
              taxis={taxis}
              selectedTaxiCode={selectedTaxiCode}
              userLocation={userLocation}
              nowMs={nowMs}
              onSelectTaxi={(taxi: TaxiDriverLocation) => {
                setSelectedTaxiCode(taxi.driver_code);
                setRouteTarget({ kind: 'taxi', driverCode: taxi.driver_code });
                flyToCoords({ lat: taxi.lat, lng: taxi.lng }, 16);
              }}
            />
          )}

          {showBusLayer && !isBusTrackingDisabled && (
            <BusMarkerLayer
              buses={buses}
              selectedRouteId={selectedBusRouteId}
              selectedBusId={selectedBusId}
              nowMs={busNowMs}
              onSelectBus={(bus: LiveBusPacket) => {
                setSelectedBusId(bus.busId ?? null);
                setSelectedBusRouteId(bus.lineId ?? bus.routeId ?? null);
                setRouteTarget({
                  kind: 'bus',
                  busId: bus.busId ?? null,
                  fallbackCoords: { lat: bus.lat, lng: bus.lng },
                  fallbackLabel: bus.lineName || bus.lineCode || t.buses.legendLabel,
                });
                flyToCoords({ lat: bus.lat, lng: bus.lng }, 15);
              }}
            />
          )}

          {resolvedRoute && (
            <Polyline
              positions={[
                [resolvedRoute.origin.lat, resolvedRoute.origin.lng],
                [resolvedRoute.dest.lat, resolvedRoute.dest.lng],
              ]}
              pathOptions={{
                color: resolvedRoute.color,
                weight: 4,
                opacity: 0.85,
                dashArray: '8 8',
                lineCap: 'round',
              }}
            />
          )}

          {draftPin && <DraftSpotPin position={{ lat: draftPin.lat, lng: draftPin.lng }} />}

          {import.meta.env.DEV && isDevCoordPickerActive && devPickedPin && (
            <CircleMarker
              center={[devPickedPin.lat, devPickedPin.lng]}
              radius={6}
              pathOptions={{
                color: '#0f172a',
                weight: 2,
                fillColor: '#f43f5e',
                fillOpacity: 0.95,
              }}
            />
          )}
        </MapContainer>

        {/* Mobile Floating Filter Strip (ultra-slim single-row top overlay) */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2 z-[1001] flex items-center justify-center lg:hidden">
          <div
            className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-slate-200/80 bg-white/92 p-0.5 shadow-md backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label={t.map.filtersMobileAria}
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                filterMode === 'all' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              {t.map.filters.all} ({counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'free_now'}
              onClick={() => setFilterMode('free_now')}
              className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                filterMode === 'free_now' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              {t.map.filters.free} ({counts.free})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'always_free'}
              onClick={() => setFilterMode('always_free')}
              className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                filterMode === 'always_free' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              {t.map.filters.freeParking} ({counts.freeParking})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'venues'}
              onClick={() => setFilterMode('venues')}
              className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                filterMode === 'venues' ? 'bg-teal-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              {t.map.filters.venues} ({counts.venues})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'private'}
              onClick={() => setFilterMode('private')}
              className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                filterMode === 'private' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              {t.map.filters.private} ({counts.privateCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'alerts'}
              onClick={() => setFilterMode('alerts')}
              className={`min-h-[28px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-[0.98] ${
                filterMode === 'alerts' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100/80'
              }`}
            >
              {t.map.filters.alerts} ({counts.alerts})
            </button>
          </div>
        </div>

        {/* Mobile Supabase / Query Error Notice */}
        {serverError && (
          <div className="pointer-events-none absolute inset-x-3 top-12 z-[1001] lg:hidden">
            <div className="pointer-events-auto rounded-xl border border-rose-200/80 bg-rose-50/95 px-3 py-2 text-[11px] font-medium text-rose-800 shadow-md backdrop-blur-md">
              {serverError}
            </div>
          </div>
        )}

        {/* Non-overlapping top overlay container for desktop hint, slow-tile notice, and quick actions */}
        <div className="pointer-events-none absolute inset-x-3 top-12 z-[1001] flex flex-col gap-2 lg:inset-x-4 lg:top-4">
          <div className="hidden flex-col-reverse gap-2 lg:flex xl:flex-row xl:items-start xl:justify-between xl:gap-3">
            {/* Map Hint Pill (Desktop only — never overlaps quick action buttons) */}
            <div className="hidden self-start lg:block">
              <div className="rounded-full border border-slate-300 bg-white/95 px-4 py-2 text-xs font-medium text-slate-700 shadow-sm">
                {t.map.desktopHint}
              </div>
            </div>

            {/* Floating Quick Actions (Desktop only — mobile uses thumb-zone bottom bar) */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {!isBusTrackingDisabled && (
                <button
                  type="button"
                  onClick={() => setIsBusDrawerOpen(true)}
                  aria-label={t.buses.triggerAria}
                  className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-sky-700 bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-lg transition-all hover:bg-sky-700 active:scale-95 cursor-pointer"
                >
                  <Bus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {t.buses.triggerBtn}
                    {buses.length > 0 ? ` (${buses.length})` : ''}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsTaxiDrawerOpen(true)}
                aria-label={t.taxi.triggerAria}
                className="pointer-events-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-slate-900 bg-yellow-400 px-3.5 py-2 text-xs font-black text-slate-950 shadow-lg transition-all hover:bg-yellow-300 active:scale-95 cursor-pointer"
              >
                <CarTaxiFront className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t.taxi.triggerBtn}
                  {taxis.length > 0 ? ` (${taxis.length})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsSosModalOpen(true)}
                aria-label={t.sos.triggerAria}
                className="pointer-events-auto inline-flex min-h-[42px] items-center gap-2 rounded-2xl border border-rose-700 bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-lg transition-all hover:bg-rose-700 active:scale-95 cursor-pointer"
              >
                <Siren className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.sos.triggerBtn}</span>
              </button>

              <button
                type="button"
                disabled={isSavingCar}
                onClick={handleSaveCarOrOpen}
                className={`pointer-events-auto inline-flex min-h-[42px] items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold shadow-lg transition-all active:scale-95 disabled:opacity-60 cursor-pointer ${
                  savedCar
                    ? 'border-amber-300 bg-slate-900 text-white hover:bg-slate-800'
                    : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Car
                  className={`h-4 w-4 shrink-0 ${savedCar ? 'text-amber-400' : 'text-slate-700'}`}
                  aria-hidden="true"
                />
                <span>
                  {isSavingCar
                    ? t.map.car.saving
                    : savedCar
                      ? t.map.car.myCarBtn
                      : t.map.car.saveBtn}
                </span>
              </button>
            </div>
          </div>

          {/* Non-blocking Status Pill when OpenStreetMap tiles are slow or unavailable */}
          {tileStatus === 'slow' && (
            <div role="status" aria-live="polite" className="self-center max-w-full">
              <div className="flex items-center gap-2 rounded-full border border-slate-300 bg-white/95 px-3.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-md whitespace-nowrap">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                  aria-hidden="true"
                />
                <span>
                  {lang === 'en'
                    ? 'Map tiles loading slowly — markers & SOS active'
                    : 'Podloga mape se sporije učitava — markeri i SOS rade'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Compact Route Preview Card (clear polyline with 1 tap) */}
        {resolvedRoute && !draftPin && (
          <div
            className={`pointer-events-none absolute inset-x-3 z-[1001] sm:left-auto sm:right-4 sm:w-[340px] lg:bottom-5 lg:left-1/2 lg:right-auto lg:w-auto lg:min-w-[290px] lg:max-w-[420px] lg:-translate-x-1/2 ${
              savedCar && isCarCardOpen ? 'bottom-[404px]' : 'bottom-[144px]'
            }`}
          >
            <RoutePreviewCard
              kind={resolvedRoute.kind}
              label={resolvedRoute.label}
              usedUserLocation={resolvedRoute.usedUserLocation}
              distanceMeters={resolvedRoute.distanceMeters}
              onClose={() => setRouteTarget(null)}
            />
          </div>
        )}

        {/* Desktop Bottom Row: Collapsible Layer Legend + Recenter GPS Button */}
        {!draftPin && (
          <div className="pointer-events-none absolute bottom-5 left-[60px] right-4 z-[1001] hidden items-end justify-between gap-2.5 lg:flex">
            <div className="flex min-w-0 flex-1 items-center justify-start">
              <MapLayerLegend
                isOpen={isLegendOpen}
                onToggleOpen={() => setIsLegendOpen((prev) => !prev)}
                showParkingLayer={showParkingLayer}
                showOsiLayer={showOsiLayer}
                showZonesLayer={showZonesLayer}
                showBusLayer={showBusLayer}
                showTaxiLayer={showTaxiLayer}
                showPoliceLayer={showPoliceLayer}
                isBusTrackingDisabled={isBusTrackingDisabled}
                parkingCount={Math.max(0, counts.all - counts.policeCount)}
                osiCount={osiParkingSpots.length}
                osiTotalSpaces={OSI_TOTAL_SPACES}
                zonesCount={parkingZonesSabac.length}
                busCount={buses.length}
                taxiCount={taxis.length}
                policeCount={counts.policeCount}
                onToggleParking={() => setShowParkingLayer((prev) => !prev)}
                onToggleOsi={() => setShowOsiLayer((prev) => !prev)}
                onOpenZones={() => {
                  setShowZonesLayer(true);
                  setIsZonesDrawerOpen(true);
                }}
                onToggleBus={() => setShowBusLayer((prev) => !prev)}
                onToggleTaxi={() => setShowTaxiLayer((prev) => !prev)}
                onTogglePolice={() => setShowPoliceLayer((prev) => !prev)}
              />
            </div>

            <button
              type="button"
              onClick={() => requestUserLocation(true)}
              aria-label={t.map.recenterAria}
              className="pointer-events-auto flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-lg transition-transform hover:bg-slate-50 active:scale-95"
            >
              {isLocating ? (
                <Navigation className="h-5 w-5 animate-pulse text-blue-600" aria-hidden="true" />
              ) : (
                <Crosshair className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {/* [DEV-ONLY] Temporary Coordinate Picker Toggle */}
        {import.meta.env.DEV && (
          <div className="pointer-events-none absolute bottom-[140px] left-[54px] z-[1001] flex flex-wrap items-center gap-2 lg:bottom-16 lg:left-[60px]">
            <button
              type="button"
              onClick={() => {
                setIsDevCoordPickerActive((prev) => {
                  const next = !prev;
                  if (!next) setDevPickedPin(null);
                  return next;
                });
              }}
              className={`pointer-events-auto inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono text-[11px] font-bold shadow-md backdrop-blur-md transition-colors ${
                isDevCoordPickerActive
                  ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700'
                  : 'border-slate-300 bg-white/95 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{isDevCoordPickerActive ? 'Pick coords: ON' : 'Pick coords'}</span>
            </button>
            {isDevCoordPickerActive && devPickedPin && (
              <span className="pointer-events-auto rounded-xl border border-slate-800 bg-slate-900/95 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300 shadow-md">
                {devPickedPin.snippet}
              </span>
            )}
          </div>
        )}

        {/* Feature A: Saved Car Bottom Card */}
        {savedCar && isCarCardOpen && !draftPin && (
          <div className="absolute inset-x-3 bottom-[calc(72px+env(safe-area-inset-bottom))] z-[1003] sm:inset-x-auto sm:left-1/2 sm:w-[360px] sm:-translate-x-1/2 lg:left-auto lg:right-20 lg:bottom-8 lg:translate-x-0">
            <div className="max-h-[48dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
                    <Car className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">{t.map.car.title}</p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {t.time.parkedAgo(formatElapsedTime(savedCar.savedAt, nowMs, t.time))}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCarCardOpen(false)}
                  aria-label={t.map.car.closeAria}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* SOS License Plate (Zero-Knowledge localStorage) */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/90 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <label
                      htmlFor="saved-car-sos-plate"
                      className="text-[11px] font-bold text-slate-800 truncate"
                    >
                      {t.map.car.plateLabel}
                    </label>
                  </div>

                  {savedPlates.length > 0 &&
                    savedPlates.length < MAX_SAVED_PLATES &&
                    !isAddingCarPlate && (
                      <button
                        type="button"
                        onClick={() => {
                          setCarPlateError(null);
                          setIsAddingCarPlate(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-50 cursor-pointer shrink-0"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        {t.map.car.addAnotherPlateBtn}
                      </button>
                    )}
                </div>

                {savedPlates.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {savedPlates.map((plate) => (
                      <span
                        key={plate}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-900 shadow-2xs"
                      >
                        <span className="font-mono tracking-wider">{plate}</span>
                        <span className="text-[10px] font-semibold text-emerald-700">
                          · {t.map.car.sosActiveBadge}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCarPlate(plate)}
                          aria-label={t.map.car.removePlateAria(plate)}
                          className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {(savedPlates.length === 0 || isAddingCarPlate) && (
                  <form onSubmit={handleSaveCarPlate} className="mt-2 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        id="saved-car-sos-plate"
                        type="text"
                        value={carPlateInput}
                        onChange={(e) => {
                          setCarPlateInput(e.target.value);
                          if (carPlateError) setCarPlateError(null);
                        }}
                        placeholder={t.map.car.platePlaceholder}
                        maxLength={20}
                        autoComplete="off"
                        className="min-w-[130px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        {t.map.car.savePlateBtn}
                      </button>
                      {savedPlates.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingCarPlate(false);
                            setCarPlateInput('');
                            setCarPlateError(null);
                          }}
                          className="inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                        >
                          {t.map.car.cancelAddPlateBtn}
                        </button>
                      )}
                    </div>

                    {normalizedCarPlate && (
                      <p className="text-[10px] font-medium text-slate-500">
                        {t.sos.sendTab.normalizedPreview}{' '}
                        <span className="font-mono font-bold text-slate-800">
                          {normalizedCarPlate}
                        </span>
                      </p>
                    )}

                    {carPlateError && (
                      <p className="text-[11px] font-semibold text-rose-700">{carPlateError}</p>
                    )}

                    <p className="text-[10px] leading-snug text-slate-500">
                      {t.map.car.plateHelper}
                    </p>
                  </form>
                )}
              </div>

              <div className="mt-3 flex items-center gap-2">
                {savedCarWalkingUrl && (
                  <a
                    href={savedCarWalkingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Navigation className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    {t.map.car.navigateBtn}
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleRemoveSavedCar}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t.map.car.removeBtn}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Recenter GPS Button when draft creation sheet is open */}
        {draftPin && (
          <button
            type="button"
            onClick={() => requestUserLocation(true)}
            aria-label={t.map.recenterAria}
            className="absolute right-4 bottom-[340px] z-[1001] flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-lg transition-transform hover:bg-slate-50 active:scale-95 cursor-pointer sm:bottom-6 sm:right-[452px]"
          >
            {isLocating ? (
              <Navigation className="h-5 w-5 animate-pulse text-blue-600" aria-hidden="true" />
            ) : (
              <Crosshair className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        )}

        {/* Mobile Thumb-Zone Floating Action Bar + Collapsible More/Layers Tray */}
        {!draftPin && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[1004] flex flex-col items-center gap-2 px-3 lg:hidden">
            {/* Compact Popover Tray for Buses, Taxi, SOS, My Car & Layer toggles */}
            {isMobileMoreOpen && (
              <div className="pointer-events-auto w-full max-w-[348px] rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-2xl backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
                  <span className="text-[11px] font-extrabold text-slate-800">
                    {lang === 'en' ? 'Quick actions & layers' : 'Brze akcije i slojevi'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsMobileMoreOpen(false)}
                    aria-label={lang === 'en' ? 'Close panel' : 'Zatvori panel'}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick feature triggers (SOS is now a dedicated floating button on the right edge) */}
                <div className="grid grid-cols-2 gap-1.5">
                  {!isBusTrackingDisabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMoreOpen(false);
                        setIsBusDrawerOpen(true);
                      }}
                      className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-sky-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs active:scale-[0.98]"
                    >
                      <Bus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 truncate">
                        {t.buses.triggerBtn}
                        {buses.length > 0 ? ` (${buses.length})` : ''}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMoreOpen(false);
                      setIsTaxiDrawerOpen(true);
                    }}
                    className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-900 bg-yellow-400 px-2.5 py-1.5 text-xs font-black text-slate-950 shadow-xs active:scale-[0.98]"
                  >
                    <CarTaxiFront className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">
                      {t.taxi.triggerBtn}
                      {taxis.length > 0 ? ` (${taxis.length})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isSavingCar}
                    onClick={() => {
                      setIsMobileMoreOpen(false);
                      handleSaveCarOrOpen();
                    }}
                    className={`col-span-2 flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-xs active:scale-[0.98] disabled:opacity-60 ${
                      savedCar
                        ? 'border-amber-300 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-900'
                    }`}
                  >
                    <Car
                      className={`h-3.5 w-3.5 shrink-0 ${savedCar ? 'text-amber-400' : 'text-slate-700'}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 truncate">
                      {isSavingCar
                        ? t.map.car.saving
                        : savedCar
                          ? t.map.car.myCarBtn
                          : t.map.car.saveBtn}
                    </span>
                  </button>
                </div>

                {/* Compact Layer toggles */}
                <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowParkingLayer((prev) => !prev)}
                    aria-pressed={showParkingLayer}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[10px] font-bold transition-colors ${
                      showParkingLayer
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Car className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Parking</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowPoliceLayer((prev) => !prev)}
                    aria-pressed={showPoliceLayer}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[10px] font-bold transition-colors ${
                      showPoliceLayer ? 'bg-blue-900 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <PoliceIcon className="h-3 w-3.5 shrink-0" />
                    <span>{lang === 'en' ? 'Police' : 'Policija'}</span>
                  </button>

                  {!isBusTrackingDisabled && (
                    <button
                      type="button"
                      onClick={() => setShowBusLayer((prev) => !prev)}
                      aria-pressed={showBusLayer}
                      className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[10px] font-bold transition-colors ${
                        showBusLayer ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Bus className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{lang === 'en' ? 'Bus' : 'Bus'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowTaxiLayer((prev) => !prev)}
                    aria-pressed={showTaxiLayer}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[10px] font-bold transition-colors ${
                      showTaxiLayer
                        ? 'bg-yellow-400 text-slate-950'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <CarTaxiFront className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{lang === 'en' ? 'Taxi' : 'Taksi'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Rounded Floating Bottom Thumb Bar */}
            <nav
              aria-label={lang === 'en' ? 'Quick map actions' : 'Brze akcije mape'}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 p-1.5 shadow-xl shadow-slate-950/15 backdrop-blur-md"
            >
              {/* Moja lokacija / GPS */}
              <button
                type="button"
                onClick={() => requestUserLocation(true)}
                aria-label={t.map.recenterAria}
                title={lang === 'en' ? 'My location (GPS)' : 'Moja lokacija (GPS)'}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-800 transition-transform hover:bg-slate-100 active:scale-95"
              >
                {isLocating ? (
                  <Navigation className="h-4 w-4 animate-pulse text-blue-600" aria-hidden="true" />
                ) : (
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {/* OSI parking toggle */}
              <button
                type="button"
                onClick={() => setShowOsiLayer((prev) => !prev)}
                aria-pressed={showOsiLayer}
                aria-label={
                  lang === 'en'
                    ? `Toggle accessible parking (${osiParkingSpots.length})`
                    : `OSI parking (${osiParkingSpots.length})`
                }
                title={lang === 'en' ? 'Accessible parking (OSI)' : 'OSI parking'}
                className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 ${
                  showOsiLayer
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Accessibility className="h-4 w-4" aria-hidden="true" />
              </button>

              {/* Zone / SMS */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  setShowZonesLayer(true);
                  setIsZonesDrawerOpen(true);
                }}
                aria-label={lang === 'en' ? 'Parking zones and SMS' : 'Parking zone i SMS'}
                title={lang === 'en' ? 'Zones / SMS' : 'Zone / SMS'}
                className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 ${
                  showZonesLayer
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </button>

              {/* Primary Mark Here CTA */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  handleMarkHereClick();
                }}
                aria-label={t.map.markHereBtn}
                className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-md shadow-emerald-950/20 transition-transform hover:bg-emerald-700 active:scale-95"
              >
                <MapPinPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{lang === 'en' ? 'Mark' : 'Označi'}</span>
              </button>

              {/* More / Layers Tray */}
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen((prev) => !prev)}
                aria-expanded={isMobileMoreOpen}
                aria-label={lang === 'en' ? 'More actions and layers' : 'Više akcija i slojevi'}
                title={lang === 'en' ? 'More / Layers' : 'Više / Slojevi'}
                className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 ${
                  isMobileMoreOpen
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isMobileMoreOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Layers className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </nav>
          </div>
        )}

        {/* Standalone Floating SOS Button on Right Edge (mobile, clear of zoom controls and bottom bar) */}
        {!draftPin && (
          <button
            type="button"
            onClick={() => {
              setIsMobileMoreOpen(false);
              setIsSosModalOpen(true);
            }}
            aria-label={t.sos.triggerAria}
            title={t.sos.triggerBtn}
            className="fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(76px+env(safe-area-inset-bottom))] z-[1005] flex h-12 min-w-[48px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-white bg-rose-600 px-2.5 text-white shadow-xl shadow-rose-950/30 transition-transform hover:bg-rose-700 active:scale-95 lg:hidden"
          >
            <Siren className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="mt-0.5 text-[9px] font-black leading-none tracking-wider">SOS</span>
          </button>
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
            sourceLabel={draftSourceLabel}
            isSubmitting={isSubmitting}
            errorMessage={formError}
            onClose={() => {
              setDraftPin(null);
              setFormError(null);
            }}
            onSubmit={handleCreateSubmit}
          />
        )}

        {/* Privacy-first SOS / Blokiran sam Modal */}
        <SosPlateModal
          isOpen={isSosModalOpen}
          onClose={() => setIsSosModalOpen(false)}
          onToast={showToast}
          targetCoords={(() => {
            if (selectedSpotId) {
              const selected = spots.find((s) => s.id === selectedSpotId);
              if (selected) {
                return {
                  lat: selected.lat,
                  lng: selected.lng,
                  label: selected.venue_name || selected.title || undefined,
                };
              }
            }
            if (savedCar) {
              return {
                lat: savedCar.lat,
                lng: savedCar.lng,
                label: t.map.car.myCarBtn,
              };
            }
            return null;
          })()}
        />

        {/* Live Taxi Radar Drawer (Rider Nearest List + Driver Mode) */}
        <TaxiRadarDrawer
          isOpen={isTaxiDrawerOpen}
          taxis={taxis}
          isLoading={isLoadingTaxis}
          error={taxiError}
          errorInfo={taxiErrorInfo}
          schemaMissing={taxiSchemaMissing}
          showTaxiLayer={showTaxiLayer}
          userLocation={userLocation}
          nowMs={nowMs}
          onToggleTaxiLayer={() => setShowTaxiLayer((prev) => !prev)}
          onRequestUserLocation={() => requestUserLocation(true)}
          onSelectTaxiOnMap={(taxi) => {
            setShowTaxiLayer(true);
            setSelectedTaxiCode(taxi.driver_code);
            setRouteTarget({ kind: 'taxi', driverCode: taxi.driver_code });
            flyToCoords({ lat: taxi.lat, lng: taxi.lng }, 16);
          }}
          onLocalTaxiUpdate={applyLocalTaxiUpdate}
          onRefreshTaxis={refreshTaxis}
          onClose={() => setIsTaxiDrawerOpen(false)}
          onToast={showToast}
        />

        {/* City Buses Live Tracking Drawer (Routes Preview + Driver Broadcast Mode) */}
        <BusLinesDrawer
          isOpen={isBusDrawerOpen}
          buses={buses}
          nowMs={busNowMs}
          connectionStatus={busConnectionStatus}
          isRealtimeReady={isBusRealtimeReady}
          showBusLayer={showBusLayer}
          selectedRouteId={selectedBusRouteId}
          isBroadcasting={isBusBroadcasting}
          wakeLockActive={busWakeLockActive}
          lastBroadcastAt={lastBusBroadcastAt}
          lastDriverCoords={lastBusDriverCoords}
          geoError={busGeoError}
          isTrackingDisabled={isBusTrackingDisabled}
          onToggleBusLayer={() => setShowBusLayer((prev) => !prev)}
          onSelectRoute={(route) => {
            setShowBusLayer(true);
            setSelectedBusRouteId(route ? route.id : null);
            if (!route) {
              setSelectedBusId(null);
              return;
            }
            const firstStop = getBusRouteById(route.id)?.stops[0];
            if (firstStop) {
              flyToCoords({ lat: firstStop.lat, lng: firstStop.lng }, 13);
            }
          }}
          onSelectBusOnMap={(bus) => {
            setShowBusLayer(true);
            setSelectedBusId(bus.busId ?? null);
            setSelectedBusRouteId(bus.lineId ?? bus.routeId ?? null);
            setRouteTarget({
              kind: 'bus',
              busId: bus.busId ?? null,
              fallbackCoords: { lat: bus.lat, lng: bus.lng },
              fallbackLabel: bus.lineName || bus.lineCode || t.buses.legendLabel,
            });
            flyToCoords({ lat: bus.lat, lng: bus.lng }, 15);
          }}
          onStartBroadcast={startBusBroadcast}
          onStopBroadcast={stopBusBroadcast}
          onChangeBroadcastDirection={updateBusBroadcastDirection}
          onClose={() => setIsBusDrawerOpen(false)}
          onToast={showToast}
        />

        {/* Static Parking Zones & SMS Numbers Guide */}
        <ParkingZonesDrawer
          isOpen={isZonesDrawerOpen}
          showZonesLayer={showZonesLayer}
          onToggleZonesLayer={() => setShowZonesLayer((prev) => !prev)}
          onSelectStreet={(street) => {
            setShowZonesLayer(true);
            setSelectedSpotId(null);
            setSelectedOsiSpotId(null);
            setSelectedZoneStreetId(street.id);
            setIsZonesDrawerOpen(false);
            flyToCoords({ lat: street.lat, lng: street.lng }, 16);
            setTimeout(() => {
              zoneMarkerRefs.current[street.id]?.openPopup();
            }, 220);
          }}
          onClose={() => setIsZonesDrawerOpen(false)}
        />
      </div>
    </div>
  );
};
