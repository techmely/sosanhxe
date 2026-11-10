import { useState } from 'preact/hooks';
import type { CatalogRow } from '../lib/catalog';
import { formatVnd } from '../lib/format';
import { scoreForQuiz, type QuizAnswers, type QuizResult } from '../lib/scoring';

const INIT: QuizAnswers = { budgetMax: null, people: 4, usage: 'mixed', priority: 'economy', energy: 'any', canCharge: false };
const BUDGETS = [[null, 'Không giới hạn'], [600_000_000, 'Dưới 600 triệu'], [800_000_000, 'Dưới 800 triệu'], [1_000_000_000, 'Dưới 1 tỷ'], [1_500_000_000, 'Dưới 1,5 tỷ']] as const;

export default function Quiz({ rows, base }: { rows: CatalogRow[]; base: string }) {
  const [a, setA] = useState<QuizAnswers>(INIT);
  const [results, setResults] = useState<QuizResult[] | null>(null);
  const radio = <T extends string | number | boolean | null>(name: string, key: keyof QuizAnswers, opts: ReadonlyArray<readonly [T, string]>) => (
    <fieldset class="filter-group"><legend>{name}</legend>
      <div class="flex flex-wrap gap-2">{opts.map(([v, label]) => (
        <label key={String(v)} class={`chip ${a[key] === v ? 'chip-on' : ''}`}>
          <input class="sr-only" type="radio" name={String(key)} checked={a[key] === v} onChange={() => setA({ ...a, [key]: v })} />{label}
        </label>
      ))}</div>
    </fieldset>
  );
  return (
    <div class="grid gap-6 lg:grid-cols-[380px_1fr]">
      <form class="panel space-y-5 self-start" onSubmit={(e) => { e.preventDefault(); setResults(scoreForQuiz(rows, a)); }}>
        {radio('1. Ngân sách (giá niêm yết)', 'budgetMax', BUDGETS)}
        {radio('2. Thường chở bao nhiêu người?', 'people', [[2, '1–2'], [4, '3–4'], [5, '5'], [7, '6–7']] as const)}
        {radio('3. Hay đi đâu?', 'usage', [['city', 'Chủ yếu đi phố'], ['highway', 'Hay đi đường trường'], ['mixed', 'Cả hai']] as const)}
        {radio('4. Ưu tiên nhất', 'priority', [['economy', 'Tiết kiệm'], ['safety', 'An toàn'], ['tech', 'Công nghệ']] as const)}
        {radio('5. Loại nhiên liệu', 'energy', [['any', 'Đều được'], ['petrol', 'Xăng/hybrid'], ['ev', 'Điện']] as const)}
        {radio('6. Có chỗ sạc tại nhà/cơ quan?', 'canCharge', [[true, 'Có'], [false, 'Không']] as const)}
        <button class="btn" type="submit">Gợi ý xe cho tôi</button>
      </form>
      <section aria-live="polite">
        {results === null && <p class="panel text-slate-600">Trả lời 6 câu hỏi rồi bấm “Gợi ý xe cho tôi”.</p>}
        {results !== null && results.length === 0 && <p class="panel">Chưa tìm được xe phù hợp trong dữ liệu hiện có. Thử nới ngân sách hoặc tiêu chí.</p>}
        <ol class="space-y-3">
          {(results ?? []).map((r, i) => (
            <li key={r.row.id} class="panel">
              <div class="flex items-start justify-between gap-3">
                <div><p class="text-xs font-bold text-blue-700">#{i + 1} · {r.score}% phù hợp</p>
                  <a class="text-lg font-extrabold" href={r.row.href}>{r.row.model} {r.row.name}</a>
                  <p class="text-sm text-slate-500">{r.row.segmentLabel}</p></div>
                <strong>{formatVnd(r.row.price)}</strong>
              </div>
              <ul class="mt-2 list-disc pl-5 text-sm text-slate-700">{r.reasons.length ? r.reasons.map((x) => <li key={x}>{x}</li>) : <li>Chưa đủ dữ liệu thông số để nêu lý do cụ thể.</li>}</ul>
              <a class="btn mt-3 inline-block" href={`${base}so-sanh/?v=${[r.row.id, ...(results ?? []).filter((o) => o.row.id !== r.row.id).slice(0, 1).map((o) => o.row.id)].join(',')}`}>So sánh</a>
            </li>
          ))}
        </ol>
        <p class="data-note mt-3">Điểm số chỉ tính trên các tiêu chí mà xe có dữ liệu; tiêu chí thiếu dữ liệu không được cộng hay trừ điểm.</p>
      </section>
    </div>
  );
}
