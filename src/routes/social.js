// Chế độ Social.
//   GET  /api/social       → một lượt gọi đủ cho mọi tab: người dùng, kênh, bài, việc chăm sóc, khách tiềm năng, gói.
//   POST /api/social/approve {id} → duyệt 1 bài chờ, đăng giờ vàng kế tiếp.
//   POST /api/social/post  {noi_dung, media:[link], kenh:[tên], cach:'nhap'|'dang_ngay'|'gio_vang'|'hen_gio', gio?}
//        Khách tự soạn → tạo phiếu bài đăng. 'nhap' giữ ở Chờ duyệt; các cách còn lại = khách đã duyệt (approvePosts → cron đăng).
import { resolveUid, readSession } from '../lib/common.js';
import { listJobs, createJobs, submitResult, parseGioDang } from '../lib/jobs.js';
import { listLeads, leadStats, LEAD_STATES } from '../lib/leads.js';
import { connectedApps } from '../lib/connected.js';
import { getBrand } from '../lib/brand.js';
import { approvePosts } from '../lib/publish.js';
import { getAccount, publicAccount, billingOn, isAdminEmail, gate } from '../lib/billing.js';
import { socialAllowed, socialPlanList, promoLeft, PROMO } from '../lib/social.js';

const noStore = { 'cache-control': 'no-store' };
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const brief = (j) => {
  const r = j.ket_qua || {};
  return { id: j.id, tieu_de: j.tieu_de, loai: j.loai, trang_thai: j.trang_thai, gio_dang: j.gio_dang || '', xep_dang: !!j.xep_dang, cap_nhat: j.cap_nhat,
    noi_dung: clip(r.noi_dung || j.yeu_cau, 280), kenh: r.kenh || [], media: (r.media || []).slice(0, 4), lien_ket: (r.lien_ket || []).slice(0, 4), ghi_chu: clip(r.ghi_chu, 200) };
};

