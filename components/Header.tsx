'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { city, LANGS, set } from '@/lib/store';
import { tx } from '@/lib/tx';
import Menu, { NAV } from './Menu';
import { useT } from './ui';

const LINKS: [string, keyof typeof NAV][] = [['/#map', 'map'], ['/districts', 'districts'], ['/history', 'history'], ['/analysis', 'analysis'], ['/lab', 'lab'], ['/schools', 'schools'], ['/sources', 'sources']];

export default function Header() {
  const { s, u } = useT(), n = tx(NAV, s.lang), path = usePathname().replace(/\/$/, ''), home = path === '', [past, setPast] = useState(false);
  useEffect(() => { const f = () => { const st = document.getElementById('stage'); setPast(!st || scrollY > st.offsetHeight - innerHeight * .9); }; f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [path]);
  if (path === '/widget') return null;
  const kind = city({ ...s, mode: 'live' })?.kind ?? 'OFFLINE';
  return (
    <header id="bar" className={!home || past ? 'on' : ''}>
      <Link className="logo" href="/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 24 11 9l5 8 4-6 10 13z" /><path className="hz" d="M1 20h17M8 25h23M4 29h14" /></svg><span>{u.brand}</span></Link>
      <nav id="nav" aria-label={u.menu}>{LINKS.map(([href, k]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{n[k]}</Link>)}</nav>
      <Menu />
      <Link className="tag" data-k={kind} href="/sources" style={{ visibility: s.ready ? 'visible' : 'hidden' }}>{kind}</Link>
      <div className="lang" role="group" aria-label="Язык · Тил · Language">{LANGS.map(l => <button key={l} type="button" aria-pressed={s.lang === l} onClick={() => set({ lang: l })}>{l === 'ky' ? 'KG' : l.toUpperCase()}</button>)}</div>
    </header>
  );
}
