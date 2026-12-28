// Проверка бота без настоящего Telegram: node test.mjs (после сборки, см. npm test). Числа здесь придуманы для проверки.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';

const TOKEN = '1:TEST', ORIGIN = 'https://bot.test', HOUR = 36e5;
let calls = [], admin = true, fail = null, meteo = null, feed = null;
const dist = import.meta.dirname + '/dist/', main = readdirSync(dist).find(f => f.endsWith('.js'));
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true, scriptPath: dist + main, compatibilityDate: '2026-08-01', bindings: { BOT_TOKEN: TOKEN, ORIGIN }, d1Databases: ['DB'],
  async outboundService(req) {
    const u = new URL(req.url);
    if (u.host === 'www.meteo.kg') return meteo ? Response.json(meteo) : new Response('нет', { status: 500 });
    if (u.host === 'raw.githubusercontent.com') return feed ? Response.json(feed) : new Response('нет', { status: 404 });
    assert.equal(u.host, 'api.telegram.org'); const method = u.pathname.split('/').pop(), body = await req.json(); calls.push({ method, ...body });
    if (method === 'getMe') return Response.json({ ok: true, result: { username: 'test_bot' } });
    if (method === 'getChatMember') return Response.json({ ok: true, result: { status: admin ? 'administrator' : 'member' } });
    if (method === 'sendMessage' && fail?.[body.chat_id]) return Response.json({ ok: false, ...fail[body.chat_id] });
    return Response.json({ ok: true, result: {} });
  }
}));
const db = await mf.getD1Database('DB'), secret = async () => calls.find(c => c.method === 'setWebhook').secret_token; let key;
const wait = async () => { let n = -1; while (n !== calls.length) { n = calls.length; await new Promise(r => setTimeout(r, 120)); } const c = calls; calls = []; return c; };
const hook = async u => { const r = await mf.dispatchFetch(ORIGIN + '/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': key }, body: JSON.stringify(u) }); assert.equal(r.status, 200); return wait(); };
let who = 1e6;   // каждый раз другой человек, чтобы проверки не упирались в защиту от спама
const say = (id, text, type = 'private', from = who++) => hook({ message: { message_id: 1, text, chat: { id, type }, from: { id: from } } });
const tap = (id, data, type = 'private') => hook({ callback_query: { id: 'q', data, from: { id: who++ }, message: { message_id: 5, chat: { id, type } } } });
const row = id => db.prepare('SELECT * FROM chats WHERE chat = ?').bind(id).first();
const texts = c => c.filter(x => x.text && x.method !== 'answerCallbackQuery').map(x => x.text);
const cron = async t => { const w = await mf.getWorker(); await w.scheduled({ scheduledTime: new Date(t), cron: '* * * * *' }); return wait(); };
const live = (t, pm, n = 9) => ({ fetched: new Date(t).toISOString(), source: '', sensors: [], districts: Object.fromEntries(['len', 'per', 'sve', 'okt'].map(d => [d, { pm, n, min: pm, max: pm, time: new Date(t).toISOString() }])) });
const step = s => console.log('✓', s);

// 1. Подключение
assert.equal((await mf.dispatchFetch(ORIGIN + '/telegram', { method: 'POST', body: '{}' })).status, 403);
assert.equal((await mf.dispatchFetch(ORIGIN + '/')).status, 503); assert.equal((await wait()).length, 0);   // посетитель не может запустить подключение
const W = await mf.getWorker(); await W.scheduled({ scheduledTime: new Date(), cron: '* * * * *' }); key = await secret(); assert.equal(calls.find(c => c.method === 'setWebhook').url, ORIGIN + '/telegram');
const home = await mf.dispatchFetch(ORIGIN + '/'); assert.match(await home.text(), /@test_bot/); assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
for (const bad of ['', 'x', key.slice(0, -1), key + 'a']) assert.equal((await mf.dispatchFetch(ORIGIN + '/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': bad }, body: '{}' })).status, 403);
for (const o of ['https://evil.test', 'http://bot.test', 'https://abc-bot.test']) assert.equal((await mf.dispatchFetch(o + '/')).status, 404);
const setup = await wait(); assert.equal(setup.filter(c => c.method === 'setMyCommands').length, 3);
for (const c of setup) { if (c.description) assert.ok(c.description.length <= 512); if (c.short_description) assert.ok(c.short_description.length <= 120, c.short_description); }
await (await mf.dispatchFetch(ORIGIN + '/')).text(); assert.equal((await wait()).length, 0); step('подключение, чужой запрос отклонён, повторно Telegram не дёргаем');

