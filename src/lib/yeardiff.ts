import { formatVnd } from './format';
import { SPEC_GROUPS, fieldValue } from './specs';
import type { ModelYear } from './types';

/** Human-readable changes between two model years, e.g. "2025: thêm phiên bản 1.8HEV, giá 1.8V tăng 20 triệu". */
export function diffYears(prev: ModelYear, next: ModelYear): string[] {
  const lines: string[] = [];
  const prevByName = new Map(prev.variants.map((v) => [v.name, v]));
  const nextByName = new Map(next.variants.map((v) => [v.name, v]));
  for (const [name, v] of nextByName) {
    const before = prevByName.get(name);
    if (!before) { lines.push(`Thêm phiên bản ${name}`); continue; }
    if (before.price_listed_vnd !== null && v.price_listed_vnd !== null && before.price_listed_vnd !== v.price_listed_vnd) {
      const d = v.price_listed_vnd - before.price_listed_vnd;
      lines.push(`${name}: giá ${d > 0 ? 'tăng' : 'giảm'} ${formatVnd(Math.abs(d))} (${formatVnd(before.price_listed_vnd)} → ${formatVnd(v.price_listed_vnd)})`);
    }
    for (const g of SPEC_GROUPS) {
      for (const fd of g.fields) {
        const a = fieldValue(fd, before.specs), b = fieldValue(fd, v.specs);
        if (a !== null && b !== null && a !== b) lines.push(`${name}: ${fd.label} ${a} → ${b}`);
        else if (a === null && b !== null) lines.push(`${name}: bổ sung ${fd.label} (${b})`);
      }
    }
  }
  for (const name of prevByName.keys()) if (!nextByName.has(name)) lines.push(`Ngừng phiên bản ${name}`);
  if (prev.generation !== next.generation && next.generation) lines.push(`Thế hệ: ${prev.generation ?? '—'} → ${next.generation}`);
  return lines;
}
