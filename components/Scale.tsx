'use client';
import type { CSSProperties } from 'react';
import { css, IDS, percent, reading, set, WHO_DAY } from '@/lib/store';
import type { Key } from '@/lib/i18n';
import type { RefId } from '@/lib/refs';
import { Src, useT } from './ui';

export default function Scale() {
  const { s, L, u, name, num } = useT(), all = IDS.map(id => ({ id, r: reading(s, id) })), r = reading(s, s.sel);
  const max = Math.max(100, ...all.map(a => a.r?.pm ?? 0)) * 1.04, pc = (v: number) => v / max * 100;
  return (
    <section id="pm"><div className="wrap">
      <div className="two"><h2>{u.pmH}</h2><p>{u.pmP}<Src ids={['epa', 'who']} /></p></div>
      <div id="bars">{all.map(({ id, r: q }) => { const w = q ? pc(q.pm) : 0; return (
        <button key={id} type="button" className="row" aria-pressed={s.sel === id} onClick={() => set({ sel: id })} style={{ '--c': css(q), '--who': `${pc(WHO_DAY)}%` } as CSSProperties}>
          <span className="nm">{name(id)}</span><span className="t"><i className="f" style={{ width: `${w}%`, '--tw': `${1e4 / Math.max(w, .1)}%`, '--w0': `${pc(15)}%`, '--w1': `${pc(35)}%`, '--w2': `${pc(55)}%`, '--w3': `${pc(100)}%` } as CSSProperties} /></span>
          <span className="v"><b>{q ? `${percent(q.pm)}%` : '–'}</b><small>{q ? `${num(q.pm)} ${L.unit}` : L.noData}</small></span>
        </button>); })}
        <div className="ax"><i /><div><span style={{ left: `${pc(WHO_DAY)}%` }}>{u.whoLine}</span></div><i /></div>
      </div>
      <Src ids={['hydro', 'who']} own />
      {r && <div className="calc"><code>{L.calc(num(r.pm), percent(r.pm))}</code><p>{L.mean(num(Math.round(r.pm / WHO_DAY * 10) / 10), percent(r.pm))}</p></div>}
      <h3>{u.mixH}</h3>
      <dl className="defs">{([1, 2, 3, 4] as const).map(i => <div key={i}><dt>{u[`x${i}` as Key]}</dt><dd>{u[`x${i}p` as Key]}<Src ids={[(['epa', 'who', 'aqi', 'who'] as RefId[])[i - 1]]} own={i === 2} /></dd></div>)}</dl>
    </div></section>
  );
}
