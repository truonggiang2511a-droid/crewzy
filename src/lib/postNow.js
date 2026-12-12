// ĐĂNG NGAY THẬT SỰ NGAY (29/11 tối, Giang: "khách bảo đăng ngay thì Social đăng ngay, không chờ 15 phút; nhiều Fanpage thì cách nhau mỗi 2 phút").
// 1) Tách đích đăng: kênh "Facebook Fanpage" → từng Fanpage khách quản lý (đọc qua Composio, cả nhiều tài khoản Facebook), kênh khác giữ nguyên.
// 2) Mỗi đích 1 phiếu (phiếu đầu giữ mã gốc, phiếu sau có nhom = mã gốc), giờ đăng lệch 2 phút/đích. Đếm bài tháng theo nhom (social.js monthPosts).
// 3) Facebook, Instagram, YouTube, TikTok (qua Upload-Post) đăng BẰNG CODE (FACEBOOK_CREATE_POST / _PHOTO_POST / _MULTI_PHOTO_POST / _VIDEO_POST,
//    INSTAGRAM_* (container→publish), YOUTUBE_UPLOAD_VIDEO, UPLOAD_POST_PUBLISH_POST+GET_UPLOAD_STATUS; tham số đã kiểm ở docs.composio.dev 29/11–12/12):
//    vài giây, không tốn AI. Kênh khác vẫn xếp Trợ lý đăng (ops.runDuePosts → evq).
// 4) Chống đăng trùng: khoá D1 post_claim (id PRIMARY KEY) — KV có thể đọc cũ giữa các máy cron, D1 thì không.
// 5) Bài tới giờ trong 15 phút tới ghi vào chỉ mục nhỏ KV postsoon → cron MỖI PHÚT (wrangler crons "* * * * *") chỉ đọc 1 khoá này.
import { kvGetJson, kvPutJson } from './common.js';
import { listJobs, saveJobs, newId, markPostIndex, takeDuePosts } from './jobs.js';
import { runTool } from './notify.js';
import { ensurePages, inboxKey } from './inbox.js';
import { r2Key, putMedia } from './media.js';

