// Telegram-бот «Смог Бишкека». Telegram присылает сюда каждое сообщение (fetch), а раз в минуту Cloudflare запускает рассылку (scheduled).
import geo from '../../public/data/districts.json';
import { band, districtReading, IDS, LANGS, LIGHT, percent } from '../../lib/air';
import { fmt } from '../../lib/format';
import { collect } from '../../lib/hydromet';
import { NAMES, S, UI } from '../../lib/i18n';
import type { DistrictId, Geo, Lang, Live, Reading } from '../../lib/types';
import { T } from './texts';

interface Env { DB: D1Database; ORIGIN: string; BOT_TOKEN?: string }
interface Chat { chat: number; grp: number; lang: Lang; d: DistrictId | null; morning: number | null; alerts: number; level: number; alerted: number; sent: string; school: string }
interface Msg { message_id: number; text?: string; chat: { id: number; type: string }; from?: { id: number }; sender_chat?: { id: number }; migrate_to_chat_id?: number }
interface Update { message?: Msg; callback_query?: { id: string; data?: string; from: { id: number }; message?: Msg }; my_chat_member?: { chat: { id: number; type: string }; old_chat_member: { status: string }; new_chat_member: { status: string } } }
type Keys = { text: string; callback_data?: string; url?: string }[][];

const VERSION = '1';              // увеличьте, если поменялись команды или описание бота
const FEED = 'https://raw.githubusercontent.com/akylbekovmiras11/smog-bishkek/smog-data/live.json';
const BATCH = 35;                 // бесплатный тариф: до 50 внешних запросов за один запуск
const TIMES = [390, 420, 450, 480, 540], QUIET = [7 * 60, 22 * 60], LATE = 180, COOLDOWN = 3 * 36e5;
const FLOOD = 30;                 // сообщений в минуту от одного человека, остальные бот пропускает
const LANG: Record<Lang, string> = { ru: 'Русский', ky: 'Кыргызча', en: 'English' };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** Дата и минуты с полуночи в Бишкеке (UTC+6, без перехода на летнее время). */
const local = (now: number) => { const d = new Date(now + 6 * 36e5); return { day: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
/** Сравнение, время которого не зависит от того, сколько символов совпало. */
const same = async (a: string, b: string) => { const h = (s: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return crypto.subtle.timingSafeEqual(await h(a), await h(b)); };
const seen = new Map<number, { t: number; n: number }>();
const flood = (u: Update, now: number) => {
  const id = u.message?.from?.id ?? u.callback_query?.from.id ?? u.message?.chat.id; if (id === undefined) return false;
  if (seen.size > 5000) seen.clear();
  const x = seen.get(id); if (!x || now - x.t > 6e4) { seen.set(id, { t: now, n: 1 }); return false; }
  return ++x.n > FLOOD;
};

// ── Telegram ──
interface Answer<R = unknown> { ok: boolean; error_code?: number; description?: string; result?: R; parameters?: { migrate_to_chat_id?: number } }
async function tg<R = unknown>(env: Env, method: string, body: object): Promise<Answer<R>> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    const a = await r.json() as Answer<R>;
    if (!a.ok && !/not modified/.test(a.description ?? '')) console.error(method, a.error_code, a.description);
    return a;
  } catch (e) { console.error(method, (e as Error).name); return { ok: false, error_code: 0 }; }   // текст ошибки не пишем: в адресе есть токен
}
const send = (env: Env, chat: number, text: string, markup?: object) => tg(env, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(markup ? { reply_markup: markup } : {}) });
const inline = (k: Keys) => ({ inline_keyboard: k });
const menu = (l: Lang) => ({ keyboard: [[{ text: T[l].now }, { text: T[l].adv }], [{ text: T[l].mor }, { text: T[l].set }]], resize_keyboard: true, is_persistent: true });

