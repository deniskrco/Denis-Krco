export type BusOperator = "Duga" | "Mačva Express";

export type BusDirection = "departure" | "return";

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
  stops: BusStop[];
}

export interface LiveBusPacket {
  busId?: string;
  routeId?: string;
  lineCode?: string;
  operator?: BusOperator | string;
  lat: number;
  lng: number;
  heading?: number;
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

export const BUS_ROUTES: BusRoute[] = [
  {
    id: "duga-centar-letnjikovac",
    operator: "Duga",
    lineCode: "L-LET",
    name: "Centar – Letnjikovac",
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
    id: "duga-majur",
    operator: "Duga",
    lineCode: "L-MAJ",
    name: "Šabac – Majur",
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
    id: "macva-jevremovac",
    operator: "Mačva Express",
    lineCode: "L-JEV",
    name: "Šabac – Jevremovac",
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.medicinskaSkolaA,
    ],
  },
  {
    id: "macva-pocerski-pricinovic",
    operator: "Mačva Express",
    lineCode: "L-PPR",
    name: "Šabac – Pocerski Pričinović",
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.pocerskiPricinovic,
    ],
  },
  {
    id: "duga-duvaniste",
    operator: "Duga",
    lineCode: "L-DUV",
    name: "Šabac – Duvanište",
    stops: [
      SABAC_STOPS.autobuskaStanicaA,
      SABAC_STOPS.pijacaZivinarnikA,
      SABAC_STOPS.bolnicaA,
      SABAC_STOPS.pravoslavnaCrkvaA,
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
  { id: "osm-10981442836", name: "Stajalište #10981442836", lat: 44.7