await db.exec("DELETE FROM kv WHERE k = 'air'");   // первая проверка запомнила, что данных нет
// 2. Первый запуск и показания прямо с Гидромета
const at = new Date(Date.now() + 6 * HOUR - 6e5).toISOString().slice(0, 16).replace('T', ' ');
meteo = JSON.parse(readFileSync(import.meta.dirname + '/../public/data/live.json', 'utf8')).sensors.map(s => [s.lat, s.lon]).map(([lat, long], id) => ({ id, name: 'тест', lat, long, pm25: '60', pm10: '', measurementDate: at }));
await say(1, '/start'); await tap(1, 'ol:ru'); const D = (await tap(1, 'od:sve')).at(-1); assert.match(D.text, /утреннее/); await tap(1, 'ot:420'); const fin = await tap(1, 'oa:1');
assert.match(texts(fin).at(-1), /Свердловский район[\s\S]*60 мкг[\s\S]*400%[\s\S]*Спорт перенесите в зал/); assert.ok(fin.at(-1).reply_markup.keyboard);
let c = await row(1); assert.deepEqual([c.lang, c.d, c.morning, c.alerts, c.level], ['ru', 'sve', 420, 1, 0]); step('первый запуск');
console.log('---\n' + texts(await say(1, 'Воздух сейчас'))[0] + '\n---\n' + texts(await say(1, '/advice'))[0] + '\n---');
await tap(1, 'l:en'); assert.match(texts(await say(1, 'What to do'))[0], /Move sport indoors/); assert.doesNotMatch(texts(await say(1, '/help')).join(), /[а-яё]/i);
await tap(1, 'l:ky'); assert.match(texts(await say(1, 'Эмне кылуу керек'))[0], /залга/); await tap(1, 'l:ru'); step('три языка');
assert.match(texts(await say(1, '/morning 25:99'))[0], /07:15/); await say(1, '/morning 07:15'); assert.equal((await row(1)).morning, 435); await say(1, '/morning off'); assert.equal((await row(1)).morning, null); await say(1, '/morning 07.00'); assert.equal((await row(1)).morning, 420); step('своё время рассылки');
for (const k of ['s', 'sl', 'sd', 'st', 'adv', 'zzz', 'd:bad', 't:1']) await tap(1, k); assert.equal((await row(1)).d, 'sve');

// 3. Группа класса
const G = 'supergroup'; let g = await hook({ my_chat_member: { chat: { id: -5, type: G }, old_chat_member: { status: 'left' }, new_chat_member: { status: 'member' } } }); assert.equal(g[0].method, 'sendMessage');
admin = false; await tap(-5, 'ol:ru', G); assert.equal((await row(-5)).d, null); admin = true;
await tap(-5, 'ol:ru', G); await tap(-5, 'od:len', G); await tap(-5, 'ot:420', G); g = await tap(-5, 'oa:0', G); assert.ok(!g.at(-1).reply_markup.keyboard);
await say(-5, '/school@test_bot Школа <№5>', G); assert.equal((await say(-5, 'обычный разговор', G)).length, 0);
admin = false; assert.match(texts(await say(-5, '/stop', G))[0], /администратор/); assert.ok(await row(-5)); admin = true; step('группа: настраивает только администратор, разговоры не трогает');

