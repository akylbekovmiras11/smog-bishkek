// Расчёты по истории. Здесь нет догадок: каждое число — среднее, минимум или максимум настоящих замеров, рядом всегда видно, сколько часов в нём.
import type { DistrictId, History } from './types';

export const HOUR = 36e5, DAY = 24 * HOUR, TZ = 6 * HOUR;
export interface Row { t: number; v: Record<DistrictId, number | null> }
const memo = new WeakMap<History, { rows: Row[]; by: Map<number, Row> }>();
function index(h: History) {
  let m = memo.get(h); if (m) return m;
  const by = new Map(h.rows.map(r => { const t = new Date(r[0]).getTime(); return [t, { t, v: Object.fromEntries(h.ids.map((id, i) => [id, r[i + 1]])) as Row['v'] }] as const; }));
  // Пропущенные часы остаются в ряду пустыми, а не выбрасываются
  const T = [...by.keys()].sort((a, b) => a - b), rows: Row[] = [], none = Object.fromEntries(h.ids.map(id => [id, null])) as Row['v'];
  if (T.length) for (let t = T[0]; t <= T[T.length - 1]; t += HOUR) rows.push(by.get(t) ?? { t, v: none });
  m = { rows, by }; memo.set(h, m); return m;
}
export const rowsOf = (h: History | null): Row[] => h ? index(h).rows : [];
export const at = (h: History | null, t: number): Row | undefined => h ? index(h).by.get(t) : undefined;

export const r1 = (v: number) => Math.round(v * 10) / 10;
export const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
export const cityOf = (r: Row, ids: DistrictId[]) => { const v = ids.map(i => r.v[i]).filter(x => x !== null); return v.length ? r1(mean(v)) : null; };

export interface Sum { mean: number; min: number; max: number; minT: number; maxT: number; n: number; of: number }
/** Итог за промежуток [from, to). of — сколько часов должно было быть, n — сколько есть. */
export function sum(rows: Row[], get: (r: Row) => number | null, from: number, to: number): Sum | null {
  const l = rows.filter(r => r.t >= from && r.t < to).flatMap(r => { const v = get(r); return v === null ? [] : [{ t: r.t, v }]; }); if (!l.length) return null;
  const lo = l.reduce((a, b) => b.v < a.v ? b : a), hi = l.reduce((a, b) => b.v > a.v ? b : a);
  return { mean: r1(mean(l.map(q => q.v))), min: lo.v, max: hi.v, minT: lo.t, maxT: hi.t, n: l.length, of: Math.round((to - from) / HOUR) };
}
export const dayKey = (t: number) => new Date(t + TZ).toISOString().slice(0, 10);
export const dayStart = (key: string) => new Date(`${key}T00:00:00Z`).getTime() - TZ;
export const hourOfDay = (t: number) => new Date(t + TZ).getUTCHours();

/** Сохраняет файл у посетителя. Числа берутся из уже загруженной истории. */
export function save(name: string, text: string, type: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
