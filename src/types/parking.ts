import type { ParkingZoneId } from '../utils/sabacZones';

export type ParkingOnlyStatus = 'free_now' | 'always_free';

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
  zone?: ParkingZoneId;
  confirmations: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSpotPayload {
  lat: number;
  lng: number;
  status: CreatableSpotStatus;
  zone?: ParkingZoneId;
  title?: string;
  description?: string;
}

export type SpotFilterMode = 'all' | 'free_now' | 'always_free' | 'alerts';

export interface ContributorStats {
  email: string;
  displayName: string | null;
  spotsReported: number;
  confirmations: number;
}
