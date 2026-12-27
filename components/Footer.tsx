'use client';
import { usePathname } from 'next/navigation';
import { BOT, set } from '@/lib/store';
import { Out, Src, useT } from './ui';

export default function Footer() {
  const { s, L, u } = useT(), hide = usePathname().startsWith('/widget');
  if (hide) return null;
  return <footer><div className="wrap"><p>{u.foot}</p><p className="fine">{u.tech}</p><p className="fine">{u.haze}</p><Src ids={['hydro', 'who', 'osm', 'relief', 'metar']} />
    <div className="fbtn"><button type="button" onClick={() => set({ fx: !s.fx })}>{s.fx ? L.fxOn : L.fxOff}</button><Out href={BOT}>Telegram: @smogbishkek11_bot</Out></div></div></footer>;
}
