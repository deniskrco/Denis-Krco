export interface OsiParkingSpot {
  id: string;
  address: string;
  spots: number;
  lat: number;
  lng: number;
}

// Static local dataset: 43 marked accessible (OSI) parking locations in Šabac (53 spaces total).
// No runtime geocoding, no Supabase queries, and no external API calls.
export const osiParkingSpots: readonly OsiParkingSpot[] = [
  { id: 'osi-cara-dusana-14', address: 'Cara Dušana 14', spots: 1, lat: 44.75742, lng: 19.69482 },
  { id: 'osi-cara-dusana-44', address: 'Cara Dušana 44', spots: 1, lat: 44.75852, lng: 19.69945 },
  { id: 'osi-cara-dusana-46', address: 'Cara Dušana 46', spots: 1, lat: 44.75864, lng: 19.70005 },
  { id: 'osi-dr-andre-jovanovica-8', address: 'Dr Andre Jovanovića 8', spots: 2, lat: 44.75758, lng: 19.69702 },
  { id: 'osi-dr-teodora-bozina-7', address: 'Dr Teodora Božina 7', spots: 1, lat: 44.75765, lng: 19.69012 },
  { id: 'osi-jove-kursule-16', address: 'Jove Kursule 16', spots: 2, lat: 44.75902, lng: 19.69478 },
  { id: 'osi-karadjordjeva-48', address: 'Karađorđeva 48', spots: 1, lat: 44.75373, lng: 19.69722 },
  { id: 'osi-kneza-milosa-1', address: 'Kneza Miloša 1', spots: 1, lat: 44.7558, lng: 19.69412 },
  { id: 'osi-kneza-milosa-2', address: 'Kneza Miloša 2', spots: 2, lat: 44.75592, lng: 19.69438 },
  { id: 'osi-kneza-milosa-25', address: 'Kneza Miloša 25', spots: 2, lat: 44.75685, lng: 19.69765 },
  { id: 'osi-kneza-milosa-3', address: 'Kneza Miloša 3', spots: 2, lat: 44.75605, lng: 19.69468 },
  { id: 'osi-kralja-aleksandra', address: 'Kralja Aleksandra', spots: 1, lat: 44.75842, lng: 19.69578 },
  { id: 'osi-kralja-dragutina-1', address: 'Kralja Dragutina 1', spots: 1, lat: 44.75712, lng: 19.69925 },
  { id: 'osi-kralja-dragutina-2', address: 'Kralja Dragutina 2', spots: 1, lat: 44.75724, lng: 19.69946 },
  { id: 'osi-kralja-dragutina-4', address: 'Kralja Dragutina 4', spots: 1, lat: 44.75736, lng: 19.69966 },
  { id: 'osi-kralja-dragutina-7g', address: 'Kralja Dragutina 7G', spots: 1, lat: 44.75752, lng: 19.69994 },
  { id: 'osi-kralja-petra-prvog-11', address: 'Kralja Petra Prvog 11', spots: 2, lat: 44.75592, lng: 19.69878 },
  { id: 'osi-kralja-petra-prvog-3', address: 'Kralja Petra Prvog 3', spots: 1, lat: 44.75562, lng: 19.6982 },
  { id: 'osi-laze-lazarevica-1', address: 'Laze Lazarevića 1', spots: 1, lat: 44.75882, lng: 19.69182 },
  { id: 'osi-lidl-vojvode-janka-stojicevica-1', address: 'Lidl, Vojvode Janka Stojićevića 1', spots: 1, lat: 44.74929, lng: 19.70538 },
  { id: 'osi-ljubisava-andrica-6', address: 'Ljubisava Andrića 6', spots: 1, lat: 44.75474, lng: 19.69382 },
  { id: 'osi-macvanska-1', address: 'Mačvanska 1', spots: 1, lat: 44.75912, lng: 19.68915 },
  { id: 'osi-masarikova-1', address: 'Masarikova 1', spots: 1, lat: 44.75582, lng: 19.69285 },
  { id: 'osi-masarikova-2', address: 'Masarikova 2', spots: 1, lat: 44.75568, lng: 19.69262 },
  { id: 'osi-masarikova-54', address: 'Masarikova 54', spots: 2, lat: 44.75428, lng: 19.69118 },
  { id: 'osi-masarikova-56', address: 'Masarikova 56', spots: 1, lat: 44.7541, lng: 19.69098 },
  { id: 'osi-milosa-obilica', address: 'Miloša Obilića', spots: 2, lat: 44.7556, lng: 19.6898 },
  { id: 'osi-milosa-pocerca-48', address: 'Miloša Pocerca 48', spots: 1, lat: 44.75235, lng: 19.70065 },
  { id: 'osi-nusiceva-2', address: 'Nušićeva 2', spots: 1, lat: 44.75359, lng: 19.69504 },
  { id: 'osi-oslobodjenja-1', address: 'Oslobođenja 1 (kod Masarikove)', spots: 1, lat: 44.75187, lng: 19.68852 },
  { id: 'osi-pop-lukina-2', address: 'Pop Lukina 2', spots: 1, lat: 44.75295, lng: 19.7005 },
  { id: 'osi-pop-lukina-58', address: 'Pop Lukina 58', spots: 1, lat: 44.7525, lng: 19.7023 },
  { id: 'osi-popa-karana', address: 'Popa Karana', spots: 1, lat: 44.75032, lng: 19.69482 },
  { id: 'osi-sremska-7a', address: 'Sremska 7a', spots: 1, lat: 44.76045, lng: 19.69542 },
  { id: 'osi-stane-milanovic-96', address: 'Stane Milanović 96', spots: 1, lat: 44.75387, lng: 19.69253 },
  { id: 'osi-trg-djackog-bataljona-11', address: 'Trg Đačkog bataljona 11', spots: 1, lat: 44.75835, lng: 19.69345 },
  { id: 'osi-trg-djackog-bataljona-2', address: 'Trg Đačkog bataljona 2', spots: 1, lat: 44.75898, lng: 19.69242 },
  { id: 'osi-vlade-jovanovica-12', address: 'Vlade Jovanovića 12', spots: 1, lat: 44.75395, lng: 19.69405 },
  { id: 'osi-vlade-jovanovica-2', address: 'Vlade Jovanovića 2', spots: 1, lat: 44.75422, lng: 19.69445 },
  { id: 'osi-vlade-stanimirovica-4', address: 'Vlade Stanimirovića 4', spots: 1, lat: 44.75689, lng: 19.70082 },
  { id: 'osi-vojvode-brane-1a', address: 'Vojvode Brane 1a', spots: 1, lat: 44.75915, lng: 19.69583 },
  { id: 'osi-vojvode-misica-9', address: 'Vojvode Mišića 9', spots: 3, lat: 44.7531, lng: 19.69745 },
  { id: 'osi-zanatlijska-3', address: 'Zanatlijska 3', spots: 1, lat: 44.7535, lng: 19.6964 },
];

export const OSI_TOTAL_SPACES = osiParkingSpots.reduce((sum, item) => sum + item.spots, 0);

export function buildOsiGoogleMapsUrl(address: string): string {
  const query = `${address}, Šabac, Srbija`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function formatOsiSpacesCount(count: number, lang: 'sr' | 'en'): string {
  if (lang === 'en') {
    return count === 1 ? '1 space' : `${count} spaces`;
  }
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return `${count} mesto`;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} mesta`;
  }
  return `${count} mesta`;
}
