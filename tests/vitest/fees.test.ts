import { describe, expect, it } from 'vitest';
import { calculateRollingPrice } from '../../src/lib/fees';

describe('calculateRollingPrice', () => {
  it('calculates Hanoi ICE vehicle breakdown', () => {
    const result = calculateRollingPrice({
      listedPriceVnd: 700_000_000,
      province: 'ha-noi',
      powertrain: 'ice',
      seats: 5,
      calculationDate: '2026-11-09',
    });

    expect(result.registrationTaxVnd).toBe(84_000_000);
    expect(result.plateFeeVnd).toBe(20_000_000);
    expect(result.totalVnd).toBe(806_380_700);
  });

  it('calculates Ho Chi Minh City ICE vehicle breakdown', () => {
    const result = calculateRollingPrice({
      listedPriceVnd: 700_000_000,
      province: 'tp-ho-chi-minh',
      powertrain: 'ice',
      seats: 5,
      calculationDate: '2026-11-09',
    });

    expect(result.registrationTaxVnd).toBe(70_000_000);
    expect(result.totalVnd).toBe(792_380_700);
  });


  it('uses default province fee for other provinces', () => {
    const result = calculateRollingPrice({
      listedPriceVnd: 700_000_000,
      province: 'da-nang',
      powertrain: 'ice',
      seats: 5,
      calculationDate: '2026-11-09',
    });

    expect(result.registrationTaxVnd).toBe(70_000_000);
    expect(result.plateFeeVnd).toBe(1_000_000);
    expect(result.totalVnd).toBe(773_380_700);
  });

  it('applies BEV tax incentive during configured period', () => {
    const result = calculateRollingPrice({
      listedPriceVnd: 700_000_000,
      province: 'ha-noi',
      powertrain: 'bev',
      seats: 5,
      calculationDate: '2026-11-09',
    });

    expect(result.registrationTaxVnd).toBe(0);
    expect(result.totalVnd).toBe(722_380_700);
  });
});
