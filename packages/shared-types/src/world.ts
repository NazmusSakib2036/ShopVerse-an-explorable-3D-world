import type { SeasonalTheme, WeatherMode } from './enums';

export interface CameraControlPoint {
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
  t: number;
}

export interface CameraPathDto {
  id: string;
  slug: string;
  name: string;
  purpose: string;
  controlPoints: CameraControlPoint[];
  durationSec: number;
}

export interface WorldSettingsDto {
  seasonalTheme: SeasonalTheme;
  weatherMode: WeatherMode;
  timeOfDayHour: number | null;
  autoDayNight: boolean;
}

export interface DistrictSummary {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string | null;
  descriptionBn: string | null;
  accentColor: string;
  sortOrder: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
  boundsRadius: number;
  shopCount?: number;
}

export interface ShopSummary {
  id: string;
  slug: string;
  districtId: string;
  districtSlug?: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string | null;
  descriptionBn: string | null;
  doorX: number;
  doorY: number;
  doorZ: number;
  ratingAvg: number;
  reviewCount: number;
  templateSlug?: string;
  themeConfig?: {
    primary?: string;
    roof?: string;
    trim?: string;
    interior?: string;
    shelfCount?: number;
  };
  productCount?: number;
}

export interface WorldObjectDto {
  id: string;
  districtId: string;
  shopId: string | null;
  type: string;
  label: string;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  properties: Record<string, unknown> | null;
}

export interface ShopProductPreview {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  descriptionEn: string;
  descriptionBn: string;
  basePrice: number;
  comparePrice: number | null;
  ratingAvg: number;
  reviewCount: number;
  arEnabled: boolean;
  variants: {
    id: string;
    sku: string;
    title: string;
    attributes: Record<string, unknown>;
    price: number;
    stockAvailable: number;
  }[];
}

export interface WorldBootstrapDto {
  settings: WorldSettingsDto;
  districts: DistrictSummary[];
  cameraPaths: CameraPathDto[];
  featuredShops: ShopSummary[];
  offers: {
    id: string;
    titleEn: string;
    titleBn: string;
    districtSlug: string | null;
    linkUrl: string | null;
  }[];
}

export interface MapPinResult {
  kind: 'district' | 'shop';
  id: string;
  slug: string;
  districtSlug: string;
  labelEn: string;
  labelBn: string;
  accentColor: string;
  x: number;
  y: number;
  z: number;
  href: string;
}