// ── База ──
let tables: Promise<unknown> | null = null;
const init = (env: Env) => tables ??= env.DB.batch([
  env.DB.prepare(`CREATE TABLE IF NOT EXISTS chats (chat INTEGER PRIMARY KEY, grp INTEGER NOT NULL DEFAULT 0, lang TEXT NOT NULL DEFAULT 'ru', d TEXT, morning INTEGER, alerts INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 0, alerted INTEGER NOT NULL DEFAULT 0, sent TEXT NOT NULL DEFAULT '', school TEXT NOT NULL DEFAULT '')`),
  env.DB.prepare('CREATE INDEX IF NOT EXISTS by_morning ON chats (morning)'), env.DB.prepare('CREATE INDEX IF NOT EXISTS by_district ON chats (d, alerts, level)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)')
]).catch(e => { tables = null; throw e; });
const getChat = (env: Env, id: number) => env.DB.prepare('SELECT * FROM chats WHERE chat = ?').bind(id).first<Chat>();
const patch = (env: Env, id: number, p: Partial<Chat>) => { const k = Object.keys(p); return env.DB.prepare(`UPDATE chats SET ${k.map(x => `${x} = ?`).join(', ')} WHERE chat = ?`).bind(...Object.values(p), id).run(); };
const forget = (env: Env, id: number) => env.DB.prepare('DELETE FROM chats WHERE chat = ?').bind(id).run();
const move = (env: Env, from: number, to: number) => env.DB.prepare('UPDATE OR REPLACE chats SET chat = ? WHERE chat = ?').bind(to, from).run();
const kv = async <V>(env: Env, k: string) => { const r = await env.DB.prepare('SELECT v FROM kv WHERE k = ?').bind(k).first<{ v: string }>(); return r ? JSON.parse(r.v) as V : null; };
const put = (env: Env, k: string, v: unknown) => env.DB.prepare('INSERT INTO kv VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, JSON.stringify(v)).run();

// ── Показания: напрямую с Гидромета раз в 10 минут, запасной путь — данные сайта ──
const newest = (l: Live | null) => l ? Math.max(0, ...Object.values(l.districts).map(d => new Date(d.time).getTime())) : 0;
async function air(env: Env, now: number, wait = 6e5): Promise<Live | null> {
  const old = await kv<{ at: number; live: Live | null }>(env, 'air');
  if (old && now - old.at < wait) return old.live;
  let live: Live | null = null;
  try { live = await collect(geo as unknown as Geo); }
  catch (e) {
    console.warn('Гидромет не ответил', (e as Error).message);
    try { const r = await fetch(FEED, { signal: AbortSignal.timeout(9000) }); if (r.ok) live = await r.json() as Live; } catch { /* останутся прежние числа */ }
  }
  if (newest(live) < newest(old?.live ?? null)) live = old!.live;
  if (live) live = { ...live, sensors: [] };   // боту нужны только районы
  await put(env, 'air', { at: now, live });
  return live;
}

// ── Тексты ──
const site = (l: Lang, hash = '#map') => `https://smogbishkek.info/?lang=${l}${hash}`;
function nowText(c: Chat, r: Reading | null): string {
  const L = S[c.lang], t = T[c.lang], f = fmt(c.lang), head = `<b>${L.district(NAMES[c.lang][c.d!])}</b>`;
  if (!r) return `${head}\n${L.noData}. ${L.adviceNone}.`;
  const nums = `PM2.5: <b>${f.num(r.pm)} ${L.unit}</b>\n<b>${percent(r.pm)}%</b> ${L.of}`;
  if (!r.fresh) return `${head}, ${f.stamp(r.time!)}\n${L.stale}. ${L.adviceNone}.\n\n${nums}`;
  return `${head}, ${f.stamp(r.time!)}\n${nums}\n${L.st[band(r.pm)]}\n\n<b>${L.adviceHead[band(r.pm)]}.</b>${r.kind === 'DELAYED' ? `\n${t.delayed}` : ''}${r.live!.n < 3 ? `\n${t.few}` : ''}\n\n${t.sensors(r.live!.n)}`;
}
function adviceText(c: Chat, r: Reading | null): string {
  const L = S[c.lang], u = UI[c.lang], f = fmt(c.lang); if (!r?.fresh) return nowText(c, r);
  const b = band(r.pm), rows = (['walk', 'pe', 'win'] as const).map(k => `<b>${{ walk: u.aWalk, pe: u.aPe, win: u.aWin }[k]}: ${L.light[b === 5 && k !== 'win' ? 'x' : LIGHT[b] as 'g']}</b>\n${L[k][b]}`);
  return `<b>${L.adviceHead[b]}</b>\n${L.district(NAMES[c.lang][c.d!])}. ${L.validLive(f.hm(r.time!), f.hm(new Date(r.time!).getTime() + 3 * 36e5))}\n\n${rows.join('\n\n')}\n\n${u.co}\n\n<i>${u.med.split('. ')[0]}.</i>`;
}
function morningText(c: Chat, r: Reading | null): string {
  if (!r?.fresh) return T[c.lang].noMorning;
  const L = S[c.lang], f = fmt(c.lang), b = band(r.pm);
  return esc(L.msg(c.school, L.district(NAMES[c.lang][c.d!]), f.num(r.pm), percent(r.pm), L.adviceHead[b], L.pe[b], L.win[b], f.hm(r.time!)));
}

// ── Кнопки. Буква o в начале — первый запуск: после ответа сразу следующий вопрос ──
const langKeys = (o = ''): Keys => [LANGS.map(l => ({ text: LANG[l], callback_data: `${o}l:${l}` }))];
const back = (l: Lang, o: string): Keys => o ? [] : [[{ text: T[l].back, callback_data: 's' }]];
const dKeys = (l: Lang, o = ''): Keys => [IDS.slice(0, 2), IDS.slice(2)].map(p => p.map(id => ({ text: NAMES[l][id], callback_data: `${o}d:${id}` }))).concat(back(l, o) as never);
const tKeys = (l: Lang, o = ''): Keys => [TIMES.map(m => ({ text: clock(m), callback_data: `${o}t:${m}` })), [{ text: T[l].never, callback_data: `${o}t:off` }], ...back(l, o)];
const aKeys = (l: Lang): Keys => [[{ text: T[l].yes, callback_data: 'oa:1' }, { text: T[l].no, callback_data: 'oa:0' }]];
const nowKeys = (l: Lang): Keys => [[{ text: T[l].adv, callback_data: 'adv' }, { text: T[l].site, url: site(l) }]];
const setKeys = (c: Chat): Keys => { const t = T[c.lang]; return [
  [{ text: `${UI[c.lang].district}: ${NAMES[c.lang][c.d!]}`, callback_data: 'sd' }], [{ text: c.morning === null ? t.morOff : t.morOn(clock(c.morning)), callback_data: 'st' }],
  [{ text: c.alerts ? t.aOn : t.aOff, callback_data: `a:${c.alerts ? 0 : 1}` }], [{ text: `${t.lang}: ${LANG[c.lang]}`, callback_data: 'sl' }], [{ text: t.stop, callback_data: 'stop' }]]; };
const pickAll = LANGS.map(l => T[l].pickLang).join(' · ');

/** Утро, которое сегодня уже прошло, ждём до завтра. */
const morningPatch = (m: number | null, now: number): Partial<Chat> => ({ morning: m, sent: m !== null && m <= local(now).min ? local(now).day : '' });
/** О воздухе, который человек уже видел, отдельно не предупреждаем. */
const levelOf = (r: Reading | null) => r?.fresh && band(r.pm) >= 4 ? band(r.pm) : 0;

async function onMessage(env: Env, m: Msg, now: number) {
  const id = m.chat.id, grp = m.chat.type !== 'private';
  if (m.migrate_to_chat_id) return void await move(env, id, m.migrate_to_chat_id);
  if (!m.text || m.chat.type === 'channel') return;
  const [, cmd = '', arg = ''] = m.text.trim().match(/^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]+))?$/i) ?? [], c = await getChat(env, id);
  let what = cmd.toLowerCase();
  if (!what && !grp) for (const l of LANGS) for (const [k, v] of [['now', T[l].now], ['advice', T[l].adv], ['morning', T[l].mor], ['settings', T[l].set]]) if (m.text.trim() === v) what = k;
  if (grp && !['start', 'now', 'advice', 'morning', 'settings', 'school', 'help', 'stop'].includes(what)) return;   // обычные разговоры в группе бот не трогает
  const l = c?.lang ?? 'ru', t = T[l];
  if (grp && !['now', 'advice', 'help'].includes(what) && m.sender_chat?.id !== id && !await isAdmin(env, id, m.from?.id)) return void await send(env, id, t.admin);
  if (what === 'help' && c?.d) return void await send(env, id, t.help);
  if (what === 'stop') { await forget(env, id); return void await send(env, id, t.stopped, grp ? undefined : { remove_keyboard: true }); }
  if (what === 'start' || !c?.d) {
    if (grp && what !== 'start' && !await isAdmin(env, id, m.from?.id) && m.sender_chat?.id !== id) return void await send(env, id, t.admin);
    await env.DB.prepare('INSERT OR IGNORE INTO chats (chat, grp) VALUES (?, ?)').bind(id, +grp).run();
    return void await send(env, id, pickAll, inline(langKeys('o')));
  }
  if (what === 'settings') return void await send(env, id, `<b>${t.setH}</b>`, inline(setKeys(c)));
  if (what === 'school') { const n = arg.replace(/\s+/g, ' ').trim().slice(0, 80); if (!n) return void await send(env, id, t.help); await patch(env, id, { school: n }); return void await send(env, id, esc(t.school(n))); }
  if (what === 'morning') {
    if (!arg) return void await send(env, id, t.pickT, inline(tKeys(l)));
    const h = arg.trim().match(/^(\d{1,2})[:.](\d{2})$/), v = h ? +h[1] * 60 + +h[2] : -1, off = /^(off$|0$|выкл|өчүр)/i.test(arg.trim());
    if (!off && (!h || +h[2] > 59 || v < 300 || v > 720)) return void await send(env, id, t.badTime);
    await patch(env, id, morningPatch(off ? null : v, now)); return void await send(env, id, off ? t.morOff : t.morOn(clock(v)));
  }
  const r = districtReading(await air(env, now), c.d, now);
  if (what === 'advice') return void await send(env, id, adviceText(c, r), inline([[{ text: t.site, url: site(l, '#advice') }]]));
  await send(env, id, nowText(c, r), inline(nowKeys(l)));   // /now и любой другой текст в личном чате
}

