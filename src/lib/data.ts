import brands from '../../data/brands.json';
import toyotaCorollaCross from '../../data/models/toyota/corolla-cross.json';
import toyotaVios from '../../data/models/toyota/vios.json';
import hyundaiCreta from '../../data/models/hyundai/creta.json';
import catalogModels from '../../data/models/catalog.json';

export const BRAND_LIST = brands;
export const MODEL_LIST = [toyotaCorollaCross, toyotaVios, hyundaiCreta, ...catalogModels];

export function getBrand(brandId: string) {
  return BRAND_LIST.find((brand) => brand.id === brandId);
}

export function getModel(modelId: string) {
  return MODEL_LIST.find((model) => model.id === modelId);
}

export function getModelsByBrand(brandId: string) {
  return MODEL_LIST.filter((model) => model.brand_id === brandId);
}
