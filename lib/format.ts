import type { Lang, Reading } from './types';
import { S } from './i18n';

const TZ = { timeZone: 'Asia/Bishkek' } as const;
type Opt = Intl.DateTimeFormatOptions;
const ABC: Record<string, string> = Object.fromEntries('а a,б b,в v,г g,д d,е e,ё e,ж zh,з z,и i,й y,к k,л l,м m,н n,о o,п p,р r,с s,т t,у u,ф f,х kh,ц ts,ч ch,ш sh,щ shch,ъ ,ы y,ь ,э e,ю yu,я ya,ө o,ү u,ң n'.split(',').map(p => p.split(' ')));
const WORDS: [RegExp, string][] = [[/посольство США/g, 'US Embassy'], [/Министерство экономики/g, 'Ministry of Economy'], [/Авто-кая станция/g, 'automatic station'], [/ТЭЦ/g, 'power plant'], [/ПНЗ[-№ ]*(\d+)/g, 'post $1'], [/Ошский рынок/g, 'Osh Bazaar'], [/Парк им\. Кемаля Ататюрка/g, 'Atatürk Park'], [/ср\.шк\. №/g, 'school No. '], [/№\s*/g, 'No. '], [/(^|[\s,/])(?:ж\/м|ж\.м|ул|пр|мкрн|[сc]|д)\.\s*/g, '$1'], [/\s*ж\/м(?=,)/g, ''], [/(\d+)-?\s?мкрн/g, 'Microdistrict $1'], [/(\d+)-я/g, '$1'], [/\s*\/\s*(?!\d)/g, ' / ']];
/** Адрес датчика латиницей: Гидромет даёт его только по-русски. */
const latin = (n: string) => WORDS.reduce((t, [a, b]) => t.replace(a, b), n).replace(/[а-яёөүң]/gi, c => { const l = ABC[c.toLowerCase()] ?? c; return c === c.toLowerCase() ? l : l.charAt(0).toUpperCase() + l.slice(1); });

/** Числа, даты и адреса по правилам языка. По-английски месяц словом: 03/12 читают и как 12 марта. */
export function fmt(lang: Lang) {
  const en = lang === 'en', loc = en ? 'en-GB' : 'ru-RU', L = S[lang];
  const num = (v: number) => en ? String(v) : String(v).replace('.', ',');
  const hm = (d: string | number) => new Date(d).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', ...TZ });
  const stamp = (d: string | number, o: Opt = { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) => new Date(d).toLocaleString(loc, { ...o, ...(en && o.month ? { day: 'numeric', month: 'short' } : {}), ...TZ });
  const when = (r: Reading | null, now: number) => {
    if (!r) return L.noData;
    if (r.period) return `${r.period[lang]}, ${L.type[r.period.type]}`;
    return r.time ? `${stamp(r.time)}, ${L.ago(Math.max(0, Math.round((now - new Date(r.time).getTime()) / 6e4)))}` : L.noData;
  };
  return { num, hm, stamp, when, place: (n: string) => en ? latin(n) : n };
}