const isAdmin = async (env: Env, chat: number, user?: number) => !!user && ['creator', 'administrator'].includes((await tg<{ status: string }>(env, 'getChatMember', { chat_id: chat, user_id: user })).result?.status ?? '');

async function onButton(env: Env, q: NonNullable<Update['callback_query']>, now: number) {
  const m = q.message, data = q.data ?? ''; if (!m) return;
  const id = m.chat.id, grp = m.chat.type !== 'private', c = await getChat(env, id), l0 = c?.lang ?? 'ru';
  if (grp && data !== 'adv' && !await isAdmin(env, id, q.from.id)) return void await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: T[l0].admin, show_alert: true });
  await tg(env, 'answerCallbackQuery', { callback_query_id: q.id });
  const edit = (text: string, k?: Keys) => tg(env, 'editMessageText', { chat_id: id, message_id: m.message_id, text, parse_mode: 'HTML', ...(k ? { reply_markup: inline(k) } : {}) });
  if (!c) return void await send(env, id, `${pickAll}\n/start`);
  const [, o, k, v] = data.match(/^(o?)(\w+?)(?::(\w+))?$/) ?? [], reread = async () => (await getChat(env, id))!;
  const settings = async () => { const n = await reread(); if (n.d) await edit(`<b>${T[n.lang].setH}</b>`, setKeys(n)); };
  if (k === 'l' && LANGS.includes(v as Lang)) {
    await patch(env, id, { lang: v as Lang }); const t = T[v as Lang];
    if (o) return void await edit(`${grp ? t.group : t.hello}\n\n${t.pickD}`, dKeys(v as Lang, 'o'));
    if (!grp) await send(env, id, t.done, menu(v as Lang));   // подписи нижних кнопок на новом языке
    return void await settings();
  }
  if (k === 'd' && IDS.includes(v as DistrictId)) {
    await patch(env, id, { d: v as DistrictId, level: levelOf(districtReading(await air(env, now), v as DistrictId, now)) });
    return void (o ? await edit(T[l0].pickT, tKeys(l0, 'o')) : await settings());
  }
  if (k === 't' && (v === 'off' || TIMES.includes(+v))) { await patch(env, id, morningPatch(v === 'off' ? null : +v, now)); return void (o ? await edit(T[l0].askA, aKeys(l0)) : await settings()); }
  if (!c.d) return;
  const r = districtReading(await air(env, now), c.d, now);
  if (k === 'a' && (v === '1' || v === '0')) {
    await patch(env, id, { alerts: +v, level: levelOf(r) }); if (!o) return void await settings();
    await edit(T[l0].done); return void await send(env, id, nowText(c, r), grp ? inline(nowKeys(l0)) : menu(l0));
  }
  if (k === 's') return void await settings();
  if (k === 'sl') return void await edit(pickAll, [...langKeys(), ...back(l0, '')]);
  if (k === 'sd') return void await edit(T[l0].pickD, dKeys(l0));
  if (k === 'st') return void await edit(T[l0].pickT, tKeys(l0));
  if (k === 'adv') return void await send(env, id, adviceText(c, r), inline([[{ text: T[l0].site, url: site(l0, '#advice') }]]));
  if (k === 'stop') { await forget(env, id); await edit(T[l0].stopped); if (!grp) await send(env, id, '/start', { remove_keyboard: true }); }
}

