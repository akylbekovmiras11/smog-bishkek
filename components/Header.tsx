'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { city, LANGS, set } from '@/lib/store';
import type { Key } from '@/lib/i18n';
import { useT } from './ui';

const NAV: [string, Key][] = [['/#map', 'nMap'], ['/#advice', 'nAdv'], ['/history', 'tHistory'], ['/schools', 'nSch'], ['/sources', 'nData'], ['/about', 'nAbout']];

export default function Header() {
  const { s, u } = useT(), path = usePathname().replace(/\/$/, ''), home = path === '', [past, setPast] = useState(false);
  useEffect(() => { const f = () => { const st = document.getElementById('stage'); setPast(!st || scrollY > st.offsetHeight - innerHeight * .9); }; f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [path]);
  const kind = city(s)?.kind ?? 'OFFLINE';
  return (
    <header id="bar" className={!home || past ? 'on' : ''}>
      <Link className="logo" href="/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 24 11 9l5 8 4-6 10 13z" /><path className="hz" d="M1 20h17M8 25h23M4 29h14" /></svg><span>{u.brand}</span></Link>
      <nav id="nav" aria-label={u.menu}>{NAV.map(([href, k]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{u[k]}</Link>)}</nav>
      <Link className="tag" data-k={kind} href="/sources" style={{ visibility: s.ready ? 'visible' : 'hidden' }}>{kind}</Link>
      <div className="lang" role="group" aria-label="Язык · Тил · Language">{LANGS.map(l => <button key={l} type="button" aria-pressed={s.lang === l} onClick={() => set({ lang: l })}>{l === 'ky' ? 'KG' : l.toUpperCase()}</button>)}</div>
    </header>
  );
}
