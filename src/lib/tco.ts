import type { CatalogRow } from './catalog';
import type { Assumptions } from './assumptions';
import { calculateRollingPrice } from './fees';
import type { PowertrainType } from './types';

export function primaryPowertrain(row: Pick<CatalogRow, 'powertrain'>): PowertrainType {
  const p = row.powertrain;
  if (p.length === 1) return p[0] as PowertrainType;
  // a model sold in several variants: assume the combustion-based one unless the model is electric only
  return (p.find((x) => x !== 'bev') ?? 'bev') as PowertrainType;
}

/** Energy cost per km in VND, or null when the needed spec is missing (never guessed). */
export function energyCostPerKm(row: CatalogRow, a: Pick<Assumptions, 'petrol_vnd_per_l' | 'electricity_vnd_per_kwh'>): number | null {
  if (primaryPowertrain(row) === 'bev') {
    if (!row.batteryKwh || !row.rangeKm) return null;
    return ((row.batteryKwh / row.rangeKm) * a.electricity_vnd_per_kwh);
  }
  if (row.fuelCombined === null) return null;
  return (row.fuelCombined / 100) * a.petrol_vnd_per_l;
}

export function monthlyEnergyCost(row: CatalogRow, a: Assumptions, kmPerMonth = a.km_per_month): number | null {
  const perKm = energyCostPerKm(row, a);
  return perKm === null ? null : Math.round(perKm * kmPerMonth);
}

export interface TcoResult {
  rollingVnd: number;
  energyVnd: number | null;
  maintenanceVnd: number;
  bodyInsuranceVnd: number;
  compulsoryInsuranceVnd: number;
  roadMaintenanceVnd: number;
  residualVnd: number;
  totalVnd: number | null; // null when energy cost cannot be computed
}

export function calculateTco(row: CatalogRow, a: Assumptions, opts: { province: string; years?: number; kmPerMonth?: number; date: string }): TcoResult | null {
  if (row.price === null) return null;
  const years = opts.years ?? 5;
  const km = opts.kmPerMonth ?? a.km_per_month;
  const pt = primaryPowertrain(row);
  const roll = calculateRollingPrice({ listedPriceVnd: row.price, province: opts.province, powertrain: pt, seats: row.seats ?? 5, calculationDate: opts.date });
  const monthly = monthlyEnergyCost(row, a, km);
  const dep = a.depreciation_per_year_by_brand[row.brandId] ?? a.depreciation_per_year_default;
  const residual = Math.round(row.price * Math.pow(1 - dep, years));
  const energy = monthly === null ? null : monthly * 12 * years;
  const maintenance = (a.maintenance_vnd_per_year[pt] ?? 0) * years;
  const body = Math.round(row.price * a.body_insurance_rate * years);
  const compulsory = roll.compulsoryInsuranceVnd * years;
  const road = roll.roadMaintenanceVnd * years;
  const total = energy === null ? null : roll.totalVnd + energy + maintenance + body + (compulsory - roll.compulsoryInsuranceVnd) + (road - roll.roadMaintenanceVnd) - residual;
  return { rollingVnd: roll.totalVnd, energyVnd: energy, maintenanceVnd: maintenance, bodyInsuranceVnd: body, compulsoryInsuranceVnd: compulsory, roadMaintenanceVnd: road, residualVnd: residual, totalVnd: total };
}

/** Distance (km) after which the pricier-but-cheaper-to-run car B beats A. null if it never does or data is missing. */
export function breakEvenKm(priceA: number | null, perKmA: number | null, priceB: number | null, perKmB: number | null): number | null {
  if (priceA === null || priceB === null || perKmA === null || perKmB === null) return null;
  const extra = priceB - priceA;
  const saving = perKmA - perKmB;
  if (extra <= 0) return 0; // B is not more expensive up front
  if (saving <= 0) return null;
  return Math.round(extra / saving);
}
