import { formatVnd } from './format';
import type { Specs } from './types';

export interface SpecField {
  key: string;
  label: string;
  get: (s: Specs) => number | string | boolean | string[] | null | undefined;
  unit?: string;
}
export interface SpecGroup {
  id: string;
  title: string;
  fields: SpecField[];
}

const f = (key: string, label: string, get: SpecField['get'], unit?: string): SpecField => ({ key, label, get, unit });

export const SPEC_GROUPS: SpecGroup[] = [
  { id: 'dimensions', title: 'Kích thước', fields: [
    f('length', 'Dài', (s) => s.dimensions?.length_mm, 'mm'), f('width', 'Rộng', (s) => s.dimensions?.width_mm, 'mm'),
    f('height', 'Cao', (s) => s.dimensions?.height_mm, 'mm'), f('wheelbase', 'Chiều dài cơ sở', (s) => s.dimensions?.wheelbase_mm, 'mm'),
    f('clearance', 'Khoảng sáng gầm', (s) => s.dimensions?.ground_clearance_mm, 'mm'), f('curb', 'Khối lượng không tải', (s) => s.dimensions?.curb_weight_kg, 'kg'),
    f('gross', 'Khối lượng toàn tải', (s) => s.dimensions?.gross_weight_kg, 'kg'), f('turning', 'Bán kính quay vòng', (s) => s.dimensions?.turning_radius_m, 'm'),
    f('seats', 'Số chỗ', (s) => s.dimensions?.seats), f('trunk', 'Khoang hành lý', (s) => s.dimensions?.trunk_l, 'L'),
    f('tank', 'Bình nhiên liệu', (s) => s.dimensions?.fuel_tank_l, 'L'),
  ] },
  { id: 'engine', title: 'Động cơ / Pin', fields: [
    f('etype', 'Loại động cơ', (s) => s.engine?.type), f('ecc', 'Dung tích', (s) => s.engine?.displacement_cc, 'cc'),
    f('ecyl', 'Số xy lanh', (s) => s.engine?.cylinders), f('easp', 'Nạp khí', (s) => s.engine?.aspiration),
    f('hp', 'Công suất', (s) => s.engine?.power_hp, 'hp'), f('torque', 'Mô-men xoắn', (s) => s.engine?.torque_nm, 'Nm'),
    f('hybrid', 'Công suất hệ thống hybrid', (s) => s.hybrid_system_power_hp, 'hp'),
    f('motor', 'Công suất mô-tơ điện', (s) => s.electric?.motor_power_kw, 'kW'), f('battery', 'Dung lượng pin', (s) => s.electric?.battery_kwh, 'kWh'),
    f('range', 'Quãng đường', (s) => s.electric?.range_km, 'km'), f('rangestd', 'Chuẩn quãng đường', (s) => s.electric?.range_standard),
    f('dc', 'Sạc nhanh DC', (s) => s.electric?.dc_fast_kw, 'kW'), f('ac', 'Sạc AC', (s) => s.electric?.ac_kw, 'kW'),
    f('lease', 'Thuê pin', (s) => s.electric?.battery_lease_available),
    f('fuelc', 'Tiêu hao hỗn hợp', (s) => s.fuel_consumption_l100km?.combined, 'L/100km'),
    f('fuelu', 'Tiêu hao trong đô thị', (s) => s.fuel_consumption_l100km?.urban, 'L/100km'),
    f('fuele', 'Tiêu hao ngoài đô thị', (s) => s.fuel_consumption_l100km?.extra_urban, 'L/100km'),
  ] },
  { id: 'drivetrain', title: 'Hộp số & Dẫn động', fields: [
    f('gear', 'Hộp số', (s) => s.transmission?.type), f('gears', 'Số cấp', (s) => s.transmission?.gears), f('drive', 'Dẫn động', (s) => s.drivetrain),
  ] },
  { id: 'chassis', title: 'Khung gầm & Treo', fields: [
    f('platform', 'Nền tảng', (s) => s.chassis?.platform), f('constr', 'Kết cấu', (s) => s.chassis?.construction),
    f('sf', 'Treo trước', (s) => s.chassis?.suspension_front), f('sr', 'Treo sau', (s) => s.chassis?.suspension_rear),
    f('bf', 'Phanh trước', (s) => s.chassis?.brakes_front), f('br', 'Phanh sau', (s) => s.chassis?.brakes_rear),
    f('steer', 'Trợ lực lái', (s) => s.chassis?.steering), f('tire', 'Lốp', (s) => s.wheels?.tire_size), f('rim', 'Mâm', (s) => s.wheels?.rim_inch, 'inch'),
  ] },
  { id: 'safety', title: 'An toàn', fields: [
    f('airbags', 'Túi khí', (s) => s.safety?.airbags), f('abs', 'ABS', (s) => s.safety?.abs), f('esc', 'Cân bằng điện tử', (s) => s.safety?.esc),
    f('hill', 'Hỗ trợ khởi hành ngang dốc', (s) => s.safety?.hill_assist), f('cam', 'Camera', (s) => s.safety?.camera === undefined || s.safety?.camera === null ? null : s.safety.camera === 0 ? 'Không' : s.safety.camera === 360 ? '360°' : '1 camera'),
    f('adas', 'ADAS', (s) => s.safety?.adas), f('ncap', 'ASEAN NCAP', (s) => (s.safety?.ncap?.stars ?? null), 'sao'),
  ] },
  { id: 'comfort', title: 'Tiện nghi', fields: [
    f('screen', 'Màn hình', (s) => s.comfort?.screen_inch, 'inch'), f('cp', 'Apple CarPlay', (s) => s.comfort?.apple_carplay), f('aa', 'Android Auto', (s) => s.comfort?.android_auto),
    f('spk', 'Số loa', (s) => s.comfort?.sound_speakers), f('clim', 'Điều hòa', (s) => s.comfort?.climate), f('sun', 'Cửa sổ trời', (s) => s.comfort?.sunroof),
    f('seat', 'Chất liệu ghế', (s) => s.comfort?.seat_material), f('pds', 'Ghế lái chỉnh điện', (s) => s.comfort?.power_driver_seat),
    f('vent', 'Ghế thông gió', (s) => s.comfort?.ventilated_seats), f('push', 'Khởi động nút bấm', (s) => s.comfort?.push_start),
  ] },
  { id: 'warranty', title: 'Bảo hành', fields: [f('wy', 'Thời gian', (s) => s.warranty?.years, 'năm'), f('wk', 'Số km', (s) => s.warranty?.km, 'km')] },
];

