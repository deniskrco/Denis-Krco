export type BusOperator = "Duga" | "Mačva Express";
export const BUS_OPERATORS: readonly BusOperator[] = [
  "Duga",
  "Mačva Express",
];

export type BusDirection = "departure" | "outbound" | "return";

export type BusRouteCategory = "gradska" | "prigradska";

export interface BusStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  osmId?: string;
  shelter?: boolean;
  needsName?: boolean;
}

export interface BusRoute {
  id: string;
  operator: BusOperator;
  lineCode: string;
  name: string;
  category: BusRouteCategory;
  keywords: string[];
  color?: string;
  stops: BusStop[];
}

export interface LiveBusPacket {
  busId?: string;
  routeId?: string;
  lineId?: string;
  lineCode?: string;
  lineName?: string;
  operator?: BusOperator | string;
  direction?: BusDirection;
  lat: number;
  lng: number;
  heading?: number;
  updatedAt?: number;
  timestamp?: number;
}

export const BUS_REALTIME_CHANNEL = "bus-live";
export const BUS_EVENT_LOCATION = "bus_location";
export const BUS_EVENT_STOP = "bus_stop";
export const BUS_BROADCAST_INTERVAL_MS = 5000;
export const BUS_STALE_TIMEOUT_MS = 3 * 60 * 1000;

export const SABAC_STOPS = {
  autobuskaStanicaA: {
    id: "osm-11014194644",
    name: "Autobuska stanica",
    lat: 44.7485298,
    lng: 19.7036271,
    osmId: "node/11014194644",
  },
  autobuskaStanicaB: {
    id: "osm-11014194645",
    name: "Autobuska stanica (suprotno)",
    lat: 44.7486844,
    lng: 19.7034908,
    osmId: "node/11014194645",
  },
  pijacaZivinarnikA: {
    id: "osm-11014194646",
    name: "Pijaca Živinarnik",
    lat: 44.7498454,
    lng: 19.7011116,
    osmId: "node/11014194646",
  },
  pijacaZivinarnikB: {
    id: "osm-11014194647",
    name: "Pijaca Živinarnik (suprotno)",
    lat: 44.7505557,
    lng: 19.6997619,
    osmId: "node/11014194647",
  },
  bolnicaA: {
    id: "osm-11014194648",
    name: "Bolnica",
    lat: 44.7526243,
    lng: 19.6966477,
    osmId: "node/11014194648",
  },
  bolnicaB: {
    id: "osm-11014194649",
    name: "Bolnica (suprotno)",
    lat: 44.7533331,
    lng: 19.6953081,
    osmId: "node/11014194649",
  },
  pravoslavnaCrkvaA: {
    id: "osm-11014194650",
    name: "Pravoslavna crkva",
    lat: 44.7562175,
    lng: 19.6935323,
    osmId: "node/11014194650",
  },
  pravoslavnaCrkvaB: {
    id: "osm-11014194651",
    name: "Pravoslavna crkva (suprotno)",
    lat: 44.755861,
    lng: 19.6928757,
    osmId: "node/11014194651",
  },
  medicinskaSkolaA: {
    id: "osm-11014194652",
    name: "Medicinska škola",
    lat: 44.7584322,
    lng: 19.6977238,
    osmId: "node/11014194652",
  },
  medicinskaSkolaB: {
    id: "osm-11014194653",
    name: "Medicinska škola (suprotno)",
    lat: 44.7583846,
    lng: 19.6981466,
    osmId: "node/11014194653",
  },
  zeleznickaStanicaA: {
    id: "osm-11014194654",
    name: "Železnička stanica",
    lat: 44.7592853,
    lng: 19.6987849,
    osmId: "node/11014194654",
  },
  zeleznickaStanicaB: {
    id: "osm-11014194655",
    name: "Železnička stanica (suprotno)",
    lat: 44.7590096,
    lng: 19.6996386,
    osmId: "node/11014194655",
  },
  poljoprivrednaSkolaA: {
    id: "osm-11012992231",
    name: "Poljoprivredna škola",
    lat: 44.7642972,
    lng: 19.6739444,
    osmId: "node/11012992231",
  },
  zuckoA: {
    id: "osm-10184640832",
    name: "Žućko",
    lat: 44.7682632,
    lng: 19.6613356,
    osmId: "node/10184640832",
  },
  majurCentarA: {
    id: "osm-10154954149",
    name: "Majur - Centar",
    lat: 44.7704608,
    lng: 19.6555566,
    osmId: "node/10154954149",
    shelter: true,
  },
  majurCentarB: {
    id: "osm-10154954150",
    name: "Majur - Centar (suprotno)",
    lat: 44.770249,
    lng: 19.6564902,
    osmId: "node/10154954150",
    shelter: true,
  },
  domA: {
    id: "osm-11077754331",
    name: "Dom",
    lat: 44.7488026,
    lng: 19.6616031,
    osmId: "node/11077754331",
    shelter: true,
  },
  pocerskiPricinovic: {
    id: "osm-10896809142",
    name: "Pocerski Pričinović",
    lat: 44.7196357,
    lng: 19.7086057,
    osmId: "node/10896809142",
  },
  stop13853903761: {
    id: "osm-13853903761",
    name: "Stajalište #13853903761",
    lat: 44.7547793,
    lng: 19.6835303,
    osmId: "node/13853903761",
    needsName: true,
  },
  stop13853903762: {
    id: "osm-13853903762",
    name: "Vuka Karadžića 124",
    lat: 44.754246,
    lng: 19.682558,
    osmId: "node/13853903762",
  },
  stop13853903755: {
    id: "osm-13853903755",
    name: "Stajalište #13853903755",
    lat: 44.7471742,
    lng: 19.6739253,
    osmId: "node/13853903755",
    needsName: true,
  },
  stop13853903763: {
    id: "osm-13853903763",
    name: "Stajalište #13853903763",
    lat: 44.748983,
    lng: 19.6697572,
    osmId: "node/13853903763",
    needsName: true,
  },
} as const satisfies Record<string, BusStop>;

