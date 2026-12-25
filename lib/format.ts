import type { Lang, Reading } from './types';
import { S } from './i18n';

const TZ = { timeZone: 'Asia/Bishkek' } as const;
export const num = (v: number) => String(v).replace('.', ',');
export const hm = (d: string | number) => new Date(d).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', ...TZ });
export const stamp = (d: string | number, o: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) => new Date(d).toLocaleString('ru-RU', { ...o, ...TZ });
export function when(r: Reading | null, lang: Lang, now: number): string {
  const L = S[lang]; if (!r) return L.noData;
  if (r.period) return `${r.period[lang]}, ${L.type[r.period.type]}`;
  return r.time ? `${stamp(r.time)}, ${L.ago(Math.max(0, Math.round((now - new Date(r.time).getTime()) / 6e4)))}` : L.noData;
}
