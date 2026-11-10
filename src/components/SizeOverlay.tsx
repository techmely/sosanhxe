import type { CatalogRow } from '../lib/catalog';

const COLORS = ['#1769e0', '#e11d48', '#16a34a', '#d97706'];

/** Side and front outlines drawn to real scale (mm) and stacked on top of each other. */
export default function SizeOverlay({ rows }: { rows: CatalogRow[] }) {
  const side = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.lengthMm && r.heightMm);
  const front = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.widthMm && r.heightMm);
  if (!side.length && !front.length) return <p class="text-sm text-slate-500">Chưa có số đo dài/rộng/cao để vẽ so sánh kích thước.</p>;
  const maxH = Math.max(...rows.map((r) => r.heightMm ?? 0), 1500);
  const draw = (items: typeof side, dim: 'lengthMm' | 'widthMm', title: string) => {
    if (!items.length) return null;
    const maxW = Math.max(...items.map(({ r }) => r[dim] as number));
    const pad = 100;
    return (
      <figure>
        <svg viewBox={`0 0 ${maxW + pad * 2} ${maxH + pad * 2}`} class="w-full" role="img" aria-label={title}>
          <line x1={pad} y1={maxH + pad} x2={maxW + pad} y2={maxH + pad} stroke="#94a3b8" stroke-width="8" />
          {items.map(({ r, i }) => {
            const w = r[dim] as number, h = r.heightMm as number, x = pad + (maxW - w) / 2;
            return <rect key={r.id} x={x} y={maxH + pad - h} width={w} height={h} rx={Math.min(120, h / 4)} fill={`${COLORS[i]}22`} stroke={COLORS[i]} stroke-width="14" />;
          })}
        </svg>
        <figcaption class="data-note">{title}</figcaption>
      </figure>
    );
  };
  return (
    <div>
      <div class="grid gap-4 md:grid-cols-2">{draw(side, 'lengthMm', 'Nhìn ngang (dài × cao)')}{draw(front, 'widthMm', 'Nhìn trước (rộng × cao)')}</div>
      <ul class="mt-2 flex flex-wrap gap-3 text-xs">{rows.map((r, i) => <li key={r.id}><span class="mr-1 inline-block h-2 w-2 rounded-full" style={`background:${COLORS[i]}`} />{r.model} {r.name}</li>)}</ul>
      <p class="data-note mt-1">Hình chữ nhật chỉ thể hiện kích thước bao ngoài đúng tỉ lệ, không phải hình dáng xe.</p>
    </div>
  );
}
