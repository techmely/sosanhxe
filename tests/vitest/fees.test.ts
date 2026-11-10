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

describe('provinces & default fallbacks', () => {
  it('lists 34 post-2025-merger provinces/cities including the default sample ones', async () => {
    const { listProvinces } = await import('../../src/lib/fees');
    const list = listProvinces();
    expect(list).toHaveLength(34);
    expect(list.map((p) => p.id)).toEqual(expect.arrayContaining(['ha-noi', 'tp-ho-chi-minh', 'da-nang']));
    expect(new Set(list.map((p) => p.id)).size).toBe(34);
  });

  it('uses default rates for an unconfigured province (Hải Phòng, 7 seats)', () => {
    const result = calculateRollingPrice({
      listedPriceVnd: 1_000_000_000, province: 'hai-phong', powertrain: 'ice', seats: 7, calculationDate: '2026-11-09',
    });
    expect(result.registrationTaxVnd).toBe(100_000_000);
    expect(result.plateFeeVnd).toBe(1_000_000);
    expect(result.compulsoryInsuranceVnd).toBe(873_400);
  });

  it('includes optional body insurance and service fee only when requested', () => {
    const base = { listedPriceVnd: 500_000_000, province: 'tp-ho-chi-minh', powertrain: 'hev' as const, seats: 5, calculationDate: '2026-11-09' };
    const plain = calculateRollingPrice(base);
    const opt = calculateRollingPrice({ ...base, optionalBodyInsuranceRate: 0.01, optionalServiceFee: 2_000_000 });
    expect(opt.totalVnd - plain.totalVnd).toBe(5_000_000 + 2_000_000);
  });

  it('uses a custom taxable price for registration tax', () => {
    const r = calculateRollingPrice({ listedPriceVnd: 800_000_000, taxablePriceVnd: 600_000_000, province: 'ha-noi', powertrain: 'ice', seats: 5, calculationDate: '2026-11-09' });
    expect(r.registrationTaxVnd).toBe(72_000_000);
  });
});
