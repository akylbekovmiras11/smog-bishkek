'use client';
import { useState } from 'react';
import { band, BASE, BOT, css, feed, FRESH_HOURS, LIGHT, reading, set } from '@/lib/store';
import { tx } from '@/lib/tx';
import type { RefId } from '@/lib/refs';
import type { DistrictId, Geo, Sensor } from '@/lib/types';
import { Plane } from './Bot';
import { Districts, GRAY, Out, Src, tone, useT } from './ui';

const ICONS = {
  walk: <svg viewBox="0 0 48 48"><circle cx="27" cy="8" r="4" /><path d="m24 16-7 5-2 8M24 16l6 7 7 2M24 16l-2 13 7 6 2 9M22 29l-3 8-7 6" /></svg>,
  pe: <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" /><path d="M7 24h34M24 7v34M11 13c7 6 7 16 0 22M37 13c-7 6-7 16 0 22" /></svg>,
  win: <svg viewBox="0 0 48 48"><path d="M9 6h30v36H9zM24 6v36M9 24h30M5 42h38" /></svg>,
  school: <svg viewBox="0 0 48 48"><path d="M24 6 4 16l20 10 20-10zM12 21v12c4 5 20 5 24 0V21M44 16v14" /></svg>,
  home: <svg viewBox="0 0 48 48"><path d="M6 23 24 7l18 16M11 20v21h26V20M20 41V29h8v12" /></svg>,
};
const TONE = { g: 'var(--grn)', o: 'var(--org)', r: '#ff6a66', x: '#ff6a66' };

