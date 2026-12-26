export const BASE_PROXIMITY_METERS = 20;
export const MAX_PROXIMITY_METERS = 35;

export type GeoProximityErrorCode = 'unsupported' | 'denied' | 'unavailable' | 'timeout';

export class GeoProximityError extends Error {
  public readonly code: GeoProximityErrorCode;

  constructor(code: GeoProximityErrorCode, message: string) {
    super(message);
    this.name = 'GeoProximityError';
    this.code = code;
  }
}

export type GpsAccuracyMode = 'high' | 'low';

export const GPS_HIGH_ACCURACY_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 5000,
};

export const GPS_LOW_ACCURACY_FALLBACK_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 15000,
  maximumAge: 60000,
};

export interface FreshGpsReading {
  lat: number;
  lng: number;
  accuracy: number;
  accuracyMode?: GpsAccuracyMode;
}

export interface ProximityCheckResult {
  allowed: boolean;
  reading: FreshGpsReading;
  distanceMeters: number | null;
  allowedMeters: number;
}

/**
 * Calls navigator.geolocation.getCurrentPosition with a two-stage fallback:
 * 1. High accuracy ({ enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 })
 * 2. If TIMEOUT (3) or POSITION_UNAVAILABLE (2), automatically retries once with
 *    low accuracy ({ enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }).
 */
export function getCurrentPositionWithFallback(
  onSuccess: (position: GeolocationPosition, accuracyMode: GpsAccuracyMode) => void,
  onError: (error: GeolocationPositionError) => void
): void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => onSuccess(position, 'high'),
    (error) => {
      if (error.code === 2 || error.code === 3) {
        navigator.geolocation.getCurrentPosition(
          (fallbackPos) => onSuccess(fallbackPos, 'low'),
          (fallbackErr) => onError(fallbackErr),
          GPS_LOW_ACCURACY_FALLBACK_OPTIONS
        );
        return;
      }
      onError(error);
    },
    GPS_HIGH_ACCURACY_OPTIONS
  );
}

/**
 * Computes the great-circle distance in meters between two WGS84 coordinates
 * using the Haversine formula.
 */
export function getDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const EARTH_RADIUS_METERS = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Allows strictly 20m when GPS accuracy is good (<= 20m), or a small GPS buffer
 * capped at 35m total when coords.accuracy is larger.
 */
export function computeAllowedProximityMeters(accuracy?: number | null): number {
  if (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy <= BASE_PROXIMITY_METERS) {
    return BASE_PROXIMITY_METERS;
  }
  return Math.min(MAX_PROXIMITY_METERS, Math.ceil(accuracy));
}

/**
 * Requests a fresh GPS fix using the two-stage high -> low accuracy fallback.
 * Never allows bypassing when permission is denied or geolocation fails.
 */
export function requestFreshGpsPosition(): Promise<FreshGpsReading> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(
      new GeoProximityError(
        'unsupported',
        'Geolocation is not supported in this browser.'
      )
    );
  }

  return new Promise<FreshGpsReading>((resolve, reject) => {
    getCurrentPositionWithFallback(
      (position, accuracyMode) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          reject(
            new GeoProximityError(
              'unavailable',
              'Valid GPS coordinates could not be determined.'
            )
          );
          return;
        }
        resolve({
          lat: latitude,
          lng: longitude,
          accuracy: Number.isFinite(accuracy) ? accuracy : 0,
          accuracyMode,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(new GeoProximityError('denied', 'Location permission denied.'));
        } else if (error.code === error.TIMEOUT) {
          reject(new GeoProximityError('timeout', 'Location request timed out.'));
        } else {
          reject(new GeoProximityError('unavailable', 'Location unavailable.'));
        }
      }
    );
  });
}

/**
 * Always requests a fresh GPS position and, if a target location is supplied,
 * enforces the 20m proximity threshold (with accuracy buffer capped at 35m).
 */
export async function verifyGpsProximityToTarget(
  target?: { lat: number; lng: number } | null
): Promise<ProximityCheckResult> {
  const reading = await requestFreshGpsPosition();
  const allowedMeters = computeAllowedProximityMeters(reading.accuracy);

  if (
    !target ||
    !Number.isFinite(target.lat) ||
    !Number.isFinite(target.lng)
  ) {
    return {
      allowed: true,
      reading,
      distanceMeters: null,
      allowedMeters,
    };
  }

  const distanceMeters = getDistanceMeters(
    reading.lat,
    reading.lng,
    target.lat,
    target.lng
  );

  return {
    allowed: distanceMeters <= allowedMeters,
    reading,
    distanceMeters,
    allowedMeters,
  };
}

/**
 * Maximum allowed distance (in meters) between user's active GPS position
 * and a reported free parking spot / venue parking address.
 */
export const MAX_PARKING_REPORT_DISTANCE_METERS = 100;

/**
 * Requests a fresh high-accuracy GPS fix and verifies the user is within
 * MAX_PARKING_REPORT_DISTANCE_METERS (Haversine distance) of the target point.
 * Used exclusively for free/venue/private parking reports — alerts bypass this.
 */
export async function verifyParkingReportProximity(
  target: { lat: number; lng: number },
  maxDistanceMeters: number = MAX_PARKING_REPORT_DISTANCE_METERS
): Promise<ProximityCheckResult> {
  const reading = await requestFreshGpsPosition();
  const distanceMeters = getDistanceMeters(
    reading.lat,
    reading.lng,
    target.lat,
    target.lng
  );

  return {
    allowed: distanceMeters <= maxDistanceMeters,
    reading,
    distanceMeters,
    allowedMeters: maxDistanceMeters,
  };
}
