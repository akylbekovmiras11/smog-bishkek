'use client';
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { NAMES, S, UI } from '@/lib/i18n';
import { GRAY, css, IDS, reading, set, useSmog } from '@/lib/store';
import { fmt } from '@/lib/format';
import { REFS, type RefId } from '@/lib/refs';
import type { DistrictId } from '@/lib/types';
import Link from 'next/link';

export function useT() { const s = useSmog(); return { s, L: S[s.lang], u: UI[s.lang], name: (id: DistrictId) => NAMES[s.lang][id], ...fmt(s.lang) }; }
export const tone = (c: string) => ({ '--c': c }) as CSSProperties;
export const Out = ({ href, children, ...p }: { href: string; children: ReactNode; className?: string }) => <a href={href} target="_blank" rel="noopener" {...p}>{children}</a>;

export function Districts({ className, onPick }: { className: string; onPick?: (id: DistrictId) => void }) {
  const { s, u, name } = useT();
  return <div className={className} role="group" aria-label={u.district}>{IDS.map(id => (
    <button key={id} type="button" aria-pressed={s.sel === id} style={tone(css(reading(s, id)))} onClick={() => (onPick ?? (d => set({ sel: d })))(id)}>{name(id)}</button>
  ))}</div>;
}

/** Число, которое плавно меняется при новых данных. */
export function Count({ to, suffix = '' }: { to: number | null; suffix?: string }) {
  const { num } = useT(), [v, setV] = useState(to), from = useRef(to ?? 0);
  useEffect(() => {
    const a = from.current; from.current = to ?? 0;
    if (to === null || a === to || matchMedia('(prefers-reduced-motion:reduce)').matches) { setV(to); return; }
    const t0 = performance.now(); let id = 0;
    const f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 900)); setV(k < 1 ? Math.round(a + (to - a) * (1 - (1 - k) ** 3)) : to); if (k < 1) id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [to]);
  return <>{v === null ? '–' : num(v) + suffix}</>;
}
export { GRAY };

/** Строка «Источник» под важным утверждением. own добавляет: число посчитал сам сайт. */
export function Src({ ids, own }: { ids: readonly RefId[]; own?: boolean }) {
  const { s } = useT(), i = { ru: 0, ky: 1, en: 2 }[s.lang] as 0 | 1 | 2, one = ids.length < 2;
  return <span className="srcs">{[one ? 'Источник' : 'Источники', one ? 'Булак' : 'Булактар', one ? 'Source' : 'Sources'][i]}: {ids.map((k, n) => <span key={k}>{n > 0 && ', '}<Out href={REFS[k].url}>{REFS[k].n[i]}</Out></span>)}{own && <>. <Link href="/sources/#method">{['Расчёт сайта', 'Сайттын эсеби', 'Calculated by this site'][i]}</Link></>}</span>;
}
