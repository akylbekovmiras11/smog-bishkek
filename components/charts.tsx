'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { css, IDS, percent, WHO_DAY } from '@/lib/store';
import { cityOf, DAY, dayKey, dayStart, HOUR, hourOfDay, type Row } from '@/lib/stats';
import { tx } from '@/lib/tx';
import type { DistrictId, Sensor } from '@/lib/types';
import { tone, useT } from './ui';

/** Цвет линии всегда принадлежит району и не зависит от его места. Набор проверен на различимость при дальтонизме. */
export const LINES: Record<DistrictId, string> = { len: '#3987e5', per: '#c98500', sve: '#9085e9', okt: '#d55181' };
const X = { none: ['нет данных', 'маалымат жок', 'no data'], table: ['Показать таблицу', 'Таблицаны көрсөтүү', 'Show the table'], time: ['Время', 'Убакыт', 'Time'], hours: ['часов', 'саат', 'hours'], heatA: ['Среднее по городу по часам суток', 'Сутканын сааттары боюнча шаардын орточосу', 'City average by hour of day'], sensA: ['Показания датчиков по районам', 'Райондор боюнча датчиктердин көрсөткүчтөрү', 'Sensor readings by district'], src: ['Кыргызгидромет', 'Кыргызгидромет', 'Kyrgyzhydromet'] } as const;

export function useWidth() {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(0);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  return [box, W] as const;
}
export interface Pt { t: number; v: Record<string, number | null>; n?: number }
export interface Series { id: string; name: string; c: string }

