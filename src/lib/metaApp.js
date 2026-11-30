// APP META/INSTAGRAM RIÊNG CỦA CREWZY (30/11, chuẩn bị trong lúc chờ duyệt).
// 1) Chuyển kết nối mới sang app riêng: OWN_AUTH_CONFIGS_JSON = {"facebook":"ac_…","instagram":"ac_…"} (auth config tạo trên Composio
//    bằng App ID/Secret của app Meta riêng). OWN_APP_FOR = admin (mặc định: chỉ ADMIN_EMAILS thử trước) | all | off.
//    Chỉ áp cho LẦN NỐI MỚI (connect.js); tài khoản đã nối giữ auth config cũ, vẫn chạy.
// 2) Hai địa chỉ Meta bắt buộc khi nộp duyệt (cần META_APP_SECRET):
//    POST /api/meta/deauthorize   — khách gỡ app trên Facebook → ghi nhận.
//    POST /api/meta/data-deletion — khách yêu cầu xoá dữ liệu → trả {url, confirmation_code}; GET ?ma= xem trạng thái.
import { isAdminEmail } from './billing.js';
import { fromB64Url, textFromB64Url, toB64Url, sameText, kvGetJson, kvPutJson } from './common.js';

export const OWN_APP_TOOLKITS = ['facebook', 'instagram', 'metaads', 'whatsapp'];

export function ownAuthConfigs(env, email) {
  const mode = String(env.OWN_APP_FOR || 'admin').toLowerCase();
  if (mode === 'off') return {};
  if (mode !== 'all' && !isAdminEmail(env, email || '')) return {};
  let raw = {};
  try { raw = JSON.parse(env.OWN_AUTH_CONFIGS_JSON || '{}') || {}; } catch (e) { return {}; }
  const out = {};
  for (const [slug, id] of Object.entries(raw)) {
    if (OWN_APP_TOOLKITS.includes(slug) && /^ac_[A-Za-z0-9_-]{4,64}$/.test(String(id))) out[slug] = String(id);
  }
  return out;
}

// signed_request của Meta: base64url(chữ ký HMAC-SHA256 bằng App Secret) + '.' + base64url(JSON).
export async function parseSignedRequest(signed, secret) {
  if (!secret || typeof signed !== 'string') return null;
  const [sigB64, payload] = signed.split('.');
  if (!sigB64 || !payload) return null;
  let data;
  try { data = JSON.parse(textFromB64Url(payload)); } catch (e) { return null; }
  if (!data || String(data.algorithm || '').toUpperCase() !== 'HMAC-SHA256') return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = toB64Url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  let got;
  try { got = toB64Url(fromB64Url(sigB64)); } catch (e) { return null; }
  return sameText(want, got) ? data : null;
}

async function readSigned(req) {
  const type = req.headers.get('content-type') || '';
  try {
    if (type.includes('application/json')) return (await req.json()).signed_request || '';
    const form = await req.formData();
    return String(form.get('signed_request') || '');
  } catch (e) { return ''; }
}

function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(b, (x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('').toUpperCase();
}

const KEEP = 400 * 24 * 3600; // giữ biên nhận hơn 1 năm

export async function handleMeta(req, env) {
  const url = new URL(req.url);
  const origin = env.PUBLIC_ORIGIN || url.origin;
  const kind = url.pathname.endsWith('/deauthorize') ? 'deauth' : 'delete';

  if (req.method === 'GET' && kind === 'delete') {
    const ma = String(url.searchParams.get('ma') || '').toUpperCase();
    if (!/^[A-Z0-9]{6,12}$/.test(ma)) return Response.json({ error: 'Mã không hợp lệ.' }, { status: 400 });
    const rec = await kvGetJson(env, 'metadel:' + ma).catch(() => null);
    if (!rec) return Response.json({ error: 'Không tìm thấy yêu cầu với mã này.' }, { status: 404 });
    return Response.json({ ma, luc: rec.luc, trang_thai: rec.trang_thai, xong_luc: rec.xong_luc || null });
  }
  if (req.method !== 'POST') return Response.json({ error: 'Chỉ nhận POST.' }, { status: 405 });
  if (!env.META_APP_SECRET) return Response.json({ error: 'Máy chủ chưa có META_APP_SECRET.' }, { status: 503 });

  const data = await parseSignedRequest(await readSigned(req), env.META_APP_SECRET);
  if (!data || !data.user_id) return Response.json({ error: 'signed_request không hợp lệ.' }, { status: 400 });
  const fbUser = String(data.user_id).slice(0, 40);
  const luc = new Date().toISOString();

  if (kind === 'deauth') {
    await kvPutJson(env, 'metadeauth:' + fbUser, { luc }, { expirationTtl: KEEP }).catch(() => {});
    return Response.json({ ok: true });
  }
  const ma = newCode();
  // Ghi cả chỉ mục theo người dùng Facebook để Giang/cron tìm và xoá kết nối khớp (Composio giữ token, gỡ ở Kênh → Quản lý).
  await kvPutJson(env, 'metadel:' + ma, { fb_user: fbUser, luc, trang_thai: 'da_nhan' }, { expirationTtl: KEEP });
  const list = (await kvGetJson(env, 'metadelidx').catch(() => null)) || [];
  list.push({ ma, luc });
  await kvPutJson(env, 'metadelidx', list.slice(-200)).catch(() => {});
  return Response.json({ url: `${origin}/xoa-du-lieu.html?ma=${ma}`, confirmation_code: ma });
}