const X = {
  school: ['Школа и перемены', 'Мектеп жана танапистер', 'School and breaks'], home: ['Дома', 'Үйдө', 'At home'],
  find: ['Определить мой район', 'Менин районумду аныктоо', 'Find my district'], wait: ['Ищем…', 'Издеп жатабыз…', 'Looking…'], deny: ['Браузер не дал доступ к месту. Выберите район сами.', 'Браузер жайгашкан жерге уруксат берген жок. Районду өзүңүз тандаңыз.', 'The browser did not share a location. Pick a district yourself.'], out: ['Вы за пределами четырёх районов Бишкека. Выберите ближайший.', 'Сиз Бишкектин төрт районунан тышкарысыз. Жакынын тандаңыз.', 'You are outside Bishkek’s four districts. Pick the nearest one.'], near: ['Ближайшие датчики', 'Эң жакын датчиктер', 'Nearest sensors'], priv: ['Место не покидает ваш телефон и не сохраняется.', 'Жайгашкан жериңиз телефонуңуздан чыкпайт жана сакталбайт.', 'Your location never leaves your device and is not saved.'], m: ['м', 'м', 'm'], km: ['км', 'км', 'km'],
  why: ['Почему такой совет', 'Эмне үчүн мындай кеңеш', 'Why this advice'], none: ['Замер старше трёх часов или его нет, поэтому уверенного совета дать нельзя.', 'Өлчөө үч сааттан эски же жок, ошондуктан ишенимдүү кеңеш берүүгө болбойт.', 'The reading is over three hours old or missing, so confident advice is not possible.'], lv: ['Границы уровней: 15 мкг/м³ — ориентир ВОЗ, 35,5, 55,5 и 125,5 — американская шкала AQI, 251 — высший уровень Гидромета. Сама шкала Гидромета мягче: до 60 мкг/м³ она считает воздух безопасным.', 'Деңгээлдердин чектери: 15 мкг/м³ — ДССУнун чеги, 35,5, 55,5 жана 125,5 — америкалык AQI шкаласы, 251 — Гидрометтин эң жогорку деңгээли. Гидрометтин шкаласы жумшагыраак: ал 60 мкг/м³ чейин абаны коопсуз деп эсептейт.', 'Level boundaries: 15 µg/m³ is the WHO guideline, 35.5, 55.5 and 125.5 come from the US AQI scale, and 251 is Kyrgyzhydromet’s top level. Kyrgyzhydromet’s own scale is milder: it calls air safe up to 60 µg/m³.'], bot: ['Получать совет каждое утро', 'Кеңешти күн сайын эртең менен алуу', 'Get this advice every morning'],
} as const;
const MORE: Record<'school' | 'home', [string, string, string][]> = {
  school: [
    ['Перемены и экскурсии на улице без ограничений.', 'Танапистер жана экскурсиялар көчөдө чектөөсүз.', 'Outdoor breaks and trips without limits.'],
    ['Перемены на улице можно. Следите за детьми с астмой.', 'Көчөдөгү танапис болот. Астмасы бар балдарга көз салыңыз.', 'Outdoor breaks are fine. Keep an eye on children with asthma.'],
    ['Сократите перемены на улице. Детям с астмой лучше остаться внутри.', 'Көчөдөгү танаписти кыскартыңыз. Астмасы бар балдар ичинде калганы жакшы.', 'Shorten outdoor breaks. Children with asthma are better off inside.'],
    ['Перемены и мероприятия проведите в помещении.', 'Танапистерди жана иш-чараларды имараттын ичинде өткөрүңүз.', 'Hold breaks and events indoors.'],
    ['Дети остаются в здании. Экскурсии и соревнования на улице перенесите.', 'Балдар имаратта калат. Көчөдөгү экскурсияларды жана мелдештерди жылдырыңыз.', 'Children stay in the building. Postpone outdoor trips and competitions.'],
    ['Отмените всё, что проходит на улице, и следите за решением школы и Гидромета об уроках.', 'Көчөдө өтүүчүнүн баарын жокко чыгарып, мектептин жана Гидрометтин сабактар боюнча чечимин күтүңүз.', 'Cancel everything outdoors and follow the decisions of the school and Kyrgyzhydromet about lessons.']],
  home: [
    ['Обычный день. Хорошее время для уборки и проветривания.', 'Кадимки күн. Тазалоо жана желдетүү үчүн жакшы убакыт.', 'A normal day. A good time to clean and air the rooms.'],
    ['Обычный день. Не курите дома: дым добавляет частиц.', 'Кадимки күн. Үйдө тамеки тартпаңыз: түтүн бөлүкчөлөрдү көбөйтөт.', 'A normal day. Do not smoke indoors: smoke adds particles.'],
    ['Не курите дома, реже жарьте и не жгите свечи: всё это добавляет частиц.', 'Үйдө тамеки тартпаңыз, азыраак кууруңуз, шам күйгүзбөңүз: булар бөлүкчөлөрдү көбөйтөт.', 'Do not smoke indoors, fry less and avoid candles: they all add particles.'],
    ['Реже жарьте, не жгите свечи, убирайте влажной тряпкой.', 'Азыраак кууруңуз, шам күйгүзбөңүз, нымдуу чүпүрөк менен тазалаңыз.', 'Fry less, avoid candles and clean with a damp cloth.'],
    ['Проводите время в комнате, где окна закрыты плотнее всего. Не жарьте и не жгите свечи.', 'Терезелери эң бекем жабылган бөлмөдө болуңуз. Куурубаңыз жана шам күйгүзбөңүз.', 'Spend time in the room with the tightest windows. Do not fry food or burn candles.'],
    ['Соберитесь в одной комнате с закрытыми окнами. Если есть очиститель, включите его там.', 'Терезелери жабык бир бөлмөдө чогулуңуз. Аба тазалагыч болсо, ошол жерде күйгүзүңүз.', 'Gather in one room with closed windows. If you have an air purifier, run it there.']],
};
/** Откуда взят совет в каждой карточке. На двух высших уровнях добавляется шкала Гидромета. */
const FROM: Record<'walk' | 'pe' | 'win' | 'school' | 'home', RefId[]> = { walk: ['noaa'], pe: ['wa', 'airnow'], win: ['wa', 'room'], school: ['wa'], home: ['room'] };
const EDGES = ['0–15', '15–35,5', '35,5–55,5', '55,5–125,5', '125,5–251', '251+'];
const km = (a: number, b: number, c: number, d: number) => { const k = Math.PI / 180, q = Math.sin((c - a) * k / 2) ** 2 + Math.cos(a * k) * Math.cos(c * k) * Math.sin((d - b) * k / 2) ** 2; return 12742 * Math.asin(Math.sqrt(q)); };

