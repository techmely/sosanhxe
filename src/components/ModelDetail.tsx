import { useEffect, useMemo, useState } from 'preact/hooks';
import { calculateRollingPrice } from '../lib/fees';
import { formatVnd, formatVndCompact } from '../lib/format';
import { monthOverMonth, toSeries } from '../lib/history';
import { getProvince, onProvinceChange } from '../lib/province-store';
import { reportUrl } from '../lib/report';
import { differingKeys, fieldValue, groupHasData, SPEC_GROUPS } from '../lib/specs';
import { primaryPowertrain } from '../lib/tco';
import type { ModelYear, PricePoint } from '../lib/types';
import { diffYears } from '../lib/yeardiff';
import PriceHistoryChart from './PriceHistoryChart';

interface Props {
  modelId: string;
  powertrain: string[];
  years: ModelYear[];
  history: PricePoint[];
  today: string;
  base: string;
}

export default function ModelDetail({ modelId, powertrain, years, history, today, base }: Props) {
  const sorted = useMemo(() => [...years].sort((a, b) => a.year - b.year), [years]);
  const [year, setYear] = useState(sorted.at(-1)?.year ?? 0);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [province, setProv] = useState('ha-noi');
  useEffect(() => { setProv(getProvince()); return onProvinceChange(setProv); }, []);

  const current = sorted.find((y) => y.year === year);
  if (!current) return <p class="panel">Chưa có dữ liệu phiên bản.</p>;
  const variants = current.variants;
  const specsList = variants.map((v) => v.specs);
  const diffKeys = differingKeys(specsList);
  const pt = primaryPowertrain({ powertrain });
  const idx = sorted.findIndex((y) => y.year === year);
  const changes = idx > 0 ? diffYears(sorted[idx - 1], current) : [];
  const series = variants.map((v) => ({
    label: v.name,
    points: toSeries(history.filter((p) => p.variant_id === v.id), v.price_listed_vnd, v.price_updated_at),
  }));

  return (
    <div class="space-y-8">
      {sorted.length > 1 && (
        <div role="tablist" aria-label="Chọn năm" class="flex gap-2">
          {sorted.map((y) => <button key={y.year} role="tab" aria-selected={y.year === year} type="button" class={`chip ${y.year === year ? 'chip-on' : ''}`} onClick={() => setYear(y.year)}>{y.year}</button>)}
        </div>
      )}

      <section class="panel">
        <h2 class="text-xl font-extrabold">Phiên bản {year}</h2>
        <div class="mt-3 overflow-x-auto">
          <table class="w-full min-w-[520px] text-sm">
            <thead class="text-left text-xs uppercase text-slate-500"><tr><th class="p-2">Phiên bản</th><th class="p-2">Giá niêm yết</th><th class="p-2">Lăn bánh ước tính</th><th class="p-2" /></tr></thead>
            <tbody>
              {variants.map((v) => {
                const roll = v.price_listed_vnd === null ? null : calculateRollingPrice({ listedPriceVnd: v.price_listed_vnd, province, powertrain: pt, seats: v.specs.dimensions?.seats ?? 5, calculationDate: today }).totalVnd;
                const mom = monthOverMonth(v.price_listed_vnd, v.price_updated_at, history.filter((p) => p.variant_id === v.id));
                return (
                  <tr key={v.id} class="border-t border-slate-100">
                    <td class="p-2 font-semibold">{v.name}{v.needs_review && <span class="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-800">cần kiểm tra</span>}</td>
                    <td class="p-2">
                      <strong>{formatVnd(v.price_listed_vnd)}</strong>
                      <div class="data-note">{v.price_listed_vnd === null ? 'Hãng chưa công bố hoặc chưa crawl được' : `Giá niêm yết tham khảo, cập nhật ${v.price_updated_at ?? '—'}`}</div>
                      {mom && <div class={`text-xs ${mom.delta > 0 ? 'text-red-600' : 'text-emerald-600'}`}>{mom.delta > 0 ? '▲' : '▼'} {formatVndCompact(Math.abs(mom.delta))} so với {mom.previousDate}</div>}
                    </td>
                    <td class="p-2">{roll === null ? <span class="text-slate-400">Chưa có dữ liệu</span> : formatVnd(roll)}</td>
                    <td class="p-2 text-right"><a class="text-blue-700 underline" href={`${base}xe/${modelId}/${year}/${v.id}/`}>Chi tiết</a></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p class="data-note mt-2">Lăn bánh tính theo tỉnh/thành đang chọn ở thanh trên cùng; biểu phí chỉ mang tính tham khảo.</p>
      </section>

      <section>
        <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-xl font-extrabold">Thông số</h2>
          {variants.length > 1 && <label class="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff((e.target as HTMLInputElement).checked)} /> Chỉ hiện khác biệt giữa các phiên bản</label>}
        </div>
        <div class="space-y-2">
          {SPEC_GROUPS.map((g) => {
            const fields = g.fields.filter((fd) => (onlyDiff ? diffKeys.has(fd.key) : specsList.some((s) => fieldValue(fd, s) !== null)));
            if (!groupHasData(g, specsList)) {
              return <details key={g.id} class="rounded-xl border border-slate-200 bg-white p-3"><summary class="cursor-pointer font-bold">{g.title}</summary><p class="data-note mt-2">Chưa có dữ liệu.</p></details>;
            }
            const src = variants.flatMap((v) => v.sources).find((s) => s.field_group === 'specs' || s.field_group === g.id);
            return (
              <details key={g.id} class="rounded-xl border border-slate-200 bg-white p-3" open={g.id === 'dimensions'}>
                <summary class="cursor-pointer font-bold">{g.title}</summary>
                {fields.length === 0 ? <p class="data-note mt-2">Không có khác biệt giữa các phiên bản.</p> : (
                  <div class="mt-2 overflow-x-auto"><table class="w-full min-w-[420px] text-sm">
                    <thead><tr><th class="p-2 text-left" />{variants.map((v) => <th class="p-2 text-left" key={v.id}>{v.name}</th>)}</tr></thead>
                    <tbody>{fields.map((fd) => (
                      <tr key={fd.key} class="border-t border-slate-100"><td class="p-2 text-slate-600">{fd.label}</td>
                        {variants.map((v) => { const val = fieldValue(fd, v.specs); return <td class="p-2" key={v.id}>{val ?? <span class="text-slate-400">Chưa có dữ liệu</span>}</td>; })}</tr>
                    ))}</tbody></table></div>
                )}
                <p class="data-note mt-2">{src ? <>Nguồn: <a class="underline" href={src.url} rel="noopener noreferrer">{src.url}</a> ({src.crawled_at}, {src.method})</> : 'Nguồn: chưa có'}</p>
              </details>
            );
          })}
        </div>
      </section>

      {changes.length > 0 && (
        <section class="panel">
          <h2 class="text-xl font-extrabold">Thay đổi so với {sorted[idx - 1].year}</h2>
          <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">{changes.map((c) => <li key={c}>{c}</li>)}</ul>
        </section>
      )}

      <section class="panel">
        <h2 class="mb-3 text-xl font-extrabold">Lịch sử giá</h2>
        <PriceHistoryChart series={series} />
      </section>

      <p class="text-sm"><a class="report-link" href={reportUrl(modelId, '', `Năm ${year}`)} rel="noopener noreferrer">Báo sai dữ liệu</a></p>
    </div>
  );
}
