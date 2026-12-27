'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { UI } from '@/lib/i18n';
import { NAV } from './Menu';
import { start, useSmog } from '@/lib/store';

const IX = { ru: 0, ky: 1, en: 2 } as const;

/** Запускает загрузку данных один раз и следит за языком страницы. */
export default function Start() {
  const { lang } = useSmog(), k = usePathname().replaceAll('/', '') as keyof typeof NAV;
  useEffect(start, []);
  useEffect(() => { 
    document.documentElement.lang = lang;
    const title = (NAV[k] ? `${NAV[k][IX[lang]]} · ` : '') + UI[lang].brand, put = () => { if (document.title !== title) document.title = title; };
    put(); const o = new MutationObserver(put);   // Next.js ставит русский заголовок уже после загрузки
    o.observe(document.head, { childList: true, subtree: true, characterData: true }); return () => o.disconnect();
  }, [lang, k]);
  return null;
}
