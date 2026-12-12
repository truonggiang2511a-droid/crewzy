// Chế độ Social.
//   GET  /api/social       → một lượt gọi đủ cho mọi tab: người dùng, kênh, bài, việc chăm sóc, khách tiềm năng, gói.
//   POST /api/social/approve {id} → duyệt 1 bài chờ, đăng giờ vàng kế tiếp.
//   POST /api/social/post  {noi_dung, media:[link], kenh:[tên], cach:'nhap'|'dang_ngay'|'gio_vang'|'hen_gio', gio?}
//        Khách tự soạn → tạo phiếu bài đăng. 'nhap' giữ ở Chờ duyệt; các cách còn lại = khách đã duyệt (approvePosts → cron đăng).
//   GET  /api/social/skills → {skill, lenh_mau} · POST {action:'luu', ma?, ten, cach_lam, media} | {action:'xoa', ma}  (skill mã S…, src/lib/skills.js)
//   POST /api/social/write {chu_de?, kenh?:[tên], media?:n} → {noi_dung}: Claude Haiku viết bài từ Brain thương hiệu (trừ credit theo token).
//   POST /api/social/learn {web?, fanpage?} → {brand, ghi_chu, nguon}: đọc website + bài gần đây của Fanpage (Facebook đã nối qua Composio) → điền sẵn thương hiệu.
import { resolveUid, readSession } from '../lib/common.js';
import { listJobs, createJobs, submitResult, parseGioDang } from '../lib/jobs.js';
import { listLeads, leadStats, LEAD_STATES } from '../lib/leads.js';
import { connectedApps } from '../lib/connected.js';
import { getBrand } from '../lib/brand.js';
import { goldenTimes } from '../lib/publish.js';
import { socialTargets, expandTargets, schedulePerTarget, facebookPages, releasePost } from '../lib/postNow.js';
import { runDuePosts } from '../lib/ops.js';
import { getAccount, publicAccount, billingOn, isAdminEmail, gate, isActive, trialAvailable, startTrial, socialTrialConfig, socialChannelCount } from '../lib/billing.js';
import { socialAllowed, socialPlanList, promoLeft, PROMO } from '../lib/social.js';
import { listSkills, saveSkill, removeSkill, PROMPTS } from '../lib/skills.js';
import { getBrand as loadBrand, brandText, BRAND_FIELDS } from '../lib/brand.js';
import { aiText, aiReady, socialProvider } from '../lib/llm.js';
import { makeMeter, getFeatures, PLAN_FEATURES } from '../lib/billing.js';
import { readWebsite } from '../lib/webRead.js';
import { scanBrandMedia } from '../lib/brandScan.js';
import { adsReport, setAdStatus } from '../lib/socialAds.js';
import { listAccounts, removeAccount, setPage, offPages } from '../lib/socialAccounts.js';
import { runTool } from '../lib/notify.js';
import { listOf, refreshPagesIfChanged } from '../lib/inbox.js';
import { getBot, setBot } from '../lib/socialBot.js';
import { vbeeStatus, vbeeConnect, vbeeDisconnect, vbeeList, vbeePick } from '../lib/vbee.js';
import { askHelp, helpAllowed } from '../lib/socialHelp.js';
import { listDrive, importDrive } from '../lib/drive.js';
import { tgStatus, linkStart, setTgFlags, unlinkTg } from '../lib/tgBot.js';

