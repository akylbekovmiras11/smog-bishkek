'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { goTo, IDS, set } from '@/lib/store';
import { cityOf, DAY, dayKey, dayStart, HOUR, rowsOf, save, sum } from '@/lib/stats';
import { tx } from '@/lib/tx';
import { Lines, LINES, type Pt } from './charts';
import { Src, tone, useT } from './ui';

const X = {
  p: ['PM2.5 в мкг/м³. До семи дней — по часам, дольше — среднее за сутки. Разрыв линии значит, что замеров не было.', 'PM2.5 мкг/м³ менен. Жети күнгө чейин — сааттар боюнча, андан узак — суткалык орточо. Сызык үзүлсө, өлчөө болгон эмес.', 'PM2.5 in µg/m³. Up to seven days it is hourly, beyond that a daily average. A break in the line means there were no readings.'],
  own: ['Свои даты', 'Өз күндөрүм', 'Custom'], from: ['С', 'Башы', 'From'], to: ['По', 'Аягы', 'To'], d90: ['90 дней', '90 күн', '90 days'], short: ['Архив пока короче этого периода. Показано всё, что есть.', 'Архив азырынча бул мезгилден кыска. Бардыгы көрсөтүлдү.', 'The archive is still shorter than this period. Everything available is shown.'],
  dl: ['Скачать данные', 'Маалыматты жүктөө', 'Download the data'], hr: ['CSV по часам', 'CSV сааттар боюнча', 'Hourly CSV'], dy: ['CSV по суткам', 'CSV суткалар боюнча', 'Daily CSV'], map: ['Проиграть на карте', 'Картада ойнотуу', 'Play on the map'],
  tab: ['Итоги выбранного периода', 'Тандалган мезгилдин жыйынтыгы', 'Summary of the selected period'], d: ['Район', 'Район', 'District'], mean: ['Среднее', 'Орточо', 'Average'], min: ['Минимум', 'Минимум', 'Lowest'], max: ['Максимум', 'Максимум', 'Highest'], cov: ['Часов с данными', 'Маалыматы бар сааттар', 'Hours with data'],
  cH: ['Сравнить два периода', 'Эки мезгилди салыштыруу', 'Compare two periods'], cP: ['Выберите две даты и длину периода. Рядом видно, сколько часов замеров попало в расчёт.', 'Эки күндү жана мезгилдин узактыгын тандаңыз. Эсепке канча саат өлчөө киргени жанында көрүнөт.', 'Pick two dates and a length. You can see how many hours of readings went into each figure.'],
  a: ['Период А', 'А мезгили', 'Period A'], b: ['Период Б', 'Б мезгили', 'Period B'], len: ['Длина', 'Узактыгы', 'Length'], l1: ['1 сутки', '1 күн', '1 day'], l7: ['7 дней', '7 күн', '7 days'], l30: ['30 дней', '30 күн', '30 days'], diff: ['Б относительно А', 'Б мезгили А га карата', 'B relative to A'], city: ['Среднее районов', 'Райондордун орточосу', 'District average'], low: ['Мало данных: сравнение неточное.', 'Маалымат аз: салыштыруу так эмес.', 'Few readings: the comparison is rough.'], clock: ['Среднее районов по часам суток, мкг/м³', 'Райондордун орточосу, сааттар боюнча, мкг/м³', 'District average by hour of day, µg/m³'],
} as const;
const sign = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`;

export default function HistoryChart() {
  const { s, L, u, name, num, stamp } = useT(), t = tx(X, s.lang), router = useRouter(), rows = rowsOf(s.history), first = rows[0]?.t ?? 0, end = rows.at(-1)?.t ?? 0, ids = IDS.filter(i => !s.off.includes(i));
  const days = s.daily?.rows ?? [], dmin = days[0]?.[0] ?? (first ? dayKey(first) : ''), dmax = end ? dayKey(end) : '', [cust, setCust] = useState<{ a: string; b: string } | null>(null), a = cust?.a || dmin, b = cust?.b || dmax;
  const from = cust ? dayStart(a) : end - (s.range - 1) * HOUR, to = cust ? dayStart(b) + DAY : end + HOUR, daily = to - from > 7.1 * DAY;
  const pts: Pt[] = daily ? days.filter(r => dayStart(r[0]) + DAY > from && dayStart(r[0]) < to).map(r => ({ t: dayStart(r[0]), v: Object.fromEntries(IDS.map((id, i) => [id, r[i + 1] ? (r[i + 1] as number[])[0] : null])), n: Math.max(...IDS.map((_, i) => (r[i + 1] as number[] | null)?.[3] ?? 0)) })) : rows.filter(r => r.t >= from && r.t < to).map(r => ({ t: r.t, v: r.v }));
  const csv = (kind: 'h' | 'd') => kind === 'h' ? ['time_bishkek,' + IDS.map(i => `${i}_pm25`).join(','), ...rows.map(r => [new Date(r.t + 6 * HOUR).toISOString().slice(0, 16).replace('T', ' '), ...IDS.map(i => r.v[i] ?? '')].join(','))].join('\n') : ['date,' + IDS.flatMap(i => [`${i}_mean`, `${i}_min`, `${i}_max`, `${i}_hours`]).join(','), ...days.map(r => [r[0], ...IDS.flatMap((_, i) => r[i + 1] ?? ['', '', '', 0])].join(','))].join('\n');
  // Сравнение
  const [da, setDa] = useState(''), [db, setDb] = useState(''), [len, setLen] = useState(1), keys = [...new Set(rows.map(r => dayKey(r.t)))], A = da || keys.at(-3) || keys[0] || '', B = db || keys.at(-2) || keys.at(-1) || '', win = (k: string) => [dayStart(k), dayStart(k) + len * DAY] as const;
  const part = (k: string, get: (r: typeof rows[number]) => number | null) => k ? sum(rows, get, ...win(k)) : null, cmp = [...IDS.map(id => ({ id: id as string, n: name(id), a: part(A, r => r.v[id]), b: part(B, r => r.v[id]) })), { id: 'city', n: t.city, a: part(A, r => cityOf(r, IDS)), b: part(B, r => cityOf(r, IDS)) }];
  const clock: Pt[] = len === 1 && A && B ? Array.from({ length: 24 }, (_, h) => { const g = (k: string) => { const r = rows.find(q => q.t === dayStart(k) + h * HOUR); return r ? cityOf(r, IDS) : null; }; return { t: dayStart(A) + h * HOUR, v: { a: g(A), b: g(B) } }; }) : [], dn = (k: string) => k && stamp(dayStart(k) + 6 * HOUR, { day: '2-digit', month: '2-digit', year: 'numeric' });
  return (
    <>
      <div className="two"><h1 className="h">{u.histH}</h1><p>{t.p}</p></div>
      <div className="bar2">
        <div id="ranges" className="seg" role="group" aria-label={u.period}>{[24, 168, 720, 2160].map(q => <button key={q} type="button" aria-pressed={!cust && s.range === q} onClick={() => { setCust(null); set({ range: q }); }}>{L.hours[q] ?? t.d90}</button>)}<button type="button" aria-pressed={!!cust} onClick={() => setCust({ a: dmin, b: dmax })}>{t.own}</button></div>
        <div id="keys" role="group" aria-label={u.district}>{IDS.map(id => <button key={id} type="button" style={tone(LINES[id])} aria-pressed={ids.includes(id)} onClick={() => set({ off: s.off.includes(id) ? s.off.filter(q => q !== id) : [...s.off, id] })}><i /><span>{name(id)}</span></button>)}</div>
      </div>
      {cust && <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 20 }}><label className="field"><span>{t.from}</span><input type="date" min={dmin} max={b} value={a} onChange={e => setCust({ a: e.target.value, b })} /></label><label className="field"><span>{t.to}</span><input type="date" min={a} max={dmax} value={b} onChange={e => setCust({ a, b: e.target.value })} /></label></div>}
      <Lines pts={pts} series={ids.map(id => ({ id, name: name(id), c: LINES[id] }))} step={daily ? DAY : HOUR} who label={u.chartL} />
      <p className="fine">{first > 0 && L.since(stamp(dayStart(dmin) + 6 * HOUR, { day: '2-digit', month: '2-digit', year: 'numeric' }))} {!cust && first > from + HOUR && t.short}</p><Src ids={['hydro', 'who']} own />
      <div className="bar2"><button type="button" className="cta sm" disabled={rows.length < 2} onClick={() => { goTo(Math.max(first, from)); router.push('/#map'); }}>{t.map}</button>
        <div className="fbtn" style={{ margin: 0 }}><span className="fine">{t.dl}:</span><button type="button" onClick={() => save('smog-bishkek-hourly.csv', csv('h'), 'text/csv')}>{t.hr}</button><button type="button" onClick={() => save('smog-bishkek-daily.csv', csv('d'), 'text/csv')}>{t.dy}</button><button type="button" onClick={() => save('smog-bishkek.json', JSON.stringify({ unit: 'µg/m³', source: 'https://www.meteo.kg/air-quality', method: 'median of sensors per district', hourly: s.history, daily: s.daily }), 'application/json')}>JSON</button></div></div>

      <div className="sec"><h2>{t.tab}</h2><div className="scroll" tabIndex={0} style={{ marginTop: 20 }}><table><thead><tr><th>{t.d}</th><th className="n">{t.mean}</th><th className="n">{t.min}</th><th className="n">{t.max}</th><th className="n">{t.cov}</th></tr></thead><tbody>{IDS.map(id => { const q = sum(rows, r => r.v[id], Math.max(first, from), Math.min(end + HOUR, to)); return <tr key={id}><td><i className="dot" style={tone(LINES[id])} />{name(id)}</td><td className="n">{q ? num(q.mean) : '–'}</td><td className="n">{q ? <>{num(q.min)}<br /><small className="fine">{stamp(q.minT)}</small></> : '–'}</td><td className="n">{q ? <>{num(q.max)}<br /><small className="fine">{stamp(q.maxT)}</small></> : '–'}</td><td className="n">{q ? `${q.n} / ${q.of}` : '–'}</td></tr>; })}</tbody></table></div><Src ids={['hydro']} own /></div>

      <div className="sec"><h2>{t.cH}</h2><p>{t.cP}</p>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', margin: '22px 0' }}><label className="field"><span>{t.a}</span><input type="date" min={dmin} max={dmax} value={A} onChange={e => setDa(e.target.value)} /></label><label className="field"><span>{t.b}</span><input type="date" min={dmin} max={dmax} value={B} onChange={e => setDb(e.target.value)} /></label><label className="field"><span>{t.len}</span><select value={len} onChange={e => setLen(+e.target.value)}><option value={1}>{t.l1}</option><option value={7}>{t.l7}</option><option value={30}>{t.l30}</option></select></label></div>
        <div className="cols"><div className="scroll" tabIndex={0}><table><thead><tr><th>{t.d}</th><th className="n">{t.a}</th><th className="n">{t.b}</th><th className="n">{t.diff}</th></tr></thead><tbody>{cmp.map(q => <tr key={q.id}><td>{q.n}</td>{[q.a, q.b].map((v, i) => <td key={i} className="n">{v ? <>{num(v.mean)}<br /><small className="fine">{v.n} / {v.of}</small></> : '–'}</td>)}<td className="n">{q.a && q.b ? sign(Math.round((q.b.mean / q.a.mean - 1) * 100)) : '–'}</td></tr>)}</tbody></table>{cmp.some(q => !q.a || !q.b || q.a.n < q.a.of * .75 || q.b.n < q.b.of * .75) && s.ready && <p className="fine" style={{ marginTop: 12 }}>{t.low}</p>}</div>
          {len === 1 && <div><p className="fine">{t.clock}</p><p className="legend" style={{ margin: '8px 0' }}><span><i style={tone('#3987e5')} />{dn(A)}</span><span><i style={tone('#c98500')} />{dn(B)}</span></p><Lines pts={clock} series={[{ id: 'a', name: dn(A), c: '#3987e5' }, { id: 'b', name: dn(B), c: '#c98500' }]} step={HOUR} who height={300} hourAxis label={t.clock} /></div>}</div><Src ids={['hydro']} own /></div>
    </>
  );
}
