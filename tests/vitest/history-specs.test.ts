import { describe, expect, it } from 'vitest';
import { monthOverMonth, toSeries } from '../../src/lib/history';
import { differingKeys, fieldValue, SPEC_GROUPS } from '../../src/lib/specs';
import { diffYears } from '../../src/lib/yeardiff';
import { reportUrl } from '../../src/lib/report';
import type { ModelYear } from '../../src/lib/types';

const pt = (date: string, price: number | null) => ({ variant_id: 'v', date, price_listed_vnd: price, source_url: 'u' });
const year = (y: number, variants: Array<[string, number | null, object?]>): ModelYear => ({
  year: y, generation: null, facelift: false, launch_date_vn: null, images: [],
  variants: variants.map(([name, price, specs]) => ({ id: name + y, name, year: y, price_listed_vnd: price, price_updated_at: null, price_source_url: null, promotion_note: null, needs_review: false, specs: (specs ?? {}) as never, sources: [] })),
});

describe('price history', () => {
  it('month over month compares against the last point before the current month', () => {
    const h = [pt('2026-08-10', 800), pt('2026-10-05', 850), pt('2026-11-02', 870)];
    const c = monthOverMonth(900, '2026-11-20', h)!;
    expect(c.previous).toBe(850);
    expect(c.delta).toBe(50);
    expect(c.pct).toBeCloseTo(50 / 850);
    expect(monthOverMonth(900, '2026-11-20', [])).toBeNull();
    expect(monthOverMonth(null, '2026-11-20', h)).toBeNull();
  });
  it('series appends the current price once', () => {
    expect(toSeries([pt('2026-01-01', 1)], 2, '2026-02-01')).toEqual([{ date: '2026-01-01', price: 1 }, { date: '2026-02-01', price: 2 }]);
    expect(toSeries([pt('2026-02-01', 2)], 2, '2026-02-01')).toHaveLength(1);
  });
});

describe('specs & year diff', () => {
  it('formats values and never invents missing ones', () => {
    const fd = SPEC_GROUPS[0].fields[0];
    expect(fieldValue(fd, { dimensions: { length_mm: 4460 } } as never)).toContain('4.460');
    expect(fieldValue(fd, {} as never)).toBeNull();
  });
  it('finds differing fields between variants', () => {
    const keys = differingKeys([{ dimensions: { seats: 5 } }, { dimensions: { seats: 7 } }] as never);
    expect(keys.has('seats')).toBe(true);
    expect(keys.has('length')).toBe(false);
  });
  it('describes price change, added and removed variants', () => {
    const lines = diffYears(year(2024, [['1.8V', 800_000_000], ['1.5G', 700_000_000]]), year(2025, [['1.8V', 820_000_000], ['1.8HEV', 900_000_000]]));
    expect(lines.some((l) => l.includes('1.8V: giá tăng'))).toBe(true);
    expect(lines).toContain('Thêm phiên bản 1.8HEV');
    expect(lines).toContain('Ngừng phiên bản 1.5G');
  });
  it('builds a prefilled issue link', () => {
    const u = reportUrl('toyota-vios', 'price_listed_vnd');
    expect(u).toContain('template=bao-sai-du-lieu.yml');
    expect(u).toContain('model=toyota-vios');
  });
});
