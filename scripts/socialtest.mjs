// Chế độ Social: công tắc, gói, ưu đãi, soạn bài → hàng đăng hẹn giờ. Chạy: node scripts/socialtest.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import social from '../src/routes/social.js';
import billingRoute from '../src/routes/billing.js';
import { socialAllowed, yearPrice, promoLeft, promoDays } from '../src/lib/social.js';
import { priceOf, planFeatures, DEFAULT_PLANS, socialChannelCount } from '../src/lib/billing.js';
import { listJobs, takeDuePosts } from '../src/lib/jobs.js';
import { signSession, sessionCookie } from '../src/lib/common.js';
import { saveSkill, listSkills, skillTool, skillsBlock, PROMPTS } from '../src/lib/skills.js';
import { runCrewzyTool } from '../src/lib/crewzyTools.js';
import { setBot, botUsers } from '../src/lib/socialBot.js';
import { replyPrompt } from '../src/lib/inbox.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../migrations/0001_billing.sql', import.meta.url), 'utf8'));
const DB = { prepare(sql) { let p = []; const s = {
  bind(...a) { p = a.map((v) => (v === undefined ? null : v)); return s; },
  async run() { return { meta: { changes: Number(db.prepare(sql).run(...p).changes) } }; },
  async first() { return db.prepare(sql).get(...p) ?? null; }, async all() { return { results: db.prepare(sql).all(...p) }; } }; return s; },
  async batch(stmts) { const out = []; for (const st of stmts) out.push(await st.run()); return out; } };
const store = new Map();
const KV = { async get(k, o) { const v = store.get(k); if (v == null) return null; return (o === 'json' || (o && o.type === 'json')) ? JSON.parse(v) : v; }, async put(k, v) { store.set(k, v); } };
globalThis.fetch = async () => new Response('offline', { status: 503 });
const env = { DB, KV, COMPOSIO_API_KEY: 'ak_test', GOOGLE_CLIENT_ID: 'x', SESSION_SECRET: 's', ADMIN_EMAILS: 'chu@example.com', SEPAY_WEBHOOK_KEY: 'k', SEPAY_BANK: 'MBBank', SEPAY_ACCOUNT: '1', SOCIAL_MODE: 'admin', TEST_OFFLINE: '1' };

// Công tắc (mặc định từ 29/11 chiều: mở cho mọi khách)
assert.equal(socialAllowed({ GOOGLE_CLIENT_ID: 'x' }, 'khach@example.com'), true, 'mặc định all');
assert.equal(socialAllowed(env, 'khach@example.com'), false);
assert.equal(socialAllowed(env, 'chu@example.com'), true);
assert.equal(socialAllowed({ ...env, SOCIAL_MODE: 'all' }, 'khach@example.com'), true);
assert.equal(socialAllowed({ ...env, SOCIAL_MODE: 'off' }, 'chu@example.com'), false);

// Gói Social tính đúng giá, không đổi gói Crewzy đang bán
assert.equal(priceOf(env, 'social_pro').amount, 399000);
assert.equal(priceOf(env, 'social_pro_nam').amount, yearPrice(399000));
assert.equal(yearPrice(199000), 1910400);
assert.equal(planFeatures('social_business').kho_gb, 30);
// Gói Social (29/11 chiều): Starter 5 kênh, không AI viết bài/MCP/quảng cáo, mua thêm thương hiệu; Pro 5, Business 10 thương hiệu
assert.equal(planFeatures('social_starter').so_kenh, 5);
assert.equal(planFeatures('social_starter').ai_viet, false);
assert.equal(planFeatures('social_starter+th2').doanh_nghiep, 3);
assert.equal(priceOf(env, 'social_starter+th2').amount, 199000 + 2 * 100000);
assert.equal(priceOf(env, 'social_starter+th9'), null, 'Starter mua thêm tối đa 4 thương hiệu');
assert.equal(planFeatures('social_pro').doanh_nghiep, 5);
assert.equal(planFeatures('social_business').doanh_nghiep, 10);
assert.equal(planFeatures('social_pro').mcp_social, true);
assert.deepEqual(DEFAULT_PLANS.map((p) => p.id), ['thang', 'sau_thang', 'mot_nam', 'agency']);
assert.equal(priceOf(env, 'thang').amount, 199000);

