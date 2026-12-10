export type SpotStatus = 'free_now' | 'always_free' | 'taken';

export interface ParkingSpot {
  id: string;
  lat: number;
  lng: number;
  title: string;
  description: string;
  isFree: boolean;
  status: SpotStatus;
  confirmations: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSpotPayload {
  lat: number;
  lng: number;
  status: 'free_now' | 'always_free';
  title?: string;
  description?: string;
}

export type SpotFilterMode = 'all' | 'free_now' | 'always_free';

export interface ContributorStats {
  email: string;
  displayName: string | null;
  spotsReported: number;
  confirmations: number;
}
