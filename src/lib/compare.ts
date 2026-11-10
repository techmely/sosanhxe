import { formatVnd } from './format';
import type { CatalogRow } from './catalog';

export const MAX_COMPARE = 4;

export type Direction = 'higher' | 'lower' | null;

export interface CompareRowDef {
  key: string;
  group: string;
  label: string;
  /** which direction is "better"; null = informational only (never highlighted) */
  better: Direction;
  get: (r: CatalogRow, ctx: CompareContext) => number | string | null;
  fmt?: (v: number | string) => string;
}

export interface CompareContext {
  province: string;
  rolling?: (r: CatalogRow) => number | null;
  monthlyFuelCost?: (r: CatalogRow) => number | null;
  tco?: (r: CatalogRow) => number | null;
}

const num = (unit: string) => (v: number | string) => `${v} ${unit}`;

export const COMPARE_ROWS: CompareRowDef[] = [
  { key: 'price', group: 'Giá', label: 'Giá niêm yết', better: 'lower', get: (r) => r.price, fmt: (v) => formatVnd(v as number) },
  { key: 'rolling', group: 'Giá', label: 'Giá lăn bánh ước tính', better: 'lower', get: (r, c) => c.rolling?.(r) ?? null, fmt: (v) => formatVnd(v as number) },
  { key: 'pricePerHp', group: 'Giá', label: 'Giá mỗi mã lực', better: 'lower', get: (r) => (r.price && r.hp ? Math.round(r.price / r.hp) : null), fmt: (v) => formatVnd(v as number) },
  { key: 'fuelMonth', group: 'Giá', label: 'Chi phí nhiên liệu/tháng (ước tính)', better: 'lower', get: (r, c) => c.monthlyFuelCost?.(r) ?? null, fmt: (v) => formatVnd(v as number) },
  { key: 'tco', group: 'Giá', label: 'Chi phí sở hữu 5 năm (TCO, giả định)', better: 'lower', get: (r, c) => c.tco?.(r) ?? null, fmt: (v) => formatVnd(v as number) },
  { key: 'length', group: 'Kích thước', label: 'Dài', better: null, get: (r) => r.lengthMm, fmt: num('mm') },
  { key: 'width', group: 'Kích thước', label: 'Rộng', better: null, get: (r) => r.widthMm, fmt: num('mm') },
  { key: 'height', group: 'Kích thước', label: 'Cao', better: null, get: (r) => r.heightMm, fmt: num('mm') },
  { key: 'wheelbase', group: 'Kích thước', label: 'Chiều dài cơ sở', better: 'higher', get: (r) => r.wheelbaseMm, fmt: num('mm') },
  { key: 'clearance', group: 'Kích thước', label: 'Khoảng sáng gầm', better: 'higher', get: (r) => r.clearanceMm, fmt: num('mm') },
  { key: 'seats', group: 'Kích thước', label: 'Số chỗ', better: null, get: (r) => r.seats },
  { key: 'trunk', group: 'Kích thước', label: 'Khoang hành lý', better: 'higher', get: (r) => r.trunkL, fmt: num('L') },
  { key: 'curb', group: 'Kích thước', label: 'Khối lượng không tải', better: 'lower', get: (r) => r.curbKg, fmt: num('kg') },
  { key: 'hp', group: 'Vận hành', label: 'Công suất', better: 'higher', get: (r) => r.hp, fmt: num('hp') },
  { key: 'torque', group: 'Vận hành', label: 'Mô-men xoắn', better: 'higher', get: (r) => r.torque, fmt: num('Nm') },
  { key: 'gearbox', group: 'Vận hành', label: 'Hộp số', better: null, get: (r) => r.gearbox },
  { key: 'drive', group: 'Vận hành', label: 'Dẫn động', better: null, get: (r) => r.drive },
  { key: 'fuel', group: 'Vận hành', label: 'Tiêu hao nhiên liệu', better: 'lower', get: (r) => r.fuelCombined, fmt: num('L/100km') },
  { key: 'battery', group: 'Vận hành', label: 'Dung lượng pin', better: 'higher', get: (r) => r.batteryKwh, fmt: num('kWh') },
  { key: 'range', group: 'Vận hành', label: 'Quãng đường', better: 'higher', get: (r) => r.rangeKm, fmt: num('km') },
  { key: 'airbags', group: 'An toàn', label: 'Túi khí', better: 'higher', get: (r) => r.airbags },
  { key: 'adas', group: 'An toàn', label: 'Số tính năng ADAS', better: 'higher', get: (r) => r.adasCount },
  { key: 'ncap', group: 'An toàn', label: 'ASEAN NCAP', better: 'higher', get: (r) => r.ncapStars, fmt: num('sao') },
  { key: 'screen', group: 'Tiện nghi', label: 'Màn hình giải trí', better: 'higher', get: (r) => r.screenInch, fmt: num('inch') },
  { key: 'warranty', group: 'Tiện nghi', label: 'Bảo hành', better: 'higher', get: (r) => r.warrantyYears, fmt: num('năm') },
];

/** Indices of the best value in a row. Ties all win; nulls and informational rows never win. */
export function bestIndices(values: Array<number | string | null>, better: Direction): number[] {
  if (!better) return [];
  const nums = values.map((v) => (typeof v === 'number' ? v : null));
  const present = nums.filter((v): v is number => v !== null);
  if (present.length < 2) return [];
  const target = better === 'higher' ? Math.max(...present) : Math.min(...present);
  if (present.every((v) => v === target)) return [];
  return nums.flatMap((v, i) => (v === target ? [i] : []));
}

export function isDifferent(values: Array<number | string | null>): boolean {
  const known = values.filter((v) => v !== null);
  if (values.length < 2) return false;
  if (known.length !== values.length) return known.length > 0; // some missing => worth showing
  return new Set(known).size > 1;
}

export function parseShareParam(param: string | null, validIds: Set<string>): string[] {
  return (param ?? '').split(',').map((s) => s.trim()).filter((id) => validIds.has(id)).filter((id, i, a) => a.indexOf(id) === i).slice(0, MAX_COMPARE);
}

export function buildShareQuery(ids: string[]): string {
  return ids.length ? `?v=${ids.join(',')}` : '';
}

/** Same-segment rivals ordered by closeness in price (rows without a price go last), excluding already picked. */
export function suggestRivals(rows: CatalogRow[], picked: CatalogRow[], limit = MAX_COMPARE): CatalogRow[] {
  if (!picked.length) return [];
  const seg = picked[0].segmentId;
  const ref = picked.map((p) => p.price).find((p): p is number => p !== null) ?? null;
  const ids = new Set(picked.map((p) => p.id));
  const seenModels = new Set(picked.map((p) => p.modelId));
  return rows
    .filter((r) => r.segmentId === seg && !ids.has(r.id) && !seenModels.has(r.modelId))
    .sort((a, b) => {
      const da = a.price !== null && ref !== null ? Math.abs(a.price - ref) : Infinity;
      const db = b.price !== null && ref !== null ? Math.abs(b.price - ref) : Infinity;
      return da - db;
    })
    .filter((r, i, arr) => arr.findIndex((x) => x.modelId === r.modelId) === i)
    .slice(0, Math.max(0, limit - picked.length));
}
