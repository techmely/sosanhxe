import { describe, expect, it } from 'vitest';
import { buildRankings, safetyBySegment } from '../../src/lib/rankings';
import type { CatalogRow } from '../../src/lib/catalog';

const row = (o: Partial<CatalogRow>): CatalogRow => ({
  id: 'a', modelId: 'm', model: 'M', brandId: 'b', brand: 'B', name: 'n', year: 2025, href: '/', price: null, priceUpdatedAt: null, priceSource: null,
  segmentId: 'suv-hang-b', segmentLabel: 'SUV hạng B', body: 'suv', origin: null, powertrain: ['ice'], gearbox: null, drive: null, seats: null, lengthMm: null,
  widthMm: null, heightMm: null, wheelbaseMm: null, clearanceMm: null, curbKg: null, trunkL: null, hp: null, torque: null, fuelCombined: null, batteryKwh: null,
  rangeKm: null, airbags: null, adasCount: null, ncapStars: null, screenInch: null, warrantyYears: null, ...o,
});

describe('derived rankings', () => {
  it('excludes rows with missing inputs and applies price caps', () => {
    const rows = [
      row({ id: 'a', price: 600_000_000, hp: 120, clearanceMm: 190, adasCount: 3 }),
      row({ id: 'b', price: 900_000_000, hp: 300, clearanceMm: 210, adasCount: 8 }),
      row({ id: 'c', price: 500_000_000, hp: null, clearanceMm: null, adasCount: null }),
      row({ id: 'd', price: 1_100_000_000, hp: 200, clearanceMm: 220, adasCount: 9 }),
    ];
    const [perHp, high, adas] = buildRankings(rows);
    expect(perHp.rows.map((r) => r.row.id)).toEqual(['b', 'a', 'd']); // 3m/hp, 5m/hp, 5.5m/hp
    expect(high.rows.map((r) => r.row.id)).toEqual(['a']);
    expect(adas.rows.map((r) => r.row.id)).toEqual(['b', 'a']);
  });
  it('safety leaderboard only lists cars with NCAP data', () => {
    const s = safetyBySegment([row({ id: 'a', ncapStars: 5, airbags: 6 }), row({ id: 'b', ncapStars: 4 }), row({ id: 'c' })]);
    expect(s).toHaveLength(1);
    expect(s[0].rows.map((r) => r.id)).toEqual(['a', 'b']);
  });
});
