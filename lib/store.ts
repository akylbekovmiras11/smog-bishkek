// Единый слой данных: карта, шкала, совет, график, школы и источники читают показатели только отсюда.
import { useSyncExternalStore } from 'react';
import { districtReading, FRESH_HOURS, hours, IDS, LANGS } from './air';
import { at as rowAt } from './stats';
import type { Daily, DistrictId, History, Lang, Live, Own, Period, Reading, RGB, Status, Weather } from './types';

export * from './air';
export const PDK = 35;            // мкг/м³, норма, с которой сравнивает Гидромет
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const BOT = 'https://t.me/smogbishkek11_bot';
export const HYDRO = 'https://www.meteo.kg/air-quality';
// Показания и историю собирает GitHub Actions в ветку smog-data. Если сайт запущен с сервером, свежие числа берутся из /api/live.
// Последняя страховка — копия в public/data.
const FEED = 'https://raw.githubusercontent.com/akylbekovmiras11/smog-bishkek/smog-data/';

// Сводки Гидромета: x — во сколько раз PM2.5 отличается от нормы, концентрация = x × 35.
export const PERIODS: Record<string, Period> = {
  o29: { ru: '29 октября, 08:00', ky: '29-октябрь, 08:00', en: '29 October, 08:00', type: 'moment', x: { len: .67, per: .81, sve: 1.21, okt: .60 }, url: 'https://24.kg/article/opasnye-chasticy-v-vozduhe-kyrgyzgidromet-soobshil-o-prevyshenii-normy' },
  o30: { ru: '30 октября', ky: '30-октябрь', en: '30 October', type: 'day', x: { len: .34, per: .47, sve: .82, okt: .31 }, url: 'https://open.kg/news/political-news/133733-posle-vcherashnego-zagrjaznenija-vozduh-v-bishkeke-ochistilsja-dannye-kyrgyzgidrometa.html' },
  d03: { ru: '27 ноября – 3 декабря', ky: '27-ноябрь – 3-декабрь', en: '27 November – 3 December', type: 'week', x: { len: 1.33, per: 1.68, sve: 1.84, okt: 1.33 }, url: 'https://caravan-info.kg/ru/ecology/720608-bishkek-vozglavil-mirovoy-reyting-gorodov-s-samym-zagryaznennym-vozduhom-index-aqi-dostig-521.html' },
  d17: { ru: '11–17 декабря', ky: '11–17-декабрь', en: '11–17 December', type: 'week', x: { len: 3.4, per: 3.91, sve: 4.2, okt: 3.31 }, url: 'https://24.kg/article/v-bishkeke-koncentraciya-chastic-pm25-prevysila-normu-v-42-raza' },
};
export const SOURCES = [
  { id: 'hydro', status: 'LIVE', url: HYDRO },
  { id: 'own', status: 'LIMITED', url: null },
  { id: 'move', status: 'OFFLINE', url: 'https://24.kg/en/article/bishkek-in-smog-as-movegreen-air-sensor-network-shrinks' },
  { id: 'city', status: 'PLAN', url: 'https://timesca.com/bishkek-plans-18-air-quality-monitoring-stations-as-winter-smog-worsens/' },
] as const;

/** То, что запоминается в браузере посетителя. */
export interface Prefs { mode: string; sel: DistrictId; lang: Lang; fx: boolean; own: Partial<Record<DistrictId, Own>>; school: string; range: number; off: DistrictId[] }
export interface State extends Prefs { ready: boolean; live: Live | null; history: History | null; daily: Daily | null; weather: Weather | null; at: number; now: number }

const KEY = 'smog-bishkek-v3', PREFS = ['mode', 'sel', 'lang', 'fx', 'own', 'school', 'range', 'off'] as const;
const initial: State = { mode: 'live', sel: 'sve', lang: 'ru', fx: true, own: {}, school: '', range: 24, off: [], ready: false, live: null, history: null, daily: null, weather: null, at: 0, now: 0 };
let state = initial;
const subs = new Set<() => void>();
const emit = (patch: Partial<State>) => { state = { ...state, ...patch, now: Date.now() }; subs.forEach(f => f()); };

export function set(patch: Partial<Prefs>) {
  emit(patch);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(PREFS.map(k => [k, k === 'mode' && state.mode === 'hist' ? 'live' : state[k]])))); } catch { /* приватный режим */ }
}
/** Машина времени: at — час архива, null возвращает к текущим показаниям. */
export const goTo = (at: number | null) => at === null ? emit({ mode: 'live' }) : emit({ mode: 'hist', at });
export const useSmog = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => initial);

