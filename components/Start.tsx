'use client';
import { useEffect } from 'react';
import { start, useSmog } from '@/lib/store';

/** Запускает загрузку данных один раз и следит за языком страницы. */
export default function Start() {
  const { lang } = useSmog();
  useEffect(start, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return null;
}
