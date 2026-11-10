import { useEffect, useState } from 'preact/hooks';
import { calculateRollingPrice, getFeeWarningMessage, getProvinceName } from '../lib/fees';
import { formatVnd } from '../lib/format';
import { getProvince, onProvinceChange } from '../lib/province-store';
import { primaryPowertrain } from '../lib/tco';

export default function RollingInline({ price, powertrain, seats, today }: { price: number; powertrain: string[]; seats: number; today: string }) {
  const [province, setProv] = useState('ha-noi');
  useEffect(() => { setProv(getProvince()); return onProvinceChange(setProv); }, []);
  const r = calculateRollingPrice({ listedPriceVnd: price, province, powertrain: primaryPowertrain({ powertrain }), seats, calculationDate: today });
  return (
    <div class="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
      <p>Lăn bánh ước tính tại <strong>{getProvinceName(province)}</strong>: <strong class="text-blue-700">{formatVnd(r.totalVnd)}</strong></p>
      {getFeeWarningMessage() && <p class="data-note mt-1">Biểu phí chỉ mang tính tham khảo.</p>}
    </div>
  );
}
