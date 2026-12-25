// Забирает показания датчиков Кыргызгидромета и пишет live.json и history.json.
// Запуск: node smog-app/tools/fetch.mjs <папка>. Зависимостей нет, нужен Node 20 или новее.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://www.meteo.kg', HOUR = 36e5, KEEP_DAYS = 31, MAX_AGE_H = 3;
const here = dirname(fileURLToPath(import.meta.url)), out = process.argv[2] || join(here, '../public/data');
const geo = JSON.parse(await readFile(join(here, '../public/data/districts.json'), 'utf8')), IDS = geo.districts.map(d => d.id);

async function get(path) {
  for (let i = 0; ; i++) try {
    const r = await fetch(API + path, { headers: { 'User-Agent': 'smog-bishkek (school project, github.com/akylbekovmiras11)' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return await r.json();
  } catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 5000 * (i + 1))); }
}
const inside = (x, y, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const district = (lon, lat) => { const x = (lon - geo.origin[0]) * geo.kx, y = (lat - geo.origin[1]) * geo.ky; return geo.districts.find(d => d.rings.some(r => inside(x, y, r)))?.id ?? null; };
const time = s => new Date(s.trim().replace(' ', 'T') + (s.trim().length === 16 ? ':00' : '') + '+06:00').getTime();   // время Бишкека
const value = v => { const n = v === '' || v == null ? NaN : Number(v); return n > 0 && n <= 1500 ? n : null; };
export const median = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const r1 = v => Math.round(v * 10) / 10;

const now = Date.now(), raw = await get('/air-quality-data.json');
if (!Array.isArray(raw)) throw new Error('Гидромет вернул не список датчиков');
const sensors = raw.map(s => ({ id: s.id, name: s.name.replace(/\s+/g, ' ').trim(), lat: +s.lat, lon: +s.long, d: district(+s.long, +s.lat), pm: value(s.pm25), pm10: value(s.pm10), t: time(s.measurementDate) }))
  .filter(s => s.d && s.pm != null && now - s.t < MAX_AGE_H * HOUR && s.t - now < HOUR);
if (!sensors.length) throw new Error('Нет свежих показаний. Старый файл остаётся, сайт сам покажет, что данные устарели.');

const districts = {};
for (const id of IDS) { const l = sensors.filter(s => s.d === id); if (!l.length) continue;
  districts[id] = { pm: r1(median(l.map(s => s.pm))), n: l.length, min: r1(Math.min(...l.map(s => s.pm))), max: r1(Math.max(...l.map(s => s.pm))), time: new Date(Math.min(...l.map(s => s.t))).toISOString() }; }
const live = { fetched: new Date(now).toISOString(), source: API + '/air-quality', districts, sensors: sensors.map(({ t, ...s }) => ({ ...s, pm: r1(s.pm), pm10: s.pm10 && r1(s.pm10), time: new Date(t).toISOString() })) };

// История: по строке на час, [время, медианы районов в порядке ids]
let hist = null;
for (const p of [join(out, 'history.json'), join(here, '../public/data/history.json')]) if (!hist) try { hist = JSON.parse(await readFile(p, 'utf8')); } catch {}
const rows = new Map((hist?.rows ?? []).map(r => [r[0], r]));
if (!hist) {                                       // первый запуск: берём почасовые данные, которые хранит Гидромет
  const by = {};
  for (const s of sensors) { try { for (const p of await get(`/air-quality-data-for-week.json?pointId=${s.id}&type=PM25`)) { const v = value(p.pm25); if (v == null) continue; const h = Math.round(time(p.measurementDate) / HOUR) * HOUR; ((by[h] ??= {})[s.d] ??= []).push(v); } } catch (e) { console.warn(s.id, e.message); } await new Promise(r => setTimeout(r, 300)); }
  for (const h in by) { const k = new Date(+h).toISOString(); rows.set(k, [k, ...IDS.map(id => by[h][id]?.length ? r1(median(by[h][id])) : null)]); }
}
const k = new Date(Math.round(Math.max(...sensors.map(s => s.t)) / HOUR) * HOUR).toISOString();
rows.set(k, [k, ...IDS.map(id => districts[id]?.pm ?? null)]);
const list = [...rows.values()].filter(r => now - new Date(r[0]) < KEEP_DAYS * 24 * HOUR).sort((a, b) => a[0] < b[0] ? -1 : 1);

await mkdir(out, { recursive: true });
await writeFile(join(out, 'live.json'), JSON.stringify(live));
await writeFile(join(out, 'history.json'), '{"ids":' + JSON.stringify(IDS) + ',"rows":[\n' + list.map(r => JSON.stringify(r)).join(',\n') + '\n]}');
console.log(`Датчиков: ${sensors.length}. ` + IDS.map(id => `${id} ${districts[id]?.pm ?? '–'} (${districts[id]?.n ?? 0})`).join(', ') + `. Часов в истории: ${list.length}`);