const ADAS_LABEL: Record<string, string> = { acc: 'ACC', lka: 'LKA', lda: 'LDA', aeb: 'AEB', bsm: 'BSM', rcta: 'RCTA', auto_high_beam: 'Pha tự động' };

export function fieldValue(field: SpecField, specs: Specs): string | null {
  const v = field.get(specs);
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 'Có' : 'Không';
  if (Array.isArray(v)) return v.length ? v.map((x) => ADAS_LABEL[x] ?? x).join(', ') : 'Không';
  return field.unit ? `${typeof v === 'number' ? v.toLocaleString('vi-VN') : v} ${field.unit}` : String(v);
}

/** Field keys whose rendered value differs between at least two variants (missing counts as different from present). */
export function differingKeys(specsList: Specs[]): Set<string> {
  const keys = new Set<string>();
  if (specsList.length < 2) return keys;
  for (const g of SPEC_GROUPS) {
    for (const fd of g.fields) {
      const vals = specsList.map((s) => fieldValue(fd, s));
      if (new Set(vals).size > 1) keys.add(fd.key);
    }
  }
  return keys;
}

export function groupHasData(group: SpecGroup, specsList: Specs[]): boolean {
  return specsList.some((s) => group.fields.some((fd) => fieldValue(fd, s) !== null));
}

export { formatVnd };
