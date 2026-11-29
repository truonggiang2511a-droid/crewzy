// CHATBOT + BÁO CÁO cho chế độ Social (29/11): khách bật ngay trong Social, không cần dựng Run/lịch như Crewzy.
// KV socialbot:<uid> = { bot, bao_cao, luc } · chỉ mục socialbotidx = [uid] (chỉ ghi khi bật/tắt → không tốn lượt ghi KV mỗi cron).
//   bot      → inbox.runInbox trực Fanpage 15 phút (kể cả khi khách tắt app), có tin/bình luận mới mới gọi AI trả lời; có số điện thoại → lưu khách tiềm năng ngay.
//   bao_cao  → ops.runDigest gửi email tổng kết 22:00 qua Gmail khách đã nối (bài đã đăng, tin/bình luận đã trả lời, khách mới, khách cần gọi).
import { kvGetJson, kvPutJson } from './common.js';

const key = (uid) => 'socialbot:' + uid;
const IDX = 'socialbotidx';

export async function getBot(env, uid) {
  const v = await kvGetJson(env, key(uid)).catch(() => null);
  return { bot: !!(v && v.bot), bao_cao: !!(v && v.bao_cao), luc: (v && v.luc) || '' };
}

export async function setBot(env, uid, patch) {
  const cur = await getBot(env, uid);
  const next = { bot: patch.bot === undefined ? cur.bot : !!patch.bot, bao_cao: patch.bao_cao === undefined ? cur.bao_cao : !!patch.bao_cao, luc: new Date().toISOString() };
  await kvPutJson(env, key(uid), next);
  const idx = (await kvGetJson(env, IDX).catch(() => null)) || [];
  const on = next.bot || next.bao_cao;
  if (on && !idx.includes(uid)) { idx.push(uid); await kvPutJson(env, IDX, idx); }
  if (!on && idx.includes(uid)) await kvPutJson(env, IDX, idx.filter((u) => u !== uid));
  return next;
}

// Khách Social đang bật một trong hai (dùng cho cron). Trả [{uid, bot, bao_cao}].
export async function botUsers(env) {
  const idx = (await kvGetJson(env, IDX).catch(() => null)) || [];
  const out = [];
  for (const uid of idx) { const b = await getBot(env, uid); if (b.bot || b.bao_cao) out.push({ uid, ...b }); }
  return out;
}
