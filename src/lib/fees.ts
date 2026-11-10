import feeData from '../../data/fees/vn-registration.json';
import type { FeeData, Province, RegistrationBreakdown, RegistrationInput } from './types';

const FEES = feeData as FeeData;

function isDateInRange(date: Date, from: Date, to: Date): boolean {
  return date >= from && date <= to;
}

function getRegistrationTaxRate(province: string, powertrain: RegistrationInput['powertrain'], calculationDate: string): number {
  const provinceRate = FEES.registration_tax.by_province[province]?.amount ?? 0.1;

  if (powertrain === 'bev') {
    const date = new Date(calculationDate);
    const from = new Date(FEES.registration_tax.bev_incentive.valid_from);
    const to = new Date(FEES.registration_tax.bev_incentive.valid_to);
    if (isDateInRange(date, from, to)) {
      return FEES.registration_tax.bev_incentive.rate;
    }
  }

  return provinceRate;
}

function getPlateFee(province: string): number {
  return FEES.plate_fee.by_province[province]?.amount ?? FEES.plate_fee.by_province['default']?.amount ?? 0;
}

function getCompulsoryInsurance(seats: number): number {
  const band = FEES.compulsory_liability_insurance.seat_bands.find((entry) => seats <= entry.max_seats);
  return band?.amount ?? FEES.compulsory_liability_insurance.seat_bands.at(-1)?.amount ?? 0;
}

export function calculateRollingPrice(input: RegistrationInput): RegistrationBreakdown {
  const taxablePriceVnd = input.taxablePriceVnd ?? input.listedPriceVnd;
  const registrationTaxRate = getRegistrationTaxRate(input.province, input.powertrain, input.calculationDate);
  const registrationTaxVnd = taxablePriceVnd * registrationTaxRate;
  const plateFeeVnd = getPlateFee(input.province);
  const inspectionFeeVnd = FEES.inspection_fee.amount;
  const roadMaintenanceVnd = FEES.road_maintenance_12_months.amount;
  const compulsoryInsuranceVnd = getCompulsoryInsurance(input.seats);
  const bodyInsuranceVnd = input.optionalBodyInsuranceRate ? input.listedPriceVnd * input.optionalBodyInsuranceRate : 0;
  const serviceFeeVnd = input.optionalServiceFee ?? 0;

  const totalVnd =
    input.listedPriceVnd +
    registrationTaxVnd +
    plateFeeVnd +
    inspectionFeeVnd +
    roadMaintenanceVnd +
    compulsoryInsuranceVnd +
    bodyInsuranceVnd +
    serviceFeeVnd;

  return {
    listedPriceVnd: input.listedPriceVnd,
    taxablePriceVnd,
    registrationTaxVnd,
    plateFeeVnd,
    inspectionFeeVnd,
    roadMaintenanceVnd,
    compulsoryInsuranceVnd,
    bodyInsuranceVnd,
    serviceFeeVnd,
    totalVnd,
    feeDataVerified: FEES.metadata.verified,
  };
}

export function getFeeWarningMessage(): string | null {
  if (!FEES.metadata.verified) {
    return FEES.metadata.message;
  }
  return null;
}

export function listSupportedProvinces(): string[] {
  return Object.keys(FEES.registration_tax.by_province).sort();
}

export function listProvinces(): Province[] {
  return FEES.provinces;
}

export function getProvinceName(id: string): string {
  return FEES.provinces.find((p) => p.id === id)?.name ?? id;
}

export function getRegistrationTaxRateFor(province: string, powertrain: RegistrationInput['powertrain'], calculationDate: string): number {
  return getRegistrationTaxRate(province, powertrain, calculationDate);
}
