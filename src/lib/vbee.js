// Giọng đọc Vbee của khách (29/11): khách dán App ID + Token tạo ở studio.vbee.vn/apps → Tích hợp API.
// Kiểm tra bằng GET https://vbee.vn/api/public/v1/voices (Authorization: Bearer <token>, App-Id) — không tốn ký tự.
// Lưu KV vbee:<uid> {app_id, token: sealText, luc, so_giong}; token KHÔNG bao giờ trả về trình duyệt. Tạo giọng: POST https://api.vbee.vn/v1/tts (cùng 2 header).
import { kvGetJson, kvPutJson, sealText, openText } from './common.js';
import { getBrand, putBrand } from './brand.js';

const VOICES_URL = 'https://vbee.vn/api/public/v1/voices';
const key = (uid) => 'vbee:' + uid;
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const mask = (id) => (id.length > 12 ? id.slice(0, 8) + '…' + id.slice(-4) : id);

export async function vbeeVoices(appId, token, { fetcher = fetch, ownership = '' } = {}) {
  const q = new URLSearchParams({ limit: '100', language_code: 'vi-VN' });
  if (ownership) q.set('voice_ownership', ownership);
  const r = await fetcher(VOICES_URL + '?' + q, { headers: { Authorization: 'Bearer ' + token, 'App-Id': appId, 'content-type': 'application/json' } });
  let j = null;
  try { j = await r.json(); } catch (e) { /* trống */ }
  if (!r.ok || !j || j.status === 0) return { ok: false, status: r.status };
  const voices = ((j.result && j.result.voices) || []).map((v) => ({ code: clip(v.code, 120), name: clip(v.name, 80), gender: v.gender === 'male' ? 'male' : 'female', demo: /^https:\/\//.test(v.demo || '') ? v.demo : '' })).filter((v) => v.code);
  return { ok: true, voices };
}

export async function vbeeStatus(env, uid) {
  const v = await kvGetJson(env, key(uid)).catch(() => null);
  const b = await getBrand(env, uid).catch(() => null);
  return v && v.app_id ? { da_noi: true, app_id: mask(v.app_id), luc: v.luc || '', so_giong: v.so_giong || 0, giong: b && b.voice_provider === 'vbee' ? b.voice_id || '' : '' } : { da_noi: false };
}

export async function vbeeConnect(env, uid, body, { fetcher = fetch } = {}) {
  const appId = clip(body.app_id, 80), token = clip(body.token, 4000);
  if (!/^[A-Za-z0-9-]{8,80}$/.test(appId)) return { error: 'App ID chưa đúng. Chép đúng App ID trong ứng dụng Vbee.' };
  if (token.length < 20) return { error: 'Dán Token của ứng dụng Vbee.' };
  let r;
  try { r = await vbeeVoices(appId, token, { fetcher }); } catch (e) { return { error: 'Chưa gọi được Vbee, thử lại sau ít phút.' }; }
  if (!r.ok) return { error: r.status === 401 || r.status === 403 ? 'Vbee từ chối App ID hoặc Token. Kiểm tra lại, Token phải còn hạn (nên chọn Vĩnh viễn).' : 'Vbee chưa nhận khoá này, kiểm tra lại App ID và Token.' };
  await kvPutJson(env, key(uid), { app_id: appId, token: await sealText(env, token), luc: new Date().toISOString(), so_giong: r.voices.length });
  return { ok: true, ...(await vbeeStatus(env, uid)) };
}

export async function vbeeDisconnect(env, uid) {
  await env.KV.delete(key(uid));
  return { ok: true, da_noi: false };
}

// Giọng của khách (riêng + nhân bản) đứng trước, rồi giọng Vbee.
export async function vbeeList(env, uid, { fetcher = fetch } = {}) {
  const v = await kvGetJson(env, key(uid)).catch(() => null);
  if (!v || !v.app_id) return { error: 'Chưa kết nối Vbee.' };
  const token = await openText(env, v.token);
  if (!token) return { error: 'Khoá Vbee đã cũ, kết nối lại giúp mình.' };
  const [mine, all] = await Promise.all([
    vbeeVoices(v.app_id, token, { fetcher, ownership: 'PERSONAL' }).catch(() => ({ ok: false })),
    vbeeVoices(v.app_id, token, { fetcher }).catch(() => ({ ok: false })),
  ]);
  if (!all.ok && !mine.ok) return { error: 'Vbee chưa trả danh sách giọng, thử lại sau.' };
  const seen = new Set(), list = [];
  for (const g of [...(mine.ok ? mine.voices.map((x) => ({ ...x, rieng: true })) : []), ...(all.ok ? all.voices : [])]) if (!seen.has(g.code)) { seen.add(g.code); list.push(g); }
  return { giong: list.slice(0, 150) };
}

// Chọn giọng mặc định → ghi vào Brain (voice_provider 'vbee', voice_id) để AI viết kịch bản/dựng video biết giọng.
export async function vbeePick(env, uid, code) {
  const c = clip(code, 120);
  if (!c) return { error: 'Chọn một giọng.' };
  const b = (await getBrand(env, uid).catch(() => null)) || {};
  await putBrand(env, uid, { ...b, voice_provider: 'vbee', voice_id: c });
  return { ok: true, giong: c };
}

// Dùng khi tạo giọng (máy chủ): trả {app_id, token} hoặc null.
export async function vbeeKeys(env, uid) {
  const v = await kvGetJson(env, key(uid)).catch(() => null);
  if (!v || !v.app_id) return null;
  const token = await openText(env, v.token);
  return token ? { app_id: v.app_id, token } : null;
}
