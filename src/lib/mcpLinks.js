// Quản lý link nối AI (MCP) của khách: mỗi link có mã k riêng nằm trong token (v3), lưu danh sách ở KV mcplinks:<uid>.
// Thu hồi = bỏ k khỏi danh sách → cổng /mcp/* từ chối link đó. Link v2 (trước 22/11, không có k) thu hồi chung bằng cu_off.
// Cổng đọc danh sách mỗi yêu cầu, có bộ nhớ đệm 20 giây trong isolate; KV nhất quán sau tối đa ~60 giây → thu hồi có hiệu lực trong khoảng 1 phút.
import { kvGetJson, kvPutJson } from './common.js';

export const MAX_LINKS = 20;
const key = (uid) => 'mcplinks:' + uid;
const cache = new Map();
const CACHE_MS = 20 * 1000;
const TOUCH_MS = 6 * 3600 * 1000; // ghi "lần dùng gần nhất" tối đa 6 giờ/lần để đỡ tốn lượt ghi KV

async function load(env, uid) {
  const v = await kvGetJson(env, key(uid)).catch(() => null);
  return { links: Array.isArray(v && v.links) ? v.links : [], cu_off: (v && v.cu_off) || null };
}
async function save(env, uid, data) {
  cache.delete(uid);
  await kvPutJson(env, key(uid), data);
}

function newId() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(b, (x) => a[x % a.length]).join('');
}

// Tên dễ hiểu theo thiết bị tạo link: "iPhone · 22/11 18:40".
export function deviceLabel(ua) {
  ua = String(ua || '');
  const dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Máy khác';
  const t = new Date(Date.now() + 7 * 3600 * 1000); // giờ Việt Nam
  const p = (n) => String(n).padStart(2, '0');
  return `${dev} · ${p(t.getUTCDate())}/${p(t.getUTCMonth() + 1)} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`;
}

export async function addLink(env, uid, ten) {
  const data = await load(env, uid);
  const k = newId();
  data.links.unshift({ k, ten: String(ten || 'Link nối AI').slice(0, 60), tao: new Date().toISOString() });
  // Quá 20 link: bỏ link cũ nhất chưa từng dùng trước, hết thì bỏ link cũ nhất.
  while (data.links.length > MAX_LINKS) {
    let i = -1;
    for (let j = data.links.length - 1; j > 0; j--) if (!data.links[j].dung) { i = j; break; }
    data.links.splice(i > 0 ? i : data.links.length - 1, 1);
  }
  await save(env, uid, data);
  return k;
}

export async function listLinks(env, uid) {
  return load(env, uid);
}

export async function revokeLink(env, uid, k) {
  const data = await load(env, uid);
  const before = data.links.length;
  data.links = data.links.filter((l) => l.k !== k);
  if (data.links.length === before) return false;
  await save(env, uid, data);
  return true;
}

export async function revokeOld(env, uid) {
  const data = await load(env, uid);
  data.cu_off = new Date().toISOString();
  await save(env, uid, data);
}

// Cổng gọi: link còn hiệu lực không. k = null là link v2 (chỉ bị chặn khi khách bấm Thu hồi link cũ).
export async function linkAllowed(env, uid, k) {
  const hit = cache.get(uid);
  let data = hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;
  if (!data) {
    data = await load(env, uid);
    cache.set(uid, { at: Date.now(), data });
  }
  if (!k) return !data.cu_off;
  return data.links.some((l) => l.k === k);
}

// Lúc initialize: ghi AI nào đang dùng link này (Claude, ChatGPT…) để khách nhận ra link nào đang chạy ở đâu.
export async function touchLink(env, uid, k, aiName) {
  if (!k) return;
  const data = await load(env, uid);
  const l = data.links.find((x) => x.k === k);
  if (!l) return;
  const last = l.dung && Date.parse(l.dung.luc);
  if (last && Date.now() - last < TOUCH_MS && l.dung.ten === aiName) return;
  l.dung = { ten: aiName, luc: new Date().toISOString() };
  await save(env, uid, data);
}

// LINK NGẮN (29/11 tối, Giang: "rút gọn link MCP, đặt hết thành Social AI"): token đầy đủ rất dài (có link phiên Composio đã ký) → lưu KV mcps:<mã 10 ký tự>,
// khách chỉ thấy https://<SOCIAL_MCP_ORIGIN hoặc site>/mcp/<mã>. Cổng gặp mã ngắn thì đọc token gốc rồi kiểm chữ ký như cũ; thu hồi vẫn theo k trong token.
// Ghi KV 1 lần mỗi lần tạo link (đã ghi mcplinks:<uid> ở cùng lượt), đọc có đệm trong isolate.
export const SHORT_RE = /^[a-hjkmnp-z2-9]{10}$/;
const shortCache = new Map();
export async function makeShort(env, token) {
  const code = newId();
  await env.KV.put('mcps:' + code, token);
  return code;
}
export async function resolveShort(env, code) {
  if (!SHORT_RE.test(code)) return null;
  const hit = shortCache.get(code);
  if (hit) return hit;
  const t = await env.KV.get('mcps:' + code, { cacheTtl: 3600 }).catch(() => null);
  if (t) { if (shortCache.size > 500) shortCache.clear(); shortCache.set(code, t); }
  return t || null;
}
// Nơi khách nối AI: app=social và đã có tên miền riêng (SOCIAL_MCP_ORIGIN, vd. https://connect.socialai.dev) → dùng tên miền đó.
export function mcpOrigin(env, reqOrigin, social) {
  const o = String((social && env.SOCIAL_MCP_ORIGIN) || env.MCP_ORIGIN || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+$/i.test(o) ? o : reqOrigin;
}
// Link tạo từ Social (tên "Social AI · …"): dùng chung bộ đệm 20 giây của linkAllowed để khỏi đọc KV mỗi yêu cầu.
export async function linkIsSocialCached(env, uid, k) {
  if (!uid || !k) return false;
  const hit = cache.get(uid);
  let data = hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;
  if (!data) { data = await load(env, uid); cache.set(uid, { at: Date.now(), data }); }
  const l = data.links.find((x) => x.k === k);
  return !!(l && /^Social AI/.test(l.ten || ''));
}
