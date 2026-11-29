// QUẢN LÝ TÀI KHOẢN ĐÃ NỐI (29/11 tối, Giang: "khách kết nối vào là dính mặc định luôn, không có nút gỡ").
// Liệt kê tài khoản ACTIVE của 1 nền tảng (Composio connectedAccounts.list) kèm Fanpage của từng tài khoản Facebook, và GỠ 1 tài khoản
// (connectedAccounts.delete: Composio thu hồi token, không xoá gì trên Facebook/Instagram của khách). Chỉ gỡ được tài khoản thuộc đúng khách (kiểm id trong danh sách).
import { Composio } from '@composio/core';
import { getApiKey, userIdFor, kvGetJson, kvPutJson } from './common.js';
import { inboxKey } from './inbox.js';
import { runTool } from './notify.js';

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

// TÊN TÀI KHOẢN (29/11 tối, Giang: "phải có tên kênh, chữ Tài khoản 1, 2 khách khó hình dung"): hỏi chính nền tảng "tôi là ai" bằng tài khoản đó,
// lưu KV accname:<id> 30 ngày (ghi 1 lần mỗi tài khoản). Công cụ kiểm ở docs.composio.dev 29/11.
const WHOAMI = {
  facebook: ['FACEBOOK_GET_CURRENT_USER', { fields: 'id,name' }],
  instagram: ['INSTAGRAM_GET_USER_INFO', { ig_user_id: 'me' }],
  youtube: ['YOUTUBE_LIST_CHANNELS', { mine: true, part: 'snippet' }],
  linkedin: ['LINKEDIN_WHO_AM_I', {}],
  gmail: ['GMAIL_GET_PROFILE', { user_id: 'me' }],
  metaads: ['METAADS_GET_AD_ACCOUNTS', { fields: 'name', limit: 5 }],
};
// Lấy tên dễ đọc từ kết quả bất kỳ: @username, tên kênh, email, tên tài khoản quảng cáo.
export function pickName(toolkit, data) {
  let d = data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return d.slice(0, 60); } }
  const seen = [];
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 5) return;
    if (Array.isArray(o)) { o.slice(0, 5).forEach((x) => walk(x, depth + 1)); return; }
    for (const k of ['username', 'emailAddress', 'email', 'title', 'name', 'localizedFirstName']) if (typeof o[k] === 'string' && o[k].trim()) seen.push([k, o[k].trim()]);
    for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, depth + 1);
  };
  walk(d, 0);
  const get = (k) => (seen.find((x) => x[0] === k) || [])[1];
  if (toolkit === 'instagram') return get('username') ? '@' + get('username') : get('name') || '';
  if (toolkit === 'gmail') return get('emailAddress') || get('email') || '';
  if (toolkit === 'youtube') return get('title') || '';
  if (toolkit === 'metaads') return [...new Set(seen.filter((x) => x[0] === 'name').map((x) => x[1]))].slice(0, 3).join(', ');
  return get('name') || get('username') || get('email') || '';
}
export async function accountName(env, uid, toolkit, id, { run = runTool } = {}) {
  const key = 'accname:' + id;
  const hit = await env.KV.get(key).catch(() => null);
  if (hit) return hit;
  const w = WHOAMI[toolkit];
  if (!w) return '';
  try {
    const r = await Promise.race([run(env, uid, w[0], w[1], id), new Promise((_, no) => setTimeout(() => no(new Error('chậm')), 8000))]);
    const name = pickName(toolkit, r && r.data).slice(0, 60);
    if (name) await env.KV.put(key, name, { expirationTtl: 30 * 86400 }).catch(() => {});
    return name;
  } catch (e) { console.error('account name failed', toolkit, e && e.message); return ''; }
}

export async function listAccounts(env, uid, toolkit, { composio, run } = {}) {
  if (!SLUG_RE.test(String(toolkit || ''))) return { error: 'Nền tảng không hợp lệ.' };
  const c = composio || client(env);
  const r = await c.connectedAccounts.list({ userIds: [userIdFor(uid)], toolkitSlugs: [toolkit], statuses: ['ACTIVE'], limit: 20 });
  const items = (r.items || []).map((i, n) => ({ id: String(i.id), so: n + 1, tao: i.createdAt || i.created_at || '', ten: (i.alias && !/-[a-z0-9]{6,}$/.test(i.alias) ? i.alias : '') || '' }));
  const names = await Promise.all(items.map((a) => (a.ten ? a.ten : accountName(env, uid, toolkit, a.id, run ? { run } : {}))));
  items.forEach((a, n) => { a.ten = names[n] || ''; });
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
  const { items, error } = await listAccounts(env, uid, toolkit, { composio: c, run: async () => ({}) });
  if (error) return { error };
  if (!items.some((a) => a.id === String(id))) return { error: 'Tài khoản này không còn hoặc không thuộc bạn.' };
  await c.connectedAccounts.delete(String(id));
  if (env.KV.delete) await env.KV.delete('accname:' + id).catch(() => {});
  // Fanpage của tài khoản vừa gỡ không còn đăng/trực được: bỏ khỏi bộ nhớ chatbot để lần quét sau đọc lại danh sách.
  if (toolkit === 'facebook') {
    const st = (await kvGetJson(env, inboxKey(uid)).catch(() => null)) || {};
    if (st.pages) { st.pages = []; st.pages_at = 0; await kvPutJson(env, inboxKey(uid), st).catch(() => {}); }
  }
  return { ok: true, con_lai: items.length - 1 };
}