// Approximate coordinates for suburban Šabac villages/stops (fine-tune via DEV coord picker)
const SUBURBAN_STOPS: Record<string, BusStop> = {
  misar: { id: "sub-misar", name: "Mišar", lat: 44.7365, lng: 19.754 },
  orid: { id: "sub-orid", name: "Orid", lat: 44.718, lng: 19.776 },
  kormani: { id: "sub-kormani", name: "Kormani", lat: 44.702, lng: 19.789 },
  jevremovac: { id: "sub-jevremovac", name: "Jevremovac", lat: 44.7325, lng: 19.6545 },
  volujac: { id: "sub-volujac", name: "Volujac", lat: 44.688, lng: 19.662 },
  sinosevic: { id: "sub-sinosevic", name: "Sinošević", lat: 44.664, lng: 19.651 },
  rumska: { id: "sub-rumska", name: "Rumska", lat: 44.636, lng: 19.634 },
  varna: { id: "sub-varna", name: "Varna", lat: 44.686, lng: 19.698 },
  nakucani: { id: "sub-nakucani", name: "Nakučani", lat: 44.654, lng: 19.693 },
  slepcevic: { id: "sub-slepcevic", name: "Slepčević", lat: 44.736, lng: 19.566 },
  lipolist: { id: "sub-lipolist", name: "Lipolist", lat: 44.715, lng: 19.512 },
  prnjavor: { id: "sub-prnjavor", name: "Prnjavor", lat: 44.696, lng: 19.415 },
  tabanovic: { id: "sub-tabanovic", name: "Tabanović", lat: 44.796, lng: 19.644 },
  drenovac: { id: "sub-drenovac", name: "Drenovac", lat: 44.844, lng: 19.605 },
  sevarice: { id: "sub-sevarice", name: "Ševarice", lat: 44.865, lng: 19.575 },
  uzvece: { id: "sub-uzvece", name: "Uzveće", lat: 44.872, lng: 19.532 },
  cerovac: { id: "sub-cerovac", name: "Cerovac", lat: 44.676, lng: 19.733 },
  zminjak: { id: "sub-zminjak", name: "Zminjak", lat: 44.725, lng: 19.442 },
  petlovaca: { id: "sub-petlovaca", name: "Petlovača", lat: 44.748, lng: 19.422 },
  pocerskiMetkovic: { id: "sub-pocerski-metkovic", name: "Pocerski Metković", lat: 44.715, lng: 19.612 },
  dobric: { id: "sub-dobric", name: "Dobrić", lat: 44.702, lng: 19.568 },
  bogosavac: { id: "sub-bogosavac", name: "Bogosavac", lat: 44.732, lng: 19.596 },
  malaVranjska: { id: "sub-mala-vranjska", name: "Mala Vranjska", lat: 44.666, lng: 19.754 },
  zablac: { id: "sub-zablac", name: "Zablaće", lat: 44.651, lng: 19.782 },
  predvorica: { id: "sub-predvorica", name: "Predvorica", lat: 44.634, lng: 19.798 },
  bogatic: { id: "sub-bogatic", name: "Bogatić", lat: 44.836, lng: 19.481 },
  badovinci: { id: "sub-badovinci", name: "Badovinci", lat: 44.787, lng: 19.373 },
};

