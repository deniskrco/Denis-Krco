export type SpotStatus = 'free_now' | 'always_free' | 'taken';

export interface ParkingSpot {
  id: string;
  lat: number;
  lng: number;
  status: SpotStatus;
  note: string;
  addressLabel: string;
  confirmCount: number;
  createdBySession: string;
  createdAt: string;
  lastConfirmedAt: string;
  expiresAt: string | null;
  takenAt: string | null;
  updatedAt: string;
}

export interface CreateSpotPayload {
  lat: number;
  lng: number;
  status: 'free_now' | 'always_free';
  note?: string;
  addressLabel?: string;
}

export type SpotFilterMode = 'all' | 'free_now' | 'always_free';

export type WsMessage =
  | { type: 'spots:init'; spots: ParkingSpot[] }
  | { type: 'spot:created'; spot: ParkingSpot }
  | { type: 'spot:updated'; spot: ParkingSpot }
  | { type: 'spot:expired'; id: string };

export interface ContributorStats {
  email: string;
  displayName: string | null;
  spotsReported: number;
  confirmations: number;
}
