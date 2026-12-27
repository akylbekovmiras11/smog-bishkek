'use client';
import Link from 'next/link';
import { useEffect, type Ref } from 'react';
import { band, css, HYDRO, percent, reading, set } from '@/lib/store';
import { DAY, HOUR, rowsOf, sum } from '@/lib/stats';
import { tx } from '@/lib/tx';
import type { DistrictId, Geo } from '@/lib/types';
import { Count, Districts, Out, tone, useT } from './ui';

const X = {
  day: ['Среднее за 24 часа', '24 сааттагы орточо', '24-hour average'], prev: ['сутками раньше', 'бир күн мурун', 'a day earlier'], more: ['Аналитика района', 'Райондун аналитикасы', 'District analytics'], arch: ['архив', 'архив', 'archive'],
} as const;

export default function DistrictPanel({ ref, geo, onPick }: { ref: Ref<HTMLElement>; geo: Geo | null; onPick(id: DistrictId): void }) {
  const { s, L, u, name, num, stamp, when } = useT(), t = tx(X, s.lang), r = reading(s, s.sel), ll = geo?.districts.find(d => d.id === s.sel)?.ll;
  const rows = rowsOf(s.history), end = (s.mode === 'hist' ? s.at : rows.at(-1)?.t ?? 0) + HOUR, a = sum(rows, q => q.v[s.sel], end - DAY, end), b = sum(rows, q => q.v[s.sel], end - 2 * DAY, end - DAY), show = s.mode === 'live' || s.mode === 'hist';
  useEffect(() => { const b = document.querySelector<HTMLElement>('#panel .tabs [aria-pressed=true]'); if (b?.parentElement) b.parentElement.scrollLeft = b.offsetLeft - 60; }, [s.sel, s.lang]);   // на телефоне ряд районов прокручивается
  return (
    <aside id="panel" ref={ref} style={tone(css(r))}>
      <Districts className="tabs" onPick={onPick} />
      <h3>{L.district(name(s.sel))}</h3>
      <div className="big"><b><Count to={r ? percent(r.pm) : null} suffix="%" /></b><span>{r ? <>{L.of}{r.period ? ` · ${r.period[s.lang]}` : r.hist ? ` · ${t.arch}, ${stamp(r.time!)}` : ''}</> : null}</span></div>
      <p className="st">{r ? `${r.fresh || r.period || r.hist ? '' : `${L.stale}. `}${L.st[band(r.pm)]}` : s.ready ? L.noData : '…'}</p>
      <dl>
        <div><dt>PM2.5</dt><dd>{r ? `${num(r.pm)} ${L.unit}` : '–'}</dd></div>
        {show && a && a.n >= 18 && <div><dt>{t.day}</dt><dd>{num(a.mean)}{b && b.n >= 18 && <small> ({t.prev} {num(b.mean)})</small>}</dd></div>}
        {r?.live && <div className="wide"><dt>{u.pSens}</dt><dd>{L.sens(r.live.n, Math.round(r.live.min), Math.round(r.live.max))}</dd></div>}
        {!r?.hist && <div className="wide"><dt>{u.pTime}</dt><dd>{s.ready ? when(r, s.now) : '…'}</dd></div>}
        <div className="wide from"><dt>{u.pSrc}</dt><dd>{!r ? '–' : r.source ?? <Out href={r.period?.url ?? HYDRO}>{L.src0}</Out>}</dd></div>
      </dl>
      <div className="acts"><a href="#advice" className="cta sm">{u.toAdv}</a><Link href="/districts/" onClick={() => set({ sel: s.sel })}>{t.more}</Link><Out className="wide" href={ll ? `https://2gis.kg/bishkek?m=${ll[0]}%2C${ll[1]}%2F12.5` : 'https://2gis.kg/bishkek'}>2GIS</Out></div>
    </aside>
  );
}
