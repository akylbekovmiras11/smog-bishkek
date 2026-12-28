'use client';
import { useEffect, useState } from 'react';
import { band, css, IDS, liveReading, percent } from '@/lib/store';
import type { DistrictId } from '@/lib/types';
import { tone, useT } from './ui';

/** Карточка для чужих сайтов: /widget/?d=sve&lang=ru */
export default function Widget() {
  const { s, L, u, name, num, hm } = useT(), [id, setId] = useState<DistrictId>('sve'), r = liveReading(s, id);
  useEffect(() => { const d = new URLSearchParams(location.search).get('d') as DistrictId; if (IDS.includes(d)) setId(d); }, []);
  return <a className="wid" href={`https://smogbishkek.info/?lang=${s.lang}`} target="_blank" rel="noopener noreferrer" style={tone(css(r))}><span>{L.district(name(id))}</span><span className="big"><b>{r ? `${percent(r.pm)}%` : '–'}</b><span>{L.of}</span></span><span>{r ? `${r.fresh ? '' : `${L.stale}. `}${L.stShort[band(r.pm)]}` : s.ready ? L.noData : '…'}</span><small>{r && `PM2.5: ${num(r.pm)} ${L.unit}, ${hm(r.time!)}. `}{u.brand}, {L.src0}</small></a>;
}
