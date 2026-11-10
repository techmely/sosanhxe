export interface IndexRow {
  id: string; model_id: string; model: string; variant: string; year: number; brand: string; body: string;
  segment: string; segment_label: string; price: number | null; origin: string | null; powertrain: string[];
  seats: number | null; gearbox: string | null; drive: string | null; hp: number | null; clearance: number | null;
  airbags: number | null; adas: number | null; ncap: number | null;
}

export interface Filters {
  q: string;
  priceMin: number | null; priceMax: number | null;
  brands: string[]; bodies: string[]; segments: string[]; powertrains: string[]; gearboxes: string[]; drives: string[]; origins: string[];
  seats: number | null;
  hpMin: number | null; clearanceMin: number | null; airbagsMin: number | null;
  adas: boolean; ncapMin: number | null;
}

export const EMPTY_FILTERS: Filters = {
  q: '', priceMin: null, priceMax: null, brands: [], bodies: [], segments: [], powertrains: [], gearboxes: [], drives: [], origins: [],
  seats: null, hpMin: null, clearanceMin: null, airbagsMin: null, adas: false, ncapMin: null,
};

const LIST_KEYS = ['brands', 'bodies', 'segments', 'powertrains', 'gearboxes', 'drives', 'origins'] as const;
const NUM_KEYS = ['priceMin', 'priceMax', 'seats', 'hpMin', 'clearanceMin', 'airbagsMin', 'ncapMin'] as const;

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  for (const k of LIST_KEYS) if (f[k].length) p.set(k, f[k].join(','));
  for (const k of NUM_KEYS) if (f[k] !== null) p.set(k, String(f[k]));
  if (f.adas) p.set('adas', '1');
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function filtersFromQuery(search: string): Filters {
  const p = new URLSearchParams(search);
  const f: Filters = { ...EMPTY_FILTERS, q: p.get('q') ?? p.get('query') ?? '' };
  for (const k of LIST_KEYS) f[k] = (p.get(k) ?? '').split(',').filter(Boolean);
  for (const k of NUM_KEYS) {
    const v = p.get(k);
    f[k] = v !== null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : null;
  }
  f.adas = p.get('adas') === '1';
  return f;
}

/** A null field never satisfies an active constraint on it (we do not guess missing data). */
export function applyFilters(rows: IndexRow[], f: Filters): IndexRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => {
    if (q && !`${r.model} ${r.variant} ${r.brand}`.toLowerCase().includes(q)) return false;
    if (f.priceMin !== null && (r.price === null || r.price < f.priceMin)) return false;
    if (f.priceMax !== null && (r.price === null || r.price > f.priceMax)) return false;
    if (f.brands.length && !f.brands.includes(r.brand)) return false;
    if (f.bodies.length && !f.bodies.includes(r.body)) return false;
    if (f.segments.length && !f.segments.includes(`${r.body}-hang-${r.segment.toLowerCase()}`)) return false;
    if (f.powertrains.length && !r.powertrain.some((p) => f.powertrains.includes(p))) return false;
    if (f.gearboxes.length && (!r.gearbox || !f.gearboxes.includes(r.gearbox))) return false;
    if (f.drives.length && (!r.drive || !f.drives.includes(r.drive))) return false;
    if (f.origins.length && (!r.origin || !f.origins.includes(r.origin))) return false;
    if (f.seats !== null && r.seats !== f.seats) return false;
    if (f.hpMin !== null && (r.hp === null || r.hp < f.hpMin)) return false;
    if (f.clearanceMin !== null && (r.clearance === null || r.clearance < f.clearanceMin)) return false;
    if (f.airbagsMin !== null && (r.airbags === null || r.airbags < f.airbagsMin)) return false;
    if (f.adas && (r.adas === null || r.adas < 1)) return false;
    if (f.ncapMin !== null && (r.ncap === null || r.ncap < f.ncapMin)) return false;
    return true;
  });
}