export const BUS_ROUTES: BusRoute[] = [
  {
    id: "duga-centar-letnjikovac",
    operator: "Duga",
    lineCode: "L-LET",
    name: "Šabac – Letnjikovac",
    category: "gradska",
    color: "#2563eb",
    keywords: [
      "Šabac",
      "Centar",
      "Autobuska stanica",
      "Pijaca Živinarnik",
      "Bolnica",
      "Pravoslavna crkva",
      "Medicinska škola",
      "Železnička stanica",
      "Letnjikovac",
      "Vuka Karadžića",
      "Dom",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.pravoslavnaCrkvaA,
      SABAC_STOPS.medicinskaSkolaA,
      SABAC_STOPS.zeleznickaStanicaA,
      SABAC_STOPS.stop13853903761,
      SABAC_STOPS.stop13853903762,
      SABAC_STOPS.stop13853903755,
      SABAC_STOPS.stop13853903763,
      SABAC_STOPS.domA,
    ],
  },
  {
    id: "duga-jevremovac-majur",
    operator: "Duga",
    lineCode: "L-JMA",
    name: "Šabac – Jevremovac – Majur",
    category: "gradska",
    color: "#2563eb",
    keywords: [
      "Šabac",
      "Autobuska stanica",
      "Bolnica",
      "Medicinska škola",
      "Poljoprivredna škola",
      "Žućko",
      "Jevremovac",
      "Majur",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.medicinskaSkolaA,
      SUBURBAN_STOPS.jevremovac,
      SABAC_STOPS.poljoprivrednaSkolaA,
      SABAC_STOPS.zuckoA,
      SABAC_STOPS.majurCentarA,
    ],
  },
  {
    id: "duga-majur",
    operator: "Duga",
    lineCode: "L-MAJ",
    name: "Šabac – Majur",
    category: "gradska",
    color: "#2563eb",
    keywords: [
      "Šabac",
      "Autobuska stanica",
      "Pijaca Živinarnik",
      "Bolnica",
      "Pravoslavna crkva",
      "Poljoprivredna škola",
      "Žućko",
      "Majur",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.pravoslavnaCrkvaA,
      SABAC_STOPS.poljoprivrednaSkolaA,
      SABAC_STOPS.zuckoA,
      SABAC_STOPS.majurCentarA,
    ],
  },
  {
    id: "duga-duvaniste",
    operator: "Duga",
    lineCode: "L-DUV",
    name: "Šabac – Duvanište",
    category: "gradska",
    color: "#2563eb",
    keywords: [
      "Šabac",
      "Autobuska stanica",
      "Pijaca Živinarnik",
      "Bolnica",
      "Pravoslavna crkva",
      "Duvanište",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.pravoslavnaCrkvaA,
    ],
  },
  {
    id: "macva-jevremovac",
    operator: "Mačva Express",
    lineCode: "L-JEV",
    name: "Šabac – Jevremovac",
    category: "gradska",
    color: "#d97706",
    keywords: [
      "Šabac",
      "Autobuska stanica",
      "Pijaca Živinarnik",
      "Bolnica",
      "Medicinska škola",
      "Jevremovac",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.medicinskaSkolaA,
      SUBURBAN_STOPS.jevremovac,
    ],
  },
  {
    id: "duga-misar-orid-kormani",
    operator: "Duga",
    lineCode: "L-MOK",
    name: "Šabac – Mišar – Orid – Kormani",
    category: "prigradska",
    color: "#2563eb",
    keywords: ["Šabac", "Mišar", "Orid", "Kormani", "Korman", "Autobuska stanica"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SUBURBAN_STOPS.misar,
      SUBURBAN_STOPS.orid,
      SUBURBAN_STOPS.kormani,
    ],
  },
  {
    id: "macva-pocerski-pricinovic",
    operator: "Mačva Express",
    lineCode: "L-PPR",
    name: "Šabac – Pocerski Pričinović – Jevremovac",
    category: "prigradska",
    color: "#d97706",
    keywords: [
      "Šabac",
      "Autobuska stanica",
      "Pijaca Živinarnik",
      "Pocerski Pričinović",
      "Jevremovac",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.pocerskiPricinovic,
      SUBURBAN_STOPS.jevremovac,
    ],
  },
  {
    id: "duga-volujac-sinosevic-rumska",
    operator: "Duga",
    lineCode: "L-VSR",
    name: "Šabac – Volujac – Sinošević – Rumska",
    category: "prigradska",
    color: "#2563eb",
    keywords: ["Šabac", "Volujac", "Sinošević", "Rumska", "Pocerina"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SUBURBAN_STOPS.volujac,
      SUBURBAN_STOPS.sinosevic,
      SUBURBAN_STOPS.rumska,
    ],
  },
  {
    id: "duga-varna-nakucani",
    operator: "Duga",
    lineCode: "L-VAR",
    name: "Šabac – Varna – Nakučani",
    category: "prigradska",
    color: "#2563eb",
    keywords: ["Šabac", "Varna", "Nakučani", "Pocerina"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SUBURBAN_STOPS.varna,
      SUBURBAN_STOPS.nakucani,
    ],
  },
  {
    id: "macva-slepcevic-lipolist-prnjavor",
    operator: "Mačva Express",
    lineCode: "L-SLP",
    name: "Šabac – Slepčević – Lipolist – Prnjavor",
    category: "prigradska",
    color: "#d97706",
    keywords: ["Šabac", "Slepčević", "Lipolist", "Prnjavor", "Mačva"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.bolnicaA,
      SUBURBAN_STOPS.slepcevic,
      SUBURBAN_STOPS.lipolist,
      SUBURBAN_STOPS.prnjavor,
    ],
  },
  {
    id: "macva-drenovac-sevarice-uzvece-tabanovic",
    operator: "Mačva Express",
    lineCode: "L-DSU",
    name: "Šabac – Drenovac – Ševarice – Uzveće – Tabanović",
    category: "prigradska",
    color: "#d97706",
    keywords: ["Šabac", "Tabanović", "Drenovac", "Ševarice", "Uzveće", "Mačva"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.bolnicaA,
      SUBURBAN_STOPS.tabanovic,
      SUBURBAN_STOPS.drenovac,
      SUBURBAN_STOPS.sevarice,
      SUBURBAN_STOPS.uzvece,
    ],
  },
  {
    id: "macva-cerovac-zminjak-petlovaca",
    operator: "Mačva Express",
    lineCode: "L-CZP",
    name: "Šabac – Cerovac – Zminjak – Petlovača",
    category: "prigradska",
    color: "#d97706",
    keywords: ["Šabac", "Cerovac", "Zminjak", "Petlovača", "Mačva"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SUBURBAN_STOPS.cerovac,
      SUBURBAN_STOPS.zminjak,
      SUBURBAN_STOPS.petlovaca,
    ],
  },
  {
    id: "duga-pocerski-metkovic-dobric-bogosavac",
    operator: "Duga",
    lineCode: "L-MDB",
    name: "Šabac – Pocerski Metković – Dobrić – Bogosavac",
    category: "prigradska",
    color: "#2563eb",
    keywords: [
      "Šabac",
      "Pocerski Metković",
      "Metković",
      "Dobrić",
      "Bogosavac",
      "Pocerina",
    ],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SUBURBAN_STOPS.pocerskiMetkovic,
      SUBURBAN_STOPS.dobric,
      SUBURBAN_STOPS.bogosavac,
    ],
  },
  {
    id: "duga-mala-vranjska-zablac-predvorica",
    operator: "Duga",
    lineCode: "L-MVP",
    name: "Šabac – Mala Vranjska – Zablaće – Predvorica",
    category: "prigradska",
    color: "#2563eb",
    keywords: ["Šabac", "Mala Vranjska", "Zablaće", "Predvorica", "Pocerina"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SUBURBAN_STOPS.malaVranjska,
      SUBURBAN_STOPS.zablac,
      SUBURBAN_STOPS.predvorica,
    ],
  },
  {
    id: "macva-bogatic-badovinci",
    operator: "Mačva Express",
    lineCode: "L-BGB",
    name: "Šabac – Bogatić – Badovinci",
    category: "prigradska",
    color: "#d97706",
    keywords: ["Šabac", "Bogatić", "Badovinci", "Mačva", "Tabanović"],
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.bolnicaA,
      SUBURBAN_STOPS.tabanovic,
      SUBURBAN_STOPS.bogatic,
      SUBURBAN_STOPS.badovinci,
    ],
  },
];