async function onMember(env: Env, u: NonNullable<Update['my_chat_member']>) {
  const s = u.new_chat_member.status, was = u.old_chat_member.status, id = u.chat.id;
  if (s === 'left' || s === 'kicked') return void await forget(env, id);
  if (!/group/.test(u.chat.type) || !['left', 'kicked'].includes(was)) return;
  await env.DB.prepare('INSERT OR IGNORE INTO chats (chat, grp) VALUES (?, 1)').bind(id).run();
  await send(env, id, `${T.ru.group}\n\n${pickAll}`, inline(langKeys('o')));
}

// ── Рассылка ──
/** Отправляет и возвращает false, если нужно попробовать ещё раз. Кто заблокировал бота, удаляется из базы. */
async function deliver(env: Env, id: number, text: string, l: Lang): Promise<boolean> {
  const a = await send(env, id, text, inline(nowKeys(l))); if (a.ok) return true;
  if (a.parameters?.migrate_to_chat_id) { await move(env, id, a.parameters.migrate_to_chat_id); return (await send(env, a.parameters.migrate_to_chat_id, text, inline(nowKeys(l)))).ok; }
  if (a.error_code === 403 || (a.error_code === 400 && /chat not found/.test(a.description ?? ''))) { await forget(env, id); return true; }
  return a.error_code === 400;   // ошибку в самом сообщении повтор не исправит
}
const pool = async <X>(list: X[], f: (x: X) => Promise<void>) => { const q = [...list]; await Promise.all(Array.from({ length: 5 }, async () => { for (let x = q.shift(); x !== undefined; x = q.shift()) await f(x); })); };

