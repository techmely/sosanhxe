import { useEffect, useState } from 'preact/hooks';
import { listProvinces } from '../lib/fees';
import { DEFAULT_PROVINCE, getProvince, onProvinceChange, setProvince } from '../lib/province-store';

export default function ProvinceSelect({ id = 'province-select' }: { id?: string }) {
  const [value, setValue] = useState(DEFAULT_PROVINCE);
  useEffect(() => {
    setValue(getProvince());
    return onProvinceChange(setValue);
  }, []);
  return (
    <label class="province-select">
      <span class="sr-only">Tỉnh/thành đăng ký xe</span>
      <select id={id} value={value} onChange={(e) => setProvince((e.target as HTMLSelectElement).value)} aria-label="Tỉnh/thành đăng ký xe">
        {listProvinces().map((p) => <option value={p.id} key={p.id}>{p.name}</option>)}
      </select>
    </label>
  );
}