const MIN = 60e3;
export const GAP_MS = 2 * MIN;
const SOON_MS = 15 * MIN;
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const NAME_SLUG = [[/facebook|fanpage/i, 'facebook'], [/instagram/i, 'instagram'], [/youtube/i, 'youtube'], [/tiktok/i, 'upload_post'], [/linkedin/i, 'linkedin'], [/pinterest/i, 'pinterest'], [/threads/i, 'threads'], [/^x\b|twitter|\(x\)|\bx \(/i, 'x']];
export const slugOf = (name) => (NAME_SLUG.find(([re]) => re.test(String(name || ''))) || [])[1] || '';

// Fanpage của khách (dùng lại bộ nhớ của chatbot trực Fanpage inbox:<uid>, làm mới mỗi 24 giờ).
export async function facebookPages(env, uid, { run = runTool, connected, accounts } = {}) {
  const st = (await kvGetJson(env, inboxKey(uid)).catch(() => null)) || {};
  const changed = await ensurePages(env, uid, st, { run, now: Date.now(), ...(connected ? { connected } : {}), ...(accounts ? { accounts } : {}) }).catch((e) => { console.error('pages failed', uid, e && e.message); return false; });
  if (changed) await kvPutJson(env, inboxKey(uid), st).catch(() => {});
  return st.pages || [];
}

// Danh sách đích đăng cho bảng chọn (Social, bảng Social AI trong chat): [{id, ten, nen, page_id?, acc?}]
export async function socialTargets(env, uid, opts = {}) {
  const { connectedApps } = await import('./connected.js');
  const apps = opts.connected || (await connectedApps(env, uid).catch(() => null)) || {};
  const out = [];
  const { offPages } = await import('./socialAccounts.js');
  const off = await offPages(env, uid).catch(() => new Set());
  if (apps.facebook) for (const p of (await facebookPages(env, uid, { ...opts, connected: apps })).filter((x) => !off.has(String(x.id))).slice(0, 50)) out.push({ id: 'facebook:' + p.id, ten: p.name, nen: 'facebook', page_id: p.id, ...(p.acc ? { acc: p.acc } : {}) });
  // INSTAGRAM TỪNG TÀI KHOẢN (30/11, Giang: Crewzy nối 2 Instagram nhưng bảng chỉ có 1 mục "Instagram", luôn đăng tài khoản mặc định).
  if (apps.instagram) {
    const accs = await (opts.listAccounts || (await import('./socialAccounts.js')).listAccounts)(env, uid, 'instagram').then((r) => (r && r.items) || []).catch(() => []);
    if (accs.length) for (const a of accs) out.push({ id: 'instagram:' + a.id, ten: a.ten || 'Instagram ' + a.so, nen: 'instagram', acc: a.id });
    else out.push({ id: 'instagram', ten: 'Instagram', nen: 'instagram' });
  }
  const NAMES = { youtube: 'YouTube', upload_post: 'TikTok', linkedin: 'LinkedIn', pinterest: 'Pinterest', threads: 'Threads' };
  for (const [slug, ten] of Object.entries(NAMES)) if (apps[slug]) out.push({ id: slug, ten, nen: slug });
  // X, Threads qua Upload-Post (30/11): đích riêng để khách chọn, đăng bằng UPLOAD_POST_PUBLISH_POST platform x|threads.
  if (apps.upload_post) for (const [slug, ten] of [['x', 'X (Twitter)'], ['threads', 'Threads']]) if (!out.some((t) => t.nen === slug)) out.push({ id: slug, ten, nen: slug, qua: 'upload_post' });
  return out;
}

// Tên kênh (từ Social / phiếu) → đích cụ thể. chon = mã đích khách chọn trong bảng (bỏ trống = mọi Fanpage).
export function expandTargets(kenh, targets, chon) {
  const pick = Array.isArray(chon) && chon.length ? new Set(chon.map(String)) : null;
  if (pick && targets.length) {
    const hit = targets.filter((t) => pick.has(t.id));
    // mã chung kiểu "instagram" (bảng cũ) mà đích đã tách theo tài khoản → tài khoản đầu (mặc định), không đăng trùng mọi tài khoản
    for (const id of pick) if (!targets.some((t) => t.id === id)) { const first = targets.find((t) => t.nen === id); if (first && !hit.includes(first)) hit.push(first); }
    return hit;
  }
  const out = [];
  const bare = (v) => String(v || '').toLowerCase().replace(/^@/, '').trim();
  for (const name of kenh || []) {
    const slug = slugOf(name);
    let list = targets.filter((t) => t.nen === slug);
    // "Instagram: @traingoansogaihu" → đúng tài khoản đó; không ghi tài khoản mà có nhiều → tài khoản mặc định (đầu tiên)
    if (list.length > 1 && slug !== 'facebook') {
      const named = list.filter((t) => t.ten && String(name).toLowerCase().includes(bare(t.ten)));
      list = named.length ? named : list.slice(0, 1);
    }
    if (list.length) { for (const t of list) if (!out.includes(t)) out.push(t); }
    else out.push({ id: slug || clip(name, 40), ten: clip(name, 60), nen: slug || 'khac' });
  }
  return out;
}
const label = (t) => (t.nen === 'facebook' ? 'Facebook · ' + t.ten : t.nen === 'instagram' && t.ten !== 'Instagram' ? 'Instagram · ' + t.ten : t.ten);

// Duyệt + tách phiếu theo đích, giờ lệch 2 phút. baseMs = giờ đăng đích đầu. Trả {lich:[{id, ten, gio_dang}]}.
// noTime(t) = true → đích đó chỉ duyệt, không đặt giờ (AI của khách tự đăng ngay trong chat).
export async function schedulePerTarget(env, uid, ids, targets, baseMs, who = 'Khách', nowMs = Date.now(), { noTime, startK = 0 } = {}) {
  const jobs = await listJobs(env, uid);
  const lich = [];
  let k = startK;
  for (const id of ids) {
    const i = jobs.findIndex((j) => j.id === id);
    const orig = jobs[i];
    if (!orig || !['cho_duyet', 'da_duyet'].includes(orig.trang_thai)) continue;
    const list = targets.length ? targets : [null];
    const clones = list.map((t, n) => {
      const j = n === 0 ? orig : { ...JSON.parse(JSON.stringify(orig)), id: newId(), nhom: orig.id, tao_luc: orig.tao_luc };
      const free = !!(t && noTime && noTime(t));
      const gio = free ? '' : new Date(baseMs + (k++) * GAP_MS).toISOString();
      j.trang_thai = 'da_duyet'; delete j.xep_dang; j.cap_nhat = new Date(nowMs).toISOString();
      if (gio) j.gio_dang = gio; else delete j.gio_dang;
      if (t) { j.dich = t; j.ket_qua = { ...(j.ket_qua || {}), kenh: [label(t)] }; }
      j.lich_su = [...(j.lich_su || []), { luc: j.cap_nhat, viec: clip(who, 40) + ' duyệt · đăng ' + (baseMs <= nowMs + MIN ? 'ngay' : 'lúc hẹn') + (t ? ' · ' + label(t) : '') }].slice(-20);
      lich.push({ id: j.id, tieu_de: j.tieu_de, ten: t ? label(t) : ((j.ket_qua && j.ket_qua.kenh) || []).join(', '), gio_dang: gio });
      return j;
    });
    jobs.splice(i, 1, ...clones);
  }
  if (!lich.length) return { error: 'Không có bài nào đang chờ duyệt trong danh sách này.' };
  await saveJobs(env, uid, jobs);
  await markPostIndex(env, uid);
  const soon = lich.filter((l) => l.gio_dang && Date.parse(l.gio_dang) <= nowMs + SOON_MS).map((l) => Date.parse(l.gio_dang));
  if (soon.length) await addSoon(env, uid, soon);
  return { lich, next: k };
}

// Chỉ mục nhỏ cho cron mỗi phút: [{uid, at}] (at = giờ đăng sớm nhất còn lại của khách trong 15 phút tới).
export async function addSoon(env, uid, times) {
  const list = (await kvGetJson(env, 'postsoon').catch(() => null)) || [];
  for (const at of times) if (!list.some((x) => x.uid === uid && x.at === at)) list.push({ uid, at });
  await kvPutJson(env, 'postsoon', list.filter((x) => x.at > Date.now() - 60 * MIN).slice(-500));
}
export async function takeSoon(env, nowMs = Date.now()) {
  const list = (await kvGetJson(env, 'postsoon').catch(() => null)) || [];
  const due = list.filter((x) => x.at <= nowMs);
  if (!due.length) return [];
  await kvPutJson(env, 'postsoon', list.filter((x) => x.at > nowMs));
  return [...new Set(due.map((x) => x.uid))];
}

// Khoá 1 lần đăng (D1). Không có D1 (chạy thử) → luôn cho.
export async function claimPost(env, id) {
  if (!env.DB) return true;
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS post_claim (id TEXT PRIMARY KEY, luc INTEGER NOT NULL)').run();
    const r = await env.DB.prepare('INSERT OR IGNORE INTO post_claim (id, luc) VALUES (?1, ?2)').bind(String(id), Date.now()).run();
    return !!(r.meta && r.meta.changes);
  } catch (e) { console.error('claim failed', id, e && e.message); return false; }
}

