import { describe, expect, it } from 'vitest';
import { RADAR_AXES, radarScores, scoreForQuiz, type QuizAnswers } from '../../src/lib/scoring';
import type { CatalogRow } from '../../src/lib/catalog';

const row = (o: Partial<CatalogRow>): CatalogRow => ({
  id: 'a', modelId: 'm', model: 'M', brandId: 'b', brand: 'B', name: 'n', year: 2025, href: '/', price: 700_000_000, priceUpdatedAt: null,
  priceSource: null, segmentId: 's', segmentLabel: 'S', body: 'suv', origin: null, powertrain: ['ice'], gearbox: null, drive: null, seats: 5,
  lengthMm: 4300, widthMm: null, heightMm: null, wheelbaseMm: null, clearanceMm: null, curbKg: null, trunkL: null, hp: null, torque: null,
  fuelCombined: null, batteryKwh: null, rangeKm: null, airbags: null, adasCount: null, ncapStars: null, screenInch: null, warrantyYears: null, ...o,
});
const ans = (o: Partial<QuizAnswers> = {}): QuizAnswers => ({ budgetMax: null, people: 4, usage: 'city', priority: 'economy', energy: 'any', canCharge: true, ...o });

describe('quiz scoring', () => {
  it('excludes cars above budget and EVs when no charging; ranks the rest with reasons', () => {
    const rows = [
      row({ id: 'cheap', price: 500_000_000, fuelCombined: 5.5 }),
      row({ id: 'pricey', price: 1_200_000_000, fuelCombined: 5 }),
      row({ id: 'ev', price: 600_000_000, powertrain: ['bev'] }),
    ];
    const r = scoreForQuiz(rows, ans({ budgetMax: 800_000_000, canCharge: false }));
    expect(r.map((x) => x.row.id)).toEqual(['cheap']);
    expect(r[0].reasons).toContain('Tiết kiệm nhiên liệu');
    expect(scoreForQuiz(rows, ans({ energy: 'ev' })).map((x) => x.row.id)).toEqual(['ev']);
  });
  it('returns at most 5 and treats missing data as neutral', () => {
    const rows = Array.from({ length: 8 }, (_, i) => row({ id: `c${i}`, price: 500_000_000 + i }));
    const r = scoreForQuiz(rows, ans({ budgetMax: 900_000_000 }));
    expect(r).toHaveLength(5);
    expect(r[0].score).toBeGreaterThanOrEqual(0);
  });
});

describe('radar scores', () => {
  it('normalises within peers and returns null with no data', () => {
    const peers = [row({ id: 'a', hp: 100 }), row({ id: 'b', hp: 200 })];
    const s = radarScores(peers[1], peers);
    expect(s['Hiệu năng']).toBe(100);
    expect(radarScores(peers[0], peers)['Hiệu năng']).toBe(0);
    expect(s['Tiết kiệm']).toBeNull();
    expect(RADAR_AXES).toHaveLength(6);
  });
});
