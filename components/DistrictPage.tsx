'use client';
import { band, BOT, css, feed, HYDRO, IDS, liveReading, percent, reading, set, WHO_DAY } from '@/lib/store';
import { DAY, HOUR, rowsOf, sum } from '@/lib/stats';
import { tx } from '@/lib/tx';
import { Lines, LINES } from './charts';
import { Plane } from './Bot';
import { Count, Districts, Out, Src, tone, useT } from './ui';

const X = {
  h: ['Районы под микроскопом', 'Райондор микроскоп алдында', 'Districts up close'], p: ['Все числа посчитаны из показаний датчиков внутри района. Рядом видно, сколько замеров стоит за каждым.', 'Бардык сандар райондун ичиндеги датчиктердин көрсөткүчтөрүнөн эсептелген. Ар биринин артында канча өлчөө турганы жанында көрүнөт.', 'Every number is calculated from the sensors inside the district. You can see how many readings stand behind each one.'],
  now: ['Сейчас', 'Азыр', 'Now'], d1: ['Среднее за 24 часа', '24 сааттагы орточо', '24-hour average'], d7: ['Среднее за 7 дней', '7 күндөгү орточо', '7-day average'], lo: ['Минимум архива', 'Архивдин минимуму', 'Archive low'], hi: ['Максимум архива', 'Архивдин максимуму', 'Archive high'], cov: ['Полнота архива за 7 дней', '7 күндөгү архивдин толуктугу', 'Archive coverage, 7 days'], hrs: ['часов', 'саат', 'hours'],
  conf: ['Доверие к данным', 'Маалыматка ишеним', 'Data confidence'], c3: ['Высокое', 'Жогору', 'High'], c2: ['Среднее', 'Орто', 'Medium'], c1: ['Низкое', 'Төмөн', 'Low'], cp: ['Наше правило. Высокое: от 8 датчиков, замер свежее двух часов, архив полон на 90%. Среднее: от 3 датчиков и замер не старше трёх часов. Иначе низкое.', 'Биздин эреже. Жогору: 8 датчиктен көп, өлчөө эки сааттан жаңы, архив 90% толук. Орто: 3 датчиктен көп жана өлчөө үч сааттан эски эмес. Болбосо төмөн.', 'Our own rule. High: 8 or more sensors, a reading fresher than two hours and a 90% complete archive. Medium: 3 or more sensors and a reading under three hours old. Otherwise low.'],
  l24: ['Последние 72 часа', 'Акыркы 72 саат', 'Last 72 hours'], sens: ['Датчики района', 'Райондун датчиктери', 'Sensors in the district'], sp: ['Один датчик показывает воздух только рядом с собой.', 'Бир датчик жанындагы абаны гана көрсөтөт.', 'One sensor shows only the air right next to it.'], adr: ['Адрес', 'Дареги', 'Address'], time: ['Замер', 'Өлчөө', 'Reading'], nos: ['Свежих датчиков нет.', 'Жаңы датчик жок.', 'No sensors are reporting.'],
  all: ['Четыре района рядом', 'Төрт район катар', 'All four side by side'], who: ['От ориентира ВОЗ', 'ДССУнун чегинен', 'Of WHO guideline'], n: ['Датчиков', 'Датчик', 'Sensors'], rng: ['Разброс датчиков', 'Датчиктердин айырмасы', 'Sensor range'], bot: ['Присылать это утром', 'Муну эртең менен жөнөтүү', 'Send me this every morning'], src: ['Источник', 'Булак', 'Source'],
} as const;

