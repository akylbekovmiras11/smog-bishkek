'use client';
import { useEffect, useRef, useState } from 'react';
import { IDS, percent, set, WHO_DAY } from '@/lib/store';
import { num, stamp } from '@/lib/format';
import type { DistrictId } from '@/lib/types';
import { tone, useT } from './ui';

const LINES: Record<DistrictId, string> = { len: '#6fb7ff', per: '#f4c95d', sve: '#ff8a7a', okt: '#7fd8b4' }, H = 36e5;

export default function HistoryChart() {
  const { s, L, u, name } = useT(), box = useRef<HTMLDivElement>(null), [W, setW] = useState(0), [hot, setHot] = useState<number | null>(null);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const h = s.history, all = (h?.rows ?? []).map(r => ({ t: new Date(r[0]).getTime(), v: Object.fromEntries((h?.ids ?? []).map((id, i) => [id, r[i + 1]])) as Record<DistrictId, number | null> }));
  const t1 = all.at(-1)?.t ?? 0, rows = all.filter(r => r.t > t1 - s.range * H), ids = IDS.filter(i => !s.off.includes(i)), empty = rows.length < 2, small = W < 600;
  const HT = small ? 300 : 400, m = { l: 44, r: small ? 12 : 116, t: 16, b: 34 }, t0 = rows[0]?.t ?? 0;
  const max = Math.max(30, ...rows.flatMap(r => ids.map(i => r.v[i] ?? 0))) * 1.06, step = [10, 25, 50, 100, 200].find(q => max / q <= 6) ?? 500;
  const x = (t: number) => m.l + (t - t0) / Math.max(1, t1 - t0) * (W - m.l - m.r), y = (v: number) => HT - m.b - v / max * (HT - m.t - m.b);
  const span = (t1 - t0) / H, tick = [3, 6, 12, 24, 48, 96, 168].find(q => span / q <= (small ? 4 : 9)) ?? 168, off = 6 * H, ticks: number[] = [];
  if (!empty) for (let t = Math.ceil((t0 + off) / (tick * H)) * tick * H - off; t <= t1; t += tick * H) if (x(t) > m.l + 14 && x(t) < W - m.r - 14) ticks.push(t);
  const line = (id: DistrictId) => { let d = '', prev: number | null = null; for (const r of rows) { const v = r.v[id]; if (v === null) { prev = null; continue; } d += `${prev !== null && r.t - prev <= 3 * H ? 'L' : 'M'}${x(r.t).toFixed(1)} ${y(v).toFixed(1)}`; prev = r.t; } return d; };
  const ends = ids.flatMap(id => { const v = rows.findLast(r => r.v[id] !== null)?.v[id]; return v == null ? [] : [{ id, y: y(v) }]; }).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 19) e.y = ends[i - 1].y + 19; });
  const move = (e: React.PointerEvent) => { if (empty) return; const px = e.clientX - box.current!.getBoundingClientRect().left; let k = 0; rows.forEach((r, i) => { if (Math.abs(x(r.t) - px) < Math.abs(x(rows[k].t) - px)) k = i; }); setHot(k); };
  const sel = hot === null ? null : rows[hot] ?? null, sx = sel ? x(sel.t) : 0;
  return (
    <>
      <div className="two"><h1 className="h">{u.histH}</h1><p>{u.histP}</p></div>
      <div className="ctl">
        <div id="ranges" role="group" aria-label={u.period}>{[24, 168, 720].map(q => <button key={q} type="button" aria-pressed={s.range === q} onClick={() => { setHot(null); set({ range: q }); }}>{L.hours[q]}</button>)}</div>
        <div id="keys" role="group" aria-label={u.district}>{IDS.map(id => <button key={id} type="button" style={tone(LINES[id])} aria-pressed={ids.includes(id)} onClick={() => set({ off: s.off.includes(id) ? s.off.filter(q => q !== id) : [...s.off, id] })}><i /><span>{name(id)}</span></button>)}</div>
      </div>
      <div id="chart" ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={e => { if (e.pointerType === 'mouse') setHot(null); }}>
        {W > 0 && (empty ? <p id="cnone">{s.ready ? L.noHist : '…'}</p> : (
          <svg role="img" aria-label={u.chartL} viewBox={`0 0 ${W} ${HT}`} style={{ height: HT }}>
            {Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step).map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="#ffffff1c" /><text x={m.l - 9} y={y(v) + 5} textAnchor="end">{v}</text></g>)}
            {ticks.map(t => <text key={t} x={x(t)} y={HT - 9} textAnchor="middle">{stamp(t, tick < 24 ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit' })}</text>)}
            {ids.map(id => <path key={id} d={line(id)} fill="none" stroke={LINES[id]} strokeWidth="2.400" strokeLinejoin="round" strokeLinecap="round" />)}
            <line x1={m.l} x2={W - m.r} y1={y(WHO_DAY)} y2={y(WHO_DAY)} stroke="#e8edf2" strokeDasharray="5 5" />
            <text className="hi" x={small ? W - m.r : W - m.r + 10} y={y(WHO_DAY) + (small ? -7 : 5)} textAnchor={small ? 'end' : 'start'}>{L.who}</text>
            {!small && ends.map(e => <text key={e.id} className="hi" x={W - m.r + 10} y={e.y + 5} style={{ fill: LINES[e.id] }}>{name(e.id)}</text>)}
            {sel && <line x1={sx} x2={sx} y1={m.t} y2={HT - m.b} stroke="#e8edf2" opacity=".5" />}
          </svg>))}
        {sel && <div id="ctip" style={sx + 270 > W ? { right: Math.min(W - 250, W - sx + 14) } : { left: sx + 14 }}><strong>{stamp(sel.t)}</strong>{ids.map(id => { const v = sel.v[id]; return <div key={id} style={tone(LINES[id])}><span>{name(id)}</span><b>{v === null ? '–' : `${num(v)} · ${percent(v)}%`}</b></div>; })}</div>}
      </div>
      <p className="fine" id="since">{all.length > 0 && L.since(stamp(all[0].t, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</p>
    </>
  );
}
