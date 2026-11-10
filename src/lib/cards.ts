import type { Model } from './types';

export const BODY_LABELS: Record<string, string> = {
  suv: 'SUV', cuv: 'CUV / Crossover', sedan: 'Sedan', hatchback: 'Hatchback', mpv: 'MPV / Đa dụng',
  pickup: 'Bán tải', van: 'Van', coupe: 'Coupe',
};
export const BODY_ORDER = ['suv', 'cuv', 'sedan', 'hatchback', 'mpv', 'pickup', 'coupe', 'van'];

export interface ModelCardData {
  id: string; name: string; bodyType: string; segmentLabel: string; image: string | null; alt: string;
  priceMin: number | null; priceMax: number | null; variants: number; powertrains: string[]; unverified: boolean;
}

/** Plain, serialisable summary of a model for list cards. Prices come only from variants that have one. */
export function modelCard(model: Model): ModelCardData {
  const variants = model.model_years.flatMap((y) => y.variants);
  const prices = variants.map((v) => v.price_listed_vnd).filter((p): p is number => p !== null);
  const img = model.model_years.flatMap((y) => y.images).find((i) => i.url_local);
  return {
    id: model.id, name: model.name, bodyType: model.body_type, segmentLabel: model.segment_label,
    image: img?.url_local ? img.url_local.replace(/-1200\.webp$/, '-400.webp') : null,
    alt: `${model.name} - ${img?.credit ?? 'ảnh minh hoạ'}`,
    priceMin: prices.length ? Math.min(...prices) : null, priceMax: prices.length ? Math.max(...prices) : null,
    variants: variants.length, powertrains: model.powertrain_types, unverified: model.needs_review,
  };
}

export function groupByBody<T extends { bodyType: string }>(cards: T[]): Array<{ body: string; label: string; cards: T[] }> {
  const groups = new Map<string, T[]>();
  for (const c of cards) groups.set(c.bodyType, [...(groups.get(c.bodyType) ?? []), c]);
  return [...groups.entries()]
    .sort((a, b) => (BODY_ORDER.indexOf(a[0]) + 100) % 100 - (BODY_ORDER.indexOf(b[0]) + 100) % 100)
    .map(([body, list]) => ({ body, label: BODY_LABELS[body] ?? body, cards: list }));
}
