export type PowertrainType = 'ice' | 'hev' | 'phev' | 'bev';

export interface FeeRule {
  amount: number;
  verified: boolean;
  source_url: string;
  effective_date: string;
}

export interface Province {
  id: string;
  name: string;
  type: 'city' | 'province';
}

export interface FeeData {
  provinces: Province[];
  metadata: {
    verified: boolean;
    message: string;
    updated_at: string;
  };
  registration_tax: {
    by_province: Record<string, FeeRule>;
    bev_incentive: {
      rate: number;
      valid_from: string;
      valid_to: string;
      verified: boolean;
      source_url: string;
      effective_date: string;
    };
  };
  plate_fee: {
    by_province: Record<string, FeeRule>;
  };
  inspection_fee: FeeRule;
  road_maintenance_12_months: FeeRule;
  compulsory_liability_insurance: {
    seat_bands: Array<{
      max_seats: number;
      amount: number;
      verified: boolean;
      source_url: string;
      effective_date: string;
    }>;
  };
}

export interface RegistrationInput {
  listedPriceVnd: number;
  taxablePriceVnd?: number;
  province: string;
  powertrain: PowertrainType;
  seats: number;
  calculationDate: string;
  optionalBodyInsuranceRate?: number;
  optionalServiceFee?: number;
}

export interface RegistrationBreakdown {
  listedPriceVnd: number;
  taxablePriceVnd: number;
  registrationTaxVnd: number;
  plateFeeVnd: number;
  inspectionFeeVnd: number;
  roadMaintenanceVnd: number;
  compulsoryInsuranceVnd: number;
  bodyInsuranceVnd: number;
  serviceFeeVnd: number;
  totalVnd: number;
  feeDataVerified: boolean;
}

import type { z } from 'zod';
import type {
  BrandSchema, ModelSchema, ModelYearSchema, VariantSchema, SpecsSchema, ImageSchema, SegmentSchema, SalesMonthSchema, RecallSchema,
} from './schema';

export type Brand = z.infer<typeof BrandSchema>;
export type Model = z.infer<typeof ModelSchema>;
export type ModelYear = z.infer<typeof ModelYearSchema>;
export type Variant = z.infer<typeof VariantSchema>;
export type Specs = z.infer<typeof SpecsSchema>;
export type CarImage = z.infer<typeof ImageSchema>;
export type SegmentInfo = z.infer<typeof SegmentSchema>;
export type SalesMonth = z.infer<typeof SalesMonthSchema>;
export type Recall = z.infer<typeof RecallSchema>;

/** A variant flattened with the context needed by compare/filter/quiz code. */
export interface FlatVariant {
  variant: Variant;
  model: Model;
  brand: Brand;
  year: number;
}

export interface PricePoint {
  variant_id: string;
  date: string;
  price_listed_vnd: number | null;
  source_url: string;
}

import type { z } from 'zod';
import type {
  BrandSchema, ModelSchema, ModelYearSchema, VariantSchema, SpecsSchema, ImageSchema, SegmentSchema, SalesMonthSchema, RecallSchema,
} from './schema';

export type Brand = z.infer<typeof BrandSchema>;
export type Model = z.infer<typeof ModelSchema>;
export type ModelYear = z.infer<typeof ModelYearSchema>;
export type Variant = z.infer<typeof VariantSchema>;
export type Specs = z.infer<typeof SpecsSchema>;
export type CarImage = z.infer<typeof ImageSchema>;
export type SegmentInfo = z.infer<typeof SegmentSchema>;
export type SalesMonth = z.infer<typeof SalesMonthSchema>;
export type Recall = z.infer<typeof RecallSchema>;

/** A variant flattened with the context needed by compare/filter/quiz code. */
export interface FlatVariant {
  variant: Variant;
  model: Model;
  brand: Brand;
  year: number;
}

export interface PricePoint {
  variant_id: string;
  date: string;
  price_listed_vnd: number | null;
  source_url: string;
}
