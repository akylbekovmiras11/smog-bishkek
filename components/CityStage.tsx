'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NAMES } from '@/lib/i18n';
import { band, BASE, BOT, city, color, css, feed, IDS, percent, reading, set, useSmog } from '@/lib/store';
import type { RefId } from '@/lib/refs';
import type { CityScene, ScenePoint } from '@/lib/scene';
import { tx } from '@/lib/tx';
import type { DistrictId, Geo, Layer, MapView, SceneData } from '@/lib/types';
import { Plane } from './Bot';
import DistrictPanel from './DistrictPanel';
import Timeline from './Timeline';
import { Count, GRAY, Out, Src, tone, useT } from './ui';

interface Tip { id: DistrictId; x: number; y: number; s: ScenePoint | null }

const X = {
  lead: ['Чем дышит город прямо сейчас. И что с этим делать.', 'Шаар азыр эмне менен дем алып жатат. Жана эмне кылуу керек.', 'What the city is breathing right now. And what to do about it.'],
  go: ['Исследовать город', 'Шаарды изилдөө', 'Explore the city'], bot: ['Бот в Telegram', 'Telegram-бот', 'Telegram bot'],
  avg: ['PM2.5, среднее по районам', 'PM2.5, райондор боюнча орточо', 'PM2.5, district average'], pct: ['От ориентира ВОЗ', 'ДССУнун чегинен', 'Of the WHO guideline'], stat: ['Данные', 'Маалымат', 'Data'], LIVE: ['Поступают', 'Келип жатат', 'Arriving'], DELAYED: ['С задержкой', 'Кечигүү менен', 'Delayed'], LIMITED: ['Мало датчиков', 'Датчик аз', 'Few sensors'], OFFLINE: ['Нет связи', 'Байланыш жок', 'No connection'], upd: ['Последний замер', 'Акыркы өлчөө', 'Last reading'], sens: ['Датчиков на связи', 'Иштеп жаткан датчиктер', 'Sensors reporting'], top: ['Выше всего', 'Эң жогору', 'Highest now'],
  v3d: ['3D-город', '3D шаар', '3D city'], v2d: ['2D-карта', '2D карта', '2D map'], vsens: ['Датчики', 'Датчиктер', 'Sensors'], vdots: ['Частицы', 'Бөлүкчөлөр', 'Particles'], view: ['Вид карты', 'Картанын түрү', 'Map view'], layers: ['Слои', 'Катмарлар', 'Layers'],
  p3d: ['Чем выше столб воздуха над районом, тем больше PM2.5. Каждая линия на нём — ещё один суточный ориентир ВОЗ.', 'Райондун үстүндөгү аба мамычасы канчалык бийик болсо, PM2.5 ошончо көп. Андагы ар бир сызык — ДССУнун дагы бир суткалык чеги.', 'The taller the column of air above a district, the more PM2.5. Each line on it is one more WHO daily guideline.'],
  p2d: ['Цвет района — медиана его датчиков. Внутри района воздух может отличаться.', 'Райондун түсү — анын датчиктеринин медианасы. Райондун ичинде аба ар кандай болушу мүмкүн.', 'A district’s colour is the median of its sensors. The air can differ within a district.'],
  psens: ['Каждая точка — один датчик. Нажмите на неё, чтобы увидеть показания. Один датчик не описывает весь район.', 'Ар бир чекит — бир датчик. Көрсөткүчүн көрүү үчүн басыңыз. Бир датчик бүт районду сүрөттөбөйт.', 'Each dot is one sensor. Tap it to see its reading. One sensor does not describe a whole district.'],
  pdots: ['Куб — 1 м³ воздуха района, каждая точка — 1 мкг PM2.5. Голубой куб — ориентир ВОЗ: 15 точек. Это схема, а не съёмка частиц.', 'Куб — райондун 1 м³ абасы, ар бир чекит — 1 мкг PM2.5. Көк куб — ДССУнун чеги: 15 чекит. Бул схема, бөлүкчөлөрдүн сүрөтү эмес.', 'A cube is 1 m³ of the district’s air and each dot is 1 µg of PM2.5. The blue cube is the WHO guideline: 15 dots. This is a diagram, not a picture of particles.'],
  borders: ['Границы районов', 'Райондордун чектери', 'District boundaries'], buildings: ['Здания', 'Имараттар', 'Buildings'], roads: ['Улицы', 'Көчөлөр', 'Streets'], green: ['Парки и реки', 'Парктар жана дарыялар', 'Parks and rivers'], sensors: ['Датчики', 'Датчиктер', 'Sensors'], pm: ['PM2.5 по районам', 'Райондор боюнча PM2.5', 'PM2.5 by district'], terrain: ['Горы', 'Тоолор', 'Mountains'], haze: ['Дымка', 'Түтүн', 'Haze'], notes: ['Подсказки', 'Түшүндүрмөлөр', 'Notes'],
  gain: ['Плотность дымки', 'Түтүндүн коюулугу', 'Haze density'], conc: ['Дымка — условное изображение. Она густеет, когда растёт PM2.5.', 'Түтүн — шарттуу сүрөт. PM2.5 көбөйгөндө коюуланат.', 'The haze is conceptual. It thickens as PM2.5 rises.'], reset: ['Показать весь город', 'Бүт шаарды көрсөтүү', 'Show the whole city'], close: ['Закрыть', 'Жабуу', 'Close'],
  n1: ['Ала-Арча', 'Ала-Арча', 'Ala-Archa'], n1p: ['Река с гор. Течёт через весь город на север.', 'Тоодон аккан дарыя. Шаарды аралап түндүккө агат.', 'A mountain river. It runs north through the whole city.'],
  n2: ['Аламедин', 'Аламүдүн', 'Alamedin'], n2p: ['Вторая река города, восточнее Ала-Арчи.', 'Шаардын экинчи дарыясы, Ала-Арчадан чыгышта.', 'The city’s second river, east of the Ala-Archa.'],
  n3: ['Ала-Тоо', 'Ала-Тоо', 'Ala-Too'], n3p: ['Бишкек лежит в «чаше» у гор. Холодный грязный воздух остаётся внизу под слоем тёплого.', 'Бишкек тоолордун жанындагы «чөйчөктө» жатат. Муздак кир аба жылуу катмардын астында калат.', 'Bishkek sits in a “bowl” by the mountains. Cold, dirty air stays trapped below a warm layer.'],
  n4: ['Центр города', 'Шаардын борбору', 'City centre'], n4p: ['Здесь датчики стоят гуще, чем на окраинах.', 'Бул жерде датчиктер четтерге караганда жыш.', 'Sensors are closer together here than on the outskirts.'],
} as const;
const LAYERS: Record<Layer, boolean> = { borders: true, buildings: true, roads: true, green: true, sensors: true, pm: true, terrain: true, haze: true, notes: false };
const NOTES = [[-4.6, 1.6], [2.9, 1.2], [0, -13.5], [.4, .6]] as const;   // километры от центра: восток, север

