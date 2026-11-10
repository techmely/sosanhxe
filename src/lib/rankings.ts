import type { CatalogRow } from './catalog';

export interface Ranking {
  id: string;
  title: string;
  note: string;
  rows: Array<{ row: CatalogRow; value: string; sort: number }>;
}

const vnd = (v: number) => `${(v / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`;

/** Derived leaderboards. A row missing any input is excluded (never estimated). */
export function buildRankings(rows: CatalogRow[]): Ranking[] {
  const cheapestPerHp = rows
    .filter((r) => r.price !== null && r.hp)
    .map((r) => ({ row: r, sort: (r.price as number) / (r.hp as number) }))
    .sort((a, b) => a.sort - b.sort);
  const highest = rows
    .filter((r) => r.price !== null && r.price < 800_000_000 && r.clearanceMm !== null)
    .map((r) => ({ row: r, sort: -(r.clearanceMm as number) }))
    .sort((a, b) => a.sort - b.sort);
  const mostAdas = rows
    .filter((r) => r.price !== null && r.price < 1_000_000_000 && r.adasCount !== null)
    .map((r) => ({ row: r, sort: -(r.adasCount as number) }))
    .sort((a, b) => a.sort - b.sort || (a.row.price as number) - (b.row.price as number));
  return [
    { id: 're-nhat-moi-ma-luc', title: 'Rẻ nhất mỗi mã lực', note: 'Giá niêm yết / công suất (hp). Cần có cả giá và công suất.', rows: cheapestPerHp.map((x) => ({ ...x, value: `${vnd(x.sort)}/hp` })) },
    { id: 'gam-cao-duoi-800', title: 'Gầm cao nhất dưới 800 triệu', note: 'Khoảng sáng gầm công bố, giá niêm yết dưới 800 triệu.', rows: highest.map((x) => ({ ...x, value: `${-x.sort} mm` })) },
    { id: 'adas-duoi-1-ty', title: 'Nhiều ADAS nhất dưới 1 tỷ', note: 'Số tính năng ADAS được hãng công bố, giá niêm yết dưới 1 tỷ.', rows: mostAdas.map((x) => ({ ...x, value: `${-x.sort} tính năng` })) },
  ];
}

export interface SafetyEntry { segmentId: string; segmentLabel: string; rows: CatalogRow[] }

/** Safest models per segment by ASEAN NCAP stars, then airbag count. */
export function safetyBySegment(rows: CatalogRow[]): SafetyEntry[] {
  const withNcap = rows.filter((r) => r.ncapStars !== null);
  const groups = new Map<string, SafetyEntry>();
  for (const r of withNcap) {
    const g = groups.get(r.segmentId) ?? { segmentId: r.segmentId, segmentLabel: r.segmentLabel, rows: [] };
    g.rows.push(r);
    groups.set(r.segmentId, g);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    rows: g.rows.sort((a, b) => (b.ncapStars as number) - (a.ncapStars as number) || (b.airbags ?? 0) - (a.airbags ?? 0)),
  }));
}
