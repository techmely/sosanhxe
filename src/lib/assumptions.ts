import raw from '../../data/config/assumptions.json';

export interface Assumptions {
  metadata: { verified: boolean; message: string; updated_at: string };
  petrol_vnd_per_l: number;
  electricity_vnd_per_kwh: number;
  km_per_month: number;
  maintenance_vnd_per_year: Record<string, number>;
  body_insurance_rate: number;
  depreciation_per_year_default: number;
  depreciation_per_year_by_brand: Record<string, number>;
  loan: { down_payment_pct: number; annual_rate: number; years: number };
}

export const DEFAULT_ASSUMPTIONS = raw as Assumptions;