// 4. Рассылка: время задаём сами, дальше сегодняшнего дня
const mid = (Math.floor((Date.now() + 6 * HOUR) / 864e5) + 2) * 864e5 - 6 * HOUR, T = h => mid + h * HOUR; meteo = null;
feed = live(T(6.5), 60); let r = await cron(T(6.9)); assert.equal(r.length, 0); r = await cron(T(7)); assert.equal(r.length, 2);
console.log(r.find(x => x.chat_id === -5).text + '\n---'); assert.match(r.find(x => x.chat_id === -5).text, /Доброе утро, Школа &lt;№5&gt;!/); assert.equal((await cron(T(7.02))).length, 0); step('утро приходит вовремя и один раз');
feed = live(T(9), 200); r = await cron(T(9.2)); assert.equal(r.length, 1); assert.match(r[0].text, /очень вредным[\s\S]*Оставайтесь/); assert.equal((await cron(T(9.4))).length, 0);
feed = live(T(10), 300); r = await cron(T(10.2)); assert.match(r[0].text, /крайне опасным/);
feed = live(T(11), 110); assert.equal((await cron(T(11.2))).length, 0); feed = live(T(12), 80); r = await cron(T(12.2)); assert.match(r[0].text, /чище/);
feed = live(T(13), 200); assert.equal((await cron(T(13.2))).length, 0); feed = live(T(16), 200); assert.equal((await cron(T(16.2))).length, 1); step('тревога: стало хуже, ещё хуже, чище; без спама');
feed = live(T(19), 50); await cron(T(19.2)); feed = live(T(23), 400); assert.equal((await cron(T(23.2))).length, 0); step('ночью молчит');
r = await cron(T(24 + 7)); assert.match(r.find(x => x.chat_id === 1).text, /Свежих показаний датчиков сейчас нет/); assert.equal(r.length, 2); assert.equal((await cron(T(24 + 9))).length, 0); step('устаревшие данные: совета нет, тревоги нет');
feed = live(T(48 + 6.8), 130, 2); r = await cron(T(48 + 7)); assert.equal(r.length, 2); step('следующее утро');

// 5. Ошибки
feed = live(T(72 + 6.8), 60); fail = { 1: { error_code: 500 }, '-5': { error_code: 403, description: 'bot was kicked' } }; await cron(T(72 + 7)); assert.equal(await row(-5), null); assert.equal((await row(1)).sent, '');
fail = null; r = await cron(T(72 + 7.05)); assert.equal(r.length, 1); step('сбой Telegram: повтор; удалили бота: забыли чат');
await db.batch(Array.from({ length: 80 }, (_, i) => db.prepare("INSERT INTO chats (chat, d, morning) VALUES (?, 'okt', 420)").bind(1000 + i)));
const sizes = []; for (let i = 0; i < 4; i++) sizes.push((await cron(T(72 + 7.1) + i * 6e4)).length); assert.deepEqual(sizes, [35, 35, 10, 0]); step('80 подписчиков: порциями, никто не пропущен');
await say(1, '/stop'); assert.equal(await row(1), null); assert.match(texts(await say(1, 'привет'))[0], /Выберите язык/); step('отписка удаляет данные');

// 6. Безопасность
let n = 0; for (let i = 0; i < 40; i++) n += (await say(500, '/now', 'private', 42)).length > 0; assert.equal(n, 30); step('спам: после 30 сообщений в минуту бот молчит');
await say(-9, "/school '; DROP TABLE chats; --<b>", G); assert.ok(await row(1000)); meteo = [null, { id: 'x' }, { id: 1, name: null }, { id: 2, name: 'a', lat: 'NaN', long: {}, pm25: '1e9', measurementDate: 'нет' }]; feed = live(T(96 + 6.8), 60); assert.ok((await cron(T(96 + 7))).length > 0); step('вредный ввод и испорченные данные ничего не ломают');
await mf.dispose(); console.log('Все проверки прошли');
