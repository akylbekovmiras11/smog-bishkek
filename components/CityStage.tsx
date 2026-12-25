'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NAMES } from '@/lib/i18n';
import { band, BASE, city, color, css, feed, IDS, percent, PERIODS, reading, set, useSmog } from '@/lib/store';
import type { CityScene, ScenePoint } from '@/lib/scene';
import type { DistrictId, Geo, SceneData } from '@/lib/types';
import DistrictPanel from './DistrictPanel';
import { Count, GRAY, tone, useT } from './ui';

interface Tip { id: DistrictId; x: number; y: number; s: ScenePoint | null }

/** Первый экран и 3D-карта: одна сцена, камера летит от города к карте вместе с прокруткой. */
export default function CityStage() {
  const { s, L, u, name, hm, num, when, place } = useT(), router = useRouter();
  const pin = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLElement>(null), intro = useRef<HTMLDivElement>(null), hero = useRef<HTMLDivElement>(null), needle = useRef<SVGSVGElement>(null);
  const labels = useRef<Partial<Record<DistrictId, HTMLButtonElement | null>>>({}), scene = useRef<CityScene | null>(null);
  const [geo, setGeo] = useState<Geo | null>(null), [ok, setOk] = useState(false), [flat, setFlat] = useState(false), [load, setLoad] = useState(8), [onMap, setOnMap] = useState(false), [tip, setTip] = useState<Tip | null>(null), [ph, setPh] = useState(330), top = useRef(false);

  const pick = useCallback((id: DistrictId) => { set({ sel: id }); scene.current?.select(id, true); }, []);
  const layout = useCallback(() => {
    const h = panel.current?.offsetHeight ?? 0; setPh(h);
    if (innerWidth > 860) { scene.current?.pan(-170, 52); return; }
    const head = 114 + (intro.current?.offsetHeight ?? 0); scene.current?.pan(0, (head + innerHeight - h - 60) / 2 - innerHeight / 2);
  }, []);

  // Панель меняет высоту, когда приходят данные или шрифт: кнопки над ней должны сдвинуться
  useEffect(() => { const o = new ResizeObserver(layout); if (panel.current) o.observe(panel.current); return () => o.disconnect(); }, [layout]);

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
      const get = async <T,>(n: string) => { const r = await fetch(`${BASE}/data/${n}.json`); if (!r.ok) throw new Error(`${n}: ${r.status}`); const j = await r.json() as T; if (!dead) setLoad(v => v + 18); return j; };
      const [districts, buildings, roads, terrain, lib] = await Promise.all([get<Geo>('districts'), get<SceneData['buildings']>('buildings'), get<SceneData['roads']>('roads'), get<SceneData['terrain']>('terrain'), import('@/lib/scene')]);
      if (dead || !canvas.current || !pin.current) return; setGeo(districts);
      try {
        const box = pin.current; let vec: ReturnType<CityScene['vec']> | null = null;
        const sc = made = lib.createScene(canvas.current, { districts, buildings, roads, terrain }, {
          pick, hover: (id, x, y, p) => setTip(id ? { id, x, y, s: p } : null),
          frame(k) { if (k < .7) return; vec ??= sc.vec();
            for (const id of IDS) { const e = labels.current[id]; sc.label(id, vec); if (e) e.style.transform = `translate(${(vec.x + 1) / 2 * box.clientWidth}px,${(1 - vec.y) / 2 * box.clientHeight}px) translate(-50%,-100%)`; }
            if (needle.current) needle.current.style.transform = `rotate(${180 - sc.az * 180 / Math.PI}deg)`; },
        });
        sc.still(matchMedia('(prefers-reduced-motion:reduce)').matches); sc.jump(Math.min(1, scrollY / (innerHeight * 1.1))); scene.current = sc;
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
  useEffect(layout, [layout, ok, s.lang, s.mode, s.sel, s.ready]);

  const c = city(s), tr = tip && !tip.s ? reading(s, tip.id) : null, modes = ['live', ...Object.keys(PERIODS).reverse(), 'own'];
  const goMode = (m: string) => { set({ mode: m }); if (m === 'own' && !Object.keys(s.own).length) router.push('/sources#own'); };
  return (
    <section id="stage">
      <div className={`pin${onMap ? ' m' : ''}`} ref={pin}>
        <canvas id="city" ref={canvas} aria-label={u.mapL} hidden={flat} />
        {flat && geo && <svg id="flat" viewBox="-20 -18 40 34">{geo.districts.map(d => <path key={d.id} onClick={() => pick(d.id)} d={d.rings.map(r => `M${r.map(([x, y]) => `${x} ${-y}`).join('L')}Z`).join('')} fill={css(reading(s, d.id))} fillOpacity={d.id === s.sel ? .75 : .4} stroke="#e8edf2" strokeWidth=".06" />)}</svg>}
        <div className="veil" />
        <div id="load" className={ok || flat ? 'off' : ''}><i style={{ '--p': `${load}%` } as React.CSSProperties} /><span>{L.loading}</span></div>

        <div id="hero" ref={hero} style={tone(c ? css(c) : GRAY)}>
          <div className="head"><h1>{u.h1}</h1><p>{u.lead}</p>
            <a className="cta" href="#map">{u.open}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v13M4.500 10.500 10 16l5.500-5.500" /></svg></a></div>
          <dl className="strip">
            <div><dt>{L.heroPm(c ? c.n : 4)}</dt><dd><b><Count to={c?.pm ?? null} /></b> <span>{L.unit}</span></dd></div>
            <div><dt>{u.mPct}</dt><dd><b><Count to={c ? percent(c.pm) : null} suffix="%" /></b></dd></div>
            <div><dt>{u.mSt}</dt><dd className="txt">{!s.ready ? '…' : c ? c.fresh || c.period ? L.st[band(c.pm)] : L.stale : L.noData}</dd></div>
            <div><dt>{u.mUp}</dt><dd className="txt">{s.ready ? when(c, s.now) : '…'}</dd></div>
          </dl>
        </div>

        <div id="ui" style={{ '--ph': `${ph}px` } as React.CSSProperties}>
          <div className="intro" ref={intro}><h2>{u.mapH}</h2><p>{u.mapP}</p></div>
          <div id="labels" hidden={flat}>{IDS.map(id => { const r = reading(s, id); return <button key={id} className="lb" type="button" tabIndex={-1} ref={e => { labels.current[id] = e; }} style={tone(css(r))} onClick={() => pick(id)}><span>{NAMES[s.lang][id]}</span><b>{r ? `${percent(r.pm)}%` : '–'}</b></button>; })}</div>
          {tip && <div id="tip" style={{ ...tone(css(tip.s ?? tr)), left: Math.max(12, Math.min(tip.x + 18, innerWidth - 312)), top: tip.y + 18 }}>
            {tip.s ? <>{place(tip.s.name)}<br /><b>{num(tip.s.pm)} {L.unit}</b><br />{percent(tip.s.pm)}% {L.of}, {hm(tip.s.time)}</>
              : <>{name(tip.id)}<br /><b>{tr ? `${percent(tr.pm)}%` : '–'}</b><br />{tr ? <>PM2.5: {num(tr.pm)} {L.unit}<br />{L.stShort[band(tr.pm)]}</> : L.noData}</>}</div>}
          <div className="tools" hidden={flat}>
            <button type="button" aria-label={u.zin} onClick={() => scene.current?.zoom(.8)}>+</button><button type="button" aria-label={u.zout} onClick={() => scene.current?.zoom(1.25)}>−</button>
            <button type="button" className="rot" aria-label={u.rl} onClick={() => scene.current?.rotate(-.4)}><svg viewBox="0 0 20 20"><path d="M4 9a6.500 6.500 0 1 1 1 5M4 4v5h5" /></svg></button><button type="button" className="rot" aria-label={u.rr} onClick={() => scene.current?.rotate(.4)}><svg viewBox="0 0 20 20"><path d="M16 9a6.500 6.500 0 1 0-1 5M16 4v5h-5" /></svg></button>
            <button type="button" aria-label={u.north} onClick={() => { top.current = !top.current; scene.current?.view(top.current ? 'top' : 'map'); }}><svg id="ndl" ref={needle} viewBox="0 0 28 28"><path className="n" d="M14 3l4 11h-8z" /><path d="M14 25l4-11h-8z" /></svg></button>
          </div>
          <div className="scen"><span>{u.scen}</span><div id="modes" role="group">{modes.map(m => <button key={m} type="button" aria-pressed={s.mode === m} onClick={() => goMode(m)}>{m === 'live' ? L.live : m === 'own' ? L.own : PERIODS[m][s.lang]}</button>)}</div></div>
          <DistrictPanel ref={panel} geo={geo} onPick={pick} />
          <p className="hint">{flat ? L.noGl : u.hint}</p>
        </div>
      </div>
      <div id="map" />
    </section>
  );
}
