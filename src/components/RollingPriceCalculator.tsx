import { useEffect, useMemo, useState } from 'preact/hooks';
import type { CatalogRow } from '../lib/catalog';
import { calculateRollingPrice, getFeeWarningMessage, getProvinceName, getRegistrationTaxRateFor } from '../lib/fees';
import { formatVnd } from '../lib/format';
import { getProvince, onProvinceChange } from '../lib/province-store';
import { primaryPowertrain } from '../lib/tco';
import ProvinceSelect from './ProvinceSelect';

export default function RollingPriceCalculator({ rows, today }: { rows: CatalogRow[]; today: string }) {
  const priced = useMemo(() => rows.filter((r) => r.price !== null), [rows]);
  const [variantId, setVariantId] = useState(priced[0]?.id ?? '');
  const [province, setProv] = useState('ha-noi');
  const [customPrice, setCustomPrice] = useState('');
  const [bodyIns, setBodyIns] = useState(false);
  const [bodyRate, setBodyRate] = useState('1.5');
  const [service, setService] = useState(false);
  const [serviceFee, setServiceFee] = useState('');

  useEffect(() => {
    setProv(getProvince());
    const q = new URLSearchParams(location.search).get('v');
    if (q) setVariantId(q);
    return onProvinceChange(setProv);
  }, []);

  const row = rows.find((r) => r.id === variantId);
  const price = customPrice ? Number(customPrice.replace(/\D/g, '')) : row?.price ?? null;
  const warning = getFeeWarningMessage();
  const result = useMemo(() => {
    if (!row || row.price === null) return null;
    return calculateRollingPrice({
      listedPriceVnd: row.price,
      taxablePriceVnd: price ?? row.price,
      province, powertrain: primaryPowertrain(row), seats: row.seats ?? 5, calculationDate: today,
      optionalBodyInsuranceRate: bodyIns ? Number(bodyRate.replace(',', '.')) / 100 : undefined,
      optionalServiceFee: service ? Number(serviceFee.replace(/\D/g, '')) || 0 : undefined,
    });
  }, [row, price, province, bodyIns, bodyRate, service, serviceFee, today]);

  const line = (label: string, v: number, hint?: string) => (
    <tr class="border-t border-slate-100"><td class="p-3">{label}{hint && <span class="block text-xs text-slate-500">{hint}</span>}</td><td class="p-3 text-right font-semibold">{formatVnd(v)}</td></tr>
  );

  return (
    <div class="grid gap-6 md:grid-cols-[360px_1fr]">
      <form class="panel space-y-4" onSubmit={(e) => e.preventDefault()}>
        <label class="block text-sm font-semibold">Xe / phiên bản
          <select class="field" value={variantId} onChange={(e) => setVariantId((e.target as HTMLSelectElement).value)}>
            {rows.map((r) => <option value={r.id} key={r.id} disabled={r.price === null}>{r.brand} {r.model.replace(r.brand, '').trim()} {r.name} {r.year}{r.price === null ? ' (chưa có giá)' : ''}</option>)}
          </select>
        </label>
        <div class="text-sm font-semibold">Tỉnh/thành <ProvinceSelect id="calc-province" /></div>
        <label class="block text-sm font-semibold">Giá tính trước bạ (mặc định = giá niêm yết)
          <input class="field" inputMode="numeric" placeholder={row?.price ? String(row.price) : ''} value={customPrice} onInput={(e) => setCustomPrice((e.target as HTMLInputElement).value)} />
        </label>
        <label class="flex items-center gap-2 text-sm"><input type="checkbox" checked={bodyIns} onChange={(e) => setBodyIns((e.target as HTMLInputElement).checked)} /> Bảo hiểm vật chất</label>
        {bodyIns && <label class="block text-sm">Tỷ lệ (% giá xe)<input class="field" value={bodyRate} onInput={(e) => setBodyRate((e.target as HTMLInputElement).value)} /></label>}
        <label class="flex items-center gap-2 text-sm"><input type="checkbox" checked={service} onChange={(e) => setService((e.target as HTMLInputElement).checked)} /> Phí dịch vụ đăng ký</label>
        {service && <label class="block text-sm">Số tiền (₫)<input class="field" inputMode="numeric" value={serviceFee} onInput={(e) => setServiceFee((e.target as HTMLInputElement).value)} /></label>}
      </form>
      <div>
        {warning && <p class="warn" role="note">⚠️ Biểu phí chỉ mang tính tham khảo. {warning}</p>}
        {!result || !row ? <p class="panel">Chưa có dữ liệu giá cho phiên bản này nên chưa thể tính lăn bánh.</p> : (
          <div class="panel overflow-hidden p-0">
            <table class="w-full text-sm"><tbody>
              {line('Giá niêm yết', result.listedPriceVnd)}
              {line('Lệ phí trước bạ', result.registrationTaxVnd, `${(getRegistrationTaxRateFor(province, primaryPowertrain(row), today) * 100).toFixed(1).replace('.', ',')}% × ${formatVnd(result.taxablePriceVnd)} · ${getProvinceName(province)}`)}
              {line('Phí cấp biển số', result.plateFeeVnd)}
              {line('Phí đăng kiểm', result.inspectionFeeVnd)}
              {line('Phí bảo trì đường bộ (12 tháng)', result.roadMaintenanceVnd)}
              {line('Bảo hiểm TNDS bắt buộc', result.compulsoryInsuranceVnd, `${row.seats ?? 5} chỗ`)}
              {bodyIns && line('Bảo hiểm vật chất', result.bodyInsuranceVnd)}
              {service && line('Phí dịch vụ', result.serviceFeeVnd)}
              <tr class="border-t-2 border-slate-300 bg-slate-50"><td class="p-3 font-bold">Giá lăn bánh ước tính</td><td class="p-3 text-right text-lg font-extrabold text-blue-700">{formatVnd(result.totalVnd)}</td></tr>
            </tbody></table>
            <p class="p-3 text-xs text-slate-500">Giá niêm yết tham khảo{row.priceUpdatedAt ? `, cập nhật ${row.priceUpdatedAt}` : ''}. Giá thực tế liên hệ đại lý.</p>
          </div>
        )}
      </div>
    </div>
  );
}
