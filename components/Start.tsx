'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { UI, type Key } from '@/lib/i18n';
import { start, useSmog } from '@/lib/store';

const TITLES: Record<string, Key> = { history: 'tHistory', schools: 'nSch', sources: 'nData', about: 'nAbout' };

/** Запускает загрузку данных один раз и следит за языком страницы. */
export default function Start() {
  const { lang } = useSmog(), k = TITLES[usePathname().replaceAll('/', '')];
  useEffect(start, []);
  useEffect(() => { 
    document.documentElement.lang = lang;
    const title = (k ? `${UI[lang][k]} · ` : '') + UI[lang].brand, put = () => { if (document.title !== title) document.title = title; };
    put(); const o = new MutationObserver(put);   // Next.js ставит русский заголовок уже после загрузки
    o.observe(document.head, { childList: true, subtree: true, characterData: true }); return () => o.disconnect();
  }, [lang, k]);
  return null;
}
