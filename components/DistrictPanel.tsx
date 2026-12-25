'use client';
import type { Ref } from 'react';
import { band, css, HYDRO, percent, reading } from '@/lib/store';
import { num, stamp, when } from '@/lib/format';
import type { DistrictId, Geo } from '@/lib/types';
import { Count, Districts, Out, tone, useT } from './ui';

export default function DistrictPanel({ ref, geo, onPick }: { ref: Ref<HTMLElement>; geo: Geo | null; onPick(id: DistrictId): void }) {
  const { s, L, u, name } = useT(), r = reading(s, s.sel), ll = geo?.districts.find(d => d.id === s.sel)?.ll;
  return (
    <aside id="panel" ref={ref} style={tone(css(r))}>
      <Districts className="tabs" onPick={onPick} />
      <h3>{L.district(name(s.sel))}</h3>
      <div className="big"><b><Count to={r ? percent(r.pm) : null} suffix="%" /></b>{r && <span>{L.of} · {r.period ? r.period[s.lang] : r.time && stamp(r.time)}</span>}</div>
      <p className="st">{r ? `${r.fresh || r.period ? '' : `${L.stale}. `}${L.st[band(r.pm)]}` : s.ready ? L.noData : '…'}</p>
      <dl>
        <div><dt>PM2.5</dt><dd>{r ? `${num(r.pm)} ${L.unit}` : '–'}</dd></div>
        {r?.live && <div className="wide"><dt>{u.pSens}</dt><dd>{L.sens(r.live.n, Math.round(r.live.min), Math.round(r.live.max))}</dd></div>}
        <div className="wide"><dt>{u.pTime}</dt><dd>{s.ready ? when(r, s.lang, s.now) : '…'}</dd></div>
        <div className="wide"><dt>{u.pSrc}</dt><dd>{!r ? '–' : r.source ?? <Out href={r.period?.url ?? HYDRO}>{L.src0}</Out>}</dd></div>
      </dl>
      <div className="acts"><a href="#advice" className="cta sm">{u.toAdv}</a><Out href={ll ? `https://2gis.kg/bishkek?m=${ll[0]}%2C${ll[1]}%2F12.5` : 'https://2gis.kg/bishkek'}>{u.gis}</Out></div>
    </aside>
  );
}
