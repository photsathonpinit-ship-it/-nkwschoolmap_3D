export const DEFAULT_SCHOOL_TITLE = 'โรงเรียนอนุบาลหนองควาย';

export type LocationCategory = 'all' | 'academic' | 'activity' | 'facility';

export const BUILDING_MODEL_OPTIONS = [
  { value: 'default', label: 'โมเดลเดิม' },
  { value: 'classroom-1f', label: 'อาคารเรียน 1 ชั้น' },
  { value: 'classroom-2f', label: 'อาคารเรียน 2 ชั้น' },
  { value: 'classroom-3f', label: 'อาคารเรียน 3 ชั้น' },
  { value: 'auditorium', label: 'หอประชุม' },
  { value: 'dome', label: 'อาคารโดม' },
  { value: 'pool', label: 'สระว่ายน้ำ' },
  { value: 'pavilion', label: 'ศาลา' },
  { value: 'petanque', label: 'สนามเปตอง' },
  { value: 'pin', label: 'หมุด 3 มิติ' },
] as const;

export type BuildingModelType = (typeof BUILDING_MODEL_OPTIONS)[number]['value'];

type MapVector = [number, number, number];

export interface SchoolLocation {
  id: string;
  name: string;
  shortName: string;
  category: Exclude<LocationCategory, 'all'>;
  zoneLabel: string;
  description: string;
  position: MapVector;
  labelY: number;
  cameraPos: MapVector;
  lookAt: MapVector;
  accentColor: string;
  modelType?: BuildingModelType;
  rotationY?: number;
  isCustom?: boolean;
}

export const OVERVIEW_CAMERA: { position: MapVector; lookAt: MapVector } = {
  position: [78, 111, 120],
  lookAt: [0, 0, 3],
};

type LocationSeed = Omit<SchoolLocation, 'description' | 'cameraPos' | 'lookAt'>;

// Keep built-in IDs and positions aligned with the tagged objects in schoolScene.ts.
const seeds: LocationSeed[] = [
  {
    id: 'school-pin',
    name: DEFAULT_SCHOOL_TITLE,
    shortName: 'หมุดโรงเรียน',
    category: 'facility',
    zoneLabel: 'กลางโรงเรียน',
    position: [8.5, 0, -2],
    labelY: 10,
    accentColor: '#EF4444',
  },
  {
    id: 'north-buildings',
    name: 'อาคารเรียนอนุบาล',
    shortName: 'อาคารอนุบาล',
    category: 'academic',
    zoneLabel: 'ด้านเหนือ',
    position: [6.75, 0, -28.15],
    labelY: 7,
    accentColor: '#F27059',
  },
  {
    id: 'south-white-building',
    name: 'อาคารเรียน ป.1',
    shortName: 'อาคาร ป.1',
    category: 'academic',
    zoneLabel: 'ด้านใต้',
    position: [-5, 0, 34.5],
    labelY: 9,
    accentColor: '#DCE4EE',
  },
  {
    id: 'south-left-right',
    name: 'อาคารเรียน ป.2',
    shortName: 'อาคาร ป.2',
    category: 'academic',
    zoneLabel: 'ด้านใต้',
    position: [-23.5, 0, 35],
    labelY: 5.5,
    accentColor: '#E58A3C',
  },
  {
    id: 'west-browngray',
    name: 'อาคารเรียน ป.4',
    shortName: 'อาคาร ป.4',
    category: 'academic',
    zoneLabel: 'ด้านตะวันตก',
    position: [-35, 0, -10.5],
    labelY: 7,
    accentColor: '#E07B42',
  },
  {
    id: 'west-bluegray',
    name: 'อาคารเรียน ป.6',
    shortName: 'อาคาร ป.6',
    category: 'academic',
    zoneLabel: 'ด้านตะวันตก',
    position: [-46, 0, -6],
    labelY: 9,
    accentColor: '#4F78D8',
  },
  {
    id: 'music-building',
    name: 'อาคารดนตรี',
    shortName: 'อาคารดนตรี',
    category: 'academic',
    zoneLabel: 'ด้านตะวันตกเฉียงเหนือ',
    position: [-25.5, 0, -23.5],
    labelY: 5.5,
    accentColor: '#7C5338',
  },
  {
    id: 'main-field',
    name: 'สนามฟุตบอล',
    shortName: 'สนามฟุตบอล',
    category: 'activity',
    zoneLabel: 'ด้านตะวันออก',
    position: [26.5, 0.025, 2],
    labelY: 4,
    accentColor: '#22C55E',
  },
  {
    id: 'flag-plaza',
    name: 'ลานหน้าเสาธงและสนามเด็กเล่น',
    shortName: 'ลานหน้าเสาธง',
    category: 'activity',
    zoneLabel: 'ด้านเหนือ',
    position: [-2.5, 0.032, -14.5],
    labelY: 6,
    accentColor: '#F59E0B',
  },
  {
    id: 'sports-courts',
    name: 'สนามกีฬาอเนกประสงค์',
    shortName: 'สนามกีฬา',
    category: 'activity',
    zoneLabel: 'กลางโรงเรียน',
    position: [-14.2, 0.032, 13.6],
    labelY: 4.5,
    accentColor: '#64748B',
  },
  {
    id: 'dome-hall',
    name: 'อาคารโดม',
    shortName: 'อาคารโดม',
    category: 'activity',
    zoneLabel: 'กลางโรงเรียน',
    position: [-11, 0, 0],
    labelY: 8.5,
    accentColor: '#2563EB',
  },
  {
    id: 'southwest-hall',
    name: 'อาคารหอประชุม',
    shortName: 'หอประชุม',
    category: 'activity',
    zoneLabel: 'ด้านตะวันตกเฉียงใต้',
    position: [-43.5, 0, 15.5],
    labelY: 8.5,
    accentColor: '#E26B4A',
  },
  {
    id: 'south-blue-pavilion',
    name: 'สระว่ายน้ำ',
    shortName: 'สระว่ายน้ำ',
    category: 'activity',
    zoneLabel: 'ด้านใต้',
    position: [-2, 0, 22.5],
    labelY: 6,
    accentColor: '#38BDF8',
  },
  {
    id: 'petanque-court',
    name: 'สนามเปตอง',
    shortName: 'สนามเปตอง',
    category: 'activity',
    zoneLabel: 'ด้านใต้',
    position: [-14.6, 0, 23.4],
    labelY: 3.5,
    accentColor: '#D97706',
  },
  {
    id: 'ceremonial-pavilion',
    name: 'ปะรำพิธี',
    shortName: 'ปะรำพิธี',
    category: 'activity',
    zoneLabel: 'ริมสนามฟุตบอล',
    position: [8.4, 0, 4.2],
    labelY: 6,
    accentColor: '#DC2626',
  },
  {
    id: 'west-lightblue',
    name: 'อาคารสหกรณ์',
    shortName: 'สหกรณ์',
    category: 'facility',
    zoneLabel: 'ด้านตะวันตก',
    position: [-36.4, 0, 4],
    labelY: 7,
    accentColor: '#A24D30',
  },
  {
    id: 'northwest-cluster',
    name: 'เรือนพยาบาล',
    shortName: 'เรือนพยาบาล',
    category: 'facility',
    zoneLabel: 'ด้านตะวันตกเฉียงเหนือ',
    position: [-33, 0, -26.5],
    labelY: 5.5,
    accentColor: '#93D5F7',
  },
  {
    id: 'old-canteen',
    name: 'โรงอาหารเก่า',
    shortName: 'โรงอาหารเก่า',
    category: 'facility',
    zoneLabel: 'ด้านตะวันตกเฉียงใต้',
    position: [-47.5, 0, 29.5],
    labelY: 6,
    accentColor: '#34B896',
  },
  {
    id: 'new-canteen',
    name: 'โรงอาหารใหม่',
    shortName: 'โรงอาหารใหม่',
    category: 'facility',
    zoneLabel: 'ด้านใต้',
    position: [-37, 0, 33.5],
    labelY: 7,
    accentColor: '#2BB0A6',
  },
  {
    id: 'water-plant',
    name: 'โรงผลิตน้ำดื่ม',
    shortName: 'โรงน้ำดื่ม',
    category: 'facility',
    zoneLabel: 'ด้านตะวันออกเฉียงใต้',
    position: [24.5, 0, 37],
    labelY: 5.5,
    accentColor: '#0EA5E9',
  },
  {
    id: 'east-community',
    name: 'ชุมชนด้านตะวันออก',
    shortName: 'ชุมชน',
    category: 'facility',
    zoneLabel: 'ฝั่งตรงข้ามถนน',
    position: [56, 0, 3],
    labelY: 6,
    accentColor: '#8B5CF6',
  },
];

