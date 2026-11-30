// BOT TELEGRAM CỦA SOCIAL AI (30/11): MỘT bot chung (Giang tạo bằng @BotFather → TELEGRAM_BOT_TOKEN + TELEGRAM_BOT_NAME), khách bấm "Nối Telegram"
// là xong (t.me/<bot>?start=<mã 30 phút>), không phải tự tạo bot. Tin nhắn vào bot → webhook /api/telegram/webhook (header secret), không tốn lượt Composio.
//   Báo ngay: khách tiềm năng mới (leads.addLead) · báo cáo 22:00 (ops.runDigest).
//   Lệnh: /baocao · /khach · /duyet · /tat · /help; gõ chữ thường = GIAO VIỆC → phiếu cho_lam (nguồn telegram) cho AI của khách nhận qua
//   CREWZY_VIEC_CAN_LAM; nút "Để Trợ lý Social làm ngay" → hàng Trợ lý (events.enqueue, tag tg, ≤20 lượt/ngày).
// KV: tg:<uid> {chat, ten, lead, bao_cao, luc} · tgchat:<chat> → uid · tglink:<mã> → uid (30 phút) · tgidx [uid] · tgwh (đã đặt webhook cho link nào).
import { kvGetJson, kvPutJson } from './common.js';

const API = 'https://api.telegram.org/bot';
export const tgReady = (env) => !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_BOT_NAME);
const botName = (env) => String(env.TELEGRAM_BOT_NAME || '').replace(/^@/, '');
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

export async function tgSecret(env) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('crewzy-tg|' + (env.TELEGRAM_BOT_TOKEN || '')));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