/** Первый экран и 3D-карта: одна сцена, камера летит от города к карте вместе с прокруткой. */
export default function CityStage() {
  const { s, L, u, name, hm, num, when, place } = useT(), t = tx(X, s.lang);
  const pin = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLElement>(null), intro = useRef<HTMLDivElement>(null), hero = useRef<HTMLDivElement>(null), needle = useRef<SVGSVGElement>(null);
  const labels = useRef<Partial<Record<DistrictId, HTMLButtonElement | null>>>({}), scene = useRef<CityScene | null>(null);
  const [geo, setGeo] = useState<Geo | null>(null), [ok, setOk] = useState(false), [flat, setFlat] = useState(false), [load, setLoad] = useState(8), [onMap, setOnMap] = useState(false), [tip, setTip] = useState<Tip | null>(null), [ph, setPh] = useState(330);
  const [view, setView] = useState<MapView>('3d'), [open, setOpen] = useState(false), [gain, setGain] = useState(100), [layers, setLayers] = useState<Record<Layer, boolean>>(LAYERS), notes = useRef<(HTMLElement | null)[]>([]), who = useRef<HTMLSpanElement>(null);

  const pick = useCallback((id: DistrictId) => { set({ sel: id }); scene.current?.select(id, true); }, []);
  const layout = useCallback(() => {
    const h = panel.current?.offsetHeight ?? 0; setPh(h);
    if (innerWidth > 860) { scene.current?.pan(view === 'dots' ? -90 : -150, view === 'dots' ? 66 : 10); scene.current?.hero(Math.min(230, innerWidth * .15), 24); return; }
    const head = 116 + (intro.current?.offsetHeight ?? 0); scene.current?.pan(0, (head + innerHeight - h - 90) / 2 - innerHeight / 2); scene.current?.hero(0, innerHeight * .04);
  }, [view]);

  // Панель меняет высоту, когда приходят данные или шрифт: кнопки над ней должны сдвинуться
  useEffect(() => { const o = new ResizeObserver(layout); if (panel.current) o.observe(panel.current); if (intro.current) o.observe(intro.current); return () => o.disconnect(); }, [layout]);

  // Прокрутка управляет камерой
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const f = () => { const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 1.1))); scene.current?.progress(p); setOnMap(p > .72); if (hero.current) hero.current.style.transform = calm ? '' : `translateY(${-p * 60}px)`; };
    const r = () => { layout(); f(); };
    f(); addEventListener('scroll', f, { passive: true }); addEventListener('resize', r);
    return () => { removeEventListener('scroll', f); removeEventListener('resize', r); };
  }, [layout, ok]);

  // Загрузка сцены
  useEffect(() => {
    let dead = false, made: CityScene | null = null, io: IntersectionObserver | null = null;
    (async () => {
      const get = async <T,>(n: string) => { const r = await fetch(`${BASE}/data/${n}.json`); if (!r.ok) throw new Error(`${n}: ${r.status}`); const j = await r.json() as T; if (!dead) setLoad(v => v + 16); return j; };
      const [districts, buildings, roads, green, terrain, lib] = await Promise.all([get<Geo>('districts'), get<SceneData['buildings']>('buildings'), get<SceneData['roads']>('roads'), get<SceneData['green']>('green'), get<SceneData['terrain']>('terrain'), import('@/lib/scene')]);
      if (dead || !canvas.current || !pin.current) return; setGeo(districts);
      try {
        const box = pin.current; let vec: ReturnType<CityScene['vec']> | null = null;
        const put = (e: HTMLElement | null | undefined, v: { x: number; y: number }) => { if (e) e.style.transform = `translate(${(v.x + 1) / 2 * box.clientWidth}px,${(1 - v.y) / 2 * box.clientHeight}px) translate(-50%,-100%)`; };
        const sc = made = lib.createScene(canvas.current, { districts, buildings, roads, green, terrain }, {
          pick, hover: (id, x, y, p) => setTip(id ? { id, x, y, s: p } : null),
          frame(k) { if (k < .7) return; vec ??= sc.vec();
            for (const id of IDS) put(labels.current[id], sc.label(id, vec));
            NOTES.forEach(([x, y], i) => { if (notes.current[i]) put(notes.current[i], sc.at(x, y, vec!)); }); if (who.current) put(who.current, sc.whoLabel(vec));
            if (needle.current) needle.current.style.transform = `rotate(${180 - sc.az * 180 / Math.PI}deg)`; },
        });
        const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; sc.still(calm); sc.jump(Math.min(1, scrollY / (innerHeight * 1.1))); scene.current = sc;
        // Город вырастает один раз за визит. Прокрутка сразу завершает заставку.
        if (!calm && scrollY < 20 && !sessionStorage.getItem('seen')) { sc.intro(); sessionStorage.setItem('seen', '1'); }
        io = new IntersectionObserver(([e]) => e.isIntersecting ? sc.start() : sc.stop()); io.observe(box);
        (window as unknown as { __scene?: CityScene }).__scene = sc; setOk(true);
      } catch (e) { console.warn('WebGL недоступен, показываем плоскую карту', e); setFlat(true); }
    })().catch(e => { console.error(e); if (!dead) setFlat(true); });
    return () => { dead = true; io?.disconnect(); made?.dispose(); scene.current = null; };
  }, [pick]);

  // Данные -> сцена
  const state = useSmog();
  useEffect(() => {
    const sc = scene.current; if (!ok || !sc) return;
    const m = Object.fromEntries(IDS.map(id => { const pm = reading(state, id)?.pm ?? null; return [id, { pm, c: color(pm) }]; })) as Record<DistrictId, { pm: number | null; c: ReturnType<typeof color> }>;
    sc.data(m, city(state)?.pm ?? null); sc.select(state.sel); sc.sensors(state.mode === 'live' ? feed(state).sensors.map(p => ({ ...p, c: color(p.pm) })) : []);
  }, [ok, state]);
  useEffect(() => { if (ok) scene.current?.fx(s.fx); }, [ok, s.fx]);
  useEffect(() => { if (ok) scene.current?.view(view); }, [ok, view]);
  useEffect(() => { if (ok) scene.current?.layers(layers); }, [ok, layers]);
  useEffect(() => { if (ok) scene.current?.gain(gain / 100); }, [ok, gain]);
  useEffect(layout, [layout, ok, s.lang, s.mode, s.sel, s.ready, view]);

  const now = { ...s, mode: 'live' }, c = city(now), tr = tip && reading(s, tip.id), f = feed(now), worst = IDS.flatMap(id => { const r = reading(now, id); return r?.fresh ? [{ id, r }] : []; }).sort((a, b) => b.r.pm - a.r.pm)[0];
  const VIEWS: [MapView, string][] = [['3d', t.v3d], ['2d', t.v2d], ['sens', t.vsens], ['dots', t.vdots]];
  return (
    <section id="stage">
      <div className={`pin${onMap ? ' m' : ''}`} ref={pin}>
        <canvas id="city" ref={canvas} aria-label={u.mapL} hidden={flat} />
        {flat && geo && <svg id="flat" viewBox="-20 -18 40 34">{geo.districts.map(d => <path key={d.id} onClick={() => pick(d.id)} d={d.rings.map(r => `M${r.map(([x, y]) => `${x} ${-y}`).join('L')}Z`).join('')} fill={css(reading(s, d.id))} fillOpacity={d.id === s.sel ? .75 : .4} stroke="#f2f5f8" strokeWidth=".06" />)}</svg>}
        <div className="veil" />
        <div id="load" className={ok || flat ? 'off' : ''}><i style={{ '--p': `${load}%` } as React.CSSProperties} /><span>{L.loading}</span></div>

        <div id="hero" ref={hero} style={tone(c ? css(c) : GRAY)}>
          <div className="head"><h1>{u.h1}</h1><p>{t.lead}</p>
            <div className="ctas"><a className="cta" href="#map">{t.go}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v13M4.500 10.500 10 16l5.500-5.500" /></svg></a><Out className="cta ghost" href={BOT}><Plane />{t.bot}</Out></div></div>
          <div className="low"><dl className="strip">
            <div><dt>{t.avg}</dt><dd><b><Count to={c?.pm ?? null} /></b> {L.unit}</dd></div>
            <div><dt>{t.pct}</dt><dd><b><Count to={c ? percent(c.pm) : null} suffix="%" /></b>{c?.fresh && <span className="u">{L.stShort[band(c.pm)]}</span>}</dd></div>
            <div><dt>{t.top}</dt><dd>{!s.ready ? '…' : worst ? <><strong>{name(worst.id)}</strong>{num(worst.r.pm)} {L.unit}</> : L.noData}</dd></div>
            <div><dt>{t.stat}</dt><dd>{!s.ready ? '…' : <><strong>{t[f.status]}</strong>{f.status}</>}</dd></div>
            <div><dt>{t.sens}</dt><dd>{s.ready ? <b className="ink">{f.sensors.length}</b> : '…'}</dd></div>
            <div><dt>{t.upd}</dt><dd>{!s.ready ? '…' : c?.time ? <><strong>{hm(c.time)}</strong>{L.ago(Math.max(0, Math.round((s.now - new Date(c.time).getTime()) / 6e4)))}</> : L.noData}</dd></div>
          </dl><Src ids={['hydro', 'who']} own /></div>
        </div>

        <div id="ui" style={{ '--ph': `${ph}px` } as React.CSSProperties}>
          <div id="labels" hidden={flat}>{IDS.map(id => { const r = reading(s, id); return <button key={id} className="lb" type="button" tabIndex={-1} ref={e => { labels.current[id] = e; }} style={tone(css(r))} onClick={() => pick(id)}><span>{NAMES[s.lang][id]}</span><b>{r ? view === 'dots' ? num(Math.round(r.pm)) : `${percent(r.pm)}%` : '–'}</b></button>; })}
            {layers.notes && NOTES.map((_, i) => <details key={i} className="note" ref={e => { notes.current[i] = e; }}><summary>{t[`n${i + 1}` as 'n1']}</summary><p>{t[`n${i + 1}p` as 'n1p']}</p><Src ids={[(['osm', 'osm', 'dia', 'hydro'] as RefId[])[i]]} /></details>)}
            {view === 'dots' && <span className="lb who" ref={who}>{u.mPct.includes('WHO') ? 'WHO' : s.lang === 'ky' ? 'ДССУ' : 'ВОЗ'}<b>15</b></span>}</div>
          <div className="intro" ref={intro}>
            <h2>{u.mapH}</h2><p>{t[`p${view}` as 'p3d']}</p><Src ids={['hydro', 'who', 'osm', 'relief']} own />
            <div className="vbar" hidden={flat}><div className="seg" role="group" aria-label={t.view}>{VIEWS.map(([v, n]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{n}</button>)}</div>
              <button type="button" className="lay" aria-expanded={open} aria-controls="layers" onClick={() => setOpen(!open)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3 2.500 7 10 11l7.500-4zM3 10.500 10 14l7-3.500M3 14l7 3.500 7-3.500" /></svg><span>{t.layers}</span></button></div>
            {open && <div id="layers">
              {(Object.keys(LAYERS) as Layer[]).map(k => <label key={k}><input type="checkbox" checked={layers[k]} onChange={e => setLayers({ ...layers, [k]: e.target.checked })} /><span>{t[k]}</span></label>)}
              <label className="rng"><span>{t.gain}</span><input type="range" min="0" max="160" step="10" value={gain} onChange={e => setGain(+e.target.value)} /></label><p>{t.conc}</p>
              <button type="button" className="lnk" onClick={() => setOpen(false)}>{t.close}</button></div>}
          </div>
          {tip && <div id="tip" style={{ ...tone(css(tip.s ?? tr)), left: Math.max(12, Math.min(tip.x + 18, innerWidth - 312)), top: tip.y + 18 }}>
            {tip.s ? <>{place(tip.s.name)}<br /><b>{num(tip.s.pm)} {L.unit}</b><br />{percent(tip.s.pm)}% {L.of}{tip.s.pm10 ? <><br />PM10: {num(tip.s.pm10)} {L.unit}</> : null}<br /><small>{L.src0}, {hm(tip.s.time)}</small></>
              : <>{name(tip.id)}<br /><b>{tr ? `${percent(tr.pm)}%` : '–'}</b><br />{tr ? <>PM2.5: {num(tr.pm)} {L.unit}<br />{L.stShort[band(tr.pm)]}</> : L.noData}</>}</div>}
          <div className="tools" hidden={flat}>
            <button type="button" aria-label={u.zin} onClick={() => scene.current?.zoom(.8)}>+</button><button type="button" aria-label={u.zout} onClick={() => scene.current?.zoom(1.25)}>−</button>
            <button type="button" className="rot" aria-label={u.rl} onClick={() => scene.current?.rotate(-.4)}><svg viewBox="0 0 20 20"><path d="M4 9a6.500 6.500 0 1 1 1 5M4 4v5h5" /></svg></button><button type="button" className="rot" aria-label={u.rr} onClick={() => scene.current?.rotate(.4)}><svg viewBox="0 0 20 20"><path d="M16 9a6.500 6.500 0 1 0-1 5M16 4v5h-5" /></svg></button>
            <button type="button" aria-label={t.reset} title={t.reset} onClick={() => scene.current?.view(view)}><svg id="ndl" ref={needle} viewBox="0 0 28 28"><path className="n" d="M14 3l4 11h-8z" /><path d="M14 25l4-11h-8z" /></svg></button>
          </div>
          <Timeline />
          <DistrictPanel ref={panel} geo={geo} onPick={pick} />
          {flat && <p className="hint">{L.noGl}</p>}
        </div>
      </div>
      <div id="map" />
    </section>
  );
}
