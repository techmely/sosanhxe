export type PowertrainType = 'ice' | 'hev' | 'phev' | 'bev';

export interface FeeRule {
  amount: number;
  verified: boolean;
  source_url: string;
  effective_date: string;
}

export interface FeeData {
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
