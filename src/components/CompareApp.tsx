import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CatalogRow } from '../lib/catalog';
import { DEFAULT_ASSUMPTIONS } from '../lib/assumptions';
import { bestIndices, buildShareQuery, COMPARE_ROWS, isDifferent, MAX_COMPARE, parseShareParam, suggestRivals } from '../lib/compare';
import { calculateRollingPrice } from '../lib/fees';
import { formatVnd } from '../lib/format';
import { getProvince, onProvinceChange } from '../lib/province-store';
import { RADAR_AXES, radarScores } from '../lib/scoring';
import { calculateTco, monthlyEnergyCost, primaryPowertrain } from '../lib/tco';
import SizeOverlay from './SizeOverlay';

const RECENT_KEY = 'xescope:recent-compare';
const COLORS = ['#1769e0', '#e11d48', '#16a34a', '#d97706'];

function loadRecent(): string[][] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); } catch { return []; }
}
function saveRecent(ids: string[]) {
  if (ids.length < 2) return;
  try {
    const key = ids.join(',');
    const next = [ids, ...loadRecent().filter((r) => r.join(',') !== key)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* storage unavailable */ }
}

const label = (r: CatalogRow) => `${r.brand} ${r.model.replace(r.brand, '').trim()} ${r.name} ${r.year}`;

export default function CompareApp({ rows, today, base }: { rows: CatalogRow[]; today: string; base: string }) {
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const [ids, setIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [province, setProv] = useState('ha-noi');
  const [km, setKm] = useState(String(DEFAULT_ASSUMPTIONS.km_per_month));
  const [recent, setRecent] = useState<string[][]>([]);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false); // URL is only rewritten after the initial ?v= has been read
  const tableRef = useRef<HTMLDivElement>(null);
  const radarRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setIds(parseShareParam(new URLSearchParams(location.search).get('v'), new Set(rows.map((r) => r.id))));
    setProv(getProvince());
    setRecent(loadRecent());
    setReady(true);
    return onProvinceChange(setProv);
  }, [rows]);

  // keep the URL shareable and remember the comparison
  useEffect(() => {
    if (!ready) return;
    const url = `${location.pathname}${buildShareQuery(ids)}`;
    history.replaceState(null, '', url);
    saveRecent(ids);
  }, [ids, ready]);

  const picked = ids.map((id) => byId.get(id)).filter((r): r is CatalogRow => !!r);
  const kmNum = Number(km) || DEFAULT_ASSUMPTIONS.km_per_month;
  const ctx = useMemo(() => ({
    province,
    rolling: (r: CatalogRow) => r.price === null ? null : calculateRollingPrice({ listedPriceVnd: r.price, province, powertrain: primaryPowertrain(r), seats: r.seats ?? 5, calculationDate: today }).totalVnd,
    monthlyFuelCost: (r: CatalogRow) => monthlyEnergyCost(r, DEFAULT_ASSUMPTIONS, kmNum),
    tco: (r: CatalogRow) => calculateTco(r, DEFAULT_ASSUMPTIONS, { province, kmPerMonth: kmNum, date: today })?.totalVnd ?? null,
  }), [province, kmNum, today]);

  const add = (id: string) => ids.length < MAX_COMPARE && !ids.includes(id) && setIds([...ids, id]);
  const remove = (id: string) => setIds(ids.filter((x) => x !== id));
  const anchorSeg = picked[0]?.segmentId;
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => !ids.includes(r.id) && (!q || label(r).toLowerCase().includes(q)))
      .sort((a, b) => Number(b.segmentId === anchorSeg) - Number(a.segmentId === anchorSeg))
      .slice(0, 8);
  }, [rows, ids, query, anchorSeg]);

  const table = COMPARE_ROWS.map((def) => {
    const values = picked.map((r) => def.get(r, ctx));
    return { def, values, best: bestIndices(values, def.better), diff: isDifferent(values) };
  }).filter((r) => r.values.some((v) => v !== null) && (!onlyDiff || r.diff));

  // radar chart (chart.js is loaded lazily to keep the base bundle small)
  useEffect(() => {
    if (!radarRef.current || picked.length < 2) return;
    let chart: { destroy(): void } | undefined;
    const peers = rows.filter((r) => r.segmentId === picked[0].segmentId);
    const datasets = picked.map((r, i) => {
      const s = radarScores(r, peers);
      return { label: label(r), data: RADAR_AXES.map((a) => s[a] ?? 0), borderColor: COLORS[i], backgroundColor: `${COLORS[i]}22`, pointBackgroundColor: COLORS[i] };
    });
    import('chart.js/auto').then(({ default: Chart }) => {
      if (!radarRef.current) return;
      chart = new Chart(radarRef.current, {
        type: 'radar', data: { labels: [...RADAR_AXES], datasets },
        options: { scales: { r: { min: 0, max: 100, ticks: { stepSize: 25 } } }, plugins: { legend: { position: 'bottom' } } },
      });
    });
    return () => chart?.destroy();
  }, [ids.join(','), rows]);

  const radarHasData = picked.length >= 2 && (() => {
    const peers = rows.filter((r) => r.segmentId === picked[0].segmentId);
    return picked.some((r) => Object.values(radarScores(r, peers)).some((v) => v !== null));
  })();

  const exportPng = async () => {
    if (!tableRef.current) return;
    const { toPng } = await import('html-to-image');
    const dataUrl = await toPng(tableRef.current, { backgroundColor: '#ffffff', pixelRatio: 2 });
    const a = document.createElement('a');
    a.href = dataUrl; a.download = 'so-sanh-xe.png'; a.click();
  };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };

  return (
    <div class="space-y-6">
      <section class="panel">
        <div class="flex flex-wrap items-end gap-3">
          <label class="min-w-[220px] flex-1 text-sm font-semibold">Thêm xe để so sánh ({ids.length}/{MAX_COMPARE})
            <input class="field" type="search" placeholder="Tìm hãng, dòng xe, phiên bản…" value={query} disabled={ids.length >= MAX_COMPARE} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
          </label>
          <button type="button" class="btn" disabled={!picked.length || ids.length >= MAX_COMPARE}
            onClick={() => setIds([...ids, ...suggestRivals(rows, picked).map((r) => r.id)].slice(0, MAX_COMPARE))}>+ Thêm đối thủ cùng phân khúc</button>
        </div>
        {ids.length < MAX_COMPARE && (
          <ul class="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Kết quả tìm xe">
            {results.map((r) => (
              <li key={r.id}><button type="button" class="pick" onClick={() => add(r.id)}>
                <span class="font-semibold">{label(r)}</span><span class="text-xs text-slate-500">{r.segmentLabel} · {formatVnd(r.price)}</span>
              </button></li>
            ))}
            {!results.length && <li class="text-sm text-slate-500">Không có xe phù hợp.</li>}
          </ul>
        )}
        {recent.length > 0 && !picked.length && (
          <div class="mt-4 text-sm"><p class="font-semibold">So sánh gần đây</p>
            <ul class="mt-2 flex flex-wrap gap-2">{recent.map((r) => <li key={r.join()}><a class="chip" href={`${base}so-sanh/${buildShareQuery(r)}`}>{r.map((id) => byId.get(id)?.model ?? id).join(' vs ')}</a></li>)}</ul>
          </div>
        )}
      </section>

      {picked.length < 2 ? (
        <p class="panel text-slate-600">Chọn ít nhất 2 phiên bản để bắt đầu so sánh.</p>
      ) : (
        <>
          <div class="flex flex-wrap items-center gap-3 text-sm">
            <label class="flex items-center gap-2"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff((e.target as HTMLInputElement).checked)} /> Chỉ hiện khác biệt</label>
            <label class="flex items-center gap-2">Km/tháng <input class="field w-24" inputMode="numeric" value={km} onInput={(e) => setKm((e.target as HTMLInputElement).value)} /></label>
            <button type="button" class="btn" onClick={copyLink}>{copied ? 'Đã sao chép' : 'Sao chép liên kết'}</button>
            <button type="button" class="btn" onClick={exportPng}>Xuất ảnh PNG</button>
          </div>
          <div ref={tableRef} class="overflow-x-auto rounded-2xl border border-slate-200 bg-white" data-testid="compare-table">
            <table class="w-full min-w-[560px] border-collapse text-sm">
              <thead><tr class="bg-slate-50">
                <th class="sticky left-0 z-10 bg-slate-50 p-3 text-left">Thông số</th>
                {picked.map((r) => (
                  <th class="p-3 text-left align-top" key={r.id}>
                    <a class="font-bold text-blue-700" href={r.href}>{label(r)}</a>
                    <button type="button" class="ml-1 inline-flex min-h-[24px] min-w-[24px] items-center justify-center text-xs text-slate-600" aria-label={`Bỏ ${label(r)}`} onClick={() => remove(r.id)}>✕</button>
                    <div class="text-xs font-normal text-slate-500">{r.segmentLabel}</div>
                  </th>
                ))}
              </tr></thead>
              <tbody>
                {table.map(({ def, values, best }, i) => (
                  <>
                    {(i === 0 || table[i - 1].def.group !== def.group) && <tr key={`g-${def.group}`}><td class="bg-slate-100 p-2 text-xs font-bold uppercase text-slate-700" colSpan={picked.length + 1}>{def.group}</td></tr>}
                    <tr class="border-t border-slate-100" key={def.key}>
                      <td class="sticky left-0 bg-white p-3 font-medium">{def.label}</td>
                      {values.map((v, c) => (
                        <td key={c} class={`p-3 ${best.includes(c) ? 'best-cell' : ''}`} data-best={best.includes(c) ? 'true' : undefined}>
                          {v === null ? <span class="text-slate-400">Chưa có dữ liệu</span> : def.fmt ? def.fmt(v) : String(v)}
                          {best.includes(c) && <span class="sr-only"> (tốt nhất)</span>}
                        </td>
                      ))}
                    </tr>
                  </>
                ))}
              </tbody>
            </table>
            <p class="p-3 text-xs text-slate-500">Giá niêm yết tham khảo, giá lăn bánh và TCO là ước tính theo biểu phí/giả định chưa xác minh. Giá thực tế liên hệ đại lý.</p>
          </div>
          <section class="panel">
            <h2 class="text-lg font-extrabold">So sánh nhanh theo 6 trục (so với phân khúc)</h2>
            {radarHasData ? <div class="mx-auto mt-3 max-w-md"><canvas ref={radarRef} aria-label="Biểu đồ radar so sánh" role="img" /></div>
              : <p class="mt-2 text-sm text-slate-500">Chưa đủ dữ liệu thông số để vẽ biểu đồ radar.</p>}
          </section>
          <section class="panel">
            <h2 class="text-lg font-extrabold">So sánh kích thước trực quan</h2>
            <div class="mt-3"><SizeOverlay rows={picked} /></div>
          </section>
        </>
      )}
    </div>
  );
}
