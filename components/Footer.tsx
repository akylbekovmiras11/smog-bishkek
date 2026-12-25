'use client';
import { set } from '@/lib/store';
import { Out, useT } from './ui';

export default function Footer() {
  const { s, L, u } = useT();
  return <footer><div className="wrap"><p>{u.foot}</p><p className="fine">{u.tech}</p><p className="fine">{u.haze}</p>
    <div className="fbtn"><button type="button" onClick={() => set({ fx: !s.fx })}>{s.fx ? L.fxOn : L.fxOff}</button><Out href="https://github.com/akylbekovmiras11/smog-bishkek">{u.code}</Out></div></div></footer>;
}
