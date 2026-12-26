export type MapTheme = 'noir' | 'night' | 'day';
export type PortalTab = 'map' | 'vehicles' | 'codes' | 'modpack';
export type Lang = 'ru' | 'en';

export interface MapCategory {
  id: number;
  en: string;
  ru: string;
  color: string;
  rect: [number, number, number, number];
}

export interface MapGroup {
  id: number;
  en: string;
  ru: string;
  color: string;
  categories: MapCategory[];
}

export interface MapRegion {
  en: string;
  ru: string;
  lat: number;
  lng: number;
  tier: 1 | 2;
}

// Compact tuple from map-data.json:
// [id, catId, lat, lng, titleEn, titleRu, descEn, descRu, imgSlug]
export type RawMarkerTuple = [
  number,
  number,
  number,
  number,
  string,
  string,
  string,
  string,
  string
];

export interface MapDataPayload {
  version: number;
  atlas: {
    url: string;
    w: number;
    h: number;
  };
  groups: MapGroup[];
  regions: MapRegion[];
  markers: RawMarkerTuple[];
}

export interface VehicleEntry {
  id: string;
  pin?: string;
  mapMarkerId?: number;
  name: string;
  nameRu: string;
  slug: string;
  img: string;
  section: 'exclusive' | 'yellow' | 'red' | 'moto' | 'standout';
  kind: 'car' | 'moto' | 'boat' | 'air' | 'cycle' | 'police';
  collectionEn: string;
  collectionRu: string;
  vclass: string;
  proto: string;
  protoRu: string;
  speed: number;
  accel: number;
  hand: number;
  offroad: number;
  tracker: 'none' | 'yellow' | 'red';
  trackerEn: string;
  trackerRu: string;
  reg: string;
  sell: string;
  whereEn?: string;
  whereRu?: string;
  descEn: string;
  descRu: string;
  code?: string;
  missable?: boolean;
  lat: number;
  lng: number;
  wx: number;
  wy: number;
  districtRu?: string;
  curated: boolean;
}

export interface GarageCodeEntry {
  code: string;
  titleRu: string;
  titleEn: string;
  whereRu: string;
  whereEn: string;
  tracker: 'none' | 'yellow' | 'red';
  pin: string;
  lat: number;
  lng: number;
}

export interface VehiclesCatalogPayload {
  curated: VehicleEntry[];
  standouts: VehicleEntry[];
  codes: GarageCodeEntry[];
}

export interface ActiveSelection {
  kind: 'marker' | 'curated' | 'code';
  storeId: string;
  titleEn: string;
  titleRu: string;
  subtitleEn: string;
  subtitleRu: string;
  descEn: string;
  descRu: string;
  whereEn?: string;
  whereRu?: string;
  lat: number;
  lng: number;
  color: string;
  img?: string;
  code?: string;
  pinLabel?: string;
  missable?: boolean;
  vehicle?: VehicleEntry;
}
