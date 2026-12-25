'use client';
import { feed, SOURCES } from '@/lib/store';
import { Out, useT } from './ui';

export default function Sources() {
  const { s, L, u } = useT(), f = feed(s);
  return <>
    <div className="two"><h1 className="h">{u.dH}</h1><p>{u.dP}</p></div>
    <div id="srcs">{SOURCES.map(q => { const st = q.id === 'hydro' ? f.status : q.status, [title, text] = L.src[q.id]; return (
      <div key={q.id} className={st}><em>{st === 'PLAN' ? 'OFFLINE' : st}</em><strong>{q.url ? <Out href={q.url}>{title}</Out> : title}</strong><p>{text}</p><span>{!s.ready ? '…' : st === 'LIVE' ? L.stat.LIVE(f.sensors.length) : L.stat[st]}</span></div>); })}</div>
    <dl id="legend">{['LIVE', 'DELAYED', 'LIMITED', 'OFFLINE'].map((k, i) => <div key={k}><dt>{k}</dt><dd>{L.leg[i]}</dd></div>)}</dl>
    <div className="plan"><div id="rings" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} />)}</div><p><b>{s.ready ? f.sensors.length : '–'}</b> <span>{u.planZ}</span></p><p><b>18</b> <span>{u.planN}</span></p><p className="note">{u.plan}</p></div>
    <p className="warn">{u.warn}</p>
  </>;
}