async function tick(env: Env, now: number) {
  const { day, min } = local(now), live = await air(env, now); let left = BATCH;
  // Утро. Сначала отмечаем «отправлено», потом шлём: так никто не получит два сообщения.
  const due = (await env.DB.prepare('UPDATE chats SET sent = ?1 WHERE chat IN (SELECT chat FROM chats WHERE morning BETWEEN ?2 AND ?3 AND sent <> ?1 AND d IS NOT NULL ORDER BY morning LIMIT ?4) RETURNING *').bind(day, min - LATE, min, left).all<Chat>()).results;
  left -= due.length;
  await pool(due, async c => {
    const r = districtReading(live, c.d!, now);
    if (!await deliver(env, c.chat, morningText(c, r), c.lang)) await patch(env, c.chat, { sent: '' });
    else if (r?.fresh && levelOf(r) !== c.level) await patch(env, c.chat, { level: levelOf(r), alerted: now });   // утро уже всё сказало
  });
  // Тревога. Днём, по свежим данным и не раньше утреннего сообщения, если оно придёт в ближайшие два часа.
  if (min < QUIET[0] || min >= QUIET[1]) return;
  for (const d of IDS) {
    const r = districtReading(live, d, now); if (!r?.fresh || r.live!.n < 3 || left <= 0) continue;
    const b = band(r.pm), up = b >= 4; if (!up && r.pm >= 100) continue;   // между 100 и 125,5 ничего не шлём, чтобы не было сообщений туда-сюда
    const list = (await env.DB.prepare(`SELECT * FROM chats WHERE d = ?1 AND alerts = 1 AND ${up ? 'level < ?2 AND (level > 0 OR alerted < ?3)' : 'level > ?2 AND ?3 = ?3'} AND NOT (sent <> ?4 AND morning IS NOT NULL AND morning BETWEEN ?5 - 180 AND ?5 + 120) LIMIT ?6`).bind(d, up ? b : 0, now - COOLDOWN, day, min, left).all<Chat>()).results;
    left -= list.length;
    await pool(list, async c => {
      await patch(env, c.chat, { level: up ? b : 0, alerted: now });
      if (!await deliver(env, c.chat, `<b>${up ? b === 5 ? T[c.lang].worse : T[c.lang].bad : T[c.lang].good}</b>\n\n${nowText(c, r)}`, c.lang)) await patch(env, c.chat, { level: c.level, alerted: c.alerted });
    });
  }
}

