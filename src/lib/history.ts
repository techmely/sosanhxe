import type { PricePoint } from './types';

export interface PriceChange {
  previous: number;
  previousDate: string;
  delta: number;
  pct: number;
}

/** Change vs the latest recorded price from before the current price's month. null when there is no earlier point. */
export function monthOverMonth(current: number | null, currentDate: string | null, history: PricePoint[]): PriceChange | null {
  if (current === null || !currentDate) return null;
  const monthStart = `${currentDate.slice(0, 7)}-01`;
  const earlier = history.filter((p) => p.price_listed_vnd !== null && p.date < monthStart).sort((a, b) => a.date.localeCompare(b.date));
  const prev = earlier.at(-1);
  if (!prev || prev.price_listed_vnd === null || prev.price_listed_vnd === 0) return null;
  const delta = current - prev.price_listed_vnd;
  return { previous: prev.price_listed_vnd, previousDate: prev.date, delta, pct: delta / prev.price_listed_vnd };
}

/** Collapse history into [{date, price}] ascending, plus the current price as the last point when newer. */
export function toSeries(history: PricePoint[], current: number | null, currentDate: string | null) {
  const pts = history.filter((p) => p.price_listed_vnd !== null).map((p) => ({ date: p.date, price: p.price_listed_vnd as number }));
  if (current !== null && currentDate && !pts.some((p) => p.date === currentDate)) pts.push({ date: currentDate, price: current });
  return pts.sort((a, b) => a.date.localeCompare(b.date));
}