const call = async (route, path, email, body, uid = 'khach-social-1') => {
  const cookie = sessionCookie(await signSession(env, { uid, email, name: 'Nguyễn Trường Giang', exp: Date.now() + 1e7 }), 100).split(';')[0];
  const res = await route(new Request('https://x.test' + path, { method: body ? 'POST' : 'GET', headers: { cookie, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, j: await res.json() };
};
assert.equal((await call(social, '/api/social', 'khach@example.com')).status, 403);
assert.equal((await call(billingRoute, '/api/billing/order', 'khach@example.com', { item: 'social_pro' })).status, 403, 'khách thường không mua được gói đang ẩn');

// Ưu đãi: khách mới được 3 lần, chỉ Pro/Business
assert.equal(await promoLeft(env, 'moi-toanh-01'), 1);
assert.equal(promoDays('social_pro', 30, 1), 60, 'tháng đầu tặng thêm 1 tháng');
assert.equal(promoDays('social_starter+th1', 30, 1), 60);
assert.equal(promoDays('social_pro', 30, 0), 30);
const addPaid = (uid, item, n) => db.prepare("INSERT INTO orders (id, uid, kind, item, amount, credits, days, code, status, created_at) VALUES (?, ?, 'plan', ?, 1, 1, 30, ?, 'paid', 1)").run(uid + n, uid, item, uid + n);
addPaid('da-mua-3-lan', 'social_pro', 0);
assert.equal(await promoLeft(env, 'da-mua-3-lan'), 0);
addPaid('khach-crewzy-cu', 'thang', 0);
assert.equal(await promoLeft(env, 'khach-crewzy-cu'), 0);
const order = await call(billingRoute, '/api/billing/order', 'chu@example.com', { item: 'social_pro' });
assert.equal(order.j.don.amount, 399000, 'giá giữ nguyên');
assert.equal(order.j.don.days, 60, 'tặng thêm 30 ngày');

// Soạn bài
const A = 'chu@example.com';
assert.equal((await call(social, '/api/social/post', A, { noi_dung: '' })).status, 400);
assert.equal((await call(social, '/api/social/post', A, { noi_dung: 'a', cach: 'gio_vang' })).status, 400, 'phải chọn kênh');
assert.equal((await call(social, '/api/social/post', A, { noi_dung: 'a', cach: 'hen_gio', kenh: ['Instagram'], gio: '2020-01-01T10:00+07:00' })).status, 400, 'không nhận giờ quá khứ');
assert.equal((await listJobs(env, 'khach-social-1')).length, 0, 'lỗi thì không tạo phiếu rác');
const draft = await call(social, '/api/social/post', A, { noi_dung: 'Bài nháp', cach: 'nhap' });
assert.equal(draft.status, 200);
let jobs = await listJobs(env, 'khach-social-1');
assert.equal(jobs[0].trang_thai, 'cho_duyet');
assert.equal(jobs[0].loai, 'bai_dang');
assert.equal((await call(social, '/api/social/approve', A, { id: draft.j.id })).status, 400, 'chưa có kênh thì không duyệt');
const now = await call(social, '/api/social/post', A, { noi_dung: 'Đăng ngay', kenh: ['Facebook Fanpage'], cach: 'dang_ngay' });
assert.equal(now.status, 200, JSON.stringify(now.j));
// 29/11 tối: "Đăng ngay" xử lý NGAY trong lượt bấm (không chờ cron): chưa đọc được Fanpage (offline) → xếp Trợ lý đăng luôn.
const nowJob = (await listJobs(env, 'khach-social-1')).find((j) => j.id === now.j.id);
assert.ok(nowJob.xep_dang, 'bài đăng ngay được nhận ngay trong lượt bấm');
assert.equal(JSON.parse(store.get('evq:khach-social-1')).length, 1, 'xếp Trợ lý đăng kênh chưa đăng bằng code');
assert.deepEqual((await takeDuePosts(env, 'khach-social-1', Date.now() + 1000)).due, [], 'cron không đăng lại');
const sum = await call(social, '/api/social', A);
assert.equal(sum.j.bai.length, 2);
assert.equal(sum.j.goi.ds.length, 3);

// Skill mã S… (chế độ Social): lưu, sửa, xoá, đọc qua công cụ AI
assert.equal((await saveSkill(env, 'sk-1', { ten: '' })).error.length > 0, true);
const s1 = await saveSkill(env, 'sk-1', { ten: 'Bài mặt tiền', cach_lam: 'Mở bằng giá, 3 ảnh', media: ['https://x.test/api/media/a.jpg', 'ftp://bad', 'https://x.test/v.mp4'] });
assert.equal(s1.skill.ma, 'S1');
assert.deepEqual(s1.skill.media.map((m) => m.loai), ['image', 'video'], 'bỏ link không phải http(s), nhận diện ảnh/video');
assert.equal((await saveSkill(env, 'sk-1', { ten: 'Reels', cach_lam: 'x' })).skill.ma, 'S2');
await saveSkill(env, 'sk-1', { ma: 's1', ten: 'Bài mặt tiền mới', cach_lam: 'y' });
assert.equal((await listSkills(env, 'sk-1')).find((x) => x.ma === 'S1').ten, 'Bài mặt tiền mới', 'sửa đúng skill theo mã');
const viaTool = await runCrewzyTool(env, { uid: 'sk-1', name: 'CREWZY_SKILL', args: { hanh_dong: 'xem', ma: 'S2' } });
assert.equal(viaTool.data.ten, 'Reels');
const saved = await skillTool(env, 'sk-1', { hanh_dong: 'luu', ten: 'Carousel', cach_lam: '5 ảnh' });
assert.match(saved.data.nhac_khach, /S3/);
assert.match(skillsBlock(await listSkills(env, 'sk-1')), /S3: Carousel/);
assert.equal(PROMPTS.length, 8);
const sk = await call(social, '/api/social/skills', A, { action: 'luu', ten: 'Video 9:16', cach_lam: 'hook 3 giây' });
assert.equal(sk.j.skill.ma, 'S1');
assert.equal((await call(social, '/api/social/skills', A)).j.skill.length, 1);
assert.equal((await call(social, '/api/social/skills', A, { action: 'xoa', ma: 'S1' })).status, 200);
assert.equal((await call(social, '/api/social/write', A, { chu_de: 'ưu đãi' })).status, 503, 'chưa có khoá AI thì báo rõ');
assert.equal((await call(social, '/api/social/learn', A, {})).status, 400);

// Chatbot + email báo cáo: bật/tắt, chỉ mục cho cron, lời dặn trực Fanpage ưu tiên xin số + ảnh thật
assert.deepEqual((await call(social, '/api/social/bot', A, { bot: true })).j.bot, true);
assert.deepEqual((await botUsers(env)).map((b) => b.uid), ['khach-social-1']);
await setBot(env, 'khach-social-1', { bot: false });
assert.equal((await botUsers(env)).length, 0, 'tắt cả hai thì rời chỉ mục');
assert.equal((await call(social, '/api/social', A)).j.bot.bot, false);
const rp = replyPrompt({ comments: [], messages: [{ conv: 'c1', ten: 'Lan', psid: '9', noi_dung: 'giá bao nhiêu', page: { id: 'p', name: 'Shop' } }] }, [], '10:00');
assert.match(rp, /ƯU TIÊN XIN SỐ ĐIỆN THOẠI/);
assert.match(rp, /CREWZY_KHO/);

// 29/11 chiều: đơn chờ cũ sai giá (Pro 199.500đ thời giảm 50%) → huỷ, tạo đơn đúng 399.000đ
db.prepare("INSERT INTO orders (id, uid, kind, item, amount, credits, days, code, status, created_at) VALUES ('cu1', 'khach-social-9', 'plan', 'social_pro', 199500, 3000, 30, 'CZOLD001', 'pending', ?)").run(Date.now() - 60e3);
const re = await call(billingRoute, '/api/billing/order', 'chu@example.com', { item: 'social_pro' }, 'khach-social-9');
assert.equal(re.j.don.amount, 399000, 'không dùng lại đơn chờ sai giá');
assert.notEqual(re.j.don.code, 'CZOLD001');
assert.equal(db.prepare("SELECT status FROM orders WHERE id = 'cu1'").get().status, 'cancelled');
assert.equal((await call(billingRoute, '/api/billing/order', 'chu@example.com', { item: 'social_pro' }, 'khach-social-9')).j.don.code, re.j.don.code, 'đơn đúng giá vẫn dùng lại');
assert.equal((await call(billingRoute, '/api/billing/order', 'chu@example.com', { item: 'social_trial' }, 'khach-social-9')).status, 400, 'gói dùng thử không bán');

// Kênh: tổng tài khoản (nhiều tài khoản cùng nền tảng), Facebook không tính (Fanpage tính riêng). Pro 30 kênh, Business không giới hạn
assert.equal(socialChannelCount({ facebook: 3, instagram: 2, youtube: 1, gmail: 1 }), 3);
assert.equal(planFeatures('social_pro').so_kenh, 30);
assert.equal(planFeatures('social_pro').fanpage, 10);
assert.equal(planFeatures('social_business').so_kenh, 0);
assert.ok(planFeatures('social_business').tai_khoan <= 10 && planFeatures('social_pro').tai_khoan <= 10, 'Composio tối đa 10 tài khoản/nền tảng');

// Dùng thử 0đ: khách mới xong bước Thương hiệu → tự bật 3 ngày, 3 kênh, đủ tính năng (MCP, AI viết); hết hạn → ép bảng giá, không bật lại
const envAll = Object.assign(env, { SOCIAL_MODE: 'all' });
const K = 'khach@example.com', KU = 'khach-thu-1';
let g = await call(social, '/api/social', K, null, KU);
assert.equal(g.status, 200);
assert.equal(g.j.bat_dau.thuong_hieu, false);
await KV.put('brand:' + KU, JSON.stringify({ name: 'Shop Lan' }));
assert.equal((await call(social, '/api/social', K, null, KU)).j.bat_dau.thuong_hieu, true, 'chỉ cần tên là xong bước Thương hiệu');
assert.equal(g.j.goi.dung_thu.dang_dung, true);
assert.equal(g.j.goi.dung_thu.vua_bat, true, 'bật dùng thử ngay lần đầu mở app');
assert.equal(g.j.goi.tai_khoan.plan, 'social_trial');
assert.equal(g.j.goi.tinh_nang.so_kenh, 3);
assert.equal(g.j.goi.tinh_nang.mcp, true);
assert.equal(g.j.goi.tinh_nang.ai_viet, true);
assert.equal(g.j.bat_dau.da_tra, true, 'đang dùng thử thì không ép thanh toán');
assert.ok(Math.abs(g.j.goi.dung_thu.het_han - (Date.now() + 3 * 86400e3)) < 60e3, '3 ngày');
db.prepare("UPDATE accounts SET plan_until = ? WHERE uid = ?").run(Date.now() - 1000, KU);
g = await call(social, '/api/social', K, null, KU);
assert.equal(g.j.goi.dung_thu.het, true);
assert.equal(g.j.goi.dung_thu.dang_dung, false);
assert.equal(g.j.bat_dau.da_tra, false, 'hết dùng thử → hiện bảng giá');
assert.equal((await call(social, '/api/social/post', K, { noi_dung: 'x', cach: 'dang_ngay', kenh: ['Facebook'] }, KU)).status, 402);

// Vbee: kiểm tra khoá bằng danh sách giọng, token không trả về trình duyệt, chọn giọng ghi vào Brain
{
  const { vbeeConnect, vbeeStatus, vbeePick, vbeeKeys, vbeeList } = await import('../src/lib/vbee.js');
  let sent = null;
  const ok = async (u, o) => { sent = { u, h: o.headers }; return new Response(JSON.stringify({ status: 1, result: { voices: [{ code: 'hn_female_ngochuyen_full_48k-fhg', name: 'HN - Ngọc Huyền', gender: 'female' }] } }), { status: 200 }); };
  const bad = async () => new Response(JSON.stringify({ status: 0 }), { status: 401 });
  assert.match((await vbeeConnect(env, 'vb1', { app_id: 'a5e827b0-4952-4cb3-9281-d755a9ca3000', token: 'x'.repeat(40) }, { fetcher: bad })).error, /từ chối/);
  assert.equal((await vbeeStatus(env, 'vb1')).da_noi, false);
  const c = await vbeeConnect(env, 'vb1', { app_id: 'a5e827b0-4952-4cb3-9281-d755a9ca3000', token: 'tok'.repeat(20) }, { fetcher: ok });
  assert.equal(c.da_noi, true); assert.equal(c.so_giong, 1);
  assert.equal(sent.h['App-Id'], 'a5e827b0-4952-4cb3-9281-d755a9ca3000'); assert.equal(sent.h.Authorization, 'Bearer ' + 'tok'.repeat(20));
  assert.ok(!JSON.stringify(c).includes('toktok'), 'không trả token');
  assert.ok(!store.get('vbee:vb1').includes('toktok'), 'token lưu mã hoá');
  assert.equal((await vbeeKeys(env, 'vb1')).token, 'tok'.repeat(20));
  assert.equal((await vbeeList(env, 'vb1', { fetcher: ok })).giong.length, 1);
  await vbeePick(env, 'vb1', 'hn_female_ngochuyen_full_48k-fhg');
  assert.equal((await vbeeStatus(env, 'vb1')).giong, 'hn_female_ngochuyen_full_48k-fhg');
}
// Trợ lý Ong Vàng: giới hạn 30 câu/giờ, thiếu khoá báo rõ, lời dặn có hướng dẫn nhiều Facebook + giá đúng
{
  const { helpAllowed, askHelp, helpSystem } = await import('../src/lib/socialHelp.js');
  for (let i = 0; i < 30; i++) assert.ok(helpAllowed('ong1', 1000 + i));
  assert.equal(helpAllowed('ong1', 2000), false);
  assert.ok(helpAllowed('ong1', 1000 + 3600e3 + 50), 'qua 1 giờ hỏi lại được');
  assert.equal((await askHelp({}, [{ role: 'user', content: 'hi' }], '')).status, 503);
  // Không có khoá Claude → Ong Vàng dùng Workers AI của Cloudflare
  const cfEnv = { AI: { run: async (model, inp) => ({ response: 'Dạ em đây (' + model + ', ' + inp.messages[0].role + ')' }) } };
  const viaCf = await askHelp(cfEnv, [{ role: 'user', content: 'Nối Fanpage' }], '');
  assert.equal(viaCf.via, 'cloudflare'); assert.match(viaCf.tra_loi, /llama-3\.3-70b/);
  // Claude lỗi (hết tiền, sai khoá) → tự chuyển Workers AI
  const { aiText } = await import('../src/lib/llm.js');
  assert.equal((await aiText({ ...cfEnv, ANTHROPIC_API_KEY: 'sk-sai', AI_PROVIDER: 'cloudflare' }, { system: 's', messages: [{ role: 'user', content: 'x' }] })).via, 'cloudflare');
  const { socialProvider } = await import('../src/lib/llm.js');
  assert.equal(socialProvider({ AI: {}, ANTHROPIC_API_KEY: 'sk' }), 'cloudflare', 'Social tạm dùng Workers AI');
  assert.equal(socialProvider({ AI: {}, SOCIAL_AI: 'claude' }), 'claude');
  assert.equal((await askHelp({ ...cfEnv, ANTHROPIC_API_KEY: 'sk-that' }, [{ role: 'user', content: 'x' }], '')).via, 'cloudflare', 'có khoá Claude vẫn dùng Workers AI khi chưa bật SOCIAL_AI=claude');
  const sys = helpSystem('gói Pro');
  assert.match(sys, /Đăng xuất tài khoản cũ/); assert.match(sys, /399\.000đ/); assert.match(sys, /#thanh-toan/);
  assert.equal((await call(social, '/api/social/help', A, { messages: [{ role: 'user', content: 'cách nối Fanpage' }] })).status, 503, 'route chạy tới bước gọi AI');
}
console.log('social: OK');
