// Копит историю показаний по часам. Запуск: node tools/fetch.ts <папка>, нужен Node 22.18 или новее.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { collect, get, HOUR, hourOf, median, r1, time, value } from '../lib/hydromet.ts';
import type { DistrictId, Geo, History } from '../lib/types.ts';

const KEEP = 31 * 24 * HOUR, seed = join(import.meta.dirname, '../public/data'), out = process.argv[2] ?? seed;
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
await mkdir(out, { recursive: true });
await writeFile(join(out, 'live.json'), JSON.stringify(live));
await writeFile(join(out, 'history.json'), `{"ids":${JSON.stringify(ids)},"rows":[\n${list.map(r => JSON.stringify(r)).join(',\n')}\n]}`);
console.log(`Датчиков: ${live.sensors.length}. ${ids.map(id => `${id} ${live.districts[id]?.pm ?? '–'}`).join(', ')}. Часов в истории: ${list.length}, пропусков было: ${gaps.size}`);
