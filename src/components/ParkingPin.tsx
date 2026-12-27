import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import {
  Accessibility,
  Ban,
  CheckCircle2,
  Clock,
  Construction,
  Eye,
  Home,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  MessageSquare,
  Minus,
  Navigation,
  OctagonAlert,
  Pencil,
  Plus,
  Send,
  Store,
  Tag,
  Trash2,
  Unlock,
} from 'lucide-react';
import { POLICE_CAP_PIN_SVG, PoliceIcon } from './PoliceIcon';
import { useAdmin } from '../context/AdminContext';
import {
  getSpotCooldownRemainingMs,
  getSpotExpiresAtIso,
  getSpotTtlMs,
} from '../hooks/useParkingSpots';
import { useSpotMessages } from '../hooks/useSpotMessages';
import { useLanguage } from '../i18n/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { isAlertStatus, SPOT_STATUS_LABELS, type ParkingSpot } from '../types/parking';
import { buildStreetViewUrl, getStreetViewLabels } from '../utils/streetView';
import {
  calculateDistanceMeters,
  formatDistance,
  formatElapsedTime,
  formatRemainingDuration,
  formatUpdatedAgo,
  getFreshnessRatio,
  getRemainingMinutes,
  isVenuePinUnlocked,
  lockVenuePin,
  unlockVenuePin,
} from '../utils/session';

interface ParkingPinProps {
  spot: ParkingSpot;
  isSelected: boolean;
  userLocation: { lat: number; lng: number } | null;
  nowMs: number;
  zIndexOffset: number;
  isUpdating: boolean;
  actionError: string | null;
  registerMarkerRef: (spotId: string, marker: L.Marker | null) => void;
  onSelect: (spot: ParkingSpot) => void;
  onPopupClose: (spotId: string) => void;
  onConfirmFree: (spotId: string) => Promise<void>;
  onMarkTaken: (spotId: string) => Promise<void>;
  onUpdateVenueAvailability: (spotId: string, nextAvailable: number) => Promise<void>;
  onUpdateVenueOffer: (spotId: string, nextOffer: string | null) => Promise<void>;
  onTogglePrivateAvailability: (spotId: string, nextFree: boolean) => Promise<void>;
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
  ) => Promise<boolean>;
  onAdminDeleteSpot: (spotId: string) => Promise<boolean>;
}

const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
const INFINITY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/></svg>`;
const STORE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/></svg>`;
const HOME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
const X_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const OCTAGON_ALERT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16h.01"/><path d="M12 8v4"/><path d="M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z"/></svg>`;
const BAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>`;
const CONSTRUCTION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/></svg>`;
const ACCESSIBLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="4" r="1"/><path d="m18 19 1-7-6 1"/><path d="m5 8 3-3 5.5 3-2.36 3.5"/><path d="M4.24 14.5a5 5 0 0 0 6.88 6"/><path d="M13.76 17.5a5 5 0 0 0-6.88-6"/></svg>`;
const NEW_PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><path d="M12 7v6"/><path d="M9 10h6"/></svg>`;
const CAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#facc15" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;

function escapePinHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Keep unused icon refs harmlessly out of bundle by exporting only used helpers
void CHECK_SVG;
void INFINITY_SVG;
void STORE_SVG;
void X_SVG;
void OCTAGON_ALERT_SVG;

