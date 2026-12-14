export type ParkingOnlyStatus = 'free_now' | 'always_free' | 'venue_parking';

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
  free_now: 'Free Now',
  always_free: 'Always Free',
  venue_parking: 'Parking lokala',
  taken: 'Recently Taken',
  do_not_park: 'Ne parkiraj / Privatni ulaz',
  no_parking: 'Zabranjeno parkiranje',
  roadworks: 'Radovi',
  police: 'Policija',
};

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
}

export type SpotFilterMode = 'all' | 'free_now' | 'venues' | 'alerts';

export interface ContributorStats {
  email: string;
  displayName: string | null;
  spotsReported: number;
  confirmations: number;
}
