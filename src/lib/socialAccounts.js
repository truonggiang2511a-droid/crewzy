// QUẢN LÝ TÀI KHOẢN ĐÃ NỐI (29/11 tối, Giang: "khách kết nối vào là dính mặc định luôn, không có nút gỡ").
// Liệt kê tài khoản ACTIVE của 1 nền tảng (Composio connectedAccounts.list) kèm Fanpage của từng tài khoản Facebook, và GỠ 1 tài khoản
// (connectedAccounts.delete: Composio thu hồi token, không xoá gì trên Facebook/Instagram của khách). Chỉ gỡ được tài khoản thuộc đúng khách (kiểm id trong danh sách).
import { Composio } from '@composio/core';
import { getApiKey, userIdFor, kvGetJson, kvPutJson } from './common.js';
import { inboxKey } from './inbox.js';

const SLUG_RE = /^[a-z0-9_]{2,40}$/;
// Fanpage khách TẮT trong Social AI (29/11 tối): Facebook mặc định cho app vào mọi trang khách tick ở màn đăng nhập Meta,
// nên Social có công tắc từng trang: trang tắt không hiện để đăng, không đăng tới, chatbot không trực. KV socialpages:<uid> {tat:[page_id]}.
export const offKey = (uid) => 'socialpages:' + uid;
export async function offPages(env, uid) {
  const v = await kvGetJson(env, offKey(uid)).catch(() => null);
  return new Set(((v && v.tat) || []).map(String));
}
export async function setPage(env, uid, pageId, on) {
  if (!/^\d{3,30}$/.test(String(pageId || ''))) return { error: 'Mã Fanpage không hợp lệ.' };
  const off = await offPages(env, uid);
  if (on) off.delete(String(pageId)); else off.add(String(pageId));
  await kvPutJson(env, offKey(uid), { tat: [...off].slice(0, 300) });
  return { ok: true, bat: !!on };
}
const client = (env) => new Composio({ apiKey: getApiKey(env) });

export async function listAccounts(env, uid, toolkit, { composio } = {}) {
  if (!SLUG_RE.test(String(toolkit || ''))) return { error: 'Nền tảng không hợp lệ.' };
  const c = composio || client(env);
  const r = await c.connectedAccounts.list({ userIds: [userIdFor(uid)], toolkitSlugs: [toolkit], statuses: ['ACTIVE'], limit: 20 });
  const items = (r.items || []).map((i, n) => ({ id: String(i.id), so: n + 1, tao: i.createdAt || i.created_at || '', ten: (i.alias && !/-[a-z0-9]{6,}$/.test(i.alias) ? i.alias : '') || '' }));
  if (toolkit === 'facebook') {
    const st = (await kvGetJson(env, inboxKey(uid)).catch(() => null)) || {};
    const pages = st.pages || [];
    const off = await offPages(env, uid);
    for (const a of items) a.fanpage = pages.filter((p) => (p.acc ? p.acc === a.id : items.length === 1)).slice(0, 50).map((p) => ({ id: String(p.id), ten: p.name, bat: !off.has(String(p.id)) }));
  }
  return { items };
}

export async function removeAccount(env, uid, toolkit, id, { composio } = {}) {
  const c = composio || client(env);
  const { items, error } = await listAccounts(env, uid, toolkit, { composio: c });
  if (error) return { error };
  if (!items.some((a) => a.id === String(id))) return { error: 'Tài khoản này không còn hoặc không thuộc bạn.' };
  await c.connectedAccounts.delete(String(id));
  // Fanpage của tài khoản vừa gỡ không còn đăng/trực được: bỏ khỏi bộ nhớ chatbot để lần quét sau đọc lại danh sách.
  if (toolkit === 'facebook') {
    const st = (await kvGetJson(env, inboxKey(uid)).catch(() => null)) || {};
    if (st.pages) { st.pages = []; st.pages_at = 0; await kvPutJson(env, inboxKey(uid), st).catch(() => {}); }
  }
  return { ok: true, con_lai: items.length - 1 };
}
