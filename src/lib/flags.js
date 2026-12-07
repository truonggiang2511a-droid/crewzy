// CỜ TÍNH NĂNG (mẹo 5, 07/12/2026): bật tính năng mới cho admin / một phần khách trước, lỗi thì tắt ngay KHÔNG cần deploy code.
// Biến FLAGS_JSON (Cloudflare → Worker crewzy → Settings → Variables and Secrets, kiểu Text), ví dụ:
//   {"cho_duyet_v2": {"pct": 5}, "bot_moi": {"pct": 0, "emails": ["khach@vidu.com"]}, "tinh_nang_loi": {"tat": true}}
// pct 0–100 = % khách được bật (chia ổn định theo uid: cùng khách luôn cùng kết quả) · emails/uids = bật riêng
// · admin (ADMIN_EMAILS) luôn bật để thử trước, trừ khi "admin": false · tat: true = tắt khẩn cho TẤT CẢ (kể cả admin).
// Cờ không có trong FLAGS_JSON = tắt → code cũ chạy như trước. Không đọc KV/D1 (không tốn lượt).

let cacheRaw = null, cacheVal = {};
export function flagConfig(env) {
  const raw = String(env?.FLAGS_JSON || '');
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    try { const v = raw ? JSON.parse(raw) : {}; cacheVal = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
    catch { cacheVal = {}; console.warn('FLAGS_JSON không phải JSON hợp lệ → mọi cờ tắt'); }
  }
  return cacheVal;
}

// FNV-1a 32 bit → 0..99, ổn định theo (tên cờ, uid): tăng pct 5 → 25 thì nhóm 5% cũ vẫn nằm trong.
export function bucket(name, uid) {
  let h = 0x811c9dc5;
  for (const ch of `${name}:${uid}`) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h % 100;
}

const isAdmin = (env, email) => !!email && String(env?.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean).includes(String(email).toLowerCase());

// who = { uid, email } (lấy từ resolveUid / phiên). Không có uid → chỉ bật khi pct = 100.
export function flagOn(env, name, who = {}) {
  const f = flagConfig(env)[name];
  if (!f || typeof f !== 'object' || f.tat) return false;
  const email = String(who.email || '').toLowerCase();
  if (f.admin !== false && isAdmin(env, email)) return true;
  if (email && Array.isArray(f.emails) && f.emails.some((e) => String(e).toLowerCase() === email)) return true;
  if (who.uid && Array.isArray(f.uids) && f.uids.includes(who.uid)) return true;
  const pct = Math.max(0, Math.min(100, Number(f.pct) || 0));
  if (pct >= 100) return true;
  return !!who.uid && pct > 0 && bucket(name, who.uid) < pct;
}

// Gửi cho trình duyệt: { ten_co: true/false } của MỌI cờ đang khai báo (để JS trang bật giao diện mới).
export function flagsFor(env, who = {}) {
  return Object.fromEntries(Object.keys(flagConfig(env)).map((k) => [k, flagOn(env, k, who)]));
}