export const ALL_SABAC_STOPS: BusStop[] = [
  { id: "osm-1667470524", name: "Železnička stanica Šabac (stop)", lat: 44.7589699, lng: 19.7017024, osmId: "node/1667470524" },
  { id: "osm-2864065804", name: "Stajalište #2864065804", lat: 44.7474464, lng: 19.7037258, osmId: "node/2864065804", needsName: true },
  { id: "osm-5059032813", name: "Stajalište #5059032813", lat: 44.7886242, lng: 19.7045813, osmId: "node/5059032813", shelter: true, needsName: true },
  { id: "osm-5059032814", name: "Stajalište #5059032814", lat: 44.787391, lng: 19.7143748, osmId: "node/5059032814", needsName: true },
  { id: "osm-5059032815", name: "Stajalište #5059032815", lat: 44.7812168, lng: 19.7124348, osmId: "node/5059032815", shelter: true, needsName: true },
  { id: "osm-5059032816", name: "Stajalište #5059032816", lat: 44.7810855, lng: 19.7124348, osmId: "node/5059032816", needsName: true },
  { id: "osm-10073978766", name: "Majur (železničko stajalište)", lat: 44.7718315, lng: 19.6556995, osmId: "node/10073978766" },
  SABAC_STOPS.majurCentarA,
  SABAC_STOPS.majurCentarB,
  SABAC_STOPS.zuckoA,
  { id: "osm-10218870962", name: "Žućko (suprotno)", lat: 44.7682951, lng: 19.6615535, osmId: "node/10218870962" },
  SABAC_STOPS.pocerskiPricinovic,
  { id: "osm-10981435176", name: "Stajalište #10981435176", lat: 44.7560794, lng: 19.6970762, osmId: "node/10981435176", needsName: true },
  { id: "osm-10981435177", name: "Stajalište #10981435177", lat: 44.7563769, lng: 19.6972361, osmId: "node/10981435177", needsName: true },
  { id: "osm-10981442825", name: "Stajalište #10981442825", lat: 44.7624941, lng: 19.6827373, osmId: "node/10981442825", needsName: true },
  { id: "osm-10981442826", name: "Stajalište #10981442826", lat: 44.7617726, lng: 19.6831765, osmId: "node/10981442826", shelter: true, needsName: true },
  { id: "osm-10981442827", name: "Stajalište #10981442827", lat: 44.7612962, lng: 19.6837262, osmId: "node/10981442827", needsName: true },
  { id: "osm-10981442835", name: "Stajalište #10981442835", lat: 44.7496296, lng: 19.6939592, osmId: "node/10981442835", needsName: true },
  { id: "osm-10981442836", name: "Stajalište #10981442836", lat: 44.749919, lng: 19.6945383, osmId: "node/10981442836", needsName: true },
  SABAC_STOPS.poljoprivrednaSkolaA,
  { id: "osm-11012992232", name: "Poljoprivredna škola (suprotno)", lat: 44.7642807, lng: 19.674187, osmId: "node/11012992232" },
  SABAC_STOPS.autobuskaStanicaA,
  SABAC_STOPS.autobuskaStanicaB,
  SABAC_STOPS.pijacaZivinarnikA,
  SABAC_STOPS.pijacaZivinarnikB,
  SABAC_STOPS.bolnicaA,
  SABAC_STOPS.bolnicaB,
  SABAC_STOPS.pravoslavnaCrkvaA,
  SABAC_STOPS.pravoslavnaCrkvaB,
  SABAC_STOPS.medicinskaSkolaA,
  SABAC_STOPS.medicinskaSkolaB,
  SABAC_STOPS.zeleznickaStanicaA,
  SABAC_STOPS.zeleznickaStanicaB,
  { id: "osm-11026629755", name: "Stajalište #11026629755", lat: 44.7682741, lng: 19.6890621, osmId: "node/11026629755", needsName: true },
  { id: "osm-11026629756", name: "Stajalište #11026629756", lat: 44.7684597, lng: 19.6890344, osmId: "node/11026629756", needsName: true },
  { id: "osm-11026629762", name: "Stajalište #11026629762", lat: 44.7720224, lng: 19.6869747, osmId: "node/11026629762", needsName: true },
  { id: "osm-11026629763", name: "Stajalište #11026629763", lat: 44.7722066, lng: 19.6867861, osmId: "node/11026629763", needsName: true },
  SABAC_STOPS.domA,
  { id: "osm-11077754342", name: "Dom (suprotno)", lat: 44.748876, lng: 19.6615312, osmId: "node/11077754342", shelter: true },
  { id: "osm-11728372066", name: "Stajalište #11728372066", lat: 44.7742969, lng: 19.6190152, osmId: "node/11728372066", needsName: true },
  { id: "osm-11728372067", name: "Stajalište #11728372067", lat: 44.774421, lng: 19.6191599, osmId: "node/11728372067", needsName: true },
  { id: "osm-11781456257", name: "Klenak (železničko stajalište)", lat: 44.7817661, lng: 19.7144832, osmId: "node/11781456257" },
  SABAC_STOPS.stop13853903755,
  { id: "osm-13853903756", name: "Stajalište #13853903756", lat: 44.7469637, lng: 19.674093, osmId: "node/13853903756", needsName: true },
  { id: "osm-13853903757", name: "Stajalište #13853903757", lat: 44.7638526, lng: 19.6948653, osmId: "node/13853903757", needsName: true },
  { id: "osm-13853903758", name: "Stajalište #13853903758", lat: 44.7642249, lng: 19.694746, osmId: "node/13853903758", needsName: true },
  { id: "osm-13853903759", name: "Stajalište #13853903759", lat: 44.7595142, lng: 19.6890047, osmId: "node/13853903759", needsName: true },
  { id: "osm-13853903760", name: "Stajalište #13853903760", lat: 44.7598113, lng: 19.6889122, osmId: "node/13853903760", needsName: true },
  SABAC_STOPS.stop13853903761,
  SABAC_STOPS.stop13853903762,
  SABAC_STOPS.stop13853903763,
  { id: "osm-13853903764", name: "Stajalište #13853903764", lat: 44.7488706, lng: 19.6690088, osmId: "node/13853903764", needsName: true },
  { id: "osm-13853903765", name: "Stajalište #13853903765", lat: 44.7408332, lng: 19.7071217, osmId: "node/13853903765", needsName: true },
  { id: "osm-13853903766", name: "Stajalište #13853903766", lat: 44.7409304, lng: 19.707005, osmId: "node/13853903766", needsName: true },
  { id: "osm-13853903767", name: "Stajalište #13853903767", lat: 44.7440691, lng: 19.7207849, osmId: "node/13853903767", needsName: true },
  { id: "osm-13853903768", name: "Stajalište #13853903768", lat: 44.7440815, lng: 19.7205649, osmId: "node/13853903768", needsName: true },
  { id: "osm-13853903769", name: "Stajalište #13853903769", lat: 44.7462399, lng: 19.7186673, osmId: "node/13853903769", needsName: true },
  { id: "osm-13853903770", name: "Stajalište #13853903770", lat: 44.7462751, lng: 19.7189569, osmId: "node/13853903770", needsName: true },
  { id: "osm-13853903771", name: "Stajalište #13853903771", lat: 44.7494011, lng: 19.7112, osmId: "node/13853903771", needsName: true },
  { id: "osm-13853903772", name: "Stajalište #13853903772", lat: 44.7497573, lng: 19.710744, osmId: "node/13853903772", needsName: true },
  { id: "osm-13853903773", name: "Stajalište #13853903773", lat: 44.7496321, lng: 19.7039708, osmId: "node/13853903773", needsName: true },
  { id: "osm-13853903774", name: "Stajalište #13853903774", lat: 44.7515755, lng: 19.7055325, osmId: "node/13853903774", needsName: true },
  { id: "osm-13853903775", name: "Stajalište #13853903775", lat: 44.7538584, lng: 19.6985775, osmId: "node/13853903775", needsName: true },
  { id: "osm-13853903776", name: "Stajalište #13853903776", lat: 44.7536574, lng: 19.6991448, osmId: "node/13853903776", needsName: true },
  { id: "osm-14065175545", name: "Stajalište #14065175545", lat: 44.7360663, lng: 19.6856882, osmId: "node/14065175545", needsName: true },
  { id: "osm-14080255939", name: "Stajalište #14080255939", lat: 44.7557526, lng: 19.6914187, osmId: "node/14080255939", needsName: true },
  { id: "osm-14484994013", name: "Šabac triangla (železničko stajalište)", lat: 44.765923, lng: 19.6906345, osmId: "node/14484994013" },
];