async function pull<T>(urls: string[]): Promise<T | null> {
  for (const url of urls) try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) return await r.json() as T; } catch { /* пробуем следующий адрес */ }
  return null;
}
export async function refresh() {
  const file = <T,>(n: string) => pull<T>([FEED + n, `${BASE}/data/${n}`]);
  const [live, history, daily, weather] = await Promise.all([pull<Live>([...(process.env.NEXT_PUBLIC_PAGES ? [] : [`${BASE}/api/live/`]), FEED + 'live.json', `${BASE}/data/live.json`]), file<History>('history.json'), file<Daily>('daily.json'), file<Weather>('weather.json')]);
  if (live?.districts && history?.rows) {   // дописываем текущий час, если сборщик его ещё не сохранил
    const t = new Date(Math.round(new Date(live.sensors[0].time).getTime() / 36e5) * 36e5).toISOString();
    if (t > (history.rows.at(-1)?.[0] ?? '')) history.rows.push([t, ...history.ids.map(id => live.districts[id]?.pm ?? null)]);
  }
  emit({ ready: true, ...(live?.districts && (!state.live || live.fetched >= state.live.fetched) ? { live } : {}), ...(history?.rows ? { history } : {}), ...(daily?.rows ? { daily } : {}), ...(weather?.rows ? { weather } : {}) });
}
let started = false;
export function start() {
  if (started) return; started = true;
  let p: Partial<Prefs> = {};
  try { p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>; } catch { /* нет сохранений */ }
  const ask = new URLSearchParams(location.search).get('lang') as Lang | null;   // ссылка вида ?lang=en открывает нужный язык
  if (ask && LANGS.includes(ask)) p.lang = ask; else if (p.lang && !LANGS.includes(p.lang)) delete p.lang;
  if (p.sel && !IDS.includes(p.sel)) delete p.sel;
  if (p.mode && p.mode !== 'live' && p.mode !== 'own' && !PERIODS[p.mode]) delete p.mode;
  if (ask) set(p); else emit(p);
  void refresh();
  setInterval(() => emit({}), 6e4); setInterval(refresh, 3e5);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
}

export const liveReading = (s: State, id: DistrictId) => districtReading(s.live, id, s.now);
export function reading(s: State, id: DistrictId): Reading | null {
  if (s.mode === 'live') return liveReading(s, id);
  if (s.mode === 'hist') { const v = rowAt(s.history, s.at)?.v[id] ?? null; return v === null ? null : { pm: v, kind: 'DELAYED', fresh: false, time: new Date(s.at).toISOString(), hist: true }; }
  const period = PERIODS[s.mode];
  if (period) return { pm: Math.round(period.x[id] * PDK * 10) / 10, kind: 'DELAYED', fresh: false, time: null, period };
  const o = s.own[id]; if (!o) return null;
  const fresh = hours(s.now, o.time) <= FRESH_HOURS;
  return { ...o, fresh, kind: fresh ? 'LIMITED' : 'DELAYED' };
}
export function city(s: State): (Reading & { n: number }) | null {
  const all = IDS.map(id => reading(s, id)).filter(r => r !== null); if (!all.length) return null;
  const order: Status[] = ['DELAYED', 'LIMITED', 'LIVE'];
  return { ...all[0], n: all.length, pm: Math.round(all.reduce((a, r) => a + r.pm, 0) / all.length * 10) / 10, fresh: all.every(r => r.fresh), kind: order.find(k => all.some(r => r.kind === k))!, time: all.map(r => r.time).filter(t => t !== null).sort()[0] ?? null };
}
/** Живые датчики не старше трёх часов и общий статус источника. */
export function feed(s: State): { sensors: Live['sensors']; status: Status } {
  const l = s.live?.sensors ?? [], h = l.length ? hours(s.now, l[0].time) : Infinity;
  return { sensors: h <= FRESH_HOURS ? l : [], status: h <= 1.75 ? 'LIVE' : l.length ? 'DELAYED' : 'OFFLINE' };
}

const RAMP: [number, RGB][] = [[0, [82, 199, 140]], [15, [82, 199, 140]], [35, [241, 199, 91]], [55, [241, 139, 69]], [100, [233, 86, 86]], [250, [229, 74, 78]], [450, [210, 68, 108]]];
export const GRAY = 'rgb(150,160,172)';
export function color(pm: number | null): RGB {
  if (pm === null) return [96, 108, 122];
  for (let i = 1; i < RAMP.length; i++) if (pm <= RAMP[i][0]) { const [x, a] = RAMP[i - 1], [y, b] = RAMP[i], t = (pm - x) / (y - x); return a.map((v, j) => Math.round(v + (b[j] - v) * t)) as RGB; }
  return RAMP[RAMP.length - 1][1];
}
export const css = (r: { pm: number } | null) => r ? `rgb(${color(r.pm)})` : GRAY;
