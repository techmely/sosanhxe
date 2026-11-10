import { useEffect, useMemo, useState } from 'preact/hooks';
import { applyFilters, EMPTY_FILTERS, filtersFromQuery, filtersToQuery, type Filters, type IndexRow } from '../lib/filters';
import { formatVnd } from '../lib/format';

interface Opt { id: string; label: string }
interface Props { base: string; brands: Opt[]; segments: Opt[] }

const BODIES: Opt[] = [['sedan', 'Sedan'], ['hatchback', 'Hatchback'], ['suv', 'SUV'], ['cuv', 'CUV'], ['mpv', 'MPV'], ['pickup', 'Bán tải'], ['van', 'Van'], ['coupe', 'Coupe']].map(([id, label]) => ({ id, label }));
const FUELS: Opt[] = [{ id: 'ice', label: 'Xăng/dầu' }, { id: 'hev', label: 'Hybrid' }, { id: 'phev', label: 'Plug-in hybrid' }, { id: 'bev', label: 'Điện' }];
const GEARS: Opt[] = ['MT', 'AT', 'CVT', 'DCT', 'eCVT', 'single_speed'].map((id) => ({ id, label: id }));
const DRIVES: Opt[] = ['FWD', 'RWD', 'AWD', '4WD'].map((id) => ({ id, label: id }));
const ORIGINS: Opt[] = [{ id: 'CKD', label: 'Lắp ráp (CKD)' }, { id: 'CBU', label: 'Nhập khẩu (CBU)' }];

type ListKey = 'brands' | 'bodies' | 'segments' | 'powertrains' | 'gearboxes' | 'drives' | 'origins';

export default function FilterApp({ base, brands, segments }: Props) {
  const [rows, setRows] = useState<IndexRow[] | null>(null);
  const [error, setError] = useState(false);
  const [f, setF] = useState<Filters>(EMPTY_FILTERS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setF(filtersFromQuery(location.search));
    setReady(true);
    fetch(`${base}search-index.json`).then((r) => r.json()).then(setRows).catch(() => setError(true));
  }, [base]);
  useEffect(() => { if (ready) history.replaceState(null, '', `${location.pathname}${filtersToQuery(f)}`); }, [f, ready]);

  const result = useMemo(() => (rows ? applyFilters(rows, f).sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity)) : []), [rows, f]);
  const toggle = (k: ListKey, id: string) => setF({ ...f, [k]: f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id] });
  const setNum = (k: keyof Filters, v: string, scale = 1) => setF({ ...f, [k]: v === '' ? null : Number(v) * scale });
  const group = (title: string, k: ListKey, opts: Opt[]) => (
    <fieldset class="filter-group"><legend>{title}</legend>
      <div class="flex flex-wrap gap-2">{opts.map((o) => (
        <label key={o.id} class={`chip ${f[k].includes(o.id) ? 'chip-on' : ''}`}><input class="sr-only" type="checkbox" checked={f[k].includes(o.id)} onChange={() => toggle(k, o.id)} />{o.label}</label>
      ))}</div>
    </fieldset>
  );
  const num = (title: string, k: keyof Filters, unit = '', scale = 1) => (
    <label class="block text-sm font-semibold">{title}
      <input class="field" inputMode="numeric" value={f[k] === null ? '' : String((f[k] as number) / scale)} onInput={(e) => setNum(k, (e.target as HTMLInputElement).value, scale)} placeholder={unit} />
    </label>
  );

  return (
    <div class="grid gap-6 lg:grid-cols-[320px_1fr]">
      <form class="panel space-y-4 self-start" onSubmit={(e) => e.preventDefault()} aria-label="Bộ lọc">
        <label class="block text-sm font-semibold">Từ khóa<input class="field" type="search" value={f.q} onInput={(e) => setF({ ...f, q: (e.target as HTMLInputElement).value })} placeholder="Vios, Creta…" /></label>
        <div class="grid grid-cols-2 gap-3">{num('Giá từ (triệu)', 'priceMin', 'triệu', 1_000_000)}{num('Đến (triệu)', 'priceMax', 'triệu', 1_000_000)}</div>
        {group('Hãng', 'brands', brands)}
        {group('Kiểu dáng', 'bodies', BODIES)}
        {group('Phân khúc', 'segments', segments)}
        {group('Nhiên liệu / điện', 'powertrains', FUELS)}
        {group('Hộp số', 'gearboxes', GEARS)}
        {group('Dẫn động', 'drives', DRIVES)}
        {group('Nguồn gốc', 'origins', ORIGINS)}
        <div class="grid grid-cols-2 gap-3">{num('Số chỗ', 'seats')}{num('Công suất tối thiểu (hp)', 'hpMin')}{num('Gầm tối thiểu (mm)', 'clearanceMin')}{num('Túi khí tối thiểu', 'airbagsMin')}{num('ASEAN NCAP tối thiểu (sao)', 'ncapMin')}</div>
        <label class="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.adas} onChange={(e) => setF({ ...f, adas: (e.target as HTMLInputElement).checked })} /> Có ADAS</label>
        <button type="button" class="btn" onClick={() => setF(EMPTY_FILTERS)}>Xóa bộ lọc</button>
      </form>
      <section aria-live="polite">
        {error && <p class="warn">Không tải được dữ liệu tìm kiếm.</p>}
        {!rows && !error && <p class="panel">Đang tải…</p>}
        {rows && <p class="mb-3 text-sm text-slate-600">{result.length}/{rows.length} phiên bản phù hợp. Trường chưa có dữ liệu không được coi là thỏa bộ lọc tương ứng.</p>}
        <div class="grid gap-3 sm:grid-cols-2">
          {result.map((r) => (
            <a key={r.id} class="variant-card" href={`${base}${r.model_id}/`}>
              <div><p class="font-semibold">{r.model} {r.variant}</p><p class="mt-1 text-sm text-slate-500">{r.segment_label} · {r.year}</p></div>
              <strong>{formatVnd(r.price)}</strong>
            </a>
          ))}
        </div>
        {rows && !result.length && <p class="panel">Không có xe phù hợp bộ lọc hiện tại.</p>}
      </section>
    </div>
  );
}
