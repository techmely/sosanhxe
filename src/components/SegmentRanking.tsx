import { useMemo, useState } from 'preact/hooks';
import { formatVnd } from '../lib/format';

export interface RankRow {
  id: string; href: string; model: string; brand: string; variant: string; year: number;
  price: number | null; power: number | null; fuel: number | null; clearance: number | null; seats: number | null;
}

type Key = 'price' | 'power' | 'fuel' | 'clearance' | 'seats';
const COLS: Array<{ key: Key; label: string; fmt: (v: number) => string }> = [
  { key: 'price', label: 'Giá niêm yết', fmt: (v) => formatVnd(v) },
  { key: 'power', label: 'Công suất (hp)', fmt: (v) => String(v) },
  { key: 'fuel', label: 'Tiêu hao (L/100km)', fmt: (v) => String(v) },
  { key: 'clearance', label: 'Gầm (mm)', fmt: (v) => String(v) },
  { key: 'seats', label: 'Số chỗ', fmt: (v) => String(v) },
];

export default function SegmentRanking({ rows }: { rows: RankRow[] }) {
  const [key, setKey] = useState<Key>('price');
  const [asc, setAsc] = useState(true);
  const sorted = useMemo(() => {
    const withVal = rows.filter((r) => r[key] != null).sort((a, b) => ((a[key] as number) - (b[key] as number)) * (asc ? 1 : -1));
    return [...withVal, ...rows.filter((r) => r[key] == null)];
  }, [rows, key, asc]);
  return (
    <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th class="sticky left-0 bg-slate-50 p-3">Xe</th>
            {COLS.map((c) => (
              <th class="p-3">
                <button type="button" class="font-bold uppercase" aria-sort={key === c.key ? (asc ? 'ascending' : 'descending') : 'none'}
                  onClick={() => (key === c.key ? setAsc(!asc) : (setKey(c.key), setAsc(true)))}>
                  {c.label}{key === c.key ? (asc ? ' ▲' : ' ▼') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr class="border-t border-slate-100">
              <td class="sticky left-0 bg-white p-3"><a class="font-semibold text-blue-700" href={r.href}>{r.brand} {r.model.replace(r.brand, '').trim()}</a><div class="text-xs text-slate-500">{r.variant} · {r.year}</div></td>
              {COLS.map((c) => <td class="p-3">{r[c.key] == null ? <span class="text-slate-400">Chưa có dữ liệu</span> : c.fmt(r[c.key] as number)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
