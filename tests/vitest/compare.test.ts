import { describe, expect, it } from 'vitest';
import { bestIndices, buildShareQuery, isDifferent, parseShareParam, suggestRivals } from '../../src/lib/compare';
import type { CatalogRow } from '../../src/lib/catalog';

const row = (o: Partial<CatalogRow>): CatalogRow => ({
  id: 'a', modelId: 'm', model: 'M', brandId: 'b', brand: 'B', name: 'n', year: 2025, href: '/', price: null, priceUpdatedAt: null,
  priceSource: null, segmentId: 'suv-hang-b', segmentLabel: 'SUV hạng B', body: 'suv', origin: null, powertrain: ['ice'], gearbox: null,
  drive: null, seats: null, lengthMm: null, widthMm: null, heightMm: null, wheelbaseMm: null, clearanceMm: null, curbKg: null, trunkL: null,
  hp: null, torque: null, fuelCombined: null, batteryKwh: null, rangeKm: null, airbags: null, adasCount: null, ncapStars: null,
  screenInch: null, warrantyYears: null, ...o,
});

describe('compare helpers', () => {
  it('highlights the best value respecting direction', () => {
    expect(bestIndices([100, 150, 120], 'higher')).toEqual([1]);
    expect(bestIndices([700, 500, 900], 'lower')).toEqual([1]);
    expect(bestIndices([5, 5], 'higher')).toEqual([]);
    expect(bestIndices([null, 3], 'higher')).toEqual([]);
    expect(bestIndices([1, 2], null)).toEqual([]);
    expect(bestIndices([10, 10, 5], 'higher')).toEqual([0, 1]);
  });

  it('detects differences, treating partially missing data as different', () => {
    expect(isDifferent([1, 1, 1])).toBe(false);
    expect(isDifferent([1, 2])).toBe(true);
    expect(isDifferent([null, null])).toBe(false);
    expect(isDifferent([1, null])).toBe(true);
  });

  it('round-trips the share URL, capped at 4 unique valid ids', () => {
    const valid = new Set(['a', 'b', 'c', 'd', 'e']);
    expect(parseShareParam('a,b,zzz,a,c,d,e', valid)).toEqual(['a', 'b', 'c', 'd']);
    expect(buildShareQuery(['a', 'b'])).toBe('?v=a,b');
    expect(parseShareParam(buildShareQuery(['c', 'a']).slice(3), valid)).toEqual(['c', 'a']);
    expect(buildShareQuery([])).toBe('');
  });

  it('suggests same-segment rivals closest in price, one per model', () => {
    const a = row({ id: 'a', modelId: 'ma', price: 700 });
    const rows = [a, row({ id: 'b', modelId: 'mb', price: 720 }), row({ id: 'c', modelId: 'mc', price: 900 }),
      row({ id: 'd', modelId: 'md', segmentId: 'sedan-hang-b', price: 701 }), row({ id: 'e', modelId: 'mb', price: 750 })];
    expect(suggestRivals(rows, [a], 3).map((r) => r.id)).toEqual(['b', 'c']);
  });
});
