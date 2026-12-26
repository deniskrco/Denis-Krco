export type ParkingZoneTier = 1 | 2;

export interface ParkingZoneStreet {
  id: string;
  name: string;
  zone: ParkingZoneTier;
  smsNumber: '9151' | '9152';
  lat: number;
  lng: number;
}

export const PARKING_ZONES_INFO = {
  zone1: {
    tier: 1 as const,
    labelSr: 'I zona (crvena)',
    labelEn: 'Zone I (red)',
    shortSr: 'I zona',
    shortEn: 'Zone I',
    smsNumber: '9151' as const,
    colorHex: '#dc2626',
  },
  zone2: {
    tier: 2 as const,
    labelSr: 'II zona (plava)',
    labelEn: 'Zone II (blue)',
    shortSr: 'II zona',
    shortEn: 'Zone II',
    smsNumber: '9152' as const,
    colorHex: '#2563eb',
  },
  dailyTicket: {
    labelSr: 'Dnevna / 24h karta',
    labelEn: 'Daily / 24h ticket',
    smsNumber: '9150' as const,
  },
  infoCenter: {
    name: 'JKP Parking Šabac',
    address: 'Jove Kursule 4',
    phones: ['015/300-850', '015/303-690'] as const,
    websiteLabel: 'parkingsabac.rs',
    websiteUrl: 'https://parkingsabac.rs',
  },
};

// Static local dataset of Šabac paid parking zones (I zona: 9151, II zona: 9152).
// 0 API keys, 0 runtime geocoding, 0 Supabase writes.
export const parkingZonesSabac: readonly ParkingZoneStreet[] = [
  // I zona (crvena) — 9151 (24 lokacije)
  { id: 'z1-karadjordjeva', name: 'Karađorđeva', zone: 1, smsNumber: '9151', lat: 44.75512, lng: 19.69615 },
  { id: 'z1-gospodar-jevremova', name: 'Gospodar Jevremova', zone: 1, smsNumber: '9151', lat: 44.75701, lng: 19.69403 },
  { id: 'z1-masarikova-centar', name: 'Masarikova (centar)', zone: 1, smsNumber: '9151', lat: 44.75524, lng: 19.69262 },
  { id: 'z1-vlade-jovanovica', name: 'Vlade Jovanovića', zone: 1, smsNumber: '9151', lat: 44.75408, lng: 19.69427 },
  { id: 'z1-vojvode-misica-centar', name: 'Vojvode Mišića (centar)', zone: 1, smsNumber: '9151', lat: 44.75332, lng: 19.69742 },
  { id: 'z1-stojana-novakovica', name: 'Stojana Novakovića', zone: 1, smsNumber: '9151', lat: 44.75702, lng: 19.68962 },
  { id: 'z1-koste-abrasevica', name: 'Koste Abraševića', zone: 1, smsNumber: '9151', lat: 44.75605, lng: 19.69102 },
  { id: 'z1-milosa-obilica', name: 'Miloša Obilića', zone: 1, smsNumber: '9151', lat: 44.75558, lng: 19.68982 },
  { id: 'z1-takovska', name: 'Takovska', zone: 1, smsNumber: '9151', lat: 44.75461, lng: 19.69033 },
  { id: 'z1-kralja-petra-prvog', name: 'Kralja Petra Prvog', zone: 1, smsNumber: '9151', lat: 44.75583, lng: 19.69857 },
  { id: 'z1-kralja-aleksandra', name: 'Kralja Aleksandra', zone: 1, smsNumber: '9151', lat: 44.75842, lng: 19.69578 },
  { id: 'z1-cara-dusana', name: 'Cara Dušana', zone: 1, smsNumber: '9151', lat: 44.75795, lng: 19.69725 },
  { id: 'z1-jove-kursule', name: 'Jove Kursule', zone: 1, smsNumber: '9151', lat: 44.75902, lng: 19.69478 },
  { id: 'z1-sremska', name: 'Sremska', zone: 1, smsNumber: '9151', lat: 44.76045, lng: 19.69542 },
  { id: 'z1-vojvode-brane', name: 'Vojvode Brane', zone: 1, smsNumber: '9151', lat: 44.75915, lng: 19.69583 },
  { id: 'z1-laze-lazarevica', name: 'Laze Lazarevića', zone: 1, smsNumber: '9151', lat: 44.75882, lng: 19.69182 },
  { id: 'z1-pop-lukina-centar', name: 'Pop Lukina (centar)', zone: 1, smsNumber: '9151', lat: 44.75295, lng: 19.7005 },
  { id: 'z1-milosa-pocerca-centar', name: 'Miloša Pocerca (centar)', zone: 1, smsNumber: '9151', lat: 44.75305, lng: 19.69965 },
  { id: 'z1-kajmakcalanska-centar', name: 'Kajmakčalanska (centar)', zone: 1, smsNumber: '9151', lat: 44.75282, lng: 19.69955 },
  { id: 'z1-plato-nova-robna-kuca', name: 'Plato kod nove robne kuće', zone: 1, smsNumber: '9151', lat: 44.75902, lng: 19.68897 },
  { id: 'z1-vl-joanikija-neskovica', name: 'Ul. Vl. Joanikija Neškovića', zone: 1, smsNumber: '9151', lat: 44.75705, lng: 19.69088 },
  { id: 'z1-dr-teodora-bozina', name: 'Ul. dr Teodora Božina', zone: 1, smsNumber: '9151', lat: 44.75765, lng: 19.69012 },
  { id: 'z1-nikole-cupica', name: 'Ul. Nikole Čupića', zone: 1, smsNumber: '9151', lat: 44.75658, lng: 19.69125 },
  { id: 'z1-tirsov-venac', name: 'Tiršov venac (sve dionice)', zone: 1, smsNumber: '9151', lat: 44.75674, lng: 19.69062 },

  // II zona (plava) — 9152 (9 lokacija)
  { id: 'z2-knez-mihailova', name: 'Knez Mihailova', zone: 2, smsNumber: '9152', lat: 44.76312, lng: 19.69435 },
  { id: 'z2-oslobodjenja', name: 'Oslobođenja', zone: 2, smsNumber: '9152', lat: 44.75562, lng: 19.68071 },
  { id: 'z2-masarikova-juzni-dio', name: 'Masarikova (južni dio)', zone: 2, smsNumber: '9152', lat: 44.75345, lng: 19.69015 },
  { id: 'z2-popa-karana', name: 'Popa Karana', zone: 2, smsNumber: '9152', lat: 44.75032, lng: 19.69482 },
  { id: 'z2-zanatlijska', name: 'Zanatlijska', zone: 2, smsNumber: '9152', lat: 44.7535, lng: 19.6964 },
  { id: 'z2-prote-smiljanica', name: 'Prote Smiljanića', zone: 2, smsNumber: '9152', lat: 44.75265, lng: 19.69862 },
  { id: 'z2-vojvode-misica-juzni-dio', name: 'Vojvode Mišića (južni dio)', zone: 2, smsNumber: '9152', lat: 44.7518, lng: 19.6988 },
  { id: 'z2-pop-lukina-dalje', name: 'Pop Lukina (dalje od centra)', zone: 2, smsNumber: '9152', lat: 44.7519, lng: 19.7033 },
  { id: 'z2-milosa-pocerca-dalje', name: 'Miloša Pocerca (dalje od centra)', zone: 2, smsNumber: '9152', lat: 44.75142, lng: 19.70185 },
];

export const ZONE_1_COUNT = parkingZonesSabac.filter((s) => s.zone === 1).length;
export const ZONE_2_COUNT = parkingZonesSabac.filter((s) => s.zone === 2).length;
