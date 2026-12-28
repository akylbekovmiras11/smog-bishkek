// Чтение датчиков Кыргызгидромета. Используют и сервер сайта (app/api/live), и сборщик истории (tools/fetch.ts).
import type { DistrictId, Geo, Live, Sensor } from './types.ts';

export const API = 'https://www.meteo.kg', HOUR = 36e5, MAX_AGE_H = 3;
interface Raw { id: number; name: string; lat: number | string; long: number | string; pm25: string; pm10: string; measurementDate: string }

export async function get<T>(path: string, attempts = 1, timeout = 9000): Promise<T> {
  for (let i = 1; ; i++) try {
    const r = await fetch(API + path, { cache: 'no-store', headers: { 'User-Agent': 'smog-bishkek (school project, github.com/akylbekovmiras11/smog-bishkek)' }, signal: AbortSignal.timeout(timeout) } as RequestInit);
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return await r.json() as T;
  } catch (e) { if (i >= attempts) throw e; await new Promise(ok => setTimeout(ok, 5000 * i)); }
}
const inside = (x: number, y: number, ring: [number, number][]) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const district = (geo: Geo, lon: number, lat: number): DistrictId | null => { const x = (lon - geo.origin[0]) * geo.kx, y = (lat - geo.origin[1]) * geo.ky; return geo.districts.find(d => d.rings.some(r => inside(x, y, r)))?.id ?? null; };
/** Время Гидромета местное, Бишкек. */
export const time = (s: string) => { const t = s.trim(); return new Date(t.replace(' ', 'T') + (t.length === 16 ? ':00' : '') + '+06:00').getTime(); };
export const value = (v: unknown) => { const n = v === '' || v == null ? NaN : Number(v); return n > 0 && n <= 1500 ? n : null; };
export const median = (l: number[]) => { const a = [...l].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
export const r1 = (v: number) => Math.round(v * 10) / 10;

/** Свежие датчики внутри четырёх районов и медиана по каждому району. */
export async function collect(geo: Geo, attempts = 1): Promise<Live> {
  const now = Date.now(), raw = await get<Raw[]>('/air-quality-data.json', attempts);
  if (!Array.isArray(raw)) throw new Error('Гидромет вернул не список датчиков');
  const sensors: Sensor[] = [];
  for (const s of raw) {
    if (!Number.isInteger(s?.id) || typeof s.name !== 'string' || typeof s.measurementDate !== 'string') continue;   // одна испорченная строка не должна ломать весь список
    const d = district(geo, +s.long, +s.lat), pm = value(s.pm25), pm10 = value(s.pm10), t = time(s.measurementDate);
    if (d && pm !== null && now - t < MAX_AGE_H * HOUR && t - now < HOUR) sensors.push({ id: s.id, name: s.name.replace(/[\s\p{Cc}]+/gu, ' ').trim().slice(0, 120), lat: +s.lat, lon: +s.long, d, pm: r1(pm), pm10: pm10 && r1(pm10), time: new Date(t).toISOString() });
  }
  if (!sensors.length) throw new Error('Нет свежих показаний');
  const districts: Live['districts'] = {};
  for (const { id } of geo.districts) {
    const l = sensors.filter(s => s.d === id), v = l.map(s => s.pm);
    if (l.length) districts[id] = { pm: r1(median(v)), n: l.length, min: Math.min(...v), max: Math.max(...v), time: l.map(s => s.time).sort()[0] };
  }
  return { fetched: new Date(now).toISOString(), source: `${API}/air-quality`, districts, sensors };
}
/** Час, к которому относится замер: 12:59 → 13:00. */
export const hourOf = (t: string | number) => new Date(Math.round(new Date(t).getTime() / HOUR) * HOUR).toISOString();