export const ParkingPin: React.FC<ParkingPinProps> = ({
  spot,
  isSelected,
  userLocation,
  nowMs,
  zIndexOffset,
  isUpdating,
  actionError,
  registerMarkerRef,
  onSelect,
  onPopupClose,
  onConfirmFree,
  onMarkTaken,
  onUpdateVenueAvailability,
  onUpdateVenueOffer,
  onTogglePrivateAvailability,
  onDeleteSpot,
  onAdminUpdateSpot,
  onAdminDeleteSpot,
}) => {
  const { lang, t } = useLanguage();
  const { isAdmin } = useAdmin();
  const isMobile = useIsMobile();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isPinUnlocked, setIsPinUnlocked] = useState<boolean>(() => isVenuePinUnlocked(spot.id));
  const [offerDraft, setOfferDraft] = useState<string>(spot.daily_offer ?? '');
  const [isOfferSavedMsg, setIsOfferSavedMsg] = useState(false);

  // Private parking messaging & owner controls state
  const [senderNickname, setSenderNickname] = useState('');
  const [messageText, setMessageText] = useState('');
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [adminConfirmOpen, setAdminConfirmOpen] = useState(false);
  const [adminEditOpen, setAdminEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(spot.title);
  const [editStatus, setEditStatus] = useState<ParkingSpot['status']>(spot.status);
  const [editIsFree, setEditIsFree] = useState<boolean>(spot.isFree);
  const [editDescription, setEditDescription] = useState(spot.description ?? '');
  const [editVenueName, setEditVenueName] = useState(spot.venue_name ?? '');
  const [editAccessNote, setEditAccessNote] = useState(spot.access_note ?? '');
  const [editDailyOffer, setEditDailyOffer] = useState(spot.daily_offer ?? '');
  const [editCapacity, setEditCapacity] = useState(String(spot.capacity ?? 1));
  const [editAvailable, setEditAvailable] = useState(String(spot.available_spots ?? 0));

  useEffect(() => {
    setOfferDraft(spot.daily_offer ?? '');
  }, [spot.daily_offer]);

  useEffect(() => {
    if (!adminEditOpen) return;
    setEditTitle(spot.title);
    setEditStatus(spot.status);
    setEditIsFree(spot.isFree);
    setEditDescription(spot.description ?? '');
    setEditVenueName(spot.venue_name ?? '');
    setEditAccessNote(spot.access_note ?? '');
    setEditDailyOffer(spot.daily_offer ?? '');
    setEditCapacity(String(spot.capacity ?? 1));
    setEditAvailable(String(spot.available_spots ?? 0));
  }, [adminEditOpen, spot]);

  const isFreeNow = spot.status === 'free_now';
  const isAlwaysFree = spot.status === 'always_free';
  const isDisabledSpot = spot.status === 'disabled_spot';
  const isVenue = spot.status === 'venue_parking';
  const isPrivate = spot.status === 'private_parking';
  const isTaken = spot.status === 'taken';
  const isDoNotPark = spot.status === 'do_not_park';
  const isNoParking = spot.status === 'no_parking';
  const isRoadworks = spot.status === 'roadworks';
  const isPolice = spot.status === 'police';
  const isAlert = isAlertStatus(spot.status);

  const {
    allMessages,
    myMessages,
    isLoading: isLoadingMessages,
    isSending: isSendingMessage,
    messageError,
    sendMessage,
    replyToMessage,
  } = useSpotMessages(spot.id, isPrivate && isSelected);

  const ttlMs = getSpotTtlMs(spot.status);
  const expiresAtIso = getSpotExpiresAtIso(spot);
  const remaining = getRemainingMinutes(expiresAtIso, nowMs);
  const freshness =
    ttlMs !== null ? getFreshnessRatio(expiresAtIso, nowMs, ttlMs) : 1;
  const updatedAgoLabel = formatUpdatedAgo(
    spot.updated_at || spot.updatedAt || spot.createdAt,
    nowMs,
    t.time
  );
  const distanceMeters = userLocation
    ? calculateDistanceMeters(userLocation, { lat: spot.lat, lng: spot.lng })
    : null;

  const venueCapacity = Math.max(1, Number(spot.capacity ?? 10));
  const venueAvailable = Math.max(
    0,
    Math.min(venueCapacity, Number(spot.available_spots ?? (spot.isFree ? venueCapacity : 0)))
  );
  const isVenueFull = isVenue && venueAvailable === 0;
  const venueFillPercent = Math.round((venueAvailable / venueCapacity) * 100);
  const hasPin = Boolean((isVenue || isPrivate) && spot.venue_pin && spot.venue_pin.trim());
  const canEditVenue = isVenue && (!hasPin || isPinUnlocked);
  const isPrivateOwnerUnlocked = isPrivate && (!hasPin || isPinUnlocked);
  const hasDailyOffer = Boolean(isVenue && spot.daily_offer && spot.daily_offer.trim());

  const confirmationsCount = Math.max(
    1,
    Number(spot.confirmations_count ?? spot.confirmations ?? 1)
  );
  const cooldownMs = getSpotCooldownRemainingMs(spot.id, nowMs);
  const cooldownMins = cooldownMs > 0 ? Math.max(1, Math.ceil(cooldownMs / 60000)) : 0;

  const labelText = isFreeNow
    ? `${remaining ?? 45}m`
    : isAlwaysFree
      ? t.pinLabels.free
      : isDisabledSpot
        ? t.pinLabels.accessible
        : isVenue
          ? isVenueFull
            ? t.pinLabels.full
            : t.pinLabels.freeCount(venueAvailable, venueCapacity)
          : isPrivate
            ? spot.isFree
              ? t.pinLabels.privateFree
              : t.pinLabels.privateTaken
            : isDoNotPark
              ? t.pinLabels.stop
              : isNoParking
                ? t.pinLabels.noParkingShort
                : isRoadworks
                  ? `${t.pinLabels.roadworksShort} · ${formatRemainingDuration(remaining ?? 1440)}`
                  : isPolice
                    ? `${t.pinLabels.policeShort} · ${remaining ?? 60}m`
                    : t.pinLabels.taken;

  const opacity = isTaken
    ? 0.58
    : ttlMs !== null
      ? Number(Math.max(0.55, freshness).toFixed(2))
      : 1;

  const icon = useMemo(() => {
    const selectedBorder = isSelected ? '#0f172a' : '#ffffff';
    const selectedScale = isSelected ? 'transform:scale(1.12);' : '';
    const dropShadow = 'filter:drop-shadow(0 2px 3px rgba(15,23,42,0.28));';
    const offerDotHtml = hasDailyOffer
      ? `<span title="${escapePinHtml(t.pin.dailyOfferTitle)}" style="color:#facc15;font-size:8px;margin-left:1px;line-height:1;">★</span>`
      : '';

    // 1. SOS (do_not_park): crisp red triangular pin with white "!" and "SOS" badge (NO pulse/ripple)
    if (isDoNotPark) {
      const sosHtml = `
        <div style="position:relative;transform:translate(-50%,-100%);width:max-content;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;transform-origin:center bottom;${selectedScale}${dropShadow}">
            <span style="
              margin-bottom:2px;
              padding:1px 5px;
              border-radius:4px;
              background:#dc2626;
              border:1.5px solid ${selectedBorder};
              color:#ffffff;
              font-size:8px;
              font-weight:900;
              line-height:1.15;
              letter-spacing:0.05em;
              white-space:nowrap;
            ">SOS</span>
              <svg width="${isMobile ? 22 : 28}" height="${isMobile ? 20 : 25}" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M12.3 2.1C13.06 0.8 14.94 0.8 15.7 2.1L26.5 20.6C27.27 21.92 26.32 23.6 24.8 23.6H3.2C1.68 23.6 0.73 21.92 1.5 20.6L12.3 2.1Z" fill="#dc2626" stroke="${selectedBorder}" stroke-width="2" stroke-linejoin="round"/>
                <path d="M14 8.2V14.6" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
                <circle cx="14" cy="18.6" r="1.5" fill="#ffffff"/>
              </svg>
            </div>
          </div>
      `;

      return L.divIcon({
        className: 'curbfree-div-icon',
        html: sosHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        popupAnchor: [0, isMobile ? -26 : -34],
      });
    }

    // 2. PARKING circles (free_now, always_free, venue_parking, taken): solid green #16a34a or red #dc2626 "P"
    if (isFreeNow || isAlwaysFree || isVenue || isTaken) {
      let bgHex = '#16a34a';
      let shortCount = '';

      if (isFreeNow) {
        bgHex = '#16a34a';
        shortCount = `${remaining ?? 45}m`;
      } else if (isAlwaysFree) {
        bgHex = '#0284c7';
        shortCount = '';
      } else if (isVenue) {
        if (isVenueFull) {
          bgHex = '#dc2626';
          shortCount = '0';
        } else {
          bgHex = '#16a34a';
          shortCount = `${venueAvailable}`;
        }
      } else if (isTaken) {
        bgHex = '#dc2626';
        shortCount = '';
      }

      const countPillHtml = shortCount
        ? `<span style="
            margin-left:-3px;
            padding:1px 4px;
            border-radius:9999px;
            background:#ffffff;
            border:1.5px solid ${bgHex};
            color:${bgHex};
            font-size:8px;
            font-weight:800;
            line-height:1.1;
            font-variant-numeric:tabular-nums;
            white-space:nowrap;
          ">${escapePinHtml(shortCount)}${offerDotHtml}</span>`
        : hasDailyOffer
          ? `<span style="margin-left:-3px;padding:1px 3px;border-radius:9999px;background:#ffffff;border:1.5px solid ${bgHex};font-size:8px;line-height:1;">${offerDotHtml}</span>`
          : '';

      const parkingHtml = `
        <div style="position:relative;transform:translate(-50%,-50%);width:max-content;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
          <div style="opacity:${opacity};display:inline-flex;align-items:center;cursor:pointer;user-select:none;${selectedScale}${dropShadow}">
            <div style="
              width:${isMobile ? 20 : 23}px;
              height:${isMobile ? 20 : 23}px;
              border-radius:9999px;
              background:${bgHex};
              border:2px solid ${selectedBorder};
              display:flex;
              align-items:center;
              justify-content:center;
              color:#ffffff;
              font-size:${isMobile ? '9.5px' : '11px'};
              font-weight:900;
              line-height:1;
              flex-shrink:0;
            ">P</div>
            ${countPillHtml}
          </div>
        </div>
      `;

      return L.divIcon({
        className: 'curbfree-div-icon',
        html: parkingHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        popupAnchor: [0, -16],
      });
    }

    // 3. Other solid round pins (disabled_spot, private_parking, no_parking, roadworks, police)
    let pinBg = '#475569';
    let iconSvg = BAN_SVG;
    let topStripeHtml = '';

    if (isDisabledSpot) {
      pinBg = '#0284c7';
      iconSvg = ACCESSIBLE_SVG;
    } else if (isPrivate) {
      pinBg = spot.isFree ? '#7c3aed' : '#64748b';
      iconSvg = HOME_SVG;
    } else if (isNoParking) {
      pinBg = '#ea580c';
      iconSvg = BAN_SVG;
    } else if (isRoadworks) {
      pinBg = '#d97706';
      iconSvg = CONSTRUCTION_SVG;
    } else if (isPolice) {
      pinBg = '#1e3a8a';
      iconSvg = POLICE_CAP_PIN_SVG;
      topStripeHtml = `<span style="position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#dc2626 0 50%,#2563eb 50% 100%);"></span>`;
    }

    const otherHtml = `
      <div style="position:relative;transform:translate(-50%,-50%);width:max-content;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
        <div title="${escapePinHtml(labelText)}" style="opacity:${opacity};position:relative;overflow:hidden;width:${isMobile ? 21 : 24}px;height:${isMobile ? 21 : 24}px;border-radius:9999px;background:${pinBg};border:2px solid ${selectedBorder};display:flex;align-items:center;justify-content:center;color:#ffffff;cursor:pointer;user-select:none;${selectedScale}${dropShadow}">
          ${topStripeHtml}
          ${iconSvg}
        </div>
      </div>
    `;

    return L.divIcon({
      className: 'curbfree-div-icon',
      html: otherHtml,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, isMobile ? -13 : -16],
    });
  }, [
    hasDailyOffer,
    isAlwaysFree,
    isDisabledSpot,
    isDoNotPark,
    isFreeNow,
    isMobile,
    isNoParking,
    isPolice,
    isPrivate,
    isRoadworks,
    isSelected,
    isTaken,
    isVenue,
    isVenueFull,
    labelText,
    opacity,
    remaining,
    spot.isFree,
    t.pin.dailyOfferTitle,
    venueAvailable,
  ]);

  const defaultHeading = isFreeNow
    ? t.pin.defaultHeading.freeNow
    : isAlwaysFree
      ? t.pin.defaultHeading.alwaysFree
      : isDisabledSpot
        ? t.pin.defaultHeading.disabledSpot
        : isVenue
          ? t.pin.defaultHeading.venue
          : isPrivate
            ? t.pin.defaultHeading.private
            : t.statusLabels[spot.status];

  const statusHeading = isVenue
    ? spot.venue_name || spot.title || defaultHeading
    : spot.title || defaultHeading;
  const showStatusSubline =
    isAlert &&
    Boolean(spot.title) &&
    spot.title !== SPOT_STATUS_LABELS[spot.status] &&
    spot.title !== t.statusLabels[spot.status];
  const noteText =
    isVenue || isPrivate ? spot.access_note || spot.description : spot.description;

  const directionsUrl = `https://www.openstreetmap.org/directions?to=${spot.lat}%2C${spot.lng}`;
  const streetViewUrl = buildStreetViewUrl(spot.lat, spot.lng);
  const streetView = getStreetViewLabels(lang);

  const confirmBtnClass = isDoNotPark
    ? 'bg-red-600 hover:bg-red-700 text-white'
    : isNoParking
      ? 'bg-orange-500 hover:bg-orange-600 text-white'
      : isRoadworks
        ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
        : isPolice
          ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
          : 'bg-emerald-600 hover:bg-emerald-700 text-white';

  const remainingTextClass = isRoadworks
    ? 'text-amber-700'
    : isPolice
      ? 'text-indigo-700'
      : 'text-emerald-700';

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const expected = (spot.venue_pin ?? '').trim();
    if (pinInput.trim() === expected) {
      unlockVenuePin(spot.id);
      setIsPinUnlocked(true);
      setPinInput('');
      setPinError(null);
    } else {
      setPinError(t.pin.wrongPinError);
    }
  };

  const handleLockPin = (e: React.MouseEvent) => {
    e.stopPropagation();
    lockVenuePin(spot.id);
    setIsPinUnlocked(false);
    setPinInput('');
    setPinError(null);
    setConfirmDeleteOpen(false);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await onUpdateVenueOffer(spot.id, offerDraft.trim() || null);
      setIsOfferSavedMsg(true);
      setTimeout(() => setIsOfferSavedMsg(false), 2000);
    } catch {
      // actionError handled in ParkingMapView
    }
  };

  const handleSendMessageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSentNotice(null);
    try {
      await sendMessage(senderNickname, messageText);
      setMessageText('');
      setSentNotice(t.pin.messageSentSuccess);
    } catch {
      // messageError handled in useSpotMessages
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, msgId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const text = replyDrafts[msgId] ?? '';
    if (!text.trim()) return;
    try {
      await replyToMessage(msgId, text);
      setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
    } catch {
      // messageError handled in useSpotMessages
    }
  };

  return (
    <Marker
      ref={(marker) => registerMarkerRef(spot.id, marker)}
      position={[spot.lat, spot.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1050 : zIndexOffset}
      title={
        isVenue
          ? `${statusHeading} (${
              isVenueFull
                ? t.pinLabels.full
                : t.pinLabels.freeCount(venueAvailable, venueCapacity)
            })`
          : isPrivate
            ? `${statusHeading} (${
                spot.isFree ? t.pin.privateStatusFree : t.pin.privateStatusTaken
              })`
            : isAlwaysFree
              ? `${statusHeading} (${t.statusLabels.always_free})`
              : remaining !== null
                ? `${statusHeading} (${t.time.remaining(formatRemainingDuration(remaining))})`
                : statusHeading
      }
      eventHandlers={{
        click: (e) => {
          L.DomEvent.stopPropagation(e);
          onSelect(spot);
        },
        popupopen: () => {
          setIsPinUnlocked(isVenuePinUnlocked(spot.id));
          setPinError(null);
          setSentNotice(null);
          setConfirmDeleteOpen(false);
          setAdminConfirmOpen(false);
          setOfferDraft(spot.daily_offer ?? '');
          onSelect(spot);
        },
        popupclose: () => {
          setAdminConfirmOpen(false);
          onPopupClose(spot.id);
        },
      }}
    >
      <Popup
        maxWidth={340}
        minWidth={286}
        autoPan={true}
        autoPanPaddingTopLeft={[16, 76]}
        autoPanPaddingBottomRight={[16, 92]}
        closeButton={true}
      >
        <div
          className="max-h-[80dvh] overflow-y-auto pr-0.5 text-[15px] leading-relaxed text-slate-900 select-text sm:max-h-[68vh] sm:text-xs sm:leading-normal"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 pr-5">
            <div className="flex items-center gap-2 min-w-0">
              {isFreeNow && (
                <Clock className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
              {isAlwaysFree && (
                <InfinityIcon className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
              )}
              {isDisabledSpot && (
                <Accessibility className="h-4 w-4 text-sky-600 shrink-0" aria-hidden="true" />
              )}
              {isVenue && (
                <Store
                  className={`h-4 w-4 shrink-0 ${isVenueFull ? 'text-rose-600' : 'text-teal-600'}`}
                  aria-hidden="true"
                />
              )}
              {isPrivate && (
                <Home
                  className={`h-4 w-4 shrink-0 ${spot.isFree ? 'text-violet-600' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
              )}
              {isDoNotPark && (
                <OctagonAlert className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
              )}
              {isNoParking && (
                <Ban className="h-4 w-4 text-orange-500 shrink-0" aria-hidden="true" />
              )}
              {isRoadworks && (
                <Construction className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
              )}
              {isPolice && (
                <PoliceIcon className="h-[18px] w-[18px] text-indigo-600 shrink-0" />
              )}
              {isTaken && (
                <Ban className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
              )}
              <h3 className="text-sm font-bold tracking-tight text-slate-900 truncate">
                {statusHeading}
              </h3>
            </div>

            {hasPin && isPinUnlocked && (
              <button
                type="button"
                onClick={handleLockPin}
                title={t.pin.lockTitle}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                {t.pin.lockBtn}
              </button>
            )}
          </div>

          {showStatusSubline && (
            <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
              {t.statusLabels[spot.status]}
            </p>
          )}

          {isFreeNow && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
              <Clock className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              <span>{t.statusLabels.free_now}</span>
            </div>
          )}

          {isAlwaysFree && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800">
              <InfinityIcon className="h-3 w-3 text-blue-600" aria-hidden="true" />
              <span>{t.statusLabels.always_free}</span>
            </div>
          )}

          {isPrivate && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-violet-900">
                <Home className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                {t.pin.privateBadge}
              </span>
              <span
                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                  spot.isFree
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {spot.isFree ? t.pin.privateStatusFree : t.pin.privateStatusTaken}
              </span>
            </div>
          )}

          {isVenue && (
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">{t.pin.venueLabel}</span>
                <span
                  className={`rounded-lg px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                    isVenueFull
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-teal-100 text-teal-900'
                  }`}
                >
                  {isVenueFull
                    ? t.pin.venueFullBadge(venueCapacity)
                    : t.pin.venueAvailBadge(venueAvailable, venueCapacity)}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full transition-all duration-200 ${
                    isVenueFull ? 'bg-rose-600' : 'bg-teal-600'
                  }`}
                  style={{ width: `${venueFillPercent}%` }}
                />
              </div>
            </div>
          )}

          {hasDailyOffer && (
            <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <Tag className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  {t.pin.dailyOfferTitle}
                </span>
                <span className="font-semibold leading-snug break-words">{spot.daily_offer}</span>
              </div>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
            <span className="font-medium text-slate-600">{updatedAgoLabel}</span>
            {remaining !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`font-mono font-semibold tabular-nums ${remainingTextClass}`}>
                  {t.time.remaining(formatRemainingDuration(remaining))}
                </span>
              </>
            )}
            {!isPrivate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {confirmationsCount}{' '}
                  {confirmationsCount === 1
                    ? t.pin.confirmationSingular
                    : t.pin.confirmationPlural}
                </span>
              </>
            )}
            {distanceMeters !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatDistance(distanceMeters)}</span>
              </>
            )}
          </div>

          {noteText ? (
            <p className="mt-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-800">
              {noteText}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-400">
              {isVenue || isPrivate ? t.pin.noAccessNotes : t.pin.noDriverNotes}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-slate-500">
            <span className="font-mono tabular-nums">
              {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
            </span>
            <div className="flex items-center gap-2.5">
              <a
                href={streetViewUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={streetView.tooltip}
                aria-label={streetView.tooltip}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-950"
              >
                <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
                {streetView.label}
              </a>
              {!isAlert && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
                >
                  <Navigation className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {t.pin.directions}
                </a>
              )}
            </div>
          </div>

          {isSelected && actionError && (
            <div
              role="alert"
              className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-medium text-rose-800"
            >
              {actionError}
            </div>
          )}

          {/* PRIVATE PARKING VIEW (On-site messaging + PIN-protected Owner view) */}
          {isPrivate ? (
            <div className="mt-3 space-y-3">
              {isPrivateOwnerUnlocked ? (
                /* OWNER VIEW */
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onTogglePrivateAvailability(spot.id, !spot.isFree);
                      }}
                      className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        spot.isFree
                          ? 'border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {spot.isFree ? t.pin.ownerToggleTaken : t.pin.ownerToggleFree}
                    </button>

                    {!confirmDeleteOpen ? (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteOpen(true);
                        }}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {t.pin.ownerDeleteBtn}
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDeleteSpot(spot.id);
                          }}
                          className="flex-1 min-h-[38px] rounded-xl bg-rose-600 px-2 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          {t.pin.ownerConfirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteOpen(false);
                          }}
                          className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer"
                        >
                          {t.pin.ownerCancelDelete}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-violet-950">
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                        {t.pin.ownerInboxTitle(allMessages.length)}
                      </span>
                    </div>

                    {messageError && (
                      <p className="text-[11px] font-medium text-rose-700">{messageError}</p>
                    )}

                    {isLoadingMessages ? (
                      <p className="text-[11px] text-slate-500">{t.pin.loadingMessages}</p>
                    ) : allMessages.length === 0 ? (
                      <p className="text-[11px] text-slate-500">{t.pin.noMessagesYet}</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                        {allMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-slate-900 truncate">
                                {msg.sender_nickname}
                              </span>
                              <span className="text-slate-400 shrink-0">
                                {formatElapsedTime(
                                  new Date(msg.created_at).getTime(),
                                  nowMs,
                                  t.time
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-slate-800 leading-snug">{msg.message_text}</p>

                            {msg.owner_reply && (
                              <div className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[11px] text-violet-950">
                                <span className="font-bold">{t.pin.yourReplyPrefix} </span>
                                {msg.owner_reply}
                              </div>
                            )}

                            <form
                              onSubmit={(e) => void handleReplySubmit(e, msg.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 pt-1"
                            >
                              <input
                                type="text"
                                maxLength={500}
                                value={replyDrafts[msg.id] ?? ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({
                                    ...prev,
                                    [msg.id]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  msg.owner_reply
                                    ? t.pin.replyEditPlaceholder
                                    : t.pin.replyPlaceholder
                                }
                                className="w-full min-h-[32px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={isSendingMessage || !(replyDrafts[msg.id] ?? '').trim()}
                                className="min-h-[32px] shrink-0 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-violet-700 disabled:opacity-45 cursor-pointer"
                              >
                                {t.pin.replyBtn}
                              </button>
                            </form>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* DRIVER / VISITOR VIEW */
                <div className="space-y-3">
                  <form
                    onSubmit={(e) => void handleSendMessageSubmit(e)}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-xl border border-violet-200 bg-violet-50/50 p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-violet-950">
                      <MessageSquare className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                      <span>{t.pin.driverFormTitle}</span>
                    </div>

                    <input
                      type="text"
                      maxLength={80}
                      value={senderNickname}
                      onChange={(e) => setSenderNickname(e.target.value)}
                      placeholder={t.pin.nicknamePlaceholder}
                      aria-label={t.pin.nicknameAria}
                      className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
                    />

                    <input
                      type="text"
                      maxLength={500}
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder={t.pin.messagePlaceholder}
                      aria-label={t.pin.messageAria}
                      className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
                    />

                    {messageError && (
                      <p className="text-[11px] font-medium text-rose-700">{messageError}</p>
                    )}
                    {sentNotice && (
                      <p className="text-[11px] font-semibold text-emerald-700">{sentNotice}</p>
                    )}

                    <button
                      type="submit"
                      disabled={
                        isSendingMessage || !senderNickname.trim() || !messageText.trim()
                      }
                      className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-violet-700 disabled:opacity-45 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {isSendingMessage ? t.pin.sendingBtn : t.pin.sendBtn}
                    </button>
                  </form>

                  {/* Driver's own sent messages & owner replies */}
                  {myMessages.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <p className="text-[11px] font-bold text-slate-700">
                        {t.pin.myMessagesTitle}
                      </p>
                      <div className="space-y-2 max-h-36 overflow-y-auto">
                        {myMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className="rounded-lg border border-slate-200 bg-white p-2 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                              <span className="font-semibold text-slate-700">
                                {msg.sender_nickname}
                              </span>
                              <span>
                                {formatElapsedTime(
                                  new Date(msg.created_at).getTime(),
                                  nowMs,
                                  t.time
                                )}
                              </span>
                            </div>
                            <p className="text-xs text-slate-800">{msg.message_text}</p>
                            {msg.owner_reply ? (
                              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[11px] text-emerald-950">
                                <span className="font-bold">{t.pin.ownerReplyPrefix} </span>
                                {msg.owner_reply}
                              </div>
                            ) : (
                              <p className="text-[10px] italic text-slate-400">
                                {t.pin.waitingForReply}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {hasPin && (
                    <form
                      onSubmit={handleUnlockSubmit}
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                        <KeyRound className="h-3.5 w-3.5 text-violet-700 shrink-0" aria-hidden="true" />
                        <span>{t.pin.privatePinPrompt}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={pinInput}
                          onChange={(e) => {
                            setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                            if (pinError) setPinError(null);
                          }}
                          placeholder={t.pin.pinPlaceholder}
                          aria-label={t.pin.privatePinAria}
                          className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs tracking-widest text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={pinInput.length !== 4}
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
                        >
                          <Unlock className="h-3 w-3" aria-hidden="true" />
                          {t.pin.unlockBtn}
                        </button>
                      </div>
                      {pinError && (
                        <p role="alert" className="text-[11px] font-medium text-rose-700">
                          {pinError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}
            </div>
          ) : canEditVenue ? (
            /* Venue controls (Unlocked / no PIN) */
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isUpdating || venueAvailable <= 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onUpdateVenueAvailability(spot.id, venueAvailable - 1);
                  }}
                  className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t.pin.minusOneFree}
                </button>

                <button
                  type="button"
                  disabled={isUpdating || venueAvailable >= venueCapacity}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onUpdateVenueAvailability(spot.id, venueAvailable + 1);
                  }}
                  className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-2.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-teal-700 active:scale-[0.98] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t.pin.plusOneFree}
                </button>

                <button
                  type="button"
                  disabled={isUpdating || venueAvailable === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onUpdateVenueAvailability(spot.id, 0);
                  }}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-800 transition-colors hover:bg-rose-100 active:scale-[0.98] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  {t.pin.fullZero}
                </button>

                <button
                  type="button"
                  disabled={isUpdating || venueAvailable >= venueCapacity}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onUpdateVenueAvailability(spot.id, venueCapacity);
                  }}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-2 text-xs font-bold text-teal-900 transition-colors hover:bg-teal-100 active:scale-[0.98] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  {t.pin.allFreeBtn}
                </button>
              </div>

              <form
                onSubmit={handleSaveOffer}
                onClick={(e) => e.stopPropagation()}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2 space-y-1.5"
              >
                <label
                  htmlFor={`offer-${spot.id}`}
                  className="flex items-center justify-between text-[11px] font-semibold text-slate-700"
                >
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3 w-3 text-amber-600" aria-hidden="true" />
                    {t.pin.editOfferLabel}
                  </span>
                  {isOfferSavedMsg && (
                    <span className="text-[10px] font-bold text-teal-700">{t.pin.offerSaved}</span>
                  )}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id={`offer-${spot.id}`}
                    type="text"
                    maxLength={140}
                    value={offerDraft}
                    onChange={(e) => setOfferDraft(e.target.value)}
                    placeholder={t.pin.offerInputPlaceholder}
                    className="w-full min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="min-h-[34px] shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    {t.pin.saveOfferBtn}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* Public spot OR PIN-locked guest view of a venue */
            <div className="mt-3 space-y-2.5">
              {cooldownMins > 0 && (
                <p className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                  {t.pin.cooldownNotice(cooldownMins)}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isUpdating || cooldownMins > 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onConfirmFree(spot.id);
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold shadow-xs transition-colors active:scale-[0.98] disabled:opacity-50 cursor-pointer whitespace-nowrap ${
                    isVenue
                      ? 'bg-teal-600 hover:bg-teal-700 text-white'
                      : confirmBtnClass
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t.pin.confirmAccurateBtn}
                </button>

                <button
                  type="button"
                  disabled={isUpdating || cooldownMins > 0 || (isVenue ? isVenueFull : isTaken)}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onMarkTaken(spot.id);
                  }}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 active:scale-[0.98] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {isAlert
                    ? t.pin.resolveAlertBtn
                    : isVenue
                      ? isVenueFull
                        ? t.pin.fullDisabledBtn
                        : t.pin.reportTakenBtn
                      : isTaken
                        ? t.pin.takenDisabledBtn
                        : t.pin.reportTakenBtn}
                </button>
              </div>

              {isVenue && hasPin && (
                <form
                  onSubmit={handleUnlockSubmit}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                    <KeyRound className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    <span>{t.pin.venuePinPrompt}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (pinError) setPinError(null);
                      }}
                      placeholder={t.pin.pinPlaceholder}
                      aria-label={t.pin.venuePinAria}
                      className="w-full min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs tracking-widest text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={pinInput.length !== 4}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
                    >
                      <Unlock className="h-3 w-3" aria-hidden="true" />
                      {t.pin.unlockBtn}
                    </button>
                  </div>
                  {pinError && (
                    <p role="alert" className="text-[11px] font-medium text-rose-700">
                      {pinError}
                    </p>
                  )}
                </form>
              )}
            </div>
          )}

          {isAdmin && (
            <div
              className="mt-3 border-t border-slate-200 pt-2.5 space-y-2"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              {adminEditOpen ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const cap = Math.max(1, Math.min(500, Math.round(Number(editCapacity) || 1)));
                    const avail = Math.max(0, Math.min(cap, Math.round(Number(editAvailable) || 0)));
                    void onAdminUpdateSpot(spot.id, {
                      title: editTitle.trim() || spot.title,
                      status: editStatus,
                      is_free: editIsFree,
                      description: editDescription.trim() || null,
                      venue_name: editVenueName.trim() || null,
                      access_note: editAccessNote.trim() || null,
                      daily_offer: editDailyOffer.trim() || null,
                      capacity: cap,
                      available_spots: avail,
                    }).then((ok) => {
                      if (ok) setAdminEditOpen(false);
                    });
                  }}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 space-y-2"
                >
                  <p className="text-[11px] font-extrabold text-amber-950">
                    {t.admin.editSpotHeading}
                  </p>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-700">
                      {t.admin.fieldTitle}
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="block text-[10px] font-bold text-slate-700">
                        {t.admin.fieldStatus}
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as ParkingSpot['status'])}
                          className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                        >
                          <option value="free_now">free_now</option>
                          <option value="always_free">always_free</option>
                          <option value="disabled_spot">disabled_spot</option>
                          <option value="venue_parking">venue_parking</option>
                          <option value="private_parking">private_parking</option>
                          <option value="taken">taken</option>
                          <option value="do_not_park">do_not_park</option>
                          <option value="no_parking">no_parking</option>
                          <option value="roadworks">roadworks</option>
                          <option value="police">police</option>
                        </select>
                      </label>
                      <label className="flex items-end gap-1.5 pb-1 text-[11px] font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={editIsFree}
                          onChange={(e) => setEditIsFree(e.target.checked)}
                          className="h-3.5 w-3.5 accent-emerald-600"
                        />
                        {t.admin.fieldIsFree}
                      </label>
                    </div>
                    {(editStatus === 'venue_parking' || editStatus === 'private_parking') && (
                      <>
                        <label className="block text-[10px] font-bold text-slate-700">
                          {t.admin.fieldVenueName}
                          <input
                            type="text"
                            value={editVenueName}
                            onChange={(e) => setEditVenueName(e.target.value)}
                            className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="block text-[10px] font-bold text-slate-700">
                            {t.admin.fieldCapacity}
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={editCapacity}
                              onChange={(e) => setEditCapacity(e.target.value)}
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </label>
                          <label className="block text-[10px] font-bold text-slate-700">
                            {t.admin.fieldAvailable}
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={editAvailable}
                              onChange={(e) => setEditAvailable(e.target.value)}
                              className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </label>
                        </div>
                        <label className="block text-[10px] font-bold text-slate-700">
                          {t.admin.fieldOffer}
                          <input
                            type="text"
                            value={editDailyOffer}
                            onChange={(e) => setEditDailyOffer(e.target.value)}
                            className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                        </label>
                      </>
                    )}
                    <label className="block text-[10px] font-bold text-slate-700">
                      {t.admin.fieldDescription}
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </label>
                    <label className="block text-[10px] font-bold text-slate-700">
                      {t.admin.fieldAccessNote}
                      <input
                        type="text"
                        value={editAccessNote}
                        onChange={(e) => setEditAccessNote(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="min-h-[32px] rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      {isUpdating ? t.admin.savingBtn : t.admin.saveBtn}
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setAdminEditOpen(false)}
                      className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {t.admin.cancelBtn}
                    </button>
                  </div>
                </form>
              ) : adminConfirmOpen ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-2 space-y-1.5">
                  <p className="text-[11px] font-bold text-rose-900">
                    {t.admin.confirmPinDelete}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => {
                        void onAdminDeleteSpot(spot.id).then((ok) => {
                          if (ok) setAdminConfirmOpen(false);
                        });
                      }}
                      className="min-h-[32px] rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      {isUpdating ? t.admin.deletingBtn : t.admin.confirmBtn}
                    </button>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => setAdminConfirmOpen(false)}
                      className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {t.admin.cancelDeleteBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => {
                      setAdminConfirmOpen(false);
                      setAdminEditOpen(true);
                    }}
                    className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t.admin.editBtn}
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => {
                      setAdminEditOpen(false);
                      setAdminConfirmOpen(true);
                    }}
                    className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-extrabold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t.admin.deleteBtn}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </Popup>
    </Marker>
  );
};

