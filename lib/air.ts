// Общие правила сайта и Telegram-бота: пороги, свежесть, статус. Меняете здесь — меняется везде.
import type { DistrictId, Lang, Live, Reading } from './types';

export const WHO_DAY = 15;        // мкг/м³, суточный ориентир ВОЗ 2021 года
export const FRESH_HOURS = 3;     // после этого срока совет не показываем
export const IDS: DistrictId[] = ['len', 'per', 'sve', 'okt'];
export const LANGS: Lang[] = ['ru', 'ky', 'en'];

export const percent = (pm: number) => Math.round(pm / WHO_DAY * 100);
export const hours = (now: number, t: string) => (now - new Date(t).getTime()) / 36e5;

export function districtReading(live: Live | null, id: DistrictId, now: number): Reading | null {
  const d = live?.districts[id]; if (!d) return null;
  const h = hours(now, d.time);
  return { pm: d.pm, time: d.time, live: { n: d.n, min: d.min, max: d.max }, fresh: h <= FRESH_HOURS, kind: h > 1.75 ? 'DELAYED' : d.n < 3 ? 'LIMITED' : 'LIVE' };
}

// Уровни советов. 15 — ВОЗ; 35,5 / 55,5 / 125,5 — школьные рекомендации штата Вашингтон и шкала EPA; 251 — «высшая опасность» Гидромета.
export const band = (pm: number) => pm <= 15 ? 0 : pm < 35.5 ? 1 : pm < 55.5 ? 2 : pm < 125.5 ? 3 : pm < 251 ? 4 : 5;
export const LIGHT = 'ggorrr';   // цвет совета для каждого уровня
