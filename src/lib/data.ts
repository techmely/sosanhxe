import brandsJson from '../../data/brands.json';
import segmentsJson from '../../data/segments.json';
import { BrandSchema, ModelSchema, PriceHistorySchema, RecallSchema, SalesMonthSchema, SegmentSchema } from './schema';
import type { Brand, FlatVariant, Model, PricePoint, Recall, SalesMonth, SegmentInfo } from './types';

// Every file under data/models is picked up automatically (including catalog.json, an array of models).
const modelModules = import.meta.glob('../../data/models/**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const historyModules = import.meta.glob('../../data/prices/history/**/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export const BRAND_LIST: Brand[] = (brandsJson as unknown[]).map((b) => BrandSchema.parse(b));
export const SEGMENT_LIST: SegmentInfo[] = (segmentsJson as unknown[]).map((s) => SegmentSchema.parse(s));

export const MODEL_LIST: Model[] = Object.values(modelModules)
  .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
  .map((m) => ModelSchema.parse(m))
  .sort((a, b) => a.name.localeCompare(b.name, 'vi'));

const HISTORY: PricePoint[] = Object.values(historyModules).flatMap((h) => PriceHistorySchema.parse(h).points);

export function getBrand(brandId: string) {
  return BRAND_LIST.find((brand) => brand.id === brandId);
}

export function getModel(modelId: string) {
  return MODEL_LIST.find((model) => model.id === modelId);
}

export function getModelsByBrand(brandId: string) {
  return MODEL_LIST.filter((model) => model.brand_id === brandId);
}

export function segmentIdOf(model: Pick<Model, 'body_type' | 'segment'>) {
  return `${model.body_type}-hang-${model.segment.toLowerCase()}`;
}

export function getSegments() {
  return SEGMENT_LIST.filter((s) => MODEL_LIST.some((m) => segmentIdOf(m) === s.id));
}

export function getModelsBySegment(segmentId: string) {
  return MODEL_LIST.filter((m) => segmentIdOf(m) === segmentId);
}

export function getAllVariants(): FlatVariant[] {
  return MODEL_LIST.flatMap((model) => {
    const brand = getBrand(model.brand_id)!;
    return model.model_years.flatMap((y) => y.variants.map((variant) => ({ variant, model, brand, year: y.year })));
  });
}

export function getVariantById(variantId: string) {
  return getAllVariants().find((f) => f.variant.id === variantId);
}

export function getPriceHistory(variantIds?: string[]) {
  const ids = variantIds ? new Set(variantIds) : null;
  return HISTORY.filter((p) => !ids || ids.has(p.variant_id)).sort((a, b) => a.date.localeCompare(b.date));
}

export const LAST_UPDATED: string | null =
  getAllVariants().map((f) => f.variant.price_updated_at).filter((d): d is string => !!d).sort().at(-1) ?? null;

const salesModules = import.meta.glob('../../data/sales/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const recallModules = import.meta.glob('../../data/recalls/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export const SALES: SalesMonth[] = Object.values(salesModules).map((s) => SalesMonthSchema.parse(s)).sort((a, b) => b.month.localeCompare(a.month));
export const RECALLS: Recall[] = Object.values(recallModules)
  .flatMap((r) => (Array.isArray(r) ? r : [r]))
  .map((r) => RecallSchema.parse(r))
  .sort((a, b) => b.date.localeCompare(a.date));