interface UserLocationBeaconProps {
  position: { lat: number; lng: number };
}

export const UserLocationBeacon: React.FC<UserLocationBeaconProps> = ({ position }) => {
  const { t } = useLanguage();
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'curbfree-div-icon',
        html: `
          <div style="position:relative;display:flex;width:24px;height:24px;align-items:center;justify-content:center;pointer-events:none;">
            <span style="position:absolute;inset:2px;border-radius:9999px;background:rgba(2,132,199,0.2);pointer-events:none;"></span>
            <span style="position:relative;width:11px;height:11px;border-radius:9999px;border:2px solid #ffffff;background:#0284c7;box-shadow:0 1px 3px rgba(15,23,42,0.35);pointer-events:none;"></span>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    []
  );

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={icon}
      interactive={false}
      pane="userLocationPane"
      zIndexOffset={-1000}
      title={t.pin.userLocationTitle}
    />
  );
};

interface SavedCarPinProps {
  position: { lat: number; lng: number };
  onSelect: () => void;
}

export const SavedCarPin: React.FC<SavedCarPinProps> = ({ position, onSelect }) => {
  const { t } = useLanguage();
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'curbfree-div-icon',
        html: `
          <div style="position:relative;transform:translate(-50%,-100%);width:max-content;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
            <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;filter:drop-shadow(0 2px 3px rgba(15,23,42,0.3));">
              <div style="display:flex;align-items:center;gap:3.5px;border-radius:6px;border:1.5px solid #facc15;background:#0f172a;padding:2.5px 6px;color:#facc15;white-space:nowrap;">
                ${CAR_SVG}
                <span style="font-size:8.5px;font-weight:900;line-height:1.1;letter-spacing:0.03em;">${escapePinHtml(t.pin.myCarMarkerBadge)}</span>
              </div>
              <div style="width:6px;height:6px;background:#0f172a;border-right:1.5px solid #facc15;border-bottom:1.5px solid #facc15;transform:rotate(45deg);margin-top:-3.5px;"></div>
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [t.pin.myCarMarkerBadge]
  );

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={icon}
      zIndexOffset={1100}
      title={t.pin.myCarMarkerTitle}
      eventHandlers={{
        click: () => onSelect(),
      }}
    />
  );
};

interface DraftSpotPinProps {
  position: { lat: number; lng: number };
}

export const DraftSpotPin: React.FC<DraftSpotPinProps> = ({ position }) => {
  const { t } = useLanguage();
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'curbfree-div-icon',
        html: `
          <div style="position:relative;transform:translate(-50%,-100%);width:max-content;font-family:'Plus Jakarta Sans',system-ui,sans-serif;">
            <div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 3px rgba(15,23,42,0.3));">
              <div style="display:flex;align-items:center;gap:3px;border-radius:6px;border:2px solid #ffffff;background:#16a34a;padding:2.5px 6px;color:#ffffff;white-space:nowrap;">
                ${NEW_PIN_SVG}
                <span style="font-size:8.5px;font-weight:800;line-height:1.1;">${escapePinHtml(t.pin.newPinBadge)}</span>
              </div>
              <div style="width:6px;height:6px;background:#16a34a;border-right:2px solid #ffffff;border-bottom:2px solid #ffffff;transform:rotate(45deg);margin-top:-3.5px;"></div>
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    [t.pin.newPinBadge]
  );

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={icon}
      interactive={false}
      zIndexOffset={1200}
    />
  );
};
