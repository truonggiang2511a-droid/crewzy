// ĐĂNG NGAY THẬT SỰ NGAY (29/11 tối, Giang: "khách bảo đăng ngay thì Social đăng ngay, không chờ 15 phút; nhiều Fanpage thì cách nhau mỗi 2 phút").
// 1) Tách đích đăng: kênh "Facebook Fanpage" → từng Fanpage khách quản lý (đọc qua Composio, cả nhiều tài khoản Facebook), kênh khác giữ nguyên.
// 2) Mỗi đích 1 phiếu (phiếu đầu giữ mã gốc, phiếu sau có nhom = mã gốc), giờ đăng lệch 2 phút/đích. Đếm bài tháng theo nhom (social.js monthPosts).
// 3) Facebook đăng BẰNG CODE (FACEBOOK_CREATE_POST / _PHOTO_POST / _MULTI_PHOTO_POST / _VIDEO_POST, tham số đã kiểm ở docs.composio.dev 29/11):
//    vài giây, không tốn AI. Kênh khác vẫn xếp Trợ lý đăng (ops.runDuePosts → evq).
// 4) Chống đăng trùng: khoá D1 post_claim (id PRIMARY KEY) — KV có thể đọc cũ giữa các máy cron, D1 thì không.
// 5) Bài tới giờ trong 15 phút tới ghi vào chỉ mục nhỏ KV postsoon → cron MỖI PHÚT (wrangler crons "* * * * *") chỉ đọc 1 khoá này.
import { kvGetJson, kvPutJson } from './common.js';
import { listJobs, saveJobs, newId, markPostIndex, takeDuePosts } from './jobs.js';
import { runTool } from './notify.js';
import { ensurePages, inboxKey } from './inbox.js';

const MIN = 60e3;
export const GAP_MS = 2 * MIN;
const SOON_MS = 15 * MIN;
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const NAME_SLUG = [[/facebook|fanpage/i, 'facebook'], [/instagram/i, 'instagram'], [/youtube/i, 'youtube'], [/tiktok/i, 'upload_post'], [/linkedin/i, 'linkedin'], [/pinterest/i, 'pinterest'], [/threads/i, 'threads']];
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
  const NAMES = { instagram: 'Instagram', youtube: 'YouTube', upload_post: 'TikTok', linkedin: 'LinkedIn', pinterest: 'Pinterest', threads: 'Threads' };
  for (const [slug, ten] of Object.entries(NAMES)) if (apps[slug]) out.push({ id: slug, ten, nen: slug });
  return out;
}

// Tên kênh (từ Social / phiếu) → đích cụ thể. chon = mã đích khách chọn trong bảng (bỏ trống = mọi Fanpage).
export function expandTargets(kenh, targets, chon) {
  const pick = Array.isArray(chon) && chon.length ? new Set(chon.map(String)) : null;
  if (pick && targets.length) return targets.filter((t) => pick.has(t.id));
  const out = [];
  for (const name of kenh || []) {
    const slug = slugOf(name);
    const list = targets.filter((t) => t.nen === slug);
    if (list.length) { for (const t of list) if (!out.includes(t)) out.push(t); }
    else out.push({ id: slug || clip(name, 40), ten: clip(name, 60), nen: slug || 'khac' });
  }
  return out;
}
const label = (t) => (t.nen === 'facebook' ? 'Facebook · ' + t.ten : t.ten);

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

// Đăng các phiếu đã tới giờ của 1 khách: Facebook bằng code, còn lại trả về cho Trợ lý (rest).
export async function runDueForUser(env, uid, { nowMs = Date.now(), run = runTool, take } = {}) {
  const { due } = await (take || takeDuePosts)(env, uid, nowMs);
  const done = [], rest = [], fail = [];
  for (const j of due) {
    if (!(j.dich && j.dich.nen === 'facebook' && j.dich.page_id)) { rest.push(j); continue; }
    if (!(await claimPost(env, j.id))) continue; // máy khác đã nhận
    try {
      const out = await publishFacebook(env, uid, j, { run });
      done.push({ id: j.id, link: out.link, ten: j.dich.ten });
    } catch (e) {
      fail.push({ id: j.id, loi: clip(e && e.message, 200), ten: j.dich.ten });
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
  const noTime = cach === 'dang_ngay' ? (t) => t.nen !== 'facebook' : null;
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
    viec_tiep: (cach === 'dang_ngay' ? 'Social AI ĐÃ TỰ ĐĂNG lên Fanpage (link ở lich, các trang sau cách nhau 2 phút, Social AI tự đăng tiếp đúng giờ). KHÔNG đăng lại các Fanpage này bằng công cụ khác. '
      : 'Social AI tự đăng đúng giờ ở lich (mỗi trang/kênh lệch 2 phút), khách không cần mở máy. KHÔNG tự đăng. ')
      + (self.length ? `Các kênh "${[...new Set(self.map((x) => x.ten))].join(', ')}" bạn tự đăng ngay bằng công cụ của app (đọc bài bằng CREWZY_VIEC_CAN_LAM id=<mã>), xong nộp CREWZY_NOP_KET_QUA id=<mã> trang_thai da_dang kèm link. ` : '')
      + 'Báo khách gọn dạng bảng: giờ · trang/kênh · link (nếu đã đăng). Bài nào có loi thì nói lỗi và hỏi khách có muốn thử lại không.',
  } };
}
