import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { MODEL_LIST, getBrand } from '../../lib/data';
import { formatVndCompact } from '../../lib/format';

const require = createRequire(import.meta.url);
const fontDir = require.resolve('@fontsource/be-vietnam-pro/package.json').replace('package.json', 'files/');
const font = (name: string) => readFileSync(`${fontDir}be-vietnam-pro-${name}.woff`);
const FONTS = [
  { name: 'BVP', data: font('latin-700-normal'), weight: 700 as const, style: 'normal' as const },
  { name: 'BVPv', data: font('vietnamese-700-normal'), weight: 700 as const, style: 'normal' as const },
  { name: 'BVP', data: font('latin-400-normal'), weight: 400 as const, style: 'normal' as const },
  { name: 'BVPv', data: font('vietnamese-400-normal'), weight: 400 as const, style: 'normal' as const },
];

export function getStaticPaths() {
  return [{ params: { id: 'default' } }, ...MODEL_LIST.map((m) => ({ params: { id: m.id } }))];
}

const el = (type: string, style: Record<string, unknown>, children: unknown) => ({ type, props: { style: { display: 'flex', ...style }, children } });

export const GET: APIRoute = async ({ params }) => {
  const model = MODEL_LIST.find((m) => m.id === params.id);
  const prices = model ? model.model_years.flatMap((y) => y.variants.map((v) => v.price_listed_vnd).filter((p): p is number => p !== null)) : [];
  const title = model?.name ?? 'SoSanhXe';
  const sub = model
    ? `${model.segment_label}${prices.length ? ` · từ ${formatVndCompact(Math.min(...prices))}` : ' · giá đang cập nhật'}`
    : 'Tra cứu và so sánh xe ô tô tại Việt Nam';
  const brand = model ? getBrand(model.brand_id)?.name : undefined;
  const tree = el('div', { width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#1f2430', color: '#fff', fontFamily: 'BVP, BVPv' }, [
    el('div', { fontSize: 34, color: '#ffd60a', fontWeight: 700 }, brand ? `SoSanhXe · ${brand}` : 'SoSanhXe'),
    el('div', { flexDirection: 'column' }, [
      el('div', { fontSize: 80, fontWeight: 700, lineHeight: 1.1 }, title),
      el('div', { fontSize: 38, color: '#cbd5e1', marginTop: 20 }, sub),
    ]),
    el('div', { fontSize: 26, color: '#94a3b8' }, 'Giá niêm yết tham khảo · techmely.github.io/sosanhxe'),
  ]);
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: FONTS });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
