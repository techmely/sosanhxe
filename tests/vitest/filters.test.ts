import { describe, expect, it } from 'vitest';
import { applyFilters, EMPTY_FILTERS, filtersFromQuery, filtersToQuery, type IndexRow } from '../../src/lib/filters';

const r = (o: Partial<IndexRow>): IndexRow => ({
  id: 'x', model_id: 'm', model: 'Vios', variant: 'G', year: 2025, brand: 'toyota', body: 'sedan', segment: 'B', segment_label: 'Sedan hạng B',
  price: 545_000_000, origin: 'CKD', powertrain: ['ice'], seats: 5, gearbox: 'CVT', drive: null, hp: null, clearance: null, airbags: null,
  adas: null, ncap: null, ...o,
});

describe('filters', () => {
  it('round-trips through the URL', () => {
    const f = { ...EMPTY_FILTERS, brands: ['toyota', 'kia'], priceMax: 800_000_000, adas: true, seats: 7, q: 'vios' };
    expect(filtersFromQuery(filtersToQuery(f))).toEqual(f);
    expect(filtersToQuery(EMPTY_FILTERS)).toBe('');
  });

  it('filters by price range and excludes rows with unknown price', () => {
    const rows = [r({ id: 'a', price: 500 }), r({ id: 'b', price: 900 }), r({ id: 'c', price: null })];
    expect(applyFilters(rows, { ...EMPTY_FILTERS, priceMax: 600 }).map((x) => x.id)).toEqual(['a']);
    expect(applyFilters(rows, EMPTY_FILTERS)).toHaveLength(3);
  });

  it('does not guess missing spec values', () => {
    const rows = [r({ id: 'a', hp: 150 }), r({ id: 'b', hp: null })];
    expect(applyFilters(rows, { ...EMPTY_FILTERS, hpMin: 100 }).map((x) => x.id)).toEqual(['a']);
    expect(applyFilters(rows, { ...EMPTY_FILTERS, adas: true })).toHaveLength(0);
  });

  it('matches segment, powertrain and text query', () => {
    const rows = [r({ id: 'a' }), r({ id: 'b', body: 'suv', segment: 'C', powertrain: ['hev'], model: 'Corolla Cross' })];
    expect(applyFilters(rows, { ...EMPTY_FILTERS, segments: ['suv-hang-c'] }).map((x) => x.id)).toEqual(['b']);
    expect(applyFilters(rows, { ...EMPTY_FILTERS, powertrains: ['hev'] }).map((x) => x.id)).toEqual(['b']);
    expect(applyFilters(rows, { ...EMPTY_FILTERS, q: 'corolla' }).map((x) => x.id)).toEqual(['b']);
  });
});
