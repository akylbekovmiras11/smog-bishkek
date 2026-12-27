'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { css, goTo, IDS, PERIODS, set } from '@/lib/store';
import { cityOf, dayKey, dayStart, HOUR, rowsOf } from '@/lib/stats';
import { tx } from '@/lib/tx';
import { useT } from './ui';

const X = {
  arch: ['Архив по часам', 'Сааттар боюнча архив', 'Hourly archive'], bul: ['Сводки Гидромета', 'Гидрометтин сводкалары', 'Bulletins'],
  play: ['Проиграть историю', 'Тарыхты ойнотуу', 'Play the history'], pause: ['Пауза', 'Тыныгуу', 'Pause'], prev: ['На сутки назад', 'Бир күн артка', 'One day back'], next: ['На сутки вперёд', 'Бир күн алдыга', 'One day forward'],
  speed: ['Скорость', 'Ылдамдык', 'Speed'], date: ['Дата', 'Күн', 'Date'], slider: ['Час на шкале времени', 'Убакыт шкаласындагы саат', 'Hour on the timeline'], now: ['Сейчас', 'Азыр', 'Now'], none: ['нет данных', 'маалымат жок', 'no data'],
} as const;

/** Шкала времени под картой. Тянете ползунок или нажимаете «играть», и город показывает настоящие замеры того часа. */
export default function Timeline() {
  const { s, L, stamp } = useT(), t = tx(X, s.lang), rows = rowsOf(s.history), n = rows.length, [play, setPlay] = useState(false), [speed, setSpeed] = useState(1), [bul, setBul] = useState(false), idx = useRef(n), router = useRouter();
  const i = s.mode === 'hist' && n ? Math.max(0, Math.min(n - 1, Math.round((s.at - rows[0].t) / HOUR))) : n; idx.current = i;
  const go = (k: number) => goTo(k >= n ? null : rows[Math.max(0, k)].t), hist = s.mode === 'hist', period = PERIODS[s.mode];
  useEffect(() => { if (!play) return; const id = setInterval(() => { const k = idx.current + 1; goTo(k >= n ? null : rows[k].t); if (k >= n) setPlay(false); }, 420 / speed); return () => clearInterval(id); }, [play, speed, n, rows]);
  useEffect(() => { if (!hist) setPlay(false); }, [hist]);
  const area = useMemo(() => { if (n < 2) return null; const v = rows.map(r => cityOf(r, IDS)), max = Math.max(...v.map(q => q ?? 0)) * 1.05;
    return rows.map((r, k) => { const q = v[k]; return q === null ? null : <rect key={r.t} x={k} y={40 - q / max * 38} width={1.04} height={q / max * 38 + .5} fill={css({ pm: q })} />; }); }, [rows, n]);
  const days = [...new Set(rows.map(r => dayKey(r.t)))], row = hist ? rows[i] : null, empty = row && IDS.every(d => row.v[d] === null);
  const start = () => { if (play) return setPlay(false); if (i >= n) go(0); setPlay(true); };
  return (
    <div id="time">
      <div className="tmodes" role="group">
        <button type="button" aria-pressed={s.mode === 'live'} onClick={() => goTo(null)}>{t.now}</button>
        <button type="button" aria-pressed={hist} disabled={n < 2} onClick={() => { if (!hist) go(n - 1); }}>{t.arch}</button>
        <button type="button" aria-pressed={!!period} aria-expanded={bul} onClick={() => setBul(!bul)}>{period ? period[s.lang] : t.bul}</button>
        {Object.keys(s.own).length > 0 && <button type="button" aria-pressed={s.mode === 'own'} onClick={() => set({ mode: 'own' })}>{L.own}</button>}
        {bul && <div className="pop">{Object.entries(PERIODS).map(([k, p]) => <button key={k} type="button" aria-pressed={s.mode === k} onClick={() => { set({ mode: k }); setBul(false); }}>{p[s.lang]}<small>{L.type[p.type]}</small></button>)}<button type="button" onClick={() => router.push('/history/')}>{s.lang === 'en' ? 'All history' : s.lang === 'ky' ? 'Бүт тарых' : 'Вся история'} →</button></div>}
      </div>
      {n > 1 && <div className="trow">
        <button type="button" className="play" aria-label={play ? t.pause : t.play} title={play ? t.pause : t.play} onClick={start}><svg viewBox="0 0 20 20" aria-hidden="true">{play ? <path d="M5 3h3.500v14H5zM11.500 3H15v14h-3.500z" /> : <path d="M5 2.500v15l12-7.500z" />}</svg></button>
        <div className="track"><svg viewBox={`0 0 ${n} 40`} preserveAspectRatio="none" aria-hidden="true" shapeRendering="crispEdges">{area}</svg><i style={{ left: `${i / n * 100}%` }} />
          <input type="range" min={0} max={n} value={i} aria-label={t.slider} aria-valuetext={row ? stamp(row.t) : t.now} onChange={e => { setPlay(false); go(+e.target.value); }} /></div>
        <output>{row ? <>{stamp(row.t)}{empty && <em>{t.none}</em>}</> : t.now}</output>
        <div className="tmore"><button type="button" aria-label={t.prev} title={t.prev} onClick={() => { setPlay(false); go(i - 24); }} disabled={i <= 0}>−24</button><button type="button" aria-label={t.next} title={t.next} onClick={() => { setPlay(false); go(i + 24); }} disabled={i >= n}>+24</button>
          <button type="button" aria-label={`${t.speed}: ${speed}×`} title={t.speed} onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}>{speed}×</button>
          <select aria-label={t.date} value={row ? dayKey(row.t) : ''} onChange={e => { setPlay(false); goTo(Math.max(rows[0].t, dayStart(e.target.value))); }}>{!row && <option value="">{t.date}</option>}{days.map(d => <option key={d} value={d}>{stamp(`${d}T06:00:00Z`, { day: '2-digit', month: '2-digit' })}</option>)}</select></div>
      </div>}
    </div>
  );
}
