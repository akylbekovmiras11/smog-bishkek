'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BOT, css, IDS, LANGS, percent, reading, set } from '@/lib/store';
import { tx } from '@/lib/tx';
import { tone, useT } from './ui';

export const NAV = {
  map: ['Карта', 'Карта', 'Map'], districts: ['Районы', 'Райондор', 'Districts'], history: ['История', 'Тарых', 'History'], analysis: ['Анализ', 'Талдоо', 'Analysis'], lab: ['Air Lab', 'Air Lab', 'Air Lab'], schools: ['Школам', 'Мектептерге', 'Schools'], sources: ['Данные', 'Маалымат', 'Data'], about: ['О проекте', 'Долбоор жөнүндө', 'About'], advice: ['Что делать сегодня', 'Бүгүн эмне кылуу керек', 'What to do today'],
} as const;
const D = {
  map: ['3D, 2D, датчики, частицы', '3D, 2D, датчиктер, бөлүкчөлөр', '3D, 2D, sensors, particles'], advice: ['Прогулки, физкультура, окна', 'Сейил, дене тарбия, терезелер', 'Walks, PE, windows'], districts: ['Каждый район подробно', 'Ар бир район кеңири', 'Every district in detail'], history: ['График и сравнение дат', 'График жана күндөрдү салыштыруу', 'Chart and date comparison'], analysis: ['Выводы, часы, погода', 'Жыйынтыктар, сааттар, аба ырайы', 'Findings, hours, weather'], lab: ['Пять 3D-моделей и опыт', 'Беш 3D модель жана тажрыйба', 'Five 3D models and an experiment'], schools: ['Сообщение, тест, презентация', 'Билдирүү, тест, презентация', 'Message, quiz, slides'], sources: ['Источники и методика', 'Булактар жана ыкма', 'Sources and method'], about: ['Зачем это и что дальше', 'Эмне үчүн жана андан ары', 'Why, and what is next'],
  find: ['Меню', 'Меню', 'Menu'], ph: ['Раздел, район или язык', 'Бөлүм, район же тил', 'Section, district or language'], none: ['Ничего не нашлось', 'Эч нерсе табылган жок', 'Nothing found'], bot: ['Бот в Telegram', 'Telegram-бот', 'Telegram bot'],
} as const;
const HREF: Record<string, string> = { map: '/#map', advice: '/#advice', districts: '/districts/', history: '/history/', analysis: '/analysis/', lab: '/lab/', schools: '/schools/', sources: '/sources/', about: '/about/' };

/** Быстрый переход: кнопка в шапке, Ctrl+K или ⌘K. На телефоне это главное меню. */
export default function Menu() {
  const { s, name, num, L } = useT(), n = tx(NAV, s.lang), d = tx(D, s.lang), router = useRouter(), box = useRef<HTMLDialogElement>(null), [q, setQ] = useState(''), [k, setK] = useState(0);
  const show = () => { setQ(''); setK(0); box.current?.showModal(); }, hide = () => box.current?.close();
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (box.current?.open) hide(); else show(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const items = useMemo(() => [
    ...(Object.keys(HREF) as (keyof typeof NAV)[]).map(id => ({ id, a: n[id], b: d[id as 'map'], c: '', go: () => router.push(HREF[id]) })),
    ...IDS.map(id => { const r = reading({ ...s, mode: 'live' }, id); return { id, a: L.district(name(id)), b: r ? `${num(r.pm)} ${L.unit}, ${percent(r.pm)}%` : L.noData, c: css(r), go: () => { set({ sel: id }); router.push('/districts/'); } }; }),
    ...LANGS.filter(l => l !== s.lang).map(l => ({ id: l, a: { ru: 'Русский', ky: 'Кыргызча', en: 'English' }[l], b: { ru: 'RU', ky: 'KG', en: 'EN' }[l], c: '', go: () => set({ lang: l }) })),
    { id: 'bot', a: d.bot, b: '@smogbishkek11_bot', c: '', go: () => { window.open(BOT, '_blank', 'noopener'); } },
  ].filter(i => `${i.a} ${i.b}`.toLowerCase().includes(q.trim().toLowerCase())), [q, s, n, d, L, name, num, router]);
  const run = (i: number) => { const it = items[i]; if (!it) return; hide(); it.go(); };
  const key = (e: React.KeyboardEvent) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = (k + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % Math.max(1, items.length); setK(j); box.current?.querySelectorAll('li')[j]?.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); run(k); } };
  return <>
    <button type="button" className="find" aria-label={d.find} onClick={show}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.500h14M3 10h14M3 14.500h14" /></svg><span>{d.find}</span><kbd>Ctrl K</kbd></button>
    <dialog id="menu" ref={box} aria-label={d.find} onClick={e => { if (e.target === e.currentTarget) hide(); }} onKeyDown={key}>
      <input type="search" value={q} placeholder={d.ph} aria-label={d.ph} onChange={e => { setQ(e.target.value); setK(0); }} />
      <ul>{items.map((it, i) => <li key={it.id}><button type="button" className={i === k ? 'on' : ''} onPointerMove={() => setK(i)} onClick={() => run(i)}><span>{it.c && <i className="dot" style={tone(it.c)} />}{it.a}</span><small>{it.b}</small></button></li>)}{!items.length && <li><p className="fine" style={{ padding: 16 }}>{d.none}</p></li>}</ul>
    </dialog>
  </>;
}