export function computeHeadingDegrees(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const dLng = toRad(lng2 - lng1);
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);

  const y = Math.sin(dLng) * Math.cos(rLat2);
  const x =
    Math.cos(rLat1) * Math.sin(rLat2) -
    Math.sin(rLat1) * Math.cos(rLat2) * Math.cos(dLng);

  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function isValidLiveBusPacket(packet: unknown): packet is LiveBusPacket {
  if (!packet || typeof packet !== "object") return false;
  const p = packet as Record<string, unknown>;
  if (typeof p.lat !== "number" || typeof p.lng !== "number") return false;
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
  return p.lat >= 44.65 && p.lat <= 44.85 && p.lng >= 19.55 && p.lng <= 19.85;
}

export function getBusOperatorColor(operator?: string): string {
  if (operator === "Mačva Express" || operator === "Macva Express") {
    return "#d97706";
  }
  return "#2563eb";
}

export function getBusRouteById(routeId?: string | null): BusRoute | undefined {
  if (!routeId) return undefined;
  return BUS_ROUTES.find((r) => r.id === routeId || r.lineCode === routeId);
}

export function getOrderedStopsForDirection(
  route: BusRoute,
  direction: BusDirection = "departure"
): BusStop[] {
  return direction === "return" ? [...route.stops].reverse() : route.stops;
}

