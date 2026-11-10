import type { APIRoute } from 'astro';
import { BRAND_LIST, MODEL_LIST, getSegments } from '../lib/data';

const paths = [
  '',
  'bang-gia',
  'so-sanh',
  'goi-y',
  'tim-xe',
  'tinh-gia-lan-banh',
  'phuong-phap',
  'nguon-anh',
  'chi-phi-so-huu',
  'xe-dien',
  'an-toan',
  'ban-chay',
  'trieu-hoi',
  'xep-hang',
  'bang-gia/lich-su',
  ...BRAND_LIST.map((brand) => brand.id),
  ...getSegments().map((s) => `phan-khuc/${s.id}`),
  ...MODEL_LIST.flatMap((model) => [
    model.id,
    ...model.model_years.flatMap((year) => year.variants.map((variant) => `xe/${model.id}/${year.year}/${variant.id}`)),
  ]),
];

export const GET: APIRoute = ({ site }) => {
  const base = new URL(import.meta.env.BASE_URL, site ?? new URL('https://techmely.github.io'));
  const urls = paths.map((path) => {
    const loc = new URL(path, base).href;
    return `<url><loc>${loc}</loc><changefreq>weekly</changefreq></url>`;
  }).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
