// Копит историю показаний по часам. Запуск: node tools/fetch.ts <папка>, нужен Node 22.18 или новее.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { collect, get, HOUR, hourOf, median, r1, time, value } from '../lib/hydromet.ts';
import type { Daily, DistrictId, Geo, History, Weather } from '../lib/types.ts';

const KEEP = 95 * 24 * HOUR, KEEP_W = 31 * 24 * HOUR, seed = join(import.meta.dirname, '../public/data'), out = process.argv[2] ?? seed;
const geo = JSON.parse(await readFile(join(seed, 'districts.json'), 'utf8')) as Geo, ids = geo.districts.map(d => d.id);
const live = await collect(geo, 4), now = Date.now(), rows = new Map<string, History['rows'][number]>();
for (const dir of [seed, out]) try { for (const r of (JSON.parse(await readFile(join(dir, 'history.json'), 'utf8')) as History).rows) rows.set(r[0], r); } catch { /* файла ещё нет */ }

const last = new Date(hourOf(live.sensors[0].time)).getTime();
rows.set(new Date(last).toISOString(), [new Date(last).toISOString(), ...ids.map(id => live.districts[id]?.pm ?? null)]);

// GitHub иногда пропускает запуски. Гидромет хранит последние сутки, поэтому пропущенные часы можно восстановить.
const gaps = new Set(Array.from({ length: 22 }, (_, i) => new Date(last - (i + 1) * HOUR).toISOString()).filter(t => !rows.has(t)));
if (gaps.size) {
  const by: Record<string, Partial<Record<DistrictId, number[]>>> = {};
  for (const s of live.sensors) {
    try { for (const p of await get<{ pm25: unknown; measurementDate: string }[]>(`/air-quality-data-for-week.json?pointId=${s.id}&type=PM25`, 2)) { const v = value(p.pm25), h = hourOf(time(p.measurementDate)); if (v !== null && gaps.has(h)) ((by[h] ??= {})[s.d] ??= []).push(v); } }
    catch (e) { console.warn(s.id, (e as Error).message); }
    await new Promise(ok => setTimeout(ok, 300));
  }
  for (const [h, d] of Object.entries(by)) rows.set(h, [h, ...ids.map(id => d[id]?.length ? r1(median(d[id])) : null)]);
}
const list = [...rows.values()].filter(r => now - new Date(r[0]).getTime() < KEEP).sort((a, b) => a[0] < b[0] ? -1 : 1);

// Суточные средние. Часы хранятся 95 дней, сутки — всегда.
const read = async <V,>(name: string): Promise<V | null> => { try { return JSON.parse(await readFile(join(out, name), 'utf8')) as V; } catch { return null; } };
const days = new Map((await read<Daily>('daily.json'))?.rows.map(r => [r[0], r]) ?? []), day = (t: string) => new Date(new Date(t).getTime() + 6 * HOUR).toISOString().slice(0, 10), oldest = list.length ? day(list[0][0]) : '';
for (const d of new Set(list.map(r => day(r[0])))) {
  if (d === oldest && days.has(d)) continue;   // самые старые сутки уже могли потерять часть часов
  const h = list.filter(r => day(r[0]) === d);
  days.set(d, [d, ...ids.map((_, i): [number, number, number, number] | null => { const v = h.map(r => r[i + 1] as number | null).filter(x => x !== null); return v.length ? [r1(v.reduce((a, x) => a + x, 0) / v.length), Math.min(...v), Math.max(...v), v.length] : null; })]);
}
const daily: Daily = { ids, rows: [...days.values()].sort((a, b) => a[0] < b[0] ? -1 : 1) };

// Погода: сводки метеорологов аэропорта Манас. Если источник молчит, остаётся прежний файл.
const wx = new Map((await read<Weather>('weather.json'))?.rows.map(r => [r[0], r]) ?? []);
try {
  const r = await fetch(`https://aviationweather.gov/api/data/metar?ids=UCFM&format=json&hours=${wx.size ? 30 : 360}`, { headers: { 'User-Agent': 'smog-bishkek school project' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  for (const m of await r.json() as { reportTime: string; temp: number | null; dewp: number | null; wxString?: string | null; rawOb: string }[]) {
    const wind = m.rawOb.match(/ (\d{3}|VRB)(\d{2,3})(?:G\d+)?(MPS|KT)/), q = m.rawOb.match(/ Q(\d{4})/), vis = / CAVOK/.test(m.rawOb) ? 10000 : Number(m.rawOb.match(/(?:MPS|KT|V\d{3}) (\d{4})(?= )/)?.[1] ?? NaN);
    if (m.temp === null || m.dewp === null || !wind || !q) continue;
    const e = (t: number) => Math.exp(17.625 * t / (243.04 + t)), ms = Number(wind[2]) * (wind[3] === 'KT' ? .5144 : 1), t = new Date(m.reportTime).toISOString();
    wx.set(t, [t, m.temp, m.dewp, Math.min(100, Math.round(e(m.dewp) / e(m.temp) * 100)), wind[1] === 'VRB' || ms === 0 ? null : Number(wind[1]), r1(ms), isNaN(vis) ? null : vis === 9999 ? 10000 : vis, Number(q[1]), String(m.wxString ?? '').slice(0, 40)]);
  }
} catch (e) { console.warn('Погода:', (e as Error).message); }
const weather: Weather = { station: 'UCFM', rows: [...wx.values()].filter(r => now - new Date(r[0]).getTime() < KEEP_W).sort((a, b) => a[0] < b[0] ? -1 : 1) };

await mkdir(out, { recursive: true });
await writeFile(join(out, 'live.json'), JSON.stringify(live));
await writeFile(join(out, 'history.json'), `{"ids":${JSON.stringify(ids)},"rows":[\n${list.map(r => JSON.stringify(r)).join(',\n')}\n]}`);
const lines = (rows: unknown[]) => rows.map(r => JSON.stringify(r)).join(',\n');
await writeFile(join(out, 'daily.json'), `{"ids":${JSON.stringify(ids)},"rows":[\n${lines(daily.rows)}\n]}`);
if (weather.rows.length) await writeFile(join(out, 'weather.json'), `{"station":"UCFM","rows":[\n${lines(weather.rows)}\n]}`);
console.log(`Датчиков: ${live.sensors.length}. ${ids.map(id => `${id} ${live.districts[id]?.pm ?? '–'}`).join(', ')}. Часов в истории: ${list.length}, пропусков было: ${gaps.size}. Суток: ${daily.rows.length}. Погода: ${weather.rows.length}`);