export async function tg(env, method, body, fetcher = fetch) {
  const r = await fetcher(API + env.TELEGRAM_BOT_TOKEN + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error('Telegram ' + method + ': ' + clip(j.description || r.status, 160));
  return j.result;
}
export const say = (env, chat, text, extra = {}, fetcher) => tg(env, 'sendMessage', { chat_id: chat, text: clip(text, 4000), disable_web_page_preview: true, ...extra }, fetcher);

// Đặt webhook 1 lần cho mỗi địa chỉ app (lưu cờ KV, đổi địa chỉ thì đặt lại).
export async function ensureWebhook(env, origin, fetcher) {
  const want = origin + '/api/telegram/webhook';
  if ((await env.KV.get('tgwh')) === want) return false;
  await tg(env, 'setWebhook', { url: want, secret_token: await tgSecret(env), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true }, fetcher);
  await tg(env, 'setMyCommands', { commands: [
    { command: 'baocao', description: 'Báo cáo hôm nay' }, { command: 'khach', description: 'Khách cần gọi' },
    { command: 'duyet', description: 'Bài chờ duyệt' }, { command: 'help', description: 'Cách dùng' }, { command: 'tat', description: 'Ngắt Telegram' },
  ] }, fetcher).catch(() => {});
  await env.KV.put('tgwh', want);
  return true;
}

export const getTg = async (env, uid) => (await kvGetJson(env, 'tg:' + uid).catch(() => null)) || null;

export async function tgStatus(env, uid) {
  const t = await getTg(env, uid);
  return { san_sang: tgReady(env), bot: botName(env) || null, da_noi: !!t, ten: t ? t.ten : null, lead: t ? t.lead !== false : true, bao_cao: t ? t.bao_cao !== false : true };
}

export async function linkStart(env, uid, origin, fetcher) {
  if (!tgReady(env)) return { error: 'Bot Telegram chưa bật trên máy chủ.' };
  await ensureWebhook(env, origin, fetcher);
  const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  await env.KV.put('tglink:' + code, uid, { expirationTtl: 1800 });
  return { link: `https://t.me/${botName(env)}?start=${code}`, het_han_phut: 30 };
}

async function index(env, uid, add) {
  const list = (await kvGetJson(env, 'tgidx').catch(() => null)) || [];
  const next = add ? (list.includes(uid) ? list : [...list, uid]) : list.filter((x) => x !== uid);
  if (next.length !== list.length) await kvPutJson(env, 'tgidx', next.slice(-5000));
}
export async function tgUsers(env) {
  const out = [];
  for (const uid of (await kvGetJson(env, 'tgidx').catch(() => null)) || []) { const t = await getTg(env, uid); if (t) out.push({ uid, ...t }); }
  return out;
}
export async function setTgFlags(env, uid, { lead, bao_cao }) {
  const t = await getTg(env, uid);
  if (!t) return { error: 'Chưa nối Telegram.' };
  if (typeof lead === 'boolean') t.lead = lead;
  if (typeof bao_cao === 'boolean') t.bao_cao = bao_cao;
  await kvPutJson(env, 'tg:' + uid, t);
  return { ok: true, lead: t.lead !== false, bao_cao: t.bao_cao !== false };
}
export async function unlinkTg(env, uid, fetcher) {
  const t = await getTg(env, uid);
  if (!t) return { ok: true };
  await env.KV.delete('tg:' + uid);
  await env.KV.delete('tgchat:' + t.chat);
  await index(env, uid, false);
  if (tgReady(env)) await say(env, t.chat, 'Đã ngắt Social AI khỏi Telegram. Muốn nối lại: Social AI → Kênh → Nối Telegram.', {}, fetcher).catch(() => {});
  return { ok: true };
}

// Gửi thông báo (kind: lead | bao_cao | viec). Không nối / tắt loại đó → bỏ qua, không lỗi.
export async function tgNotify(env, uid, kind, text, { fetcher, buttons } = {}) {
  if (!tgReady(env)) return false;
  const t = await getTg(env, uid);
  if (!t || (kind === 'lead' && t.lead === false) || (kind === 'bao_cao' && t.bao_cao === false)) return false;
  await say(env, t.chat, text, buttons ? { reply_markup: { inline_keyboard: buttons } } : {}, fetcher);
  return true;
}
export function leadText(lead) {
  return `${lead.muc_do === 'nong' ? '🔥 Khách nóng' : '🙋 Khách mới'}: ${lead.ten}${lead.sdt ? '\n📞 ' + lead.sdt : ''}${lead.email ? '\n✉️ ' + lead.email : ''}`
    + `${lead.nhu_cau ? '\nCần: ' + lead.nhu_cau : ''}\nNguồn: ${lead.nguon || 'khác'}${lead.link ? '\n' + lead.link : ''}`;
}

const HELP = 'Social AI trên Telegram:\n'
  + '• Gõ việc cần làm, ví dụ "viết 3 bài giới thiệu căn nhà mới, đăng giờ vàng" → giao cho AI của bạn (Claude đã nối Social AI nhận việc), hoặc bấm "Để Trợ lý làm ngay".\n'
  + '• /baocao báo cáo hôm nay · /khach khách cần gọi · /duyet bài chờ duyệt · /tat ngắt Telegram.\n'
  + '• Bot tự báo khi có khách để lại số và gửi báo cáo lúc 22:00 (bật/tắt ở Social AI → Kênh).';

// deps (để test): leads/jobs/enqueue/fetcher/origin.
export async function handleTelegram(req, env, deps = {}) {
  if (!tgReady(env)) return new Response('off', { status: 404 });
  if (req.headers.get('x-telegram-bot-api-secret-token') !== (await tgSecret(env))) return new Response('forbidden', { status: 403 });
  let u;
  try { u = await req.json(); } catch (e) { return new Response('ok'); }
  const f = deps.fetcher;
  const origin = deps.origin || env.PUBLIC_ORIGIN || new URL(req.url).origin;
  try {
    if (u.callback_query) { await onButton(env, u.callback_query, deps, origin); return new Response('ok'); }
    const m = u.message;
    if (!m || !m.chat || m.chat.type !== 'private') return new Response('ok');
    const chat = m.chat.id, text = String(m.text || '').trim();
    const startCode = (text.match(/^\/start\s+([a-z0-9]{6,40})$/i) || [])[1];
    if (startCode) {
      const uid = await env.KV.get('tglink:' + startCode.toLowerCase());
      if (!uid) { await say(env, chat, 'Link nối đã hết hạn (30 phút). Mở Social AI → Kênh → Nối Telegram để lấy link mới.', {}, f); return new Response('ok'); }
      await env.KV.delete('tglink:' + startCode.toLowerCase());
      const old = await env.KV.get('tgchat:' + chat);
      if (old && old !== uid) { await env.KV.delete('tg:' + old); await index(env, old, false); }
      const prev = await getTg(env, uid);
      if (prev && String(prev.chat) !== String(chat)) await env.KV.delete('tgchat:' + prev.chat);
      const ten = clip([m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(' ') || (m.from && m.from.username) || 'Telegram', 60);
      await kvPutJson(env, 'tg:' + uid, { chat, ten, lead: true, bao_cao: true, luc: new Date().toISOString() });
      await env.KV.put('tgchat:' + chat, uid);
      await index(env, uid, true);
      await say(env, chat, '✅ Đã nối Social AI.\n\n' + HELP, {}, f);
      return new Response('ok');
    }
    const uid = await env.KV.get('tgchat:' + chat);
    if (!uid) { await say(env, chat, 'Chào bạn! Để dùng bot, mở Social AI → Kênh → "Nối Telegram" rồi bấm link được tạo.', {}, f); return new Response('ok'); }
    const cmd = (text.match(/^\/([a-z]+)/i) || [])[1];
    if (cmd) await onCommand(env, uid, chat, cmd.toLowerCase(), deps, origin);
    else if (text) await giveWork(env, uid, chat, text, deps, origin);
    else await say(env, chat, 'Bot chỉ đọc chữ. Gõ việc cần làm, hoặc /help.', {}, f);
  } catch (e) {
    console.error('telegram webhook failed', e && e.message);
  }
  return new Response('ok');
}

async function onCommand(env, uid, chat, cmd, deps, origin) {
  const f = deps.fetcher;
  if (cmd === 'tat') return unlinkTg(env, uid, f);
  if (cmd === 'khach') {
    const list = (await deps.listLeads(env, uid)).filter((l) => ['moi', 'hen'].includes(l.trang_thai) && l.sdt).slice(0, 8);
    return say(env, chat, list.length ? 'Khách cần gọi:\n' + list.map((l, i) => `${i + 1}. ${l.ten} · ${l.sdt}${l.muc_do === 'nong' ? ' 🔥' : ''}${l.nhu_cau ? ' · ' + clip(l.nhu_cau, 60) : ''}`).join('\n') : 'Chưa có khách nào cần gọi.', {}, f);
  }
  if (cmd === 'duyet') {
    const list = (await deps.listJobs(env, uid)).filter((j) => j.trang_thai === 'cho_duyet').slice(0, 8);
    return say(env, chat, list.length ? `${list.length} bài/việc chờ duyệt:\n` + list.map((j, i) => `${i + 1}. ${clip(j.tieu_de, 80)}`).join('\n') : 'Không có bài nào chờ duyệt.',
      list.length ? { reply_markup: { inline_keyboard: [[{ text: 'Mở Social AI để duyệt', url: origin + '/social#lich' }]] } } : {}, f);
  }
  if (cmd === 'baocao') {
    const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    const isToday = (iso) => iso && new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(0, 10) === day;
    const jobs = await deps.listJobs(env, uid), leads = await deps.listLeads(env, uid);
    const posted = jobs.filter((j) => j.trang_thai === 'da_dang' && isToday(j.cap_nhat)).length;
    const wait = jobs.filter((j) => j.trang_thai === 'cho_duyet').length;
    const doing = jobs.filter((j) => ['cho_lam', 'dang_lam'].includes(j.trang_thai)).length;
    const newLeads = leads.filter((l) => isToday(l.luc));
    return say(env, chat, `Báo cáo hôm nay (${day.slice(8)}/${day.slice(5, 7)}):\n• Bài đã đăng: ${posted}\n• Chờ duyệt: ${wait}\n• Việc AI đang làm: ${doing}\n• Khách mới: ${newLeads.length}${newLeads.filter((l) => l.muc_do === 'nong').length ? ' (🔥 ' + newLeads.filter((l) => l.muc_do === 'nong').length + ' nóng)' : ''}`,
      { reply_markup: { inline_keyboard: [[{ text: 'Mở Social AI', url: origin + '/social' }]] } }, f);
  }
  return say(env, chat, HELP, {}, f);
}

async function giveWork(env, uid, chat, text, deps, origin) {
  const [job] = await deps.createJobs(env, uid, [{ tieu_de: clip(text.replace(/\s+/g, ' '), 70), nguon: 'telegram',
    yeu_cau: 'Khách giao qua Telegram: ' + clip(text, 3000) + '\n\nLàm theo Thương hiệu (CREWZY_BRAIN), dùng ảnh/video thật trong Thư viện (CREWZY_KHO) hoặc Google Drive (CREWZY_DRIVE) nếu cần. Bài đăng thì nộp bằng CREWZY_NOP_KET_QUA để khách duyệt, không tự đăng khi khách chưa duyệt.' }]);
  return say(env, chat, `📝 Đã giao: "${clip(text, 120)}"\nAI của bạn (Claude đã nối Social AI) sẽ nhận việc khi bạn mở và gõ "làm việc đang chờ". Muốn làm ngay không cần mở Claude: bấm nút dưới.`,
    { reply_markup: { inline_keyboard: [[{ text: '⚡ Để Trợ lý Social làm ngay', callback_data: 'run:' + job.id }], [{ text: 'Mở Social AI', url: origin + '/social' }]] } }, deps.fetcher);
}

async function onButton(env, q, deps, origin) {
  const f = deps.fetcher;
  const chat = q.message && q.message.chat && q.message.chat.id;
  const uid = chat ? await env.KV.get('tgchat:' + chat) : null;
  const id = (String(q.data || '').match(/^run:([A-Za-z0-9_-]{2,40})$/) || [])[1];
  let note = 'Không làm được.';
  if (uid && id) {
    const job = (await deps.listJobs(env, uid)).find((j) => j.id === id);
    if (!job) note = 'Không tìm thấy việc này.';
    else if (!['cho_lam'].includes(job.trang_thai)) note = 'Việc này đã có người nhận.';
    else {
      const ok = await deps.enqueue(env, uid, { tieu_de: job.tieu_de, id: job.id }, `VIỆC KHÁCH GIAO QUA TELEGRAM, phiếu ${job.id}. Đọc đủ bằng CREWZY_VIEC_CAN_LAM id=${job.id}, làm đúng yêu cầu, nộp CREWZY_NOP_KET_QUA id=${job.id} (bài đăng: trang_thai cho_duyet để khách duyệt).`, { tag: 'tg', cap: 20 });
      note = ok ? 'Trợ lý Social đã nhận, làm xong sẽ có trong mục Duyệt.' : 'Hôm nay Trợ lý đã làm đủ 20 việc từ Telegram, thử lại ngày mai hoặc giao cho AI của bạn.';
      if (ok) await say(env, chat, '⚡ ' + note + ' (thường vài phút).', { reply_markup: { inline_keyboard: [[{ text: 'Mở mục Duyệt', url: origin + '/social#lich' }]] } }, f).catch(() => {});
    }
  }
  await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: clip(note, 190) }, f).catch(() => {});
}
