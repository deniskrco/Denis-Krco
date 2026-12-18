export type ParkingOnlyStatus =
  | 'free_now'
  | 'always_free'
  | 'disabled_spot'
  | 'venue_parking'
  | 'private_parking';

export type AlertSpotStatus = 'do_not_park' | 'no_parking' | 'roadworks' | 'police';

export type CreatableSpotStatus = ParkingOnlyStatus | AlertSpotStatus;

export type SpotStatus = CreatableSpotStatus | 'taken';

export const ALERT_STATUSES: readonly AlertSpotStatus[] = [
  'do_not_park',
  'no_parking',
  'roadworks',
  'police',
] as const;

export function isAlertStatus(status: SpotStatus): status is AlertSpotStatus {
  return (
    status === 'do_not_park' ||
    status === 'no_parking' ||
    status === 'roadworks' ||
    status === 'police'
  );
}

export const SPOT_STATUS_LABELS: Record<SpotStatus, string> = {
  free_now: 'Slobodno mesto',
  always_free: 'Besplatan parking',
  disabled_spot: 'Parking za invalide',
  venue_parking: 'Parking lokala',
  private_parking: 'Privatno mesto',
  taken: 'Nedavno zauzeto',
  do_not_park: 'Ne parkiraj / Privatni ulaz',
  no_parking: 'Zabranjeno parkiranje',
  roadworks: 'Radovi na putu',
  police: 'Policija',
};

export interface SpotMessage {
  id: string;
  spot_id: string;
  sender_nickname: string;
  message_text: string;
  owner_reply?: string | null;
  replied_at?: string | null;
  created_at: string;
}

export interface ParkingSpot {
  id: string;
  lat: number;
  lng: number;
  title: string;
  description: string;
  isFree: boolean;
  status: SpotStatus;
  zone?: string | null;
  venue_name?: string | null;
  capacity?: number;
  available_spots?: number;
  access_note?: string | null;
  venue_pin?: string | null;
  daily_offer?: string | null;
  is_private_host?: boolean;
  confirmations: number;
  confirmations_count?: number;
  createdAt: string;
  updatedAt: string;
  updated_at?: string | null;
}

export interface CreateSpotPayload {
  lat: number;
  lng: number;
  status: SpotStatus;
  zone?: string | null;
  title?: string;
  description?: string;
  venue_name?: string | null;
  capacity?: number;
  available_spots?: number;
  access_note?: string | null;
  venue_pin?: string | null;
  daily_offer?: string | null;
  is_private_host?: boolean;
}

export type SpotFilterMode =
  | 'all'
  | 'free_now'
  | 'always_free'
  | 'venues'
  | 'private'
  | 'alerts';

export interface ContributorStats {
  email: string;
  displayName: string | null;
  spotsReported: number;
  confirmations: number;
}

export type SosAlertStatus = 'active' | 'acknowledged' | 'resolved';

export interface SosAlert {
  id: string;
  plate_hash: string;
  message_text: string;
  location_hint: string | null;
  status: SosAlertStatus;
  created_at: string;
  expires_at: string;
}

export interface TaxiDriverLocation {
  driver_code: string;
  association_name: string | null;
  phone: string;
  lat: number;
  lng: number;
  is_active: boolean;
  updated_at: string;
}
