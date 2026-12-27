'use client';
import { useRouter } from 'next/navigation';
import { css, IDS, PDK, PERIODS, set } from '@/lib/store';
import { Out, Src, tone, useT } from './ui';

export default function Bulletins() {
  const { s, L, u, name } = useT(), router = useRouter(), max = Math.max(...Object.values(PERIODS).flatMap(p => Object.values(p.x))) * PDK;
  return <div className="sec"><h2>{u.hH}</h2><p className="fine">{u.hP}</p><Src ids={['norm', 'approx']} own />
    <div id="hist">{Object.entries(PERIODS).map(([k, p]) => (
      <div key={k} className="perw"><button type="button" className="per" onClick={() => { set({ mode: k }); router.push('/#map'); }}>
        <span className="g">{IDS.map(id => { const v = p.x[id] * PDK; return <span key={id} style={tone(css({ pm: v }))}><span className="h"><b>{Math.round(v)}</b><i style={{ height: `${v / max * 86}%` }} /></span><small title={name(id)}>{name(id).slice(0, 3)}.</small></span>; })}</span>
        <strong>{p[s.lang]}</strong><em>{L.type[p.type]}</em>
      </button><span className="srcs">{u.pSrc}: <Out href={p.url}>{new URL(p.url).hostname}</Out></span></div>))}</div></div>;
}
