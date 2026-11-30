// Bot Telegram của Social AI: nối bằng link, lệnh, giao việc, nút Trợ lý, báo khách mới. Chạy: node scripts/tgtest.mjs
import assert from 'node:assert/strict';
import { handleTelegram, linkStart, tgStatus, tgNotify, tgSecret, setTgFlags, unlinkTg, leadText } from '../src/lib/tgBot.js';

const store = new Map();
const KV = { async get(k, o) { const v = store.get(k); if (v == null) return null; return (o === 'json' || (o && o.type === 'json')) ? JSON.parse(v) : v; },
  async put(k, v) { store.set(k, String(v)); }, async delete(k) { store.delete(k); } };
const env = { KV, TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_BOT_NAME: '@SocialAIvnBot', PUBLIC_ORIGIN: 'https://app.test' };
const sent = [];
const fetcher = async (url, init) => { const b = JSON.parse(init.body); sent.push({ m: url.split('/').pop(), b }); return new Response(JSON.stringify({ ok: true, result: {} })); };
globalThis.fetch = fetcher; // tgNotify trong leads dùng fetch mặc định

const jobs = [{ id: 'j1', tieu_de: 'Bài A', trang_thai: 'cho_duyet', cap_nhat: new Date().toISOString() }];
const leads = [{ id: 'l1', ten: 'Anh Nam', sdt: '0909', trang_thai: 'moi', muc_do: 'nong', luc: new Date().toISOString() }];
const queued = [];
const deps = { fetcher, listJobs: async () => jobs, listLeads: async () => leads,
  createJobs: async (e, uid, items) => { const j = { id: 'j' + (jobs.length + 1), trang_thai: 'cho_lam', ...items[0] }; jobs.unshift(j); return [j]; },
  enqueue: async (e, uid, job, prompt, o) => { queued.push({ uid, job, prompt, o }); return true; } };
const secret = await tgSecret(env);
const hook = (update, sec = secret) => handleTelegram(new Request('https://app.test/api/telegram/webhook', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': sec, 'content-type': 'application/json' }, body: JSON.stringify(update) }), env, deps);
const msg = (text, chat = 555) => ({ message: { chat: { id: chat, type: 'private' }, from: { first_name: 'Giang' }, text } });
const last = () => sent[sent.length - 1];

// Chưa bật bot → trạng thái sắp có
assert.equal((await tgStatus({ KV }, 'u1')).san_sang, false);
// Sai secret → 403, không xử lý
assert.equal((await hook(msg('/baocao'), 'sai')).status, 403);

// Lấy link: đặt webhook + lệnh 1 lần
const { link } = await linkStart(env, 'u1', 'https://app.test', fetcher);
assert.match(link, /^https:\/\/t\.me\/SocialAIvnBot\?start=[a-z0-9]{12}$/);
assert.ok(sent.some((s) => s.m === 'setWebhook' && s.b.url === 'https://app.test/api/telegram/webhook' && s.b.secret_token === secret));
const n = sent.length; await linkStart(env, 'u1', 'https://app.test', fetcher);
assert.ok(!sent.slice(n).some((s) => s.m === 'setWebhook'), 'không đặt lại webhook');

// Chat lạ chưa nối → hướng dẫn
await hook(msg('xin chào', 999));
assert.match(last().b.text, /Nối Telegram/);
// /start mã đúng → nối
const code = link.split('start=')[1];
await hook(msg('/start ' + code));
assert.match(last().b.text, /Đã nối Social AI/);
let st = await tgStatus(env, 'u1');
assert.equal(st.da_noi, true); assert.equal(st.ten, 'Giang');
// mã dùng 1 lần
await hook(msg('/start ' + code, 777));
assert.match(last().b.text, /hết hạn/);

// Lệnh
await hook(msg('/baocao'));
assert.match(last().b.text, /Chờ duyệt: 1/); assert.match(last().b.text, /Khách mới: 1 \(🔥 1 nóng\)/);
await hook(msg('/khach'));
assert.match(last().b.text, /Anh Nam · 0909 🔥/);
await hook(msg('/duyet'));
assert.match(last().b.text, /1 bài\/việc chờ duyệt/);

// Gõ việc → phiếu cho AI của khách + nút Trợ lý
await hook(msg('Viết 3 bài giới thiệu căn nhà mới'));
assert.equal(jobs[0].nguon, 'telegram');
assert.match(jobs[0].yeu_cau, /Khách giao qua Telegram: Viết 3 bài/);
const btn = last().b.reply_markup.inline_keyboard[0][0];
assert.equal(btn.callback_data, 'run:' + jobs[0].id);
await hook({ callback_query: { id: 'cb1', data: btn.callback_data, message: { chat: { id: 555 } } } });
assert.equal(queued.length, 1); assert.equal(queued[0].o.tag, 'tg'); assert.match(queued[0].prompt, new RegExp('phiếu ' + jobs[0].id));
assert.ok(sent.some((s) => s.m === 'answerCallbackQuery'));
// Bấm lại khi việc đã có người nhận
jobs[0].trang_thai = 'dang_lam';
await hook({ callback_query: { id: 'cb2', data: btn.callback_data, message: { chat: { id: 555 } } } });
assert.match(last().b.text, /đã có người nhận/); assert.equal(queued.length, 1);

// Báo khách mới theo công tắc
assert.equal(await tgNotify(env, 'u1', 'lead', leadText(leads[0]), { fetcher }), true);
assert.match(last().b.text, /🔥 Khách nóng: Anh Nam\n📞 0909/);
await setTgFlags(env, 'u1', { lead: false });
assert.equal(await tgNotify(env, 'u1', 'lead', 'x', { fetcher }), false);
assert.equal(await tgNotify(env, 'u2', 'bao_cao', 'x', { fetcher }), false, 'khách chưa nối');

// Ngắt
await unlinkTg(env, 'u1', fetcher);
assert.equal((await tgStatus(env, 'u1')).da_noi, false);
await hook(msg('/baocao'));
assert.match(last().b.text, /Nối Telegram/);
console.log('tgtest OK');