/** Линии по времени. Разрывы остаются разрывами: пропущенные часы линией не соединяем. */
export function Lines({ pts, series, step, who, area, height = 380, label, unit = '', source, hourAxis, empty }: { pts: Pt[]; series: Series[]; step: number; who?: boolean; area?: boolean; height?: number; label: string; unit?: string; source?: string; hourAxis?: boolean; empty?: ReactNode }) {
  const { s, L, num, stamp } = useT(), t = tx(X, s.lang), [box, W] = useWidth(), [hot, setHot] = useState<number | null>(null);
  const small = W < 600, HT = small ? Math.min(height, 290) : height, named = !small && series.length > 1 && HT > 200, m = { l: 46, r: named ? 122 : 12, t: 14, b: 30 }, vals = pts.flatMap(r => series.map(q => r.v[q.id]).filter(v => v !== null)) as number[], none = vals.length < 2;
  const lo = Math.min(0, ...vals), hi = Math.max(who ? 30 : 1, ...vals), max = hi + (hi - lo) * .06, min = lo < 0 ? lo - (hi - lo) * .06 : 0, tick = [1, 2, 5, 10, 25, 50, 100, 200, 500, 1000, 2500, 5000].find(q => (max - min) / q <= (HT < 200 ? 3 : 6)) ?? 1e4;
  const t0 = pts[0]?.t ?? 0, t1 = pts.at(-1)?.t ?? 1, x = (v: number) => m.l + (v - t0) / Math.max(1, t1 - t0) * (W - m.l - m.r), y = (v: number) => HT - m.b - (v - min) / (max - min) * (HT - m.t - m.b);
  const span = (t1 - t0) / HOUR, hs = [3, 6, 12, 24, 48, 96, 168, 336, 720].find(q => span / q <= (small ? 4 : 8)) ?? 1440, ticks: number[] = []; if (!none) for (let q = Math.ceil((t0 + 6 * HOUR) / (hs * HOUR)) * hs * HOUR - 6 * HOUR; q <= t1; q += hs * HOUR) if (x(q) > m.l + 14 && x(q) < W - m.r + (named ? 0 : -14)) ticks.push(q);
  const path = (id: string, fill = false) => { let d = '', prev: number | null = null, from = 0; const close = () => { if (fill && prev !== null) d += `L${x(prev).toFixed(1)} ${y(min)}L${x(from).toFixed(1)} ${y(min)}Z`; }; for (const r of pts) { const v = r.v[id]; if (v === null || v === undefined) { close(); prev = null; continue; } if (prev === null || r.t - prev > step * 1.5) { close(); d += 'M'; from = r.t; } else d += 'L'; d += `${x(r.t).toFixed(1)} ${y(v).toFixed(1)}`; prev = r.t; } close(); return d; };
  const lone = (id: string) => pts.filter((r, i) => r.v[id] != null && pts[i - 1]?.v[id] == null && pts[i + 1]?.v[id] == null);
  const ends = named ? series.flatMap(q => { const r = pts.findLast(p => p.v[q.id] != null); return r ? [{ ...q, y: y(r.v[q.id]!) }] : []; }).sort((a, b) => a.y - b.y) : []; ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 18) e.y = ends[i - 1].y + 18; });
  const at = (e: React.PointerEvent) => { if (none) return; const px = e.clientX - box.current!.getBoundingClientRect().left; let k = 0; pts.forEach((r, i) => { if (Math.abs(x(r.t) - px) < Math.abs(x(pts[k].t) - px)) k = i; }); setHot(k); };
  const sel = hot === null ? null : pts[hot] ?? null, sx = sel ? x(sel.t) : 0, when = (q: number) => hourAxis ? `${String(Math.round((q - t0) / HOUR)).padStart(2, '0')}:00` : stamp(q, step >= DAY ? { day: '2-digit', month: '2-digit' } : undefined);
  return <>
    <div className="chart" ref={box} style={{ minHeight: HT }} tabIndex={none ? undefined : 0} onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setHot(h => Math.max(0, Math.min(pts.length - 1, (h ?? pts.length) + (e.key === 'ArrowLeft' ? -1 : 1)))); } }} onBlur={() => setHot(null)} onPointerMove={at} onPointerDown={at} onPointerLeave={e => { if (e.pointerType === 'mouse') setHot(null); }}>
      {W > 0 && (none ? <p className="cnone">{s.ready ? empty ?? L.noHist : '…'}</p> : <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${HT}`} style={{ height: HT }}>
        {Array.from({ length: Math.floor(max / tick) - Math.ceil(min / tick) + 1 }, (_, i) => (Math.ceil(min / tick) + i) * tick).map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="#a0bedc22" /><text x={m.l - 9} y={y(v) + 5} textAnchor="end">{v}</text></g>)}
        {ticks.map(q => <text key={q} x={x(q)} y={HT - 7} textAnchor="middle">{hourAxis ? when(q) : stamp(q, hs < 24 ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit' })}</text>)}
        {area && series.map(q => <path key={q.id} d={path(q.id, true)} fill={q.c} opacity=".14" />)}
        {who && <><line x1={m.l} x2={W - m.r} y1={y(WHO_DAY)} y2={y(WHO_DAY)} stroke="#55d6e8" strokeDasharray="5 5" /><text className="hi wh" x={small || !named ? W - m.r : W - m.r + 10} y={y(WHO_DAY) + (small || !named ? -7 : 5)} textAnchor={small || !named ? 'end' : 'start'}>{L.who}</text></>}
        {series.map(q => <g key={q.id}><path d={path(q.id)} fill="none" stroke={q.c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />{(step >= DAY ? pts.filter(r => r.v[q.id] != null) : lone(q.id)).map(r => <circle key={r.t} cx={x(r.t)} cy={y(r.v[q.id]!)} r="4" fill={q.c} stroke="#080d13" strokeWidth="2" />)}</g>)}
        {ends.map(e => <text key={e.id} className="hi" x={W - m.r + 10} y={e.y + 5}>{e.name}</text>)}
        {sel && <><line x1={sx} x2={sx} y1={m.t} y2={HT - m.b} stroke="#f2f5f8" opacity=".45" />{series.map(q => sel.v[q.id] != null && <circle key={q.id} cx={sx} cy={y(sel.v[q.id]!)} r="4.500" fill={q.c} stroke="#080d13" strokeWidth="2" />)}</>}
      </svg>)}
      {sel && <div className="ctip" style={sx + 250 > W ? { right: Math.max(0, Math.min(W - 230, W - sx + 14)) } : { left: sx + 14 }}><strong>{when(sel.t)}</strong>{series.map(q => { const v = sel.v[q.id]; return <div key={q.id}><span><i className="dot" style={tone(q.c)} />{q.name}</span><b>{v == null ? t.none : `${num(v)}${unit}${who ? ` · ${percent(v)}%` : ''}`}</b></div>; })}<small>{source ?? t.src}{sel.n ? `, ${sel.n} ${t.hours}` : ''}</small></div>}
    </div>
    {!none && <details className="noprint"><summary className="lnk" style={{ cursor: 'pointer', display: 'inline-block' }}>{t.table}</summary><div className="scroll" tabIndex={0}><table><thead><tr><th>{t.time}</th>{series.map(q => <th key={q.id} className="n">{q.name}</th>)}</tr></thead><tbody>{[...pts].reverse().slice(0, 400).map(r => <tr key={r.t}><td>{when(r.t)}</td>{series.map(q => <td key={q.id} className="n">{r.v[q.id] == null ? '–' : num(r.v[q.id]!)}</td>)}</tr>)}</tbody></table></div></details>}
  </>;
}

/** Тепловая карта: строка — сутки, клетка — час. Штриховка значит, что замеров не было. */
export function Heat({ rows, days = 14 }: { rows: Row[]; days?: number }) {
  const { s, L, num, stamp } = useT(), t = tx(X, s.lang), [tip, setTip] = useState(''), map = new Map(rows.map(r => [r.t, cityOf(r, IDS)])), top = Math.max(60, ...[...map.values()].map(v => v ?? 0)), shade = (v: number) => { const k = v / top, S3 = [[42, 22, 28], [143, 47, 56], [233, 86, 86], [255, 195, 176]], P = [0, .45, .72, 1], i = k <= .45 ? 0 : k <= .72 ? 1 : 2, q = (k - P[i]) / (P[i + 1] - P[i]); return `rgb(${S3[i].map((c, j) => Math.round(c + (S3[i + 1][j] - c) * q))})`; }, keys = [...new Set(rows.map(r => dayKey(r.t)))].slice(-days).reverse(), last = rows.at(-1)?.t ?? 0;
  return <div role="img" aria-label={t.heatA}><div className="heat" onPointerLeave={() => setTip('')}>
    <div aria-hidden="true"><span />{Array.from({ length: 24 }, (_, h) => <span key={h} className="hx">{h % 6 ? '' : h}</span>)}</div>
    {keys.map(k => <div key={k}><span>{stamp(dayStart(k) + 6 * HOUR, { day: '2-digit', month: '2-digit' })}</span>{Array.from({ length: 24 }, (_, h) => { const q = dayStart(k) + h * HOUR, v = map.get(q) ?? null, f = () => setTip(`${stamp(q)}: ${v === null ? t.none : `${num(v)} ${L.unit}, ${percent(v)}%`}`); return <i key={h} className={v === null ? 'no' : ''} style={{ ...tone(v === null ? 'transparent' : shade(v)), visibility: q > last ? 'hidden' : 'visible' }} onPointerEnter={f} onPointerDown={f} />; })}</div>)}
  </div><p className="fine num" style={{ minHeight: '1.6em', marginTop: 10 }}>{tip}</p><p className="ramp"><span>0</span><i /><span>{Math.round(top)} {L.unit}</span></p></div>;
}

/** Каждый датчик — точка. Видно, насколько разный воздух внутри одного района. */
export function Spread({ list }: { list: Sensor[] }) {
  const { s, L, num, name, place, hm } = useT(), t = tx(X, s.lang), [box, W] = useWidth(), [tip, setTip] = useState<Sensor | null>(null), max = Math.max(60, ...list.map(q => q.pm)) * 1.06, l = W < 600 ? 12 : 130, RH = W < 600 ? 62 : 50, x = (v: number) => l + v / max * (W - l - 14), step = [25, 50, 100, 200].find(q => max / q <= (W < 600 ? 4 : 8)) ?? 500, H = IDS.length * RH + 30;
  return <><div className="chart" ref={box} style={{ minHeight: H }}>{W > 0 && <svg role="img" aria-label={t.sensA} viewBox={`0 0 ${W} ${H}`} style={{ height: H }}>
    {Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1="0" y2={H - 26} stroke="#a0bedc22" /><text x={x(v)} y={H - 6} textAnchor="middle">{v}</text></g>)}
    <line x1={x(WHO_DAY)} x2={x(WHO_DAY)} y1="0" y2={H - 26} stroke="#55d6e8" strokeDasharray="5 5" />
    {IDS.map((id, i) => { const y = i * RH + (W < 600 ? 38 : 25), q = list.filter(p => p.d === id); return <g key={id}><text className="hi" x="0" y={W < 600 ? y - 17 : y + 5}>{name(id)}</text>{q.map((p, k) => <circle key={p.id} cx={x(p.pm)} cy={y + (k % 3 - 1) * 5} r="6.500" fill={css(p)} stroke="#080d13" strokeWidth="2" onPointerEnter={() => setTip(p)} onPointerDown={() => setTip(p)} style={{ cursor: 'pointer' }} />)}</g>; })}
  </svg>}</div><p className="fine" style={{ minHeight: '1.6em' }}>{tip && `${place(tip.name)}: ${num(tip.pm)} ${L.unit}, ${hm(tip.time)}`}</p></>;
}
export const hourMean = (rows: Row[], ids: DistrictId[]) => Array.from({ length: 24 }, (_, h) => { const v = rows.filter(r => hourOfDay(r.t) === h).map(r => cityOf(r, ids)).filter(q => q !== null); return { h, n: v.length, m: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }; });