export default async (req, env) => {
  const url = new URL(req.url);
  let body = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch (e) { return Response.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400 }); } }
  else if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const who = await resolveUid(req, env, req.method === 'GET' ? url.searchParams.get('uid') : body.uid);
  if (who.response) return who.response;
  const session = who.session || (await readSession(req, env));
  const email = (session && session.email) || '';
  if (!socialAllowed(env, email)) return Response.json({ error: 'Chế độ Social chưa mở cho tài khoản này.', khoa: true }, { status: 403, headers: noStore });
  const uid = who.uid;

  // Duyệt 1 bài đang chờ → hẹn giờ vàng kế tiếp.
  if (url.pathname === '/api/social/approve') {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const blocked = await gate(env, uid, { email });
    if (blocked) return Response.json({ error: blocked.error }, { status: blocked.status });
    const job = (await listJobs(env, uid)).find((j) => j.id === String(body.id || ''));
    if (!job || job.loai !== 'bai_dang' || job.trang_thai !== 'cho_duyet') return Response.json({ error: 'Bài này không còn chờ duyệt.' }, { status: 400 });
    if (!((job.ket_qua && job.ket_qua.kenh) || []).length) return Response.json({ error: 'Bài chưa ghi kênh đăng.' }, { status: 400 });
    const ap = await approvePosts(env, uid, { ids: [job.id], cach: 'gio_vang' }, 'Bạn');
    if (ap.error) return Response.json({ error: ap.error }, { status: 400 });
    return Response.json({ ok: true, gio: ap.data.lich[0].gio_vn });
  }

  if (url.pathname === '/api/social/post') {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const text = clip(body.noi_dung, 5000).trim();
    const media = (Array.isArray(body.media) ? body.media : []).map(String).filter((x) => /^https?:\/\/\S{8,1000}$/.test(x)).slice(0, 10);
    const kenh = (Array.isArray(body.kenh) ? body.kenh : []).map((x) => clip(x, 60)).filter(Boolean).slice(0, 12);
    const cach = ['nhap', 'dang_ngay', 'gio_vang', 'hen_gio'].includes(body.cach) ? body.cach : 'nhap';
    if (!text && !media.length) return Response.json({ error: 'Viết nội dung hoặc tải ảnh, video lên.' }, { status: 400 });
    if (cach !== 'nhap' && !kenh.length) return Response.json({ error: 'Chọn ít nhất một kênh để đăng.' }, { status: 400 });
    if (cach === 'hen_gio' && !(Date.parse(parseGioDang(body.gio)) > Date.now())) return Response.json({ error: 'Chọn giờ đăng ở tương lai (trong vòng 60 ngày).' }, { status: 400 });
    if (cach !== 'nhap') {
      const blocked = await gate(env, uid, { email });
      if (blocked) return Response.json({ error: blocked.error }, { status: blocked.status });
    }
    const title = clip(text.split('\n')[0], 80) || 'Bài đăng mới';
    const [job] = await createJobs(env, uid, [{ tieu_de: title, yeu_cau: 'Bài do chủ tự soạn ở chế độ Social.', nguon: 'social' }]);
    const out = await submitResult(env, uid, env.PUBLIC_ORIGIN || url.origin, { id: job.id, tieu_de: title, loai: 'bai_dang', noi_dung: text || title, media, kenh, trang_thai: 'cho_duyet', nguoi_lam: 'Bạn' });
    if (out.error) return Response.json({ error: out.error }, { status: 400 });
    if (cach === 'nhap') return Response.json({ ok: true, id: job.id, cach });
    // "Đăng ngay" = hẹn đúng lúc này để cron 15 phút nhặt (approvePosts 'dang_ngay' không đặt giờ nên cron sẽ bỏ qua).
    const ap = cach === 'dang_ngay'
      ? await approvePosts(env, uid, { ids: [job.id], cach: 'hen_gio', gio: new Date().toISOString() }, 'Bạn')
      : await approvePosts(env, uid, { ids: [job.id], cach, gio: body.gio }, 'Bạn');
    if (ap.error) return Response.json({ error: ap.error }, { status: 400 });
    return Response.json({ ok: true, id: job.id, cach, gio: ap.data.lich[0] && ap.data.lich[0].gio_vn });
  }

  const owner = who.owner || uid;
  const [jobs, leads, apps, brand, acc, left] = await Promise.all([
    listJobs(env, uid), listLeads(env, uid), connectedApps(env, uid).catch(() => null), getBrand(env, uid).catch(() => null),
    env.DB ? getAccount(env, owner).catch(() => null) : null, promoLeft(env, owner).catch(() => 0),
  ]);
  const posts = jobs.filter((j) => j.loai === 'bai_dang').slice(0, 60);
  const care = jobs.filter((j) => j.loai === 'cham_soc').slice(0, 30);
  return Response.json({
    user: { ten: (session && session.name) || '', email, anh: (session && session.picture) || '' },
    thuong_hieu: (brand && brand.name) || '',
    kenh: apps, // null = chưa kiểm tra được (không coi là chưa nối)
    bai: posts.map(brief),
    cham_soc: care.map(brief),
    khach: leads.slice(0, 50).map((l) => ({ id: l.id, ten: l.ten, sdt: l.sdt, nguon: l.nguon, nhu_cau: l.nhu_cau, muc_do: l.muc_do, trang_thai: l.trang_thai, luc: l.luc })),
    trang_thai_khach: LEAD_STATES,
    so: {
      da_dang: jobs.filter((j) => j.loai === 'bai_dang' && j.trang_thai === 'da_dang').length,
      cho_duyet: jobs.filter((j) => j.trang_thai === 'cho_duyet').length,
      tin_can_xu_ly: care.filter((j) => ['cho_duyet', 'cho_lam'].includes(j.trang_thai)).length,
      khach_tiem_nang: leads.filter((l) => !['da_chot', 'huy'].includes(l.trang_thai)).length,
      ...leadStats(leads),
    },
    goi: { ds: socialPlanList(), uu_dai: left > 0 ? { ...PROMO, con: left } : null, tai_khoan: acc ? publicAccount(env, acc) : null, bat: billingOn(env), admin: isAdminEmail(env, email) },
  }, { headers: noStore });
};
