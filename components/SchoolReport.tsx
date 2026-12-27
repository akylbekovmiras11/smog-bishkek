'use client';
import { useState } from 'react';
import { band, BOT, IDS, liveReading, percent, set } from '@/lib/store';
import type { DistrictId } from '@/lib/types';
import { Out, useT } from './ui';

export default function SchoolReport() {
  const { s, L, u, name, hm, num } = useT(), [note, setNote] = useState(''), r = liveReading(s, s.sel), ok = !!r?.fresh, b = r ? band(r.pm) : 0;
  const msg = ok ? L.msg(s.school.trim(), L.district(name(s.sel)), num(r.pm), percent(r.pm), L.adviceHead[b], L.pe[b], L.win[b], hm(r.time!)) : L.msgNo;
  const copy = async () => { try { await navigator.clipboard.writeText(msg); setNote(L.copied); } catch { setNote(L.copyBad); } setTimeout(() => setNote(''), 4000); };
  return (
    <section id="school"><div className="wrap"><div className="sch">
      <div><h1 className="h">{u.sH}</h1><p>{u.sP}</p>
        <label><span>{u.sN}</span><input value={s.school} onChange={e => set({ school: e.target.value })} autoComplete="off" maxLength={80} placeholder={u.schoolPh} /></label>
        <label><span>{u.fD}</span><select value={s.sel} onChange={e => set({ sel: e.target.value as DistrictId })}>{IDS.map(id => <option key={id} value={id}>{name(id)}</option>)}</select></label>
        <p className="fine">{u.sAuto} <Out href={BOT}>@smogbishkek11_bot</Out></p></div>
      <div className="bub"><pre>{s.ready ? msg : '…'}</pre>{ok && <button className="cta" type="button" onClick={copy}>{L.copy}</button>}<span id="sOk" role="status">{note}</span></div>
    </div></div></section>
  );
}
