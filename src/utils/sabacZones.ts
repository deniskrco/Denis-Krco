export type ParkingZoneId = 'free' | 'red' | 'yellow' | 'blue' | 'green';

export interface SabacZoneConfig {
  id: ParkingZoneId;
  label: string;
  shortLabel: string;
  smsNumber: string | null;
  badgeClass: string;
  maxDurationNote: string;
}

export const SABAC_ZONES: Record<ParkingZoneId, SabacZoneConfig> = {
  free: {
    id: 'free',
    label: 'Bez naplate',
    shortLabel: 'Bez naplate',
    smsNumber: null,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    maxDurationNote: 'Besplatno parkiranje',
  },
  red: {
    id: 'red',
    label: 'Crvena zona',
    shortLabel: 'Crvena',
    smsNumber: '9151',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    maxDurationNote: 'Ograničeno zadržavanje (1h)',
  },
  yellow: {
    id: 'yellow',
    label: 'Žuta zona',
    shortLabel: 'Žuta',
    smsNumber: '9152',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    maxDurationNote: 'Ograničeno zadržavanje (2h)',
  },
  blue: {
    id: 'blue',
    label: 'Plava zona',
    shortLabel: 'Plava',
    smsNumber: '9153',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    maxDurationNote: 'Dnevno / višesatno parkiranje',
  },
  green: {
    id: 'green',
    label: 'Zelena zona',
    shortLabel: 'Zelena',
    smsNumber: '9153',
    badgeClass: 'bg-green-100 text-green-800 border-green-200',
    maxDurationNote: 'Bez vremenskog ograničenja',
  },
};

export function buildParkingSmsHref(
  zoneId: ParkingZoneId,
  plateNumber?: string
): string | null {
  const zone = SABAC_ZONES[zoneId];
  if (!zone?.smsNumber) return null;

  const cleanPlate = (plateNumber || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!cleanPlate) {
    return `sms:${zone.smsNumber}`;
  }

  return `sms:${zone.smsNumber}?body=${encodeURIComponent(cleanPlate)}`;
}