const noStore = { 'cache-control': 'no-store' };
const vnTime = (iso) => { const d = new Date(Date.parse(iso) + 7 * 3600e3); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
const WRITE_MODEL = 'claude-haiku-5-5';
// Bài đã duyệt/đăng trong tháng (giờ Việt Nam) — đếm cho trần bài theo gói (nháp không tính).
function monthPosts(jobs, now = Date.now()) {
  const m = new Date(now + 7 * 3600e3).toISOString().slice(0, 7);
  // 1 bài đăng lên nhiều Fanpage (phiếu tách theo đích, cùng nhom) vẫn tính 1 bài.
  return new Set(jobs.filter((j) => j.loai === 'bai_dang' && ['da_duyet', 'dang_lam', 'da_dang', 'xong'].includes(j.trang_thai) && new Date(Date.parse(j.tao_luc || j.cap_nhat || 0) + 7 * 3600e3).toISOString().slice(0, 7) === m).map((j) => j.nhom || j.id)).size;
}
// Ba bước gợi ý khi vào Social: thương hiệu (chỉ cần tên, 29/11 chiều) → kênh mạng xã hội → thanh toán. Mọi bước bấm X bỏ qua được, vào app thì nhắc lại ở Trang chủ.
const SOCIAL_CH = ['facebook', 'instagram', 'youtube', 'linkedin', 'pinterest', 'upload_post', 'tiktok', 'threads'];
function onboardOf(brand, apps, acc, admin) {
  const b = brand || {};
  return { thuong_hieu: !!String(b.name || '').trim(), kenh: apps === null ? true : SOCIAL_CH.some((k) => apps && apps[k]), da_tra: !!admin || !!(acc && acc.con_han) };
}
const LEARN_FIELDS = ['name', 'industry', 'products', 'customers', 'voice', 'dos', 'donts', 'offers', 'faq', 'hashtags'];

// Học thương hiệu: website (đọc trang công khai) + Fanpage (Facebook không cho đọc trang khi chưa đăng nhập → đọc qua Facebook khách đã nối ở Composio).
async function learnBrand(env, uid, email, body, origin) {
  let hinh = null, pageData = null;
  const web = clip(body.web, 300).trim(), fan = clip(body.fanpage, 300).trim();
  if (!web && !fan) return Response.json({ error: 'Dán link website hoặc Fanpage.' }, { status: 400 });
  const texts = [], nguon = [], notes = [];
  if (web) {
    const page = await readWebsite(/^https?:\/\//i.test(web) ? web : 'https://' + web, { fallback: true, env }).catch((e) => ({ error: String(e && e.message || e) }));
    if (page.error) notes.push('Website: ' + page.error);
    else {
      const d = page.data; pageData = d; texts.push('WEBSITE ' + d.url + '\n' + [d.tieu_de, d.mo_ta, ...(d.muc || []), d.chu].filter(Boolean).join('\n').slice(0, 7000)); nguon.push('website');
      // Quét luôn logo, ảnh, video trên website → Thư viện + Mẫu tham khảo (L/T/V). Lỗi thì bỏ qua, vẫn học chữ.
      hinh = await scanBrandMedia(env, uid, origin, d).catch((e) => { console.error('brand scan failed', e && e.message); return null; });
    }
  }
  if (fan) {
    try {
      const pages = listOf((await runTool(env, uid, 'FACEBOOK_LIST_MANAGED_PAGES', { fields: 'id,name,link,about,category', limit: 100 })).data);
      const slug = fan.replace(/^https?:\/\/(www\.|m\.)?facebook\.com\//i, '').replace(/[/?#].*$/, '').toLowerCase();
      const pg = pages.find((p) => slug && (String(p.id) === slug || String(p.link || '').toLowerCase().includes(slug) || String(p.name || '').toLowerCase().replace(/\s+/g, '') === slug.replace(/[-.]/g, ''))) || pages[0];
      if (!pg) notes.push('Fanpage: tài khoản Facebook đã nối chưa quản lý trang nào.');
      else {
        const posts = listOf((await runTool(env, uid, 'FACEBOOK_GET_PAGE_POSTS', { page_id: String(pg.id), limit: 15, fields: 'id,message,created_time' })).data);
        texts.push(`FANPAGE ${pg.name} (${pg.category || ''}) ${pg.about || ''}\nBÀI GẦN ĐÂY:\n` + posts.map((p) => clip(p.message, 700)).filter(Boolean).join('\n---\n').slice(0, 7000));
        nguon.push('fanpage ' + pg.name);
      }
    } catch (e) {
      notes.push('Fanpage: kết nối Facebook ở tab Kênh để AI đọc được bài trên Fanpage.');
    }
  }
  if (!texts.length) return Response.json({ error: notes.join(' ') || 'Chưa đọc được nguồn nào.' }, { status: 400 });
  if (!aiReady(env)) return Response.json({ error: 'Máy chủ chưa bật AI nên chưa học được chữ, bạn tự nhập các ô bên dưới nhé.', hinh }, { status: 503 });
  const blocked = await gate(env, uid, { email, needCredits: 3 });
  if (blocked) return Response.json({ error: blocked.error }, { status: blocked.status });
  try {
    const res = await aiText(env, { model: WRITE_MODEL, max_tokens: 1500, provider: socialProvider(env), schema: LEARN_SCHEMA,
      system: 'Bạn điền hồ sơ thương hiệu cho doanh nghiệp Việt Nam từ website và các bài Fanpage của họ. Chỉ dùng thông tin có trong nội dung, không bịa giá, số liệu, lời khách. Giọng văn (voice), nên nói (dos), không nên nói (donts) suy ra từ cách họ viết bài: xưng hô, độ dài, emoji, cách mở và kết bài. Mục không có thông tin để chuỗi rỗng. Viết bằng tiếng Việt. Trả về DUY NHẤT một object JSON, không giải thích.',
      messages: [{ role: 'user', content: `Các mục (khoá: ý nghĩa): ${LEARN_FIELDS.map((k) => k + ': ' + BRAND_FIELDS[k]).join('; ')}.\n\n${texts.join('\n\n')}` }],
    });
    const meter = res.usage ? await makeMeter(env, uid, { email }).catch(() => null) : null;
    if (meter) await meter.tokens(res.usage, 'social_hoc_thuong_hieu', WRITE_MODEL).catch(() => {});
    const raw = res.text || '';
    let j = {};
    try { j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); } catch (e) { j = guessBrand(pageData); notes.push('AI chưa tóm được hết, đã điền phần đọc được từ trang.'); }
    const brand = {};
    for (const k of LEARN_FIELDS) if (typeof j[k] === 'string' && j[k].trim()) brand[k] = j[k].trim().slice(0, 2000);
    const hinhNote = hinh && hinh.so_luu ? `Đã lấy ${hinh.logo ? 'logo, ' : ''}${hinh.anh.length} ảnh${hinh.video.length || hinh.nhung.length ? ', ' + (hinh.video.length + hinh.nhung.length) + ' video' : ''} vào Thư viện và Mẫu tham khảo.` : '';
    return Response.json({ brand, nguon, hinh, ghi_chu: ['AI đã điền sẵn từ ' + nguon.join(' và ') + '.', hinhNote, 'Kiểm tra, sửa cho đúng rồi bấm Lưu.', ...notes].filter(Boolean).join(' ') });
  } catch (e) {
    console.error('social learn failed', e && e.message);
    // AI lỗi vẫn trả phần đọc được (tên, mô tả, mục) + logo/ảnh đã quét, khách không phải bắt đầu lại.
    if (pageData) return Response.json({ brand: guessBrand(pageData), nguon, hinh, ghi_chu: 'AI đang bận nên Social AI điền phần đọc được từ website (tên, mô tả, sản phẩm). Kiểm tra, bổ sung rồi bấm Lưu.' });
    return Response.json({ error: 'AI đang bận, thử lại sau ít giây.', hinh }, { status: 502 });
  }
}
// JSON Mode cho Workers AI: các mục hồ sơ là chuỗi.
const LEARN_SCHEMA = { type: 'object', properties: Object.fromEntries(LEARN_FIELDS.map((k) => [k, { type: 'string' }])), required: ['name'] };
// Không có AI vẫn điền được: tên (tiêu đề trước dấu | – -), lĩnh vực/sản phẩm từ mô tả + các mục.
function guessBrand(d) {
  if (!d) return {};
  const name = String(d.tieu_de || '').split(/\s[|–—-]\s/)[0].trim();
  const products = [d.mo_ta, (d.muc || []).slice(0, 8).join(' · ')].filter(Boolean).join('\n');
  return { ...(name ? { name } : {}), ...(products ? { products: products.slice(0, 2000) } : {}) };
}
const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
// Tính năng theo gói cho giao diện (khoá nút, hiện số đã dùng). undefined (gói Crewzy, admin) = mở.
// so_kenh: 0 = không giới hạn; da_noi: kênh đã nối (không tính Facebook) · fanpage: Fanpage theo gói (tính riêng) · tai_khoan: tối đa mỗi nền tảng.
const featView = (f, used, apps) => ({ ai_viet: !f || f.ai_viet !== false, mcp: !f || f.mcp_social !== false, quang_cao: !f || f.quang_cao !== false,
  so_kenh: (f && f.so_kenh) || 0, da_noi: socialChannelCount(apps), fanpage: (f && f.fanpage) || 0, tai_khoan: Math.min(10, (f && f.tai_khoan) || 10),
  bai_thang: (f && f.bai_thang) || 0, da_dang_thang: used, thuong_hieu: (f && f.doanh_nghiep) || 1 });
const brief = (j) => {
  const r = j.ket_qua || {};
  return { id: j.id, tieu_de: j.tieu_de, loai: j.loai, trang_thai: j.trang_thai, gio_dang: j.gio_dang || '', xep_dang: !!j.xep_dang, cap_nhat: j.cap_nhat,
    noi_dung: clip(r.noi_dung || j.yeu_cau, 280), kenh: r.kenh || [], media: (r.media || []).slice(0, 4), lien_ket: (r.lien_ket || []).slice(0, 4), ghi_chu: clip(r.ghi_chu, 200) };
};

export default async (req, env, ctx) => {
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
    // "Đăng ngay" cho bài đã duyệt mà quá giờ/chưa có giờ (kể cả bài đã xếp Trợ lý nhưng không lên): đăng lại ngay, Facebook/Instagram bằng code.
    if (body.ngay && job && job.loai === 'bai_dang' && ['da_duyet', 'cho_duyet'].includes(job.trang_thai)) {
      if (!((job.ket_qua && job.ket_qua.kenh) || []).length && !job.dich) return Response.json({ error: 'Bài chưa ghi kênh đăng.' }, { status: 400 });
      const targets = job.dich ? [job.dich] : expandTargets(job.ket_qua.kenh, await socialTargets(env, uid).catch(() => []));
      if (job.xep_dang) await releasePost(env, job.id);
      const ap = await schedulePerTarget(env, uid, [job.id], targets, Date.now(), 'Bạn');
      if (ap.error) return Response.json({ error: ap.error }, { status: 400 });
      await runDuePosts(env, { only: [uid] }).catch((e) => console.error('post now failed', e && e.message));
      const now2 = await listJobs(env, uid);
      return Response.json({ ok: true, lich: ap.lich.map((l) => { const j = now2.find((x) => x.id === l.id); return { ten: l.ten, gio: vnTime(l.gio_dang), da_dang: !!(j && j.trang_thai === 'da_dang'), loi: (j && j.trang_thai === 'cho_duyet' && j.ket_qua && j.ket_qua.ghi_chu) || '' }; }) });
    }
    if (!job || job.loai !== 'bai_dang' || job.trang_thai !== 'cho_duyet') return Response.json({ error: 'Bài này không còn chờ duyệt.' }, { status: 400 });
    if (!((job.ket_qua && job.ket_qua.kenh) || []).length) return Response.json({ error: 'Bài chưa ghi kênh đăng.' }, { status: 400 });
    const targets = expandTargets(job.ket_qua.kenh, await socialTargets(env, uid).catch(() => []));
    const ap = await schedulePerTarget(env, uid, [job.id], targets, Date.parse(goldenTimes(1)[0]), 'Bạn');
    if (ap.error) return Response.json({ error: ap.error }, { status: 400 });
    return Response.json({ ok: true, gio: vnTime(ap.lich[0].gio_dang), lich: ap.lich.map((l) => ({ ten: l.ten, gio: vnTime(l.gio_dang) })) });
  }

  if (url.pathname === '/api/social/post') {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const text = clip(body.noi_dung, 5000).trim();
    const media = (Array.isArray(body.media) ? body.media : []).map(String).filter((x) => /^https?:\/\/\S{8,1000}$/.test(x)).slice(0, 10);
    const kenh = (Array.isArray(body.kenh) ? body.kenh : []).map((x) => clip(x, 60)).filter(Boolean).slice(0, 12);
    if (body.dich !== undefined && !Array.isArray(body.dich)) body.dich = [];
    const cach = ['nhap', 'dang_ngay', 'gio_vang', 'hen_gio'].includes(body.cach) ? body.cach : 'nhap';
    if (!text && !media.length) return Response.json({ error: 'Viết nội dung hoặc tải ảnh, video lên.' }, { status: 400 });
    if (cach !== 'nhap' && !kenh.length) return Response.json({ error: 'Chọn ít nhất một kênh để đăng.' }, { status: 400 });
    if (cach === 'hen_gio' && !(Date.parse(parseGioDang(body.gio)) > Date.now())) return Response.json({ error: 'Chọn giờ đăng ở tương lai (trong vòng 60 ngày).' }, { status: 400 });
    if (cach !== 'nhap') {
      const blocked = await gate(env, uid, { email });
      if (blocked) return Response.json({ error: blocked.error }, { status: blocked.status });
      const featP = await getFeatures(env, who.owner || uid, email).catch(() => null);
      if (featP && featP.bai_thang) {
        const used = monthPosts(await listJobs(env, uid));
        if (used >= featP.bai_thang) return Response.json({ error: `Đã đăng ${used}/${featP.bai_thang} bài tháng này theo gói. Nâng gói để đăng thêm.`, nang_goi: true }, { status: 402 });
      }
    }
    const title = clip(text.split('\n')[0], 80) || 'Bài đăng mới';
    const [job] = await createJobs(env, uid, [{ tieu_de: title, yeu_cau: 'Bài do chủ tự soạn ở chế độ Social.', nguon: 'social' }]);
    const out = await submitResult(env, uid, env.PUBLIC_ORIGIN || url.origin, { id: job.id, tieu_de: title, loai: 'bai_dang', noi_dung: text || title, media, kenh, trang_thai: 'cho_duyet', nguoi_lam: 'Bạn' });
    if (out.error) return Response.json({ error: out.error }, { status: 400 });
    if (cach === 'nhap') return Response.json({ ok: true, id: job.id, cach });
    // 29/11 tối: tách theo từng Fanpage/kênh, lệch 2 phút/đích. "Đăng ngay" → đích đầu đăng NGAY trong lượt này (Facebook bằng code),
    // đích sau cron mỗi phút đăng đúng giờ lệch (postNow). Giờ vàng / hẹn giờ: đích đầu đúng giờ đó, các đích sau +2, +4 phút…
    const targets = expandTargets(kenh, await socialTargets(env, uid).catch(() => []), body.dich);
    const base = cach === 'dang_ngay' ? Date.now() : cach === 'gio_vang' ? Date.parse(goldenTimes(1)[0]) : Date.parse(parseGioDang(body.gio));
    const ap = await schedulePerTarget(env, uid, [job.id], targets, base, 'Bạn');
    if (ap.error) return Response.json({ error: ap.error }, { status: 400 });
    let ngay = null;
    if (cach === 'dang_ngay') {
      // Kênh đăng bằng code (Facebook, Instagram, YouTube) đăng ngay trong lượt này; kênh khác do Trợ lý đăng ở lượt cron kế tiếp (≤15 phút).
      ngay = await runDuePosts(env, { only: [uid] }).catch((e) => { console.error('post now failed', e && e.message); return null; });
    }
    const jobsNow = cach === 'dang_ngay' ? await listJobs(env, uid) : [];
    const lich = ap.lich.map((l) => { const j = jobsNow.find((x) => x.id === l.id); return { ten: l.ten, gio: vnTime(l.gio_dang), da_dang: !!(j && j.trang_thai === 'da_dang'), link: (j && j.trang_thai === 'da_dang' && ((j.ket_qua && j.ket_qua.lien_ket) || [])[0]) || '', loi: (j && j.trang_thai === 'cho_duyet' && j.ket_qua && j.ket_qua.ghi_chu) || '' }; });
    return Response.json({ ok: true, id: job.id, cach, gio: lich[0] && lich[0].gio, lich, da_dang: lich.filter((l) => l.da_dang).length, cho_tro_ly: (ngay && ngay.queued) || 0 });
  }

  if (url.pathname === '/api/social/skills') {
    if (req.method === 'GET') return Response.json({ skill: await listSkills(env, uid), lenh_mau: PROMPTS }, { headers: noStore });
    if (body.action === 'xoa') { const r = await removeSkill(env, uid, body.ma); return Response.json(r, { status: r.error ? 400 : 200 }); }
    const r = await saveSkill(env, uid, body);
    return Response.json(r, { status: r.error ? 400 : 200 });
  }

  if (url.pathname === '/api/social/write') {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    if (!aiReady(env)) return Response.json({ error: 'Máy chủ chưa bật AI nên chưa viết được.' }, { status: 503 });
    const blocked = await gate(env, uid, { email, needCredits: 2 });
    if (blocked) return Response.json({ error: blocked.error }, { status: blocked.status });
    const featW = await getFeatures(env, who.owner || uid, email).catch(() => null);
    if (featW && featW.ai_viet === false) return Response.json({ error: 'Gói Starter có chatbot trả lời bình luận, chưa có AI viết bài. Nâng lên gói Pro để AI viết bài cho bạn.', nang_goi: true }, { status: 402 });
    const brand = await loadBrand(env, uid).catch(() => null);
    const bt = brandText(brand);
    const kenh = (Array.isArray(body.kenh) ? body.kenh : []).map((x) => clip(x, 40)).filter(Boolean).slice(0, 8);
    const media = Math.max(0, Math.min(10, Number(body.media) || 0));
    try {
      const res = await aiText(env, { model: WRITE_MODEL, max_tokens: 900, provider: socialProvider(env),
        system: 'Bạn là người viết bài mạng xã hội cho doanh nghiệp Việt Nam. Viết đúng giọng văn thương hiệu, chỉ dùng thông tin thật trong hồ sơ thương hiệu và yêu cầu của chủ, KHÔNG bịa giá, số liệu, lời khách, khuyến mãi. Câu đầu nói thẳng lợi ích hoặc nỗi lo của khách. Mỗi bài một ý, đoạn ngắn dễ đọc trên điện thoại, emoji vừa phải. Cuối bài mời nhắn tin hoặc bình luận cụ thể, rồi 3–6 hashtag. Không đưa số điện thoại của khách hàng. Chỉ trả về nội dung bài, không giải thích.',
        messages: [{ role: 'user', content: `HỒ SƠ THƯƠNG HIỆU:\n${bt || '(chưa điền, viết chung chung theo chủ đề và nhắc chủ bổ sung thương hiệu)'}\n\nCHỦ ĐỀ/GHI CHÚ CỦA CHỦ: ${clip(body.chu_de, 600) || '(tự chọn góc hấp dẫn nhất từ sản phẩm, ưu đãi trong hồ sơ)'}\nKÊNH ĐĂNG: ${kenh.join(', ') || 'Facebook, Instagram'}\n${media ? `Bài kèm ${media} ảnh/video chủ vừa chụp, viết để hợp với hình ảnh thật.` : ''}\nViết 1 bài 80–180 chữ.` }],
      });
      const meter = res.usage ? await makeMeter(env, uid, { email }).catch(() => null) : null;
      if (meter) await meter.tokens(res.usage, 'social_viet_bai', WRITE_MODEL).catch(() => {});
      const text = res.text || '';
      if (!text.trim()) return Response.json({ error: 'AI chưa viết được, thử lại.' }, { status: 502 });
      return Response.json({ noi_dung: text.trim().slice(0, 5000), thieu_thuong_hieu: !bt });
    } catch (e) {
      console.error('social write failed', e && e.message);
      return Response.json({ error: 'AI đang bận, thử lại sau ít giây.' }, { status: 502 });
    }
  }

  // Chatbot tự trả lời (trực Fanpage 15 phút, chạy cả khi khách tắt app) + email báo cáo 22:00. POST {bot?, bao_cao?}.
  if (url.pathname === '/api/social/bot') {
    if (req.method === 'GET') return Response.json(await getBot(env, uid), { headers: noStore });
    if (body.bot || body.bao_cao) {
      const blocked = await gate(env, uid, { email });
      if (blocked) return Response.json({ error: blocked.error }, { status: blocked.status });
    }
    return Response.json(await setBot(env, uid, { bot: body.bot, bao_cao: body.bao_cao }));
  }

  // Tài khoản đã nối của 1 nền tảng: GET ?toolkit=facebook → {items:[{id, so, tao, fanpage}]} · POST {action:'go', toolkit, id} → gỡ tài khoản đó.
  if (url.pathname === '/api/social/accounts') {
    try {
      const tk = req.method === 'POST' ? body.toolkit : url.searchParams.get('toolkit');
      const r = req.method === 'POST' && body.action === 'trang' ? await setPage(env, uid, body.page_id, !!body.bat)
        : req.method === 'POST' && body.action === 'go' ? await removeAccount(env, uid, tk, body.id) : await listAccounts(env, uid, tk);
      return Response.json(r, { status: r.error ? 400 : 200, headers: noStore });
    } catch (e) {
      console.error('social accounts failed', e && e.message);
      return Response.json({ error: 'Chưa đọc được tài khoản, thử lại sau ít giây.' }, { status: 502 });
    }
  }

  // Bot Telegram (30/11): GET → trạng thái · POST {action:'noi'} → {link t.me} · {action:'bat', lead?, bao_cao?} · {action:'ngat'}.
  if (url.pathname === '/api/social/telegram') {
    try {
      const r = req.method !== 'POST' ? await tgStatus(env, uid)
        : body.action === 'noi' ? await linkStart(env, uid, env.PUBLIC_ORIGIN || url.origin)
        : body.action === 'bat' ? await setTgFlags(env, uid, { lead: body.lead, bao_cao: body.bao_cao })
        : body.action === 'ngat' ? await unlinkTg(env, uid) : { error: 'Thao tác không hợp lệ.' };
      return Response.json(r, { status: r.error ? 400 : 200, headers: noStore });
    } catch (e) {
      console.error('social telegram failed', e && e.message);
      return Response.json({ error: 'Chưa kết nối được Telegram, thử lại sau ít giây.' }, { status: 502, headers: noStore });
    }
  }

  // Google Drive (30/11): GET ?tim=&thu_muc=&loai=&trang= → {files, trang_sau} · POST {files:[{id, ten, mime, size}]} → lấy về Thư viện.
  if (url.pathname === '/api/social/drive') {
    const apps = await connectedApps(env, uid).catch(() => null);
    if (apps && !apps.googledrive) return Response.json({ error: 'Chưa nối Google Drive. Vào Kênh → Google Drive → Kết nối.', can_noi: true }, { status: 400, headers: noStore });
    try {
      if (req.method === 'POST') {
        const r = await importDrive(env, uid, env.PUBLIC_ORIGIN || url.origin, body.files || body.ids, { note: clip(body.ghi_chu, 200) });
        return Response.json(r, { status: r.da_lay.length || !r.loi.length ? 200 : 400, headers: noStore });
      }
      const p = url.searchParams;
      return Response.json(await listDrive(env, uid, { tim: clip(p.get('tim'), 80), thu_muc: clip(p.get('thu_muc'), 100), loai: p.get('loai') || '', trang: clip(p.get('trang'), 300) }), { headers: noStore });
    } catch (e) {
      console.error('social drive failed', e && e.message);
      return Response.json({ error: 'Chưa đọc được Google Drive, thử lại sau ít giây. Nếu vừa đổi mật khẩu Google, gỡ rồi nối lại Drive ở Kênh.' }, { status: 502, headers: noStore });
    }
  }

  // Quảng cáo Meta: GET ?acc=&ky=last_7d&moi=1 → báo cáo + chấm giữ/tắt + chiến lược · POST {action:'tat'|'bat', ad_id} (khách bấm trên app).
  if (url.pathname === '/api/social/ads') {
    const featA = await getFeatures(env, who.owner || uid, email).catch(() => null);
    if (featA && featA.quang_cao === false) return Response.json({ error: 'Báo cáo quảng cáo có ở gói Pro.', nang_goi: true }, { status: 402 });
    const appsA = await connectedApps(env, uid).catch(() => null);
    if (appsA && !appsA.metaads) return Response.json({ noi: false }, { headers: noStore });
    try {
      if (req.method === 'POST') {
        const r = await setAdStatus(env, uid, body.ad_id, body.action === 'bat');
        if (!r.error) await env.KV.list({ prefix: 'adsrep:' + uid + ':' }).then((l) => Promise.all(l.keys.map((k) => env.KV.delete(k.name)))).catch(() => {});
        return Response.json(r, { status: r.error ? 400 : 200 });
      }
      const ai = aiReady(env) ? async (prompt) => (await aiText(env, { model: WRITE_MODEL, max_tokens: 700, provider: socialProvider(env),
        system: 'Bạn là chuyên gia quảng cáo Facebook cho doanh nghiệp nhỏ Việt Nam. Chỉ dựa vào số liệu được đưa, nói ngắn, cụ thể, dễ làm.', messages: [{ role: 'user', content: prompt }] })).text : null;
      const rep = await adsReport(env, uid, { acc: url.searchParams.get('acc') || '', preset: url.searchParams.get('ky') || 'last_7d', ai, fresh: url.searchParams.get('moi') === '1' });
      return Response.json({ noi: true, ...rep }, { headers: noStore });
    } catch (e) {
      console.error('social ads failed', e && e.message);
      return Response.json({ noi: true, error: 'Chưa đọc được số liệu quảng cáo: ' + String((e && e.message) || e).slice(0, 160) + '. Kết nối lại Meta Ads ở tab Kênh nếu lỗi lặp lại.' }, { status: 502 });
    }
  }

  // Giọng đọc Vbee của khách: GET → trạng thái (?giong=1 → danh sách giọng) · POST {action:'noi', app_id, token} | {action:'ngat'} | {action:'giong', code}
  if (url.pathname === '/api/social/vbee') {
    if (req.method === 'GET') {
      if (url.searchParams.get('giong')) { const r = await vbeeList(env, uid); return Response.json(r, { status: r.error ? 400 : 200, headers: noStore }); }
      return Response.json(await vbeeStatus(env, uid), { headers: noStore });
    }
    const r = body.action === 'ngat' ? await vbeeDisconnect(env, uid) : body.action === 'giong' ? await vbeePick(env, uid, body.code) : await vbeeConnect(env, uid, body);
    return Response.json(r, { status: r.error ? 400 : 200, headers: noStore });
  }

  // Trợ lý Ong Vàng: POST {messages:[{role, content}]} → {tra_loi}. Miễn phí, 30 câu/giờ/khách.
  if (url.pathname === '/api/social/help') {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    if (!helpAllowed(who.owner || uid)) return Response.json({ error: 'Anh/chị hỏi nhanh quá, nghỉ chút rồi hỏi tiếp giúp em nhé.' }, { status: 429 });
    const owner0 = who.owner || uid;
    const [acc, apps, brand] = await Promise.all([env.DB ? getAccount(env, owner0).catch(() => null) : null, connectedApps(env, uid).catch(() => null), getBrand(env, uid).catch(() => null)]);
    const pa = acc ? publicAccount(env, acc) : null;
    const ctx = [pa && pa.ten_goi ? `gói ${pa.ten_goi}${pa.con_han ? ', còn hạn tới ' + new Date(pa.het_han + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' (giờ VN)' : ', ĐÃ HẾT HẠN'}` : 'chưa có gói',
      apps ? 'kênh đã nối: ' + (Object.entries(apps).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n} tài khoản`).join(', ') || 'chưa có') : 'chưa đọc được kênh',
      brand && brand.name ? 'thương hiệu: ' + String(brand.name).slice(0, 80) : 'chưa lưu thương hiệu', isAdminEmail(env, email) ? 'là quản trị viên' : ''].filter(Boolean).join('; ');
    try {
      const r = await askHelp(env, body.messages, ctx);
      return Response.json(r, { status: r.error ? r.status || 400 : 200 });
    } catch (e) {
      console.error('social help failed', e && e.message);
      return Response.json({ error: 'Ong Vàng đang bận, thử lại sau ít giây.' }, { status: 502 });
    }
  }

  if (url.pathname === '/api/social/learn') {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    return learnBrand(env, uid, email, body, env.PUBLIC_ORIGIN || url.origin);
  }

  const owner = who.owner || uid;
  // Dùng thử 0đ (29/11): khách chưa từng có gói, đã xong bước Thương hiệu → tự bật 3 ngày, 3 kênh, đủ tính năng (kể cả MCP). Hết hạn → ép bảng giá.
  const trialCfg = socialTrialConfig(env);
  let trialNew = false;
  if (trialCfg && billingOn(env) && env.DB && !isAdminEmail(env, email)) {
    const acc0 = await getAccount(env, owner).catch(() => null);
    if (!isActive(acc0) && (!acc0 || !acc0.plan) && (await trialAvailable(env, owner).catch(() => false))) {
      trialNew = !!(await startTrial(env, owner, email, trialCfg).catch(() => ({}))).ok;
    }
  }
  const [jobs, leads, apps, brand, acc, left, bot, feat] = await Promise.all([
    listJobs(env, uid), listLeads(env, uid), connectedApps(env, uid).catch(() => null), getBrand(env, uid).catch(() => null),
    env.DB ? getAccount(env, owner).catch(() => null) : null, promoLeft(env, owner).catch(() => 0), getBot(env, uid), getFeatures(env, owner, email).catch(() => null),
  ]);
  if (apps && bot && bot.bot) await refreshPagesIfChanged(env, uid, apps).catch(() => {});
  // Fanpage để khách chọn đăng lên trang nào (đọc 1 lần/24 giờ qua Composio, lưu chung với chatbot inbox:<uid>).
  const offP = await offPages(env, uid).catch(() => new Set());
  const fanpage = apps && apps.facebook ? (await facebookPages(env, uid, { connected: apps }).catch(() => [])).filter((p) => !offP.has(String(p.id))).slice(0, 50).map((p) => ({ id: 'facebook:' + p.id, ten: p.name })) : [];
  const posts = jobs.filter((j) => j.loai === 'bai_dang').slice(0, 60);
  const care = jobs.filter((j) => j.loai === 'cham_soc').slice(0, 30);
  return Response.json({
    user: { ten: (session && session.name) || '', email, anh: (session && session.picture) || '' },
    thuong_hieu: (brand && brand.name) || '',
    kenh: apps, // null = chưa kiểm tra được (không coi là chưa nối)
    fanpage,
    bot,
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
    goi: { ds: socialPlanList(), uu_dai: left > 0 ? { ...PROMO, con: left } : null, tai_khoan: acc ? publicAccount(env, acc) : null, bat: billingOn(env), admin: isAdminEmail(env, email),
      tinh_nang: featView(feat, monthPosts(jobs), apps), them_thuong_hieu: 100000,
      dung_thu: trialCfg ? { ngay: trialCfg.ngay, so_kenh: PLAN_FEATURES.social_trial.so_kenh, dang_dung: !!(acc && acc.plan === 'social_trial' && isActive(acc)),
        het: !!(acc && acc.plan === 'social_trial' && !isActive(acc)), het_han: acc && acc.plan === 'social_trial' ? acc.plan_until : 0, vua_bat: trialNew } : null },
    bat_dau: onboardOf(brand, apps, acc ? publicAccount(env, acc) : null, isAdminEmail(env, email) || !billingOn(env)),
  }, { headers: noStore });
};