// ── Подключение к Telegram: само, раз в минуту проверяется в scheduled. Посетитель страницы ничего поменять не может ──
async function connect(env: Env): Promise<string | null> {
  const origin = env.ORIGIN;
  const key = await sha(`${env.BOT_TOKEN}|${origin}|${VERSION}`), old = await kv<{ key: string; name: string }>(env, 'setup'); if (old?.key === key) return old.name;
  const me = await tg<{ username: string }>(env, 'getMe', {}); if (!me.ok) return null;
  const hook = await tg(env, 'setWebhook', { url: `${origin}/telegram`, secret_token: await sha(`hook|${env.BOT_TOKEN}`), allowed_updates: ['message', 'callback_query', 'my_chat_member'] }); if (!hook.ok) return null;
  for (const l of LANGS) {
    const code = l === 'ru' ? {} : { language_code: l };
    await tg(env, 'setMyCommands', { commands: Object.entries(T[l].cmd).map(([command, description]) => ({ command, description })), ...code });
    await tg(env, 'setMyDescription', { description: T[l].about, ...code }); await tg(env, 'setMyShortDescription', { short_description: T[l].short, ...code });
  }
  await put(env, 'setup', { key, origin, name: me.result!.username }); return me.result!.username;
}
const SAFE = { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=31536000' };
const no = (status: number) => new Response('no', { status, headers: SAFE });
let bot = '';   // имя бота в памяти, чтобы каждый посетитель не открывал базу
const page = (title: string, text: string, status = 200) => new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title}</title><body style="font:18px/1.5 system-ui;background:#0b1017;color:#e8edf2;max-width:32em;margin:18vh auto;padding:0 20px"><h1>${title}</h1><p>${text}</p>`, { status, headers: { ...SAFE, 'content-type': 'text/html; charset=utf-8', 'cache-control': status === 200 ? 'public, max-age=300' : 'no-store' } });

export default {
  async fetch(req, env, ctx): Promise<Response> {
    const url = new URL(req.url); if (url.origin !== env.ORIGIN) return no(404);
    if (url.pathname === '/telegram' && req.method === 'POST') {
      if (!env.BOT_TOKEN || !await same(req.headers.get('x-telegram-bot-api-secret-token') ?? '', await sha(`hook|${env.BOT_TOKEN}`))) return no(403);
      const u = await req.json() as Update, now = Date.now(); if (flood(u, now)) return new Response('ok');
      ctx.waitUntil((async () => { try { await init(env); if (u.message) await onMessage(env, u.message, now); else if (u.callback_query) await onButton(env, u.callback_query, now); else if (u.my_chat_member) await onMember(env, u.my_chat_member); } catch (e) { console.error(e); } })());
      return new Response('ok');   // отвечаем сразу, иначе Telegram пришлёт то же сообщение ещё раз
    }
    if (url.pathname !== '/' || (req.method !== 'GET' && req.method !== 'HEAD')) return no(404);
    if (!env.BOT_TOKEN) return page('Остался один шаг', 'Добавьте в Cloudflare секрет BOT_TOKEN и обновите эту страницу.', 503);
    if (!bot) { await init(env); bot = (await kv<{ name: string }>(env, 'setup'))?.name ?? ''; }
    return bot ? page('Бот работает', `Откройте <a style="color:#ff8a7a" href="https://t.me/${bot}">@${bot}</a> и нажмите «Старт».`) : page('Подключаюсь к Telegram', 'Обновите страницу через минуту. Если не получилось, проверьте секрет BOT_TOKEN: скопируйте его из BotFather целиком, без пробелов.', 503);
  },
  async scheduled(e, env) {
    if (!env.BOT_TOKEN) return;
    await init(env); if (await connect(env)) await tick(env, e.scheduledTime);
  }
} satisfies ExportedHandler<Env>;
