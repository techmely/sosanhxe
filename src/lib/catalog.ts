import { getAllVariants, segmentIdOf } from './data';
import type { FlatVariant } from './types';

/** Plain, JSON-serialisable row passed to client islands. null always means "no data". */
export interface CatalogRow {
  id: string;
  modelId: string;
  model: string;
  brandId: string;
  brand: string;
  name: string;
  year: number;
  href: string;
  price: number | null;
  priceUpdatedAt: string | null;
  priceSource: string | null;
  segmentId: string;
  segmentLabel: string;
  body: string;
  origin: string | null;
  powertrain: string[];
  gearbox: string | null;
  drive: string | null;
  seats: number | null;
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
  wheelbaseMm: number | null;
  clearanceMm: number | null;
  curbKg: number | null;
  trunkL: number | null;
  hp: number | null;
  torque: number | null;
  fuelCombined: number | null;
  batteryKwh: number | null;
  rangeKm: number | null;
  airbags: number | null;
  adasCount: number | null;
  ncapStars: number | null;
  screenInch: number | null;
  warrantyYears: number | null;
}

export function toRow(f: FlatVariant, base = import.meta.env.BASE_URL): CatalogRow {
  const s = f.variant.specs ?? {};
  const d = s.dimensions ?? {};
  return {
    id: f.variant.id,
    modelId: f.model.id,
    model: f.model.name,
    brandId: f.brand.id,
    brand: f.brand.name,
    name: f.variant.name,
    year: f.year,
    href: `${base}${f.model.id}/`,
    price: f.variant.price_listed_vnd ?? null,
    priceUpdatedAt: f.variant.price_updated_at ?? null,
    priceSource: f.variant.price_source_url ?? null,
    segmentId: segmentIdOf(f.model),
    segmentLabel: f.model.segment_label,
    body: f.model.body_type,
    origin: f.model.origin ?? null,
    powertrain: f.model.powertrain_types,
    gearbox: s.transmission?.type ?? null,
    drive: s.drivetrain ?? null,
    seats: d.seats ?? null,
    lengthMm: d.length_mm ?? null,
    widthMm: d.width_mm ?? null,
    heightMm: d.height_mm ?? null,
    wheelbaseMm: d.wheelbase_mm ?? null,
    clearanceMm: d.ground_clearance_mm ?? null,
    curbKg: d.curb_weight_kg ?? null,
    trunkL: d.trunk_l ?? null,
    hp: s.engine?.power_hp ?? null,
    torque: s.engine?.torque_nm ?? null,
    fuelCombined: s.fuel_consumption_l100km?.combined ?? null,
    batteryKwh: s.electric?.battery_kwh ?? null,
    rangeKm: s.electric?.range_km ?? null,
    airbags: s.safety?.airbags ?? null,
    adasCount: s.safety?.adas ? s.safety.adas.length : null,
    ncapStars: s.safety?.ncap?.stars ?? null,
    screenInch: s.comfort?.screen_inch ?? null,
    warrantyYears: s.warranty?.years ?? null,
  };
}

export function getCatalogRows(): CatalogRow[] {
  return getAllVariants().map((f) => toRow(f));
}
