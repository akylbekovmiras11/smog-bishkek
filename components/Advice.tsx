'use client';
import { band, css, FRESH_HOURS, HYDRO, LIGHT, reading } from '@/lib/store';
import { hm } from '@/lib/format';
import { Districts, GRAY, Out, tone, useT } from './ui';

const ICONS = {
  walk: <svg viewBox="0 0 48 48"><circle cx="27" cy="8" r="4" /><path d="m24 16-7 5-2 8M24 16l6 7 7 2M24 16l-2 13 7 6 2 9M22 29l-3 8-7 6" /></svg>,
  pe: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" /><path d="M7 24h34M24 7v34M11 13c7 6 7 16 0 22M37 13c-7 6-7 16 0 22" /></svg>,
  win: <svg viewBox="0 0 48 48"><path d="M9 6h30v36H9zM24 6v36M9 24h30M5 42h38" /></svg>,
};
const TONE = { g: 'var(--grn)', o: 'var(--org)', r: '#ff6a66', x: '#ff6a66' };

export default function Advice() {
  const { s, L, u } = useT(), r = reading(s, s.sel), ok = !!r && (r.fresh || !!r.period), b = ok ? band(r.pm) : 0, l = LIGHT[b] as 'g' | 'o' | 'r';
  const until = r?.time ? hm(new Date(r.time).getTime() + FRESH_HOURS * 36e5) : '';
  const valid = !ok ? L.adviceNoneSub : r.period ? L.validArc(r.period[s.lang]) : r.live ? L.validLive(hm(r.time!), until) : L.validOwn(until);
  return (
    <section id="advice" className={ok ? '' : 'none'} style={tone(ok ? css(r) : GRAY)}>
      <div className="wrap">
        <h2>{u.aH}</h2>
        <Districts className="tabs2" />
        <p id="aHead">{ok ? L.adviceHead[b] : s.ready ? L.adviceNone : '…'}</p><p id="aValid">{s.ready && valid}</p>
        <div id="recs">{(['walk', 'pe', 'win'] as const).map(k => { const t = b === 5 && k !== 'win' ? 'x' : l; return (
          <article key={k} style={tone(ok ? TONE[t] : GRAY)}>{ICONS[k]}<h3>{{ walk: u.aWalk, pe: u.aPe, win: u.aWin }[k]}</h3><strong>{ok ? L.light[t] : L.noData}</strong><p>{ok && L[k][b]}</p></article>); })}</div>
        <p className="co">{u.co}</p>
        <p className="fine">{u.med} <Out href="https://doh.wa.gov/sites/default/files/legacy/Documents/Pubs/334-332.pdf">{u.s1}</Out>, <Out href="https://document.airnow.gov/todays-air-quality.pdf">{u.s2}</Out>, <Out href="https://www.ncbi.nlm.nih.gov/books/NBK574591/table/ch3.tab26/">{u.s3}</Out>, <Out href={HYDRO}>{u.s4}</Out>.</p>
      </div>
    </section>
  );
}