export default function Advice() {
  const { s, L, u, hm, num, name, place } = useT(), t = tx(X, s.lang), li = { ru: 0, ky: 1, en: 2 }[s.lang] as 0 | 1 | 2, r = reading(s.mode === 'hist' ? { ...s, mode: 'live' } : s, s.sel), ok = !!r && (r.fresh || !!r.period), b = ok ? band(r.pm) : 0, l = LIGHT[b] as 'g' | 'o' | 'r';
  const [near, setNear] = useState<{ q: Sensor; d: number }[]>([]), [note, setNote] = useState('');
  const until = r?.time ? hm(new Date(r.time).getTime() + FRESH_HOURS * 36e5) : '', valid = !ok ? L.adviceNoneSub : r.period ? L.validArc(r.period[s.lang]) : r.live ? L.validLive(hm(r.time!), until) : L.validOwn(until);
  const locate = () => { setNote(t.wait); if (!navigator.geolocation) return setNote(t.deny); navigator.geolocation.getCurrentPosition(async p => {
    const { latitude: la, longitude: lo } = p.coords, g = await (await fetch(`${BASE}/data/districts.json`)).json() as Geo, x = (lo - g.origin[0]) * g.kx, y = (la - g.origin[1]) * g.ky;
    const inside = (q: [number, number][]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
    const id = g.districts.find(d => d.rings.some(inside))?.id as DistrictId | undefined; if (id) { set({ sel: id, mode: 'live' }); setNote(''); } else setNote(t.out);
    setNear(feed(s).sensors.map(q => ({ q, d: km(la, lo, q.lat, q.lon) })).sort((m, n) => m.d - n.d).slice(0, 3));
  }, () => setNote(t.deny), { timeout: 12000, maximumAge: 3e5 }); };
  const text = { walk: L.walk[b], pe: L.pe[b], win: L.win[b], school: MORE.school[b][li], home: MORE.home[b][li] }, head = { walk: u.aWalk, pe: u.aPe, win: u.aWin, school: t.school, home: t.home };
  return (
    <section id="advice" className={ok ? '' : 'none'} style={tone(ok ? css(r) : GRAY)}>
      <div className="wrap">
        <div className="ahead"><div><h2>{u.aH}</h2></div><div><Districts className="tabs2" /><div className="near"><button type="button" className="lnk" onClick={locate}>{t.find}</button>{note && <span role="status">{note}</span>}{near.length > 0 && <><span>{t.near}:</span>{near.map(n => <span key={n.q.id}><i className="dot" style={tone(css(n.q))} />{place(n.q.name)}, {n.d < 1 ? `${Math.round(n.d * 100) * 10} ${t.m}` : `${num(Math.round(n.d * 10) / 10)} ${t.km}`}: {num(n.q.pm)} {L.unit}</span>)}<span className="fine">{t.priv}</span></>}</div></div></div>
        <p id="aHead">{ok ? L.adviceHead[b] : s.ready ? L.adviceNone : '…'}</p><p id="aValid">{s.ready && <>{L.district(name(s.sel))}. {valid}</>}</p>
        <div id="recs">{(['walk', 'pe', 'win', 'school', 'home'] as const).map(k => { const q = b === 5 && (k === 'walk' || k === 'pe') ? 'x' : l; return (
          <article key={k} style={tone(ok ? TONE[q] : GRAY)}>{ICONS[k]}<h3>{head[k]}</h3>{k === 'home' || k === 'school' ? null : <strong>{ok ? L.light[q] : L.noData}</strong>}<p>{ok && text[k]}</p>{ok && <Src ids={(b === 5 && k !== 'home') || (b === 4 && k === 'walk') ? [...FROM[k], 'scale'] : FROM[k]} />}</article>); })}</div>
        <details className="why"><summary>{t.why}</summary><p>{ok ? <>PM2.5: {num(r!.pm)} {L.unit}. {{ ru: `Это уровень ${b + 1} из 6: ${EDGES[b]} мкг/м³.`, ky: `Бул 6 деңгээлдин ${b + 1}-си: ${EDGES[b]} мкг/м³.`, en: `That is level ${b + 1} of 6: ${EDGES[b].replaceAll(',', '.')} µg/m³.` }[s.lang]} {L.st[b]}. {r!.time && `${L.src0}, ${hm(r!.time)}.`}</> : t.none}</p><p>{t.lv}<Src ids={['who', 'aqi', 'scale']} /></p></details>
        <p className="co">{u.co}<Src ids={['co']} /></p>
        <p className="fine">{u.med}</p>
        <p style={{ marginTop: 26 }}><Out className="cta sm ghost" href={BOT}><Plane />{t.bot}</Out></p>
      </div>
    </section>
  );
}