export const SCHOOL_LOCATIONS: readonly SchoolLocation[] = seeds.map((seed) => {
  const [x, , z] = seed.position;
  return {
    ...seed,
    description: '',
    cameraPos: [x + 23, 23, z + 27],
    lookAt: [x, 2, z],
  };
});

export function cloneDefaultLocations(): SchoolLocation[] {
  return SCHOOL_LOCATIONS.map((location) => ({
    ...location,
    position: [...location.position],
    cameraPos: [...location.cameraPos],
    lookAt: [...location.lookAt],
  }));
}

function isMapVector(value: unknown): value is MapVector {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

function isSchoolLocation(value: unknown): value is SchoolLocation {
  if (!value || typeof value !== 'object') return false;
  const location = value as Partial<SchoolLocation>;
  return (
    typeof location.id === 'string' && location.id.length > 0 &&
    typeof location.name === 'string' && typeof location.shortName === 'string' &&
    (location.category === 'academic' || location.category === 'activity' || location.category === 'facility') &&
    typeof location.zoneLabel === 'string' && typeof location.description === 'string' &&
    isMapVector(location.position) && isMapVector(location.cameraPos) && isMapVector(location.lookAt) &&
    typeof location.labelY === 'number' && Number.isFinite(location.labelY) &&
    typeof location.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(location.accentColor) &&
    (location.modelType === undefined || BUILDING_MODEL_OPTIONS.some(({ value }) => value === location.modelType)) &&
    (location.rotationY === undefined || Number.isFinite(location.rotationY)) &&
    (location.isCustom === undefined || typeof location.isCustom === 'boolean')
  );
}

export function sanitizeSchoolDataPayload(data: { schoolTitle?: unknown; locations?: unknown }): {
  schoolTitle: string;
  locations: SchoolLocation[];
} {
  const schoolTitle = typeof data.schoolTitle === 'string' ? data.schoolTitle.trim() : '';
  const locations = Array.isArray(data.locations) ? data.locations.filter(isSchoolLocation) : [];
  return {
    schoolTitle: schoolTitle || DEFAULT_SCHOOL_TITLE,
    locations: locations.length ? locations : cloneDefaultLocations(),
  };
}