export function getRoutePolylinePositions(
  route: BusRoute,
  direction: BusDirection = "departure"
): Array<[number, number]> {
  return getOrderedStopsForDirection(route, direction).map((s) => [s.lat, s.lng]);
}

export function findNearestUpcomingStop(
  route: BusRoute,
  lat: number,
  lng: number,
  direction: BusDirection = "departure"
): BusStop | undefined {
  const ordered = getOrderedStopsForDirection(route, direction);
  if (ordered.length === 0) return undefined;

  let best = ordered[0];
  let bestDist = Infinity;
  for (const stop of ordered) {
    const dLat = stop.lat - lat;
    const dLng = stop.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      best = stop;
    }
  }
  return best;
}

export function formatBusFreshness(timestamp?: number): string {
  if (!timestamp) return "";
  const sec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (sec < 10) return "uživo";
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  return `${min} min`;
}

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/ž/g, "z")
    .replace(/č/g, "c")
    .replace(/ć/g, "c")
    .replace(/š/g, "s")
    .trim();
}

export function matchesBusRouteSearch(route: BusRoute, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  const haystacks = [
    route.name,
    route.lineCode,
    route.operator,
    route.category,
    ...route.keywords,
  ];
  return haystacks.some((field) =>
    normalizeSearchText(field).includes(normalizedQuery)
  );
}
