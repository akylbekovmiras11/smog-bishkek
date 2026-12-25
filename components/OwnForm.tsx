'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IDS, set } from '@/lib/store';
import type { DistrictId } from '@/lib/types';
import { useT } from './ui';

const local = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };

export default function OwnForm() {
  const { s, L, u, name } = useT(), router = useRouter(), [pm, setPm] = useState(''), [time, setTime] = useState(''), [src, setSrc] = useState(''), [err, setErr] = useState(''), touched = useRef(false);
  useEffect(() => { setTime(local()); }, []);
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = e.currentTarget, v = Number(pm.trim().replace(',', '.')), t = new Date(time);
    const bad = (n: string, m: string) => { setErr(m); (f.elements.namedItem(n) as HTMLElement).focus(); };
    if (!pm.trim() || !(v >= 0 && v <= 1000)) return bad('pm', L.errPm);
    if (isNaN(t.getTime()) || t.getTime() > Date.now() + 6e4) return bad('time', L.errTime);
    if (!src.trim()) return bad('src', L.errSrc);
    set({ mode: 'own', own: { ...s.own, [s.sel]: { pm: Math.round(v * 10) / 10, time: t.toISOString(), source: src.trim() } } }); setErr(''); router.push('/#map');
  };
  return (
    <form id="own" noValidate onSubmit={submit} onFocus={() => { if (!touched.current) setTime(local()); }}>
      <div className="ft"><h2 className="h3">{u.fH}</h2><p>{u.fP}</p></div>
      <label><span>{u.fD}</span><select name="d" value={s.sel} onChange={e => set({ sel: e.target.value as DistrictId })}>{IDS.map(id => <option key={id} value={id}>{name(id)}</option>)}</select></label>
      <label><span>{u.fPm}</span><input name="pm" inputMode="decimal" autoComplete="off" placeholder="45" value={pm} onChange={e => setPm(e.target.value)} /></label>
      <label><span>{u.fT}</span><input name="time" type="datetime-local" value={time} onChange={e => { touched.current = true; setTime(e.target.value); }} /></label>
      <label><span>{u.fS}</span><input name="src" autoComplete="off" maxLength={80} placeholder={u.srcPh} value={src} onChange={e => setSrc(e.target.value)} /></label>
      <button className="cta">{u.fB}</button>{Object.keys(s.own).length > 0 && <button type="button" id="clr" onClick={() => set({ own: {}, mode: 'live' })}>{u.fC}</button>}
      <p id="msg" className="bad" role="alert">{err}</p>
    </form>
  );
}