export async function releasePost(env, id) {
  if (!env.DB) return;
  await env.DB.prepare('DELETE FROM post_claim WHERE id = ?1').bind(String(id)).run().catch(() => {});
}

// Đăng 1 phiếu lên 1 Fanpage bằng code. Trả {link} hoặc ném lỗi.
export async function publishFacebook(env, uid, job, { run = runTool } = {}) {
  const t = job.dich || {};
  const r = job.ket_qua || {};
  const text = String(r.noi_dung || job.tieu_de || '').split(/\n\s*BÌNH LUẬN ĐẦU TIÊN[:：]/i)[0].trim().slice(0, 60000);
  const imgs = (r.media || []).filter((m) => m.loai === 'image').map((m) => m.link).filter((u) => /^https:\/\//.test(u));
  const vid = (r.media || []).find((m) => m.loai === 'video' && /^https:\/\//.test(m.link));
  const base = { page_id: String(t.page_id) };
  let res;
  if (vid) res = await run(env, uid, 'FACEBOOK_CREATE_VIDEO_POST', { ...base, file_url: vid.link, description: text, published: true }, t.acc);
  else if (imgs.length > 1) res = await run(env, uid, 'FACEBOOK_CREATE_MULTI_PHOTO_POST', { ...base, photo_urls: imgs.slice(0, 10), message: text }, t.acc);
  else if (imgs.length === 1) res = await run(env, uid, 'FACEBOOK_CREATE_PHOTO_POST', { ...base, url: imgs[0], message: text, published: true }, t.acc);
  else res = await run(env, uid, 'FACEBOOK_CREATE_POST', { ...base, message: text, published: true }, t.acc);
  const d = (res && res.data) || {};
  const pid = String(d.post_id || d.id || (d.data && (d.data.post_id || d.data.id)) || '');
  return { link: pid ? 'https://www.facebook.com/' + pid : '', raw_id: pid };
}

// INSTAGRAM BẰNG CODE (29/11 tối, Giang: bài IG hẹn giờ không lên). Tên công cụ/tham số kiểm ở docs.composio.dev/toolkits/instagram.md 29/11:
// INSTAGRAM_GET_USER_INFO (ig_user_id "me" → id) → INSTAGRAM_POST_IG_USER_MEDIA {ig_user_id, image_url | video_url, caption} hoặc
// INSTAGRAM_CREATE_CAROUSEL_CONTAINER {ig_user_id, child_image_urls, caption} → INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH {ig_user_id, creation_id, max_wait_seconds}.
// Instagram CHỈ nhận ảnh JPEG: ảnh PNG/WebP ở /api/media đổi sang JPEG bằng Cloudflare Images binding (env.IMAGES, 5.000 lần/tháng miễn phí), lưu R2 khoá <id>j (đổi 1 lần).
export async function jpegLink(env, link) {
  const m = String(link || '').match(/^(https:\/\/[^/]+)\/api\/media\/([A-Za-z0-9_-]+)\.(png|webp|gif|bmp|heic)(\?|$)/i);
  if (!m || !env.MEDIA || !env.IMAGES) return link;
  const [, origin, id] = m;
  const jid = id + 'j';
  if (await env.MEDIA.head(r2Key(jid)).catch(() => null)) return `${origin}/api/media/${jid}.jpg`;
  const obj = await env.MEDIA.get(r2Key(id));
  if (!obj) return link;
  const out = await env.IMAGES.input(obj.body).output({ format: 'image/jpeg', quality: 92 });
  const res = out.response();
  return putMedia(env, '', origin, new Uint8Array(await res.arrayBuffer()), 'image/jpeg', link, jid);
}
const caption = (job) => String((job.ket_qua && job.ket_qua.noi_dung) || job.tieu_de || '').split(/\n\s*BÌNH LUẬN ĐẦU TIÊN[:：]/i)[0].trim().slice(0, 2200);
const idOf = (r) => { const d = (r && r.data) || {}; return String(d.id || d.creation_id || (d.data && (d.data.id || d.data.creation_id)) || (d.response_data && d.response_data.id) || ''); };
export async function publishInstagram(env, uid, job, { run = runTool, jpeg = jpegLink } = {}) {
  const acc = job.dich && job.dich.acc;
  const me = await run(env, uid, 'INSTAGRAM_GET_USER_INFO', { ig_user_id: 'me' }, acc);
  const ig = idOf(me);
  if (!ig) throw new Error('Không đọc được tài khoản Instagram (cần tài khoản Business/Creator, kết nối lại ở Kênh).');
  const media = (job.ket_qua && job.ket_qua.media) || [];
  const vid = media.find((x) => x.loai === 'video' && /^https:\/\//.test(x.link));
  const imgs = [];
  for (const x of media.filter((y) => y.loai === 'image' && /^https:\/\//.test(y.link)).slice(0, 10)) imgs.push(await jpeg(env, x.link).catch(() => x.link));
  if (!vid && !imgs.length) throw new Error('Instagram cần ít nhất 1 ảnh hoặc video.');
  const cap = caption(job);
  let c;
  if (vid) c = await run(env, uid, 'INSTAGRAM_POST_IG_USER_MEDIA', { ig_user_id: ig, video_url: vid.link, media_type: 'REELS', caption: cap }, acc);
  else if (imgs.length > 1) c = await run(env, uid, 'INSTAGRAM_CREATE_CAROUSEL_CONTAINER', { ig_user_id: ig, child_image_urls: imgs, caption: cap }, acc);
  else c = await run(env, uid, 'INSTAGRAM_POST_IG_USER_MEDIA', { ig_user_id: ig, image_url: imgs[0], caption: cap }, acc);
  const cid = idOf(c);
  if (!cid) throw new Error('Instagram không trả mã bài (container).');
  const p = await run(env, uid, 'INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH', { ig_user_id: ig, creation_id: cid, max_wait_seconds: vid ? 180 : 60 }, acc);
  const d = (p && p.data) || {};
  let permalink = d.permalink || (d.data && d.data.permalink) || '';
  const mid = idOf(p);
  // LINK BÀI THẬT (30/11): PUBLISH thường chỉ trả id → hỏi lại permalink, để phiếu không chỉ ghi instagram.com
  if (!permalink && mid) {
    const g = await run(env, uid, 'INSTAGRAM_GET_IG_MEDIA', { ig_media_id: mid, fields: 'id,permalink' }, acc).catch(() => null);
    const gd = (g && g.data) || {};
    permalink = gd.permalink || (gd.data && gd.data.permalink) || '';
  }
  return { link: permalink || 'https://www.instagram.com/', raw_id: mid };
}

// YOUTUBE BẰNG CODE (12/12, Giang: đăng như Instagram, không tốn lượt AI). Công cụ/tham số kiểm ở docs.composio.dev/toolkits/youtube:
// YOUTUBE_UPLOAD_VIDEO {title, description, tags, categoryId, privacyStatus, videoFilePath} — videoFilePath truyền link công khai /api/media.
// LƯU Ý quota: dùng app Google chung của Composio thì quota YouTube chia sẻ mọi khách (docs FAQ) — muốn nhiều khách cần app Google riêng (auth config riêng) + tăng quota.
// CHƯA thử thật với kênh YouTube thật (file truyền bằng URL qua tools.execute trong Worker) — lỗi sẽ hiện ở ghi_chu của phiếu qua markPosted.
export async function publishYouTube(env, uid, job, { run = runTool } = {}) {
  const media = (job.ket_qua && job.ket_qua.media) || [];
  const vid = media.find((x) => x.loai === 'video' && /^https:\/\//.test(x.link));
  if (!vid) throw new Error('YouTube cần 1 video (bài này không có video — thêm video rồi đăng lại ở Lịch đăng).');
  const text = String((job.ket_qua && job.ket_qua.noi_dung) || '').split(/\n\s*BÌNH LUẬN ĐẦU TIÊN[:：]/i)[0].trim();
  const title = clip(job.tieu_de || text.split('\n')[0] || 'Video', 100);
  const description = clip(text || title, 5000);
  const tags = [...new Set([...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]).filter((t) => t.length >= 2))].slice(0, 15);
  const acc = job.dich && job.dich.acc;
  const res = await run(env, uid, 'YOUTUBE_UPLOAD_VIDEO', { title, description, tags: tags.length ? tags : ['video'], categoryId: '22', privacyStatus: 'public', videoFilePath: vid.link }, acc);
  const d = (res && res.data) || {};
  const vidId = String(d.id || d.videoId || d.video_id || (d.data && (d.data.id || d.data.videoId)) || (d.response_data && (d.response_data.id || d.response_data.videoId)) || '');
  if (!vidId) throw new Error('YouTube không trả mã video sau khi tải lên (kiểm tra kênh đã nối quyền tải video ở Kênh).');
  return { link: 'https://www.youtube.com/watch?v=' + vidId, raw_id: vidId };
}

// TIKTOK BẰNG CODE QUA UPLOAD-POST (12/12, Giang: như YouTube, không tốn lượt AI). Công cụ/tham số kiểm ở docs.composio.dev/toolkits/upload_post:
// UPLOAD_POST_LIST_PROFILES (lấy profile_username) → UPLOAD_POST_PUBLISH_POST {platforms:['tiktok'], content_type video|photos, video|photos, title, description, profile_username, idempotency_key=job.id}
// → UPLOAD_POST_GET_UPLOAD_STATUS {request_id} hỏi tới khi có link tiktok.com thật. idempotency_key chống đăng trùng khi bấm đăng lại.
// Điều kiện thật: khách tự có khoá Upload-Post + hồ sơ trên Upload-Post đã nối TikTok (đăng TikTok cần gói trả tiền của Upload-Post).
// CHƯA thử thật với tài khoản Upload-Post/TikTok thật — cấu trúc trả về của Upload-Post đọc phòng thủ (object hoặc chuỗi JSON), lỗi hiện ở ghi_chu của phiếu.
const asObj = (v) => { if (typeof v === 'string') { try { return JSON.parse(v); } catch { return v; } } return v; };
function deepFind(v, pred, depth = 0) {
  if (v == null || depth > 6) return undefined;
  if (pred(v)) return v;
  if (Array.isArray(v)) { for (const x of v) { const r = deepFind(x, pred, depth + 1); if (r !== undefined) return r; } }
  else if (typeof v === 'object') { for (const x of Object.values(v)) { const r = deepFind(x, pred, depth + 1); if (r !== undefined) return r; } }
  return undefined;
}
const pickKey = (obj, keys) => { const r = deepFind(obj, (x) => x && typeof x === 'object' && !Array.isArray(x) && keys.some((k) => x[k] != null && String(x[k]).trim())); return r ? String(keys.map((k) => r[k]).find((v) => v != null && String(v).trim())).trim() : ''; };
const findLink = (obj, re) => { const s = JSON.stringify(obj ?? ''); const m = String(s).match(re); return m ? m[0].replace(/\\u002F/g, '/') : ''; };
export async function publishTikTok(env, uid, job, { run = runTool, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), polls = 5, waitMs = 3000 } = {}) {
  const media = (job.ket_qua && job.ket_qua.media) || [];
  const vid = media.find((x) => x.loai === 'video' && /^https:\/\//.test(x.link));
  const imgs = media.filter((x) => x.loai === 'image' && /^https:\/\//.test(x.link)).map((x) => x.link).slice(0, 10);
  if (!vid && !imgs.length) throw new Error('TikTok cần 1 video hoặc ảnh (bài này không có — thêm vào rồi đăng lại ở Lịch đăng).');
  const acc = job.dich && job.dich.acc;
  const lp = await run(env, uid, 'UPLOAD_POST_LIST_PROFILES', {}, acc);
  const profile = pickKey(asObj(lp && lp.data) ?? lp, ['profile_username', 'username']);
  if (!profile) throw new Error('Chưa có hồ sơ Upload-Post nào để đăng TikTok. Vào upload-post.com tạo hồ sơ và nối TikTok (đăng TikTok cần gói trả tiền của Upload-Post), rồi bấm Đăng lại ở Lịch đăng.');
  const text = caption(job);
  const args = {
    title: clip(job.tieu_de || text.split('\n')[0] || 'Video TikTok', 100),
    description: text,
    platforms: ['tiktok'],
    profile_username: profile,
    idempotency_key: String(job.id),
    async_upload: true,
    ...(vid ? { content_type: 'video', video: vid.link } : { content_type: 'photos', photos: imgs }),
  };
  const res = await run(env, uid, 'UPLOAD_POST_PUBLISH_POST', args, acc);
  const LINK_RE = /https?:\/\/[^\s"'\\]*(?:tiktok\.com|vt\.tiktok\.com)[^\s"'\\]*/;
  let link = findLink(res, LINK_RE);
  if (link) return { link, raw_id: pickKey(res, ['request_id', 'job_id', 'id']) };
  const rid = pickKey(asObj(res && res.data) ?? res, ['request_id']);
  const jid = pickKey(asObj(res && res.data) ?? res, ['job_id']);
  if (!rid && !jid) throw new Error('Upload-Post không trả mã theo dõi bài đăng (kiểm tra hồ sơ đã nối TikTok chưa).');
  for (let i = 0; i < polls; i++) {
    const st = await run(env, uid, 'UPLOAD_POST_GET_UPLOAD_STATUS', rid ? { request_id: rid } : { job_id: jid }, acc).catch((e) => { throw new Error('Hỏi trạng thái TikTok lỗi: ' + String(e && e.message).slice(0, 120)); });
    const flat = JSON.stringify(st ?? '');
    if (/"status"\s*:\s*"(failed|error|cancelled)"/i.test(flat) || /upload failed/i.test(flat)) throw new Error(('Upload-Post báo đăng TikTok thất bại: ' + flat.replace(/<[^>]*>/g, ' ')).slice(0, 220));
    link = findLink(st, LINK_RE);
    if (link) return { link, raw_id: rid || jid };
    if (i < polls - 1) await sleep(waitMs);
  }
  throw new Error('Upload-Post đang xử lý video (chưa xong). Bấm Đăng lại ở Lịch đăng sau ít phút — hệ thống chống đăng trùng nên không bị lên 2 bài.');
}

// Phiếu cũ/không có đích cụ thể (vd. bài 30 ngày Claude nộp với kênh "Instagram · Bảng tin 4:5", hay "Facebook") tới giờ → gán đích + xếp lại lệch 2 phút;
// phiếu đã xếp Trợ lý mà quá 40 phút vẫn chưa đăng (AI lỗi, hết lượt, kênh lỗi) → thử lại (tối đa 2 lần). Trả số phiếu đã chỉnh.
const STUCK_MS = 40 * MIN;
export async function prepareDue(env, uid, { nowMs = Date.now(), targets } = {}) {
  const jobs = await listJobs(env, uid);
  const late = jobs.filter((j) => j.trang_thai === 'da_duyet' && j.gio_dang && Date.parse(j.gio_dang) <= nowMs && (
    (!j.xep_dang && !j.dich) || (j.xep_dang && nowMs - Date.parse(j.xep_dang) > STUCK_MS && (j.thu_lai || 0) < 2)));
  if (!late.length) return 0;
  const T = targets || (await socialTargets(env, uid).catch(() => []));
  late.sort((a, b) => Date.parse(a.gio_dang) - Date.parse(b.gio_dang));
  let k = 0;
  const soon = [];
  const at = new Date(nowMs).toISOString();
  for (const j of late) {
    if (j.xep_dang) { delete j.xep_dang; j.thu_lai = (j.thu_lai || 0) + 1; j.lich_su = [...(j.lich_su || []), { luc: at, viec: 'Chưa đăng được, Social AI thử lại' }].slice(-20); }
    const list = j.dich ? [j.dich] : expandTargets((j.ket_qua && j.ket_qua.kenh) || [], T);
    const fresh = list.length ? list : [null];
    const idx = jobs.indexOf(j);
    const clones = fresh.map((t, n) => {
      const c = n === 0 ? j : { ...JSON.parse(JSON.stringify(j)), id: newId(), nhom: j.nhom || j.id };
      if (t && !c.dich) { c.dich = t; c.ket_qua = { ...(c.ket_qua || {}), kenh: [label(t)] }; }
      const g = nowMs + (k++) * GAP_MS;
      c.gio_dang = new Date(g).toISOString();
      soon.push(g);
      return c;
    });
    jobs.splice(idx, 1, ...clones);
  }
  await saveJobs(env, uid, jobs);
  if (soon.length > 1) await addSoon(env, uid, soon.slice(1));
  return late.length;
}

// Đăng các phiếu đã tới giờ của 1 khách: Facebook, Instagram, YouTube, TikTok (qua Upload-Post) bằng code; còn lại trả về cho Trợ lý (rest).
export async function runDueForUser(env, uid, { nowMs = Date.now(), run = runTool, take, prepare = true } = {}) {
  if (prepare) await prepareDue(env, uid, { nowMs }).catch((e) => console.error('prepare due failed', uid, e && e.message));
  const { due } = await (take || takeDuePosts)(env, uid, nowMs);
  const done = [], rest = [], fail = [];
  for (const j of due) {
    const fb = j.dich && j.dich.nen === 'facebook' && j.dich.page_id;
    const ig = (j.dich && j.dich.nen === 'instagram') || (!j.dich && ((j.ket_qua && j.ket_qua.kenh) || []).length && ((j.ket_qua && j.ket_qua.kenh) || []).every((k) => slugOf(k) === 'instagram'));
    const yt = (j.dich && j.dich.nen === 'youtube') || (!j.dich && !fb && !ig && ((j.ket_qua && j.ket_qua.kenh) || []).length && ((j.ket_qua && j.ket_qua.kenh) || []).every((k) => slugOf(k) === 'youtube'));
    const tt = (j.dich && j.dich.nen === 'upload_post') || (!j.dich && !fb && !ig && !yt && ((j.ket_qua && j.ket_qua.kenh) || []).length && ((j.ket_qua && j.ket_qua.kenh) || []).every((k) => slugOf(k) === 'upload_post'));
    if (!fb && !ig && !yt && !tt) { rest.push(j); continue; }
    if (!(await claimPost(env, j.id))) continue; // máy khác đã nhận
    const ten = (j.dich && j.dich.ten) || (yt ? 'YouTube' : tt ? 'TikTok' : 'Instagram');
    try {
      const out = fb ? await publishFacebook(env, uid, j, { run }) : ig ? await publishInstagram(env, uid, j, { run }) : yt ? await publishYouTube(env, uid, j, { run }) : await publishTikTok(env, uid, j, { run });
      done.push({ id: j.id, link: out.link, ten });
    } catch (e) {
      fail.push({ id: j.id, loi: clip(e && e.message, 200), ten });
      await releasePost(env, j.id); // khách bấm đăng lại được
    }
  }
  if (done.length || fail.length) await markPosted(env, uid, done, fail);
  return { done, fail, rest };
}

// Ghi kết quả đăng vào phiếu: thành công → da_dang + link; lỗi → về da_duyet không giờ (khách thấy lỗi, bấm đăng lại).
export async function markPosted(env, uid, done, fail) {
  const jobs = await listJobs(env, uid);
  const at = new Date().toISOString();
  for (const d of done) {
    const j = jobs.find((x) => x.id === d.id); if (!j) continue;
    j.trang_thai = 'da_dang'; j.cap_nhat = at; j.nguoi_lam = 'Social AI';
    j.ket_qua = { ...(j.ket_qua || {}), lien_ket: [...new Set([...((j.ket_qua && j.ket_qua.lien_ket) || []), ...(d.link ? [d.link] : [])])].slice(0, 15) };
    j.lich_su = [...(j.lich_su || []), { luc: at, viec: 'Social AI đã đăng lên ' + d.ten }].slice(-20);
  }
  for (const f of fail) {
    const j = jobs.find((x) => x.id === f.id); if (!j) continue;
    j.trang_thai = 'cho_duyet'; delete j.gio_dang; delete j.xep_dang; j.cap_nhat = at;
    j.ket_qua = { ...(j.ket_qua || {}), ghi_chu: ('Chưa đăng được lên ' + f.ten + ': ' + f.loi).slice(0, 2000) };
    j.lich_su = [...(j.lich_su || []), { luc: at, viec: 'Đăng lỗi (' + f.ten + '): ' + f.loi }].slice(-20);
  }
  await saveJobs(env, uid, jobs);
}

// Duyệt từ chat (link MCP của Social AI, bảng Social AI): mỗi bài → từng đích (dich = mã đích khách chọn, bỏ trống = theo kênh ghi trong bài),
// lệch 2 phút/đích. dang_ngay: Fanpage do Social AI đăng NGAY bằng code; kênh khác AI của khách tự đăng trong chat (không đặt giờ để Trợ lý khỏi đăng trùng).
// Kênh Social AI tự đăng bằng code (không cần AI): Facebook (từng Fanpage), Instagram (từng tài khoản), YouTube (video), TikTok qua Upload-Post (đích nen='upload_post').
export const CODE_POST = ['facebook', 'instagram', 'youtube', 'upload_post'];
export async function socialApprove(env, uid, args = {}, who = 'Khách', { nowMs = Date.now(), postNow, targets: given } = {}) {
  const { goldenTimes } = await import('./publish.js');
  const { parseGioDang } = await import('./jobs.js');
  const ids = Array.isArray(args.ids) ? [...new Set(args.ids.map(String))].slice(0, 30) : [];
  if (!ids.length) return { error: 'Thiếu ids (mã các bài khách đồng ý đăng).' };
  const cach = ['dang_ngay', 'gio_vang', 'hen_gio'].includes(args.cach) ? args.cach : 'gio_vang';
  const base = cach === 'dang_ngay' ? nowMs : cach === 'gio_vang' ? Date.parse(goldenTimes(1, nowMs)[0]) : Date.parse(parseGioDang(args.gio, nowMs));
  if (!Number.isFinite(base)) return { error: 'Giờ hẹn chưa đúng (dạng "19:00" hoặc "2026-11-24T19:00").' };
  const targets = given || (await socialTargets(env, uid).catch(() => []));
  const jobs = await listJobs(env, uid);
  const noTime = cach === 'dang_ngay' ? (t) => !CODE_POST.includes(t.nen) : null;
  let k = 0;
  const lich = [];
  for (const id of ids) {
    const j = jobs.find((x) => x.id === id);
    if (!j) continue;
    const r = await schedulePerTarget(env, uid, [id], expandTargets((j.ket_qua && j.ket_qua.kenh) || [], targets, args.dich), base, who, nowMs, { noTime, startK: k });
    if (r.error) continue;
    k = r.next; lich.push(...r.lich);
  }
  if (!lich.length) return { error: 'Không có bài nào đang chờ duyệt trong danh sách này.' };
  let posted = null;
  if (cach === 'dang_ngay') posted = await (postNow || ((e, u) => import('./ops.js').then((m) => m.runDuePosts(e, { only: [u] }))))(env, uid).catch((e) => { console.error('social approve post failed', e && e.message); return null; });
  const after = cach === 'dang_ngay' ? await listJobs(env, uid) : [];
  const vn = (iso) => { if (!iso) return 'bạn đăng ngay trong chat'; const d = new Date(Date.parse(iso) + 7 * 3600e3); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
  const rows = lich.map((l) => { const a = after.find((x) => x.id === l.id); return { id: l.id, tieu_de: l.tieu_de, ten: l.ten, gio_vn: vn(l.gio_dang), da_dang: !!(a && a.trang_thai === 'da_dang'), link: (a && a.trang_thai === 'da_dang' && ((a.ket_qua && a.ket_qua.lien_ket) || []).slice(-1)[0]) || '', loi: (a && a.trang_thai === 'cho_duyet' && a.ket_qua && a.ket_qua.ghi_chu) || '', ban_tu_dang: !l.gio_dang }; });
  const self = rows.filter((x) => x.ban_tu_dang);
  return { data: {
    da_duyet: ids.length, cach, lich: rows, da_dang: rows.filter((x) => x.da_dang).length, ...(posted ? { social_ai_da_dang: posted.posted || 0 } : {}),
    viec_tiep: (cach === 'dang_ngay' ? 'Social AI ĐÃ TỰ ĐĂNG lên Fanpage, Instagram, YouTube và TikTok (link ở lich, các đích sau cách nhau 2 phút, Social AI tự đăng tiếp đúng giờ). KHÔNG đăng lại các kênh này bằng công cụ khác. '
      : 'Social AI tự đăng đúng giờ ở lich (mỗi trang/kênh lệch 2 phút), khách không cần mở máy. KHÔNG tự đăng. ')
      + (self.length ? `Các kênh "${[...new Set(self.map((x) => x.ten))].join(', ')}" bạn tự đăng ngay bằng công cụ của app (đọc bài bằng CREWZY_VIEC_CAN_LAM id=<mã>), xong nộp CREWZY_NOP_KET_QUA id=<mã> trang_thai da_dang kèm link. ` : '')
      + 'Báo khách gọn dạng bảng: giờ · trang/kênh · link (nếu đã đăng). Bài nào có loi thì nói lỗi và hỏi khách có muốn thử lại không.',
  } };
}
