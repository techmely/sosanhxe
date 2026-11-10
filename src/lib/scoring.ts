import type { CatalogRow } from './catalog';

export const RADAR_AXES = ['Hiệu năng', 'Tiết kiệm', 'Không gian', 'An toàn', 'Tiện nghi', 'Giá trị/giá tiền'] as const;
export type RadarAxis = (typeof RADAR_AXES)[number];

type Metric = { get: (r: CatalogRow) => number | null; invert?: boolean };

const AXIS_METRICS: Record<RadarAxis, Metric[]> = {
  'Hiệu năng': [{ get: (r) => r.hp }, { get: (r) => r.torque }],
  'Tiết kiệm': [{ get: (r) => r.fuelCombined, invert: true }],
  'Không gian': [{ get: (r) => r.wheelbaseMm }, { get: (r) => r.trunkL }, { get: (r) => r.seats }],
  'An toàn': [{ get: (r) => r.airbags }, { get: (r) => r.adasCount }, { get: (r) => r.ncapStars }],
  'Tiện nghi': [{ get: (r) => r.screenInch }, { get: (r) => r.warrantyYears }],
  'Giá trị/giá tiền': [{ get: (r) => (r.price && r.hp ? r.price / r.hp : null), invert: true }],
};

/** 0..100 min-max score within `peers` (same segment). null if no metric has data (never guessed). */
export function radarScores(row: CatalogRow, peers: CatalogRow[]): Record<RadarAxis, number | null> {
  const out = {} as Record<RadarAxis, number | null>;
  for (const axis of RADAR_AXES) {
    const parts: number[] = [];
    for (const m of AXIS_METRICS[axis]) {
      const v = m.get(row);
      if (v === null) continue;
      const vals = peers.map(m.get).filter((x): x is number => x !== null);
      if (vals.length < 2) continue;
      const lo = Math.min(...vals), hi = Math.max(...vals);
      if (hi === lo) continue;
      const t = (v - lo) / (hi - lo);
      parts.push((m.invert ? 1 - t : t) * 100);
    }
    out[axis] = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  }
  return out;
}

// ---- Quiz ------------------------------------------------------------------
export interface QuizAnswers {
  budgetMax: number | null; // VND, listed price
  people: number;
  usage: 'city' | 'highway' | 'mixed';
  priority: 'economy' | 'safety' | 'tech';
  energy: 'any' | 'petrol' | 'ev';
  canCharge: boolean;
}

export interface QuizResult {
  row: CatalogRow;
  score: number;
  reasons: string[];
}

export function scoreForQuiz(rows: CatalogRow[], a: QuizAnswers): QuizResult[] {
  const results: QuizResult[] = [];
  for (const r of rows) {
    const reasons: string[] = [];
    let score = 0;
    let weight = 0;
    const add = (w: number, ok: boolean | null, why: string) => {
      if (ok === null) return; // unknown data: no points, no penalty
      weight += w;
      if (ok) {
        score += w;
        reasons.push(why);
      }
    };
    if (a.budgetMax !== null) {
      if (r.price !== null && r.price > a.budgetMax) continue; // hard filter
      add(3, r.price === null ? null : true, 'Nằm trong ngân sách');
    }
    if (a.energy === 'ev' && !r.powertrain.includes('bev') && !r.powertrain.includes('phev')) continue;
    if (a.energy === 'petrol' && r.powertrain.length === 1 && r.powertrain[0] === 'bev') continue;
    if (r.powertrain.includes('bev') && !a.canCharge && r.powertrain.length === 1) continue; // BEV without charging at home
    add(2, r.seats === null ? null : r.seats >= a.people, `Đủ ${a.people} chỗ`);
    if (a.usage === 'city') add(2, r.lengthMm === null ? null : r.lengthMm <= 4400, 'Nhỏ gọn, hợp đi phố');
    if (a.usage === 'highway') add(2, r.hp === null ? null : r.hp >= 130, 'Công suất tốt cho đường trường');
    if (a.priority === 'economy') add(3, r.fuelCombined === null ? (r.powertrain.includes('bev') ? true : null) : r.fuelCombined <= 6.5, 'Tiết kiệm nhiên liệu');
    if (a.priority === 'safety') add(3, r.adasCount === null && r.ncapStars === null ? null : (r.ncapStars ?? 0) >= 5 || (r.adasCount ?? 0) >= 3, 'An toàn chủ động tốt');
    if (a.priority === 'tech') add(3, r.screenInch === null ? null : r.screenInch >= 10, 'Màn hình lớn, nhiều công nghệ');
    if (weight === 0) continue;
    results.push({ row: r, score: Math.round((score / weight) * 100), reasons });
  }
  return results.sort((x, y) => y.score - x.score || (x.row.price ?? Infinity) - (y.row.price ?? Infinity)).slice(0, 5);
}
