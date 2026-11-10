import { describe, expect, it } from 'vitest';
import { buildLoanSchedule } from '../../src/lib/finance';
import { breakEvenKm, calculateTco, energyCostPerKm, monthlyEnergyCost } from '../../src/lib/tco';
import { DEFAULT_ASSUMPTIONS } from '../../src/lib/assumptions';
import type { CatalogRow } from '../../src/lib/catalog';

const base = {
  id: 'a', modelId: 'm', model: 'M', brandId: 'b', brand: 'B', name: 'n', year: 2025, href: '/', price: 800_000_000, priceUpdatedAt: null,
  priceSource: null, segmentId: 's', segmentLabel: 'S', body: 'suv', origin: null, powertrain: ['ice'], gearbox: null, drive: null, seats: 5,
  lengthMm: null, widthMm: null, heightMm: null, wheelbaseMm: null, clearanceMm: null, curbKg: null, trunkL: null, hp: null, torque: null,
  fuelCombined: 7, batteryKwh: null, rangeKm: null, airbags: null, adasCount: null, ncapStars: null, screenInch: null, warrantyYears: null,
} as CatalogRow;
const A = { ...DEFAULT_ASSUMPTIONS, petrol_vnd_per_l: 20_000, electricity_vnd_per_kwh: 3_000, km_per_month: 1000 };

describe('loan schedule', () => {
  it('declines the balance to zero and sums consistently', () => {
    const r = buildLoanSchedule({ price: 1_000_000_000, downPaymentPct: 0.2, annualRate: 0.12, months: 10 });
    expect(r.loanAmount).toBe(800_000_000);
    expect(r.rows).toHaveLength(10);
    expect(r.rows.at(-1)!.balance).toBe(0);
    expect(r.rows[0].interest).toBe(8_000_000); // 800m * 1%
    expect(r.rows[0].payment).toBeGreaterThan(r.rows[9].payment);
    expect(r.rows.reduce((s, x) => s + x.principal, 0)).toBeCloseTo(800_000_000, -1);
  });
  it('zero rate means no interest', () => {
    const r = buildLoanSchedule({ price: 600_000_000, downPaymentPct: 0.5, annualRate: 0, months: 12 });
    expect(r.totalInterest).toBe(0);
    expect(r.totalPaid).toBe(600_000_000);
  });
});

describe('energy and TCO', () => {
  it('computes petrol and EV running costs, null when specs missing', () => {
    expect(energyCostPerKm(base, A)).toBeCloseTo(1400);
    expect(monthlyEnergyCost(base, A)).toBe(1_400_000);
    const ev = { ...base, powertrain: ['bev'], fuelCombined: null, batteryKwh: 60, rangeKm: 400 };
    expect(energyCostPerKm(ev, A)).toBeCloseTo(450);
    expect(energyCostPerKm({ ...ev, rangeKm: null }, A)).toBeNull();
    expect(energyCostPerKm({ ...base, fuelCombined: null }, A)).toBeNull();
  });

  it('computes a 5-year TCO and leaves it null without energy data', () => {
    const t = calculateTco(base, A, { province: 'ha-noi', date: '2026-11-09' })!;
    expect(t.energyVnd).toBe(1_400_000 * 12 * 5);
    expect(t.residualVnd).toBe(Math.round(800_000_000 * 0.9 ** 5));
    expect(t.totalVnd).toBe(t.rollingVnd + t.energyVnd! + t.maintenanceVnd + t.bodyInsuranceVnd + (t.compulsoryInsuranceVnd - 480_700) + (t.roadMaintenanceVnd - 1_560_000) - t.residualVnd);
    expect(calculateTco({ ...base, fuelCombined: null }, A, { province: 'ha-noi', date: '2026-11-09' })!.totalVnd).toBeNull();
    expect(calculateTco({ ...base, price: null }, A, { province: 'ha-noi', date: '2026-11-09' })).toBeNull();
  });

  it('break-even distance', () => {
    expect(breakEvenKm(800_000_000, 1400, 900_000_000, 700)).toBe(142_857);
    expect(breakEvenKm(800, 700, 900, 1400)).toBeNull();
    expect(breakEvenKm(900, 1400, 800, 700)).toBe(0);
    expect(breakEvenKm(null, 1, 2, 1)).toBeNull();
  });
});
