import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CatalogRow } from '../lib/catalog';
import { DEFAULT_ASSUMPTIONS } from '../lib/assumptions';
import { formatVnd } from '../lib/format';
import { getProvince, onProvinceChange } from '../lib/province-store';
import { breakEvenKm, calculateTco, energyCostPerKm } from '../lib/tco';

const name = (r: CatalogRow) => `${r.brand} ${r.model.replace(r.brand, '').trim()} ${r.name} ${r.year}`;

export default function OwnershipTools({ rows, today }: { rows: CatalogRow[]; today: string }) {
  const priced = useMemo(() => rows.filter((r) => r.price !== null), [rows]);
  const [a, setA] = useState(priced[0]?.id ?? '');
  const [b, setB] = useState(priced[1]?.id ?? '');
  const [petrol, setPetrol] = useState(String(DEFAULT_ASSUMPTIONS.petrol_vnd_per_l));
  const [elec, setElec] = useState(String(DEFAULT_ASSUMPTIONS.electricity_vnd_per_kwh));
  const [km, setKm] = useState(String(DEFAULT_ASSUMPTIONS.km_per_month));
  const [years, setYears] = useState('5');
  const [province, setProv] = useState('ha-noi');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { setProv(getProvince()); return onProvinceChange(setProv); }, []);

  const assumptions = { ...DEFAULT_ASSUMPTIONS, petrol_vnd_per_l: Number(petrol) || 0, electricity_vnd_per_kwh: Number(elec) || 0, km_per_month: Number(km) || 0 };
  const ra = rows.find((r) => r.id === a), rb = rows.find((r) => r.id === b);
  const tcoA = ra && calculateTco(ra, assumptions, { province, years: Number(years) || 5, date: today });
  const tcoB = rb && calculateTco(rb, assumptions, { province, years: Number(years) || 5, date: today });
  const perKmA = ra ? energyCostPerKm(ra, assumptions) : null, perKmB = rb ? energyCostPerKm(rb, assumptions) : null;
  // order so that X is cheaper up front
  const [cheap, dear] = ra && rb && (ra.price ?? 0) <= (rb.price ?? 0) ? [ra, rb] : [rb, ra];
  const be = cheap && dear ? breakEvenKm(cheap.price, energyCostPerKm(cheap, assumptions), dear.price, energyCostPerKm(dear, assumptions)) : null;

  useEffect(() => {
    if (!canvas.current || !cheap || !dear || cheap.price === null || dear.price === null) return;
    const ca = energyCostPerKm(cheap, assumptions), cb = energyCostPerKm(dear, assumptions);
    if (ca === null || cb === null) return;
    const maxKm = Math.max(be ? be * 1.5 : 0, 200_000);
    const xs = Array.from({ length: 11 }, (_, i) => Math.round((maxKm / 10) * i));
    let chart: { destroy(): void } | undefined;
    import('chart.js/auto').then(({ default: Chart }) => {
      if (!canvas.current) return;
      chart = new Chart(canvas.current, {
        type: 'line',
        data: { labels: xs.map((x) => `${(x / 1000).toFixed(0)}k km`), datasets: [
          { label: name(cheap), data: xs.map((x) => (cheap.price as number) + ca * x), borderColor: '#1769e0' },
          { label: name(dear), data: xs.map((x) => (dear.price as number) + cb * x), borderColor: '#e11d48' },
        ] },
        options: { scales: { y: { ticks: { callback: (v) => `${(Number(v) / 1e6).toFixed(0)} tr` } } }, plugins: { legend: { position: 'bottom' } } },
      });
    });
    return () => chart?.destroy();
  }, [cheap?.id, dear?.id, petrol, elec, be]);

  const select = (v: string, set: (s: string) => void, label: string) => (
    <label class="block text-sm font-semibold">{label}
      <select class="field" value={v} onChange={(e) => set((e.target as HTMLSelectElement).value)}>{priced.map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}</select>
    </label>
  );
  const cell = (v: number | null | undefined) => (v === null || v === undefined ? <span class="text-slate-400">Chưa có dữ liệu</span> : formatVnd(v));

  return (
    <div class="space-y-6">
      <p class="warn">⚠️ {DEFAULT_ASSUMPTIONS.metadata.message}</p>
      {priced.length < 2 ? <p class="panel">Cần ít nhất 2 phiên bản có giá để so sánh.</p> : (
        <>
          <form class="panel grid gap-4 md:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
            {select(a, setA, 'Xe A')}{select(b, setB, 'Xe B')}
            <label class="block text-sm font-semibold">Km mỗi tháng<input class="field" inputMode="numeric" value={km} onInput={(e) => setKm((e.target as HTMLInputElement).value)} /></label>
            <label class="block text-sm font-semibold">Giá xăng (₫/lít)<input class="field" inputMode="numeric" value={petrol} onInput={(e) => setPetrol((e.target as HTMLInputElement).value)} /></label>
            <label class="block text-sm font-semibold">Giá điện (₫/kWh)<input class="field" inputMode="numeric" value={elec} onInput={(e) => setElec((e.target as HTMLInputElement).value)} /></label>
            <label class="block text-sm font-semibold">Số năm sở hữu<input class="field" inputMode="numeric" value={years} onInput={(e) => setYears((e.target as HTMLInputElement).value)} /></label>
          </form>
          <section class="panel overflow-x-auto">
            <h2 class="text-xl font-extrabold">Chi phí sở hữu ({years} năm)</h2>
            <table class="mt-3 w-full min-w-[480px] text-sm"><thead><tr class="text-left"><th /><th>{ra && name(ra)}</th><th>{rb && name(rb)}</th></tr></thead><tbody>
              {([['Giá lăn bánh', 'rollingVnd'], ['Nhiên liệu/điện', 'energyVnd'], ['Bảo dưỡng', 'maintenanceVnd'], ['Bảo hiểm vật chất', 'bodyInsuranceVnd'], ['Giá trị còn lại (trừ)', 'residualVnd'], ['Tổng chi phí sở hữu', 'totalVnd']] as const).map(([label, key]) => (
                <tr key={key} class={`border-t border-slate-100 ${key === 'totalVnd' ? 'font-extrabold' : ''}`}><td class="py-2">{label}</td><td>{cell(tcoA?.[key])}</td><td>{cell(tcoB?.[key])}</td></tr>
              ))}
            </tbody></table>
            <p class="data-note mt-2">Tổng = lăn bánh + nhiên liệu + bảo dưỡng + bảo hiểm + phí hằng năm − giá trị còn lại. Để trống khi thiếu thông số tiêu hao/pin.</p>
          </section>
          <section class="panel">
            <h2 class="text-xl font-extrabold">Điểm hòa vốn theo số km</h2>
            {perKmA === null || perKmB === null ? <p class="mt-2 text-sm text-slate-500">Chưa đủ dữ liệu tiêu hao nhiên liệu/pin của một trong hai xe nên chưa vẽ được điểm hòa vốn.</p> : (
              <>
                <p class="mt-2 text-sm">{be === null ? 'Xe đắt hơn không bao giờ hoàn vốn chênh lệch giá bằng tiết kiệm nhiên liệu.' : be === 0 ? 'Xe đắt hơn không đắt hơn khi mua.' : `Xe ${dear && name(dear)} hòa vốn sau khoảng ${be.toLocaleString('vi-VN')} km (~${Math.round(be / Math.max(1, Number(km) * 12) * 10) / 10} năm).`}</p>
                <canvas ref={canvas} role="img" aria-label="Chi phí tích lũy theo số km" />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
