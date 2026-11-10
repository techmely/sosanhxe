import { useEffect, useState } from 'preact/hooks';
import type { CatalogRow } from '../lib/catalog';
import { DEFAULT_ASSUMPTIONS } from '../lib/assumptions';
import { calculateRollingPrice } from '../lib/fees';
import { buildLoanSchedule } from '../lib/finance';
import { formatVnd } from '../lib/format';
import { getProvince, onProvinceChange } from '../lib/province-store';
import { primaryPowertrain } from '../lib/tco';

const L = DEFAULT_ASSUMPTIONS.loan;

export default function LoanCalculator({ rows, today }: { rows: CatalogRow[]; today: string }) {
  const priced = rows.filter((r) => r.price !== null);
  const [variantId, setVariantId] = useState(priced[0]?.id ?? '');
  const [price, setPrice] = useState('');
  const [down, setDown] = useState(String(L.down_payment_pct * 100));
  const [rate, setRate] = useState(String(L.annual_rate * 100));
  const [years, setYears] = useState(String(L.years));
  const [province, setProv] = useState('ha-noi');
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { setProv(getProvince()); return onProvinceChange(setProv); }, []);

  const row = rows.find((r) => r.id === variantId);
  const manual = Number(price.replace(/\D/g, ''));
  const base = manual > 0 ? manual : row?.price ?? null;
  const rolling = row && row.price !== null ? calculateRollingPrice({ listedPriceVnd: row.price, province, powertrain: primaryPowertrain(row), seats: row.seats ?? 5, calculationDate: today }).totalVnd : null;
  const n = (v: string) => Number(v.replace(',', '.')) || 0;
  const result = base ? buildLoanSchedule({ price: base, downPaymentPct: Math.min(1, n(down) / 100), annualRate: n(rate) / 100, months: Math.max(1, Math.round(n(years) * 12)) }) : null;

  return (
    <div class="grid gap-6 md:grid-cols-[360px_1fr]">
      <form class="panel space-y-4" onSubmit={(e) => e.preventDefault()}>
        <label class="block text-sm font-semibold">Xe / phiên bản
          <select class="field" value={variantId} onChange={(e) => setVariantId((e.target as HTMLSelectElement).value)}>
            {priced.map((r) => <option key={r.id} value={r.id}>{r.brand} {r.model.replace(r.brand, '').trim()} {r.name}</option>)}
            {!priced.length && <option value="">Chưa có xe có giá</option>}
          </select>
        </label>
        <label class="block text-sm font-semibold">Hoặc nhập giá vay (₫)<input class="field" inputMode="numeric" value={price} onInput={(e) => setPrice((e.target as HTMLInputElement).value)} placeholder={row?.price ? String(row.price) : ''} /></label>
        <label class="block text-sm font-semibold">Trả trước (%)<input class="field" inputMode="decimal" value={down} onInput={(e) => setDown((e.target as HTMLInputElement).value)} /></label>
        <label class="block text-sm font-semibold">Lãi suất (%/năm)<input class="field" inputMode="decimal" value={rate} onInput={(e) => setRate((e.target as HTMLInputElement).value)} /></label>
        <label class="block text-sm font-semibold">Kỳ hạn (năm)<input class="field" inputMode="decimal" value={years} onInput={(e) => setYears((e.target as HTMLInputElement).value)} /></label>
        <p class="data-note">Lãi suất mặc định là giả định mẫu. Lãi suất thực tế tùy ngân hàng và hồ sơ của bạn.</p>
      </form>
      <div>
        {!result ? <p class="panel">Chọn xe có giá hoặc nhập số tiền để tính.</p> : (
          <div class="space-y-4">
            <dl class="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
              <div class="panel"><dt>Trả trước</dt><dd class="font-bold">{formatVnd(result.downPayment)}</dd></div>
              <div class="panel"><dt>Số tiền vay</dt><dd class="font-bold">{formatVnd(result.loanAmount)}</dd></div>
              <div class="panel"><dt>Kỳ đầu</dt><dd class="font-bold">{formatVnd(result.firstPayment)}</dd></div>
              <div class="panel"><dt>Tổng lãi</dt><dd class="font-bold">{formatVnd(result.totalInterest)}</dd></div>
            </dl>
            {rolling !== null && <p class="data-note">Chưa gồm chi phí lăn bánh ước tính {formatVnd(rolling - (row?.price ?? 0))} (tỉnh đang chọn).</p>}
            <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table class="w-full min-w-[480px] text-sm">
                <thead class="bg-slate-50 text-left"><tr><th class="p-2">Kỳ</th><th class="p-2">Gốc</th><th class="p-2">Lãi</th><th class="p-2">Tổng trả</th><th class="p-2">Dư nợ</th></tr></thead>
                <tbody>{(showAll ? result.rows : result.rows.slice(0, 12)).map((r) => (
                  <tr key={r.month} class="border-t border-slate-100"><td class="p-2">{r.month}</td><td class="p-2">{formatVnd(r.principal)}</td><td class="p-2">{formatVnd(r.interest)}</td><td class="p-2 font-semibold">{formatVnd(r.payment)}</td><td class="p-2">{formatVnd(r.balance)}</td></tr>
                ))}</tbody>
              </table>
              {result.rows.length > 12 && <button type="button" class="btn m-3" onClick={() => setShowAll(!showAll)}>{showAll ? 'Thu gọn' : `Xem đủ ${result.rows.length} kỳ`}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
