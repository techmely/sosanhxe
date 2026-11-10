import { listProvinces } from './fees';

const KEY = 'xescope:province';
const EVENT = 'xescope:province-change';
export const DEFAULT_PROVINCE = 'ha-noi';

export function getProvince(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && listProvinces().some((p) => p.id === saved)) return saved;
  } catch {
    /* storage blocked (private mode): fall back to default */
  }
  return DEFAULT_PROVINCE;
}

export function setProvince(id: string): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
}

export function onProvinceChange(cb: (id: string) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