export default function DistrictPage() {
  const { s, L, name, num, stamp, hm, when, place } = useT(), t = tx(X, s.lang), id = s.sel, r = liveReading(s, id), rows = rowsOf(s.history), first = rows[0]?.t ?? 0, end = (rows.at(-1)?.t ?? 0) + HOUR;
  const stat = (d: typeof id) => { const g = (q: typeof rows[number]) => q.v[d]; return { d1: sum(rows, g, end - DAY, end), d7: sum(rows, g, Math.max(first, end - 7 * DAY), end), all: sum(rows, g, first, end) }; }, q = stat(id), f = feed(s), list = f.sensors.filter(p => p.d === id).sort((a, b) => b.pm - a.pm);
  const conf = (d: typeof id) => { const w = liveReading(s, d), c = stat(d).d7; return !w?.fresh ? 1 : w.live!.n >= 8 && w.kind === 'LIVE' && !!c && c.n >= c.of * .9 ? 3 : w.live!.n >= 3 ? 2 : 1; }, C = { 1: t.c1, 2: t.c2, 3: t.c3 };
  const pct = (v: { n: number; of: number } | null) => v ? `${Math.round(v.n / v.of * 100)}%` : '–', col = css(r);
  return (
    <section id="districts"><div className="wrap">
      <h1 className="h">{t.h}</h1><p className="lead">{t.p}</p>
      <Districts className="tabs2" onPick={d => set({ sel: d, mode: 'live' })} />
      <div className="cols wide1" style={tone(col)}>
        <div><h2 className="h3">{L.district(name(id))}</h2>
          <div className="big"><b style={{ fontSize: 'clamp(64px,9vw,120px)' }}><Count to={r ? percent(r.pm) : null} suffix="%" /></b><span>{L.of}</span></div>
          <p style={{ margin: '8px 0 26px', fontSize: 20 }}>{r ? `${r.fresh ? '' : `${L.stale}. `}${L.st[band(r.pm)]}` : s.ready ? L.noData : '…'}</p>
          <dl className="facts">
            <div><dt>{t.now}</dt><dd><b>{r ? num(r.pm) : '–'}</b>{L.unit}{r && <><br />{hm(r.time!)}</>}</dd></div>
            <div><dt>{t.d1}</dt><dd><b>{q.d1 ? num(q.d1.mean) : '–'}</b>{q.d1 && `${q.d1.n} / 24 ${t.hrs}`}</dd></div>
            <div><dt>{t.d7}</dt><dd><b>{q.d7 ? num(q.d7.mean) : '–'}</b>{q.d7 && `${q.d7.n} ${t.hrs}`}</dd></div>
            <div><dt>{t.lo}</dt><dd><b>{q.all ? num(q.all.min) : '–'}</b>{q.all && stamp(q.all.minT)}</dd></div>
            <div><dt>{t.hi}</dt><dd><b>{q.all ? num(q.all.max) : '–'}</b>{q.all && stamp(q.all.maxT)}</dd></div>
          </dl><Src ids={['hydro', 'who']} own /></div>
        <aside className="card"><h3>{t.conf}: {s.ready ? C[conf(id)].toLowerCase() : '…'}</h3><p className="fine" style={{ margin: '10px 0 18px' }}>{t.cp}</p>
          <table><tbody><tr><td>{t.n}</td><td className="n">{r?.fresh ? r.live!.n : 0}</td></tr><tr><td>{t.rng}</td><td className="n">{r?.live ? `${num(r.live.min)} – ${num(r.live.max)}` : '–'}</td></tr><tr><td>{t.cov}</td><td className="n">{pct(q.d7)}</td></tr><tr><td>{t.time}</td><td className="n">{r ? stamp(r.time!) : '–'}</td></tr><tr><td>{t.src}</td><td className="n"><Out href={HYDRO}>{L.src0}</Out></td></tr></tbody></table>
          <p style={{ marginTop: 20 }}><Out className="cta sm" href={BOT}><Plane />{t.bot}</Out></p></aside>
      </div>
      <div className="sec"><h2>{t.l24}</h2><p>PM2.5, {L.unit}</p><div style={{ marginTop: 20 }}><Lines pts={rows.filter(p => p.t >= end - 72 * HOUR).map(p => ({ t: p.t, v: { v: p.v[id] } }))} series={[{ id: 'v', name: name(id), c: LINES[id] }]} step={HOUR} who area height={300} label={`${t.l24}, ${name(id)}`} /></div><Src ids={['hydro', 'who']} own /></div>
      <div className="sec"><h2>{t.sens}</h2><p>{t.sp}</p><Src ids={['hydro', 'approx']} />{list.length ? <div className="scroll" tabIndex={0} style={{ marginTop: 20 }}><table><thead><tr><th>{t.adr}</th><th className="n">PM2.5</th><th className="n">PM10</th><th className="n">{t.time}</th></tr></thead><tbody>{list.map(p => <tr key={p.id}><td className="adr"><i className="dot" style={tone(css(p))} />{place(p.name)}</td><td className="n">{num(p.pm)}</td><td className="n">{p.pm10 === null ? '–' : num(p.pm10)}</td><td className="n">{hm(p.time)}</td></tr>)}</tbody></table></div> : <p className="fine" style={{ marginTop: 14 }}>{s.ready ? t.nos : '…'}</p>}</div>
      <div className="sec"><h2>{t.all}</h2><div className="scroll" tabIndex={0} style={{ marginTop: 20 }}><table><thead><tr><th /><th className="n">{t.now}</th><th className="n">{t.who}</th><th className="n">{t.d1}</th><th className="n">{t.d7}</th><th className="n">{t.n}</th><th className="n">{t.conf}</th></tr></thead><tbody>{IDS.map(d => { const w = reading({ ...s, mode: 'live' }, d), e = stat(d); return <tr key={d}><td><button type="button" className="lnk" style={{ padding: 0 }} onClick={() => { set({ sel: d }); scrollTo({ top: 0 }); }}><i className="dot" style={tone(css(w))} />{name(d)}</button></td><td className="n">{w ? num(w.pm) : '–'}</td><td className="n">{w ? `${percent(w.pm)}%` : '–'}</td><td className="n">{e.d1 ? num(e.d1.mean) : '–'}</td><td className="n">{e.d7 ? num(e.d7.mean) : '–'}</td><td className="n">{w?.live?.n ?? 0}</td><td className="n" style={{ fontFamily: 'inherit' }}>{s.ready ? C[conf(d)] : '…'}</td></tr>; })}</tbody></table></div><p className="fine" style={{ marginTop: 14 }}>{L.unit}. {L.who.replace(/\d+/, String(WHO_DAY))} {L.unit}. {r && when(r, s.now)}</p><Src ids={['hydro', 'who']} own /></div>
    </div></section>
  );
}
