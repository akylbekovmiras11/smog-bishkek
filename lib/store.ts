// Единый слой данных: карта, шкала, совет, график, школы и источники читают показатели только отсюда.
import { useSyncExternalStore } from 'react';
import type { DistrictId, History, Lang, Live, Own, Period, Reading, RGB, Status } from './types';

export const WHO_DAY = 15;        // мкг/м³, суточный ориентир ВОЗ 2021 года
export const PDK = 35;            // мкг/м³, норма, с которой сравнивает Гидромет
export const FRESH_HOURS = 3;     // после этого срока совет не показываем
export const IDS: DistrictId[] = ['len', 'per', 'sve', 'okt'];
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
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
export interface State extends Prefs { ready: boolean; live: Live | null; history: History | null; now: number }

export const LANGS: Lang[] = ['ru', 'ky', 'en'];
const KEY = 'smog-bishkek-v3', PREFS = ['mode', 'sel', 'lang', 'fx', 'own', 'school', 'range', 'off'] as const;
const initial: State = { mode: 'live', sel: 'sve', lang: 'ru', fx: true, own: {}, school: '', range: 24, off: [], ready: false, live: null, history: null, now: 0 };
let state = initial;
const subs = new Set<() => void>();
const emit = (patch: Partial<State>) => { state = { ...state, ...patch, now: Date.now() }; subs.forEach(f => f()); };

export function set(patch: Partial<Prefs>) {
  emit(patch);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(PREFS.map(k => [k, state[k]])))); } catch { /* приватный режим */ }
}
export const useSmog = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => initial);

async function pull<T>(urls: string[]): Promise<T | null> {
  for (const url of urls) try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) return await r.json() as T; } catch { /* пробуем следующий адрес */ }
  return null;
}
export async function refresh() {
  const [live, history] = await Promise.all([pull<Live>([...(process.env.NEXT_PUBLIC_PAGES ? [] : [`${BASE}/api/live/`]), FEED + 'live.json', `${BASE}/data/live.json`]), pull<History>([FEED + 'history.json', `${BASE}/data/history.json`])]);
  if (live?.districts && history?.rows) {   // дописываем текущий час, если сборщик его ещё не сохранил
    const t = new Date(Math.round(new Date(live.sensors[0].time).getTime() / 36e5) * 36e5).toISOString();
    if (t > (history.rows.at(-1)?.[0] ?? '')) history.rows.push([t, ...history.ids.map(id => live.districts[id]?.pm ?? null)]);
  }
  emit({ ready: true, ...(live?.districts && (!state.live || live.fetched >= state.live.fetched) ? { live } : {}), ...(history?.rows ? { history } : {}) });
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

export const percent = (pm: number) => Math.round(pm / WHO_DAY * 100);
const hours = (now: number, t: string) => (now - new Date(t).getTime()) / 36e5;

export function liveReading(s: State, id: DistrictId): Reading | null {
  const d = s.live?.districts[id]; if (!d) return null;
  const h = hours(s.now, d.time);
  return { pm: d.pm, time: d.time, live: { n: d.n, min: d.min, max: d.max }, fresh: h <= FRESH_HOURS, kind: h > 1.75 ? 'DELAYED' : d.n < 3 ? 'LIMITED' : 'LIVE' };
}
export function reading(s: State, id: DistrictId): Reading | null {
  if (s.mode === 'live') return liveReading(s, id);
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

// Уровни советов. 15 — ВОЗ; 35,5 / 55,5 / 125,5 — школьные рекомендации штата Вашингтон и шкала EPA; 251 — «высшая опасность» Гидромета.
export const band = (pm: number) => pm <= 15 ? 0 : pm < 35.5 ? 1 : pm < 55.5 ? 2 : pm < 125.5 ? 3 : pm < 251 ? 4 : 5;
export const LIGHT = 'ggorrr';   // цвет совета для каждого уровня

const RAMP: [number, RGB][] = [[0, [101, 201, 154]], [15, [101, 201, 154]], [35, [226, 196, 96]], [55, [255, 155, 66]], [100, [255, 69, 69]], [250, [232, 44, 62]], [420, [236, 52, 104]]];
export const GRAY = 'rgb(150,160,172)';
export function color(pm: number | null): RGB {
  if (pm === null) return [96, 108, 122];
  for (let i = 1; i < RAMP.length; i++) if (pm <= RAMP[i][0]) { const [x, a] = RAMP[i - 1], [y, b] = RAMP[i], t = (pm - x) / (y - x); return a.map((v, j) => Math.round(v + (b[j] - v) * t)) as RGB; }
  return RAMP[RAMP.length - 1][1];
}
export const css = (r: { pm: number } | null) => r ? `rgb(${color(r.pm)})` : GRAY;
