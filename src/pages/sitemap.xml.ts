import type { APIRoute } from 'astro';
import { BRAND_LIST, MODEL_LIST } from '../lib/data';

const paths = [
  '',
  'bang-gia',
  'so-sanh',
  'goi-y',
  'tim-xe',
  'tinh-gia-lan-banh',
  'phuong-phap',
  ...BRAND_LIST.flatMap((brand) => [brand.id, `hang/${brand.id}`]),
  ...MODEL_LIST.flatMap((model) => [
    model.id,
    `xe/${model.id}`,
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
