// 29/11 tối: đăng ngay + lệch 2 phút mỗi Fanpage, khoá chống đăng trùng, bảng Social AI, link MCP ngắn, quét logo website, email dashboard, chấm quảng cáo.
// Chạy: node --no-warnings scripts/postnowtest.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { listJobs, createJobs, submitResult, takeDuePosts } from '../src/lib/jobs.js';
import { expandTargets, schedulePerTarget, runDueForUser, publishFacebook, publishYouTube, publishTikTok, claimPost, socialApprove, takeSoon, GAP_MS, slugOf, socialTargets, CODE_POST } from '../src/lib/postNow.js';
import { makeShort, resolveShort, mcpOrigin, SHORT_RE } from '../src/lib/mcpLinks.js';
import { findBrandMedia } from '../src/lib/webRead.js';
import { scanBrandMedia } from '../src/lib/brandScan.js';
import { getBrand } from '../src/lib/brand.js';
import { digestHtml } from '../src/lib/digestHtml.js';
import { scoreAds, resultOf, adsReport } from '../src/lib/socialAds.js';
import { socialUiHtml, SOCIAL_UI_URI } from '../src/lib/socialUi.js';

const db = new DatabaseSync(':memory:');
const DB = { prepare(sql) { let p = []; const s = {
  bind(...a) { p = a; return s; },
  async run() { const st = db.prepare(sql); return { meta: { changes: Number((p.length ? st.run(...p) : st.run()).changes) } }; },
  async first() { return db.prepare(sql).get(...p) ?? null; }, async all() { return { results: db.prepare(sql).all(...p) }; } }; return s; } };
const store = new Map();
const KV = { async get(k, o) { const v = store.get(k); if (v == null) return null; return (o === 'json' || (o && o.type === 'json')) ? JSON.parse(v) : v; }, async put(k, v) { store.set(k, v); } };
globalThis.fetch = async () => new Response('offline', { status: 503 });
const env = { DB, KV, TEST_OFFLINE: '1' };
const uid = 'pn-1';
const PAGES = [{ id: 'facebook:111', ten: 'Nhà Xinh Q7', nen: 'facebook', page_id: '111' }, { id: 'facebook:222', ten: 'Nhà Xinh Bình Chánh', nen: 'facebook', page_id: '222', acc: 'ca_2' }, { id: 'instagram', ten: 'Instagram', nen: 'instagram' }];

// Tách đích
assert.equal(slugOf('Facebook Fanpage'), 'facebook');
assert.deepEqual(expandTargets(['Facebook Fanpage'], PAGES).map((t) => t.id), ['facebook:111', 'facebook:222'], 'Facebook → mọi Fanpage');
assert.deepEqual(expandTargets(['Facebook Fanpage', 'Instagram'], PAGES, ['facebook:222', 'instagram']).map((t) => t.id), ['facebook:222', 'instagram'], 'khách chọn trang');
assert.deepEqual(expandTargets(['YouTube'], PAGES).map((t) => t.nen), ['youtube'], 'kênh chưa có trong danh sách vẫn giữ');

// Lệch 2 phút mỗi đích, phiếu sau cùng nhom
const mk = async (title, media = []) => {
  const [j] = await createJobs(env, uid, [{ tieu_de: title, yeu_cau: 'x', nguon: 'social' }]);
  await submitResult(env, uid, 'https://x.test', { id: j.id, tieu_de: title, loai: 'bai_dang', noi_dung: title + '\nBÌNH LUẬN ĐẦU TIÊN: xem thêm', media, kenh: ['Facebook Fanpage', 'Instagram'], trang_thai: 'cho_duyet' });
  return j.id;
};
const id1 = await mk('Nhà mới', ['https://x.test/api/media/a.jpg', 'https://x.test/api/media/b.jpg']);
const t0 = Date.now();
const sc = await schedulePerTarget(env, uid, [id1], PAGES, t0, 'Bạn', t0);
assert.equal(sc.lich.length, 3);
assert.deepEqual(sc.lich.map((l) => Date.parse(l.gio_dang) - t0), [0, GAP_MS, 2 * GAP_MS], 'lệch 2 phút');
let jobs = await listJobs(env, uid);
const grp = jobs.filter((j) => j.id === id1 || j.nhom === id1);
assert.equal(grp.length, 3);
assert.equal(grp.find((j) => j.dich.id === 'facebook:222').ket_qua.kenh[0], 'Facebook · Nhà Xinh Bình Chánh');
assert.ok(JSON.parse(store.get('postsoon')).some((x) => x.uid === uid), 'vào chỉ mục cron mỗi phút');
assert.deepEqual(await takeSoon(env, t0 + 1000), [uid]);

// Đăng bằng code: chỉ trang tới giờ, nhiều ảnh → MULTI_PHOTO, đúng tài khoản; trang 2 chưa tới giờ
const calls = [];
const run = async (e, u, slug, args, acc) => { calls.push({ slug, args, acc }); return { data: { id: '111_999' } }; };
const r1 = await runDueForUser(env, uid, { nowMs: t0 + 1000, run });
assert.equal(r1.done.length, 1);
assert.equal(calls[0].slug, 'FACEBOOK_CREATE_MULTI_PHOTO_POST');
assert.equal(calls[0].args.page_id, '111');
assert.ok(!/BÌNH LUẬN ĐẦU TIÊN/.test(calls[0].args.message), 'bỏ phần bình luận đầu khỏi bài');
jobs = await listJobs(env, uid);
assert.equal(jobs.find((j) => j.id === id1).trang_thai, 'da_dang');
assert.deepEqual(jobs.find((j) => j.id === id1).ket_qua.lien_ket.slice(-1), ['https://www.facebook.com/111_999']);
const r2 = await runDueForUser(env, uid, { nowMs: t0 + GAP_MS + 1000, run });
assert.equal(r2.done.length, 1);
assert.equal(calls[1].acc, 'ca_2', 'Fanpage của tài khoản Facebook thứ 2');
const r3 = await runDueForUser(env, uid, { nowMs: t0 + 3 * GAP_MS, run });
assert.equal(r3.done.length, 1, 'Instagram cũng đăng bằng code (29/11 tối)');
assert.ok(calls.slice(2).some((c) => c.slug === 'INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH'));

// Khoá D1: cùng phiếu chỉ đăng 1 lần
assert.equal(await claimPost(env, 'abc'), true);
assert.equal(await claimPost(env, 'abc'), false);

// Lỗi đăng → về Chờ duyệt kèm lý do, nhả khoá
const id2 = await mk('Bài lỗi');
await schedulePerTarget(env, uid, [id2], [PAGES[0]], Date.now(), 'Bạn');
const bad = async () => { throw new Error('Trang chưa cấp quyền'); };
const rb = await runDueForUser(env, uid, { nowMs: Date.now() + 1000, run: bad });
assert.equal(rb.fail.length, 1);
const jb = (await listJobs(env, uid)).find((j) => j.id === id2);
assert.equal(jb.trang_thai, 'cho_duyet');
assert.match(jb.ket_qua.ghi_chu, /chưa cấp quyền/);
assert.equal(await claimPost(env, id2), true, 'nhả khoá để đăng lại');

// Video → FACEBOOK_CREATE_VIDEO_POST; chữ → CREATE_POST
const vjob = { dich: PAGES[0], ket_qua: { noi_dung: 'Video nhà', media: [{ loai: 'video', link: 'https://x.test/api/media/v.mp4' }] } };
const c2 = [];
await publishFacebook(env, uid, vjob, { run: async (e, u, slug, args) => { c2.push(slug); assert.equal(args.file_url, 'https://x.test/api/media/v.mp4'); return { data: { id: '9' } }; } });
await publishFacebook(env, uid, { dich: PAGES[0], ket_qua: { noi_dung: 'Chỉ chữ', media: [] } }, { run: async (e, u, slug) => { c2.push(slug); return { data: {} }; } });
assert.deepEqual(c2, ['FACEBOOK_CREATE_VIDEO_POST', 'FACEBOOK_CREATE_POST']);

// Duyệt từ chat (link Social AI): đăng ngay → Fanpage + Instagram Social AI đăng bằng code (30/11), kênh khác AI của khách tự đăng
const id3 = await mk('Từ Claude');
let posted = 0;
const ap = await socialApprove({ ...env }, uid, { ids: [id3], cach: 'dang_ngay', dich: ['facebook:111', 'instagram'] }, 'Claude', { targets: PAGES, postNow: async () => { posted++; return { posted: 1 }; } });
assert.equal(posted, 1);
assert.equal(ap.data.lich.length, 2);
assert.equal(ap.data.lich.find((x) => x.ten === 'Instagram').ban_tu_dang, false, 'Instagram Social AI tự đăng');
assert.match(ap.data.viec_tiep, /KHÔNG đăng lại/);
jobs = await listJobs(env, uid);
assert.ok(jobs.find((j) => (j.id === id3 || j.nhom === id3) && j.dich && j.dich.nen === 'instagram').gio_dang, 'Instagram có giờ (lệch 2 phút) → Social AI đăng bằng code');
// Kênh YouTube từ 12/12 cũng do Social AI đăng bằng code (publishYouTube) → có giờ, không phải AI của khách tự đăng
{ const idY = await mk('YouTube');
  const apY = await socialApprove({ ...env }, uid, { ids: [idY], cach: 'dang_ngay', dich: ['youtube'] }, 'Claude', { targets: [...PAGES, { id: 'youtube', ten: 'YouTube', nen: 'youtube' }], postNow: async () => ({ posted: 0 }) });
  assert.equal(apY.data.lich[0].ban_tu_dang, false); }
// NHIỀU TÀI KHOẢN INSTAGRAM (30/11): đích tách theo tài khoản, chọn đúng theo tên trong kênh, không ghi tên → tài khoản mặc định
{ const IG2 = [{ id: 'instagram:ca_a', ten: '@traingoansogaihu', nen: 'instagram', acc: 'ca_a' }, { id: 'instagram:ca_b', ten: '@vitristudio', nen: 'instagram', acc: 'ca_b' }];
  assert.deepEqual(expandTargets(['Instagram: @vitristudio'], IG2).map((x) => x.id), ['instagram:ca_b'], 'đúng tài khoản ghi trong kênh');
  assert.deepEqual(expandTargets(['Instagram'], IG2).map((x) => x.id), ['instagram:ca_a'], 'không ghi tên → tài khoản mặc định, không đăng trùng');
  assert.deepEqual(expandTargets(['Instagram'], IG2, ['instagram:ca_b']).map((x) => x.id), ['instagram:ca_b'], 'khách chọn trên bảng');
  assert.deepEqual(expandTargets(['Instagram'], IG2, ['instagram']).map((x) => x.id), ['instagram:ca_a'], 'mã chung cũ → tài khoản mặc định');
  const idI = await mk('IG 2 tài khoản');
  await socialApprove({ ...env }, uid, { ids: [idI], cach: 'dang_ngay', dich: ['instagram:ca_b'] }, 'Claude', { targets: IG2, postNow: async () => ({ posted: 1 }) });
  const jI = (await listJobs(env, uid)).find((j) => j.id === idI);
  assert.equal(jI.dich.acc, 'ca_b', 'phiếu mang mã tài khoản để đăng đúng tài khoản');
  assert.equal(jI.ket_qua.kenh[0], 'Instagram · @vitristudio');
  const tg = await socialTargets({ ...env }, uid, { connected: { instagram: 1 }, listAccounts: async () => ({ items: [{ id: 'ca_a', so: 1, ten: '@traingoansogaihu' }, { id: 'ca_b', so: 2, ten: '@vitristudio' }] }) });
  assert.deepEqual(tg.map((x) => x.id), ['instagram:ca_a', 'instagram:ca_b']); }
const gv = await socialApprove(env, uid, { ids: [await mk('Giờ vàng')], cach: 'gio_vang' }, 'Claude', { targets: PAGES });
assert.ok(gv.data.lich.every((x) => !x.ban_tu_dang));

// Link MCP ngắn
const code = await makeShort(env, 'v3.rat-dai-token');
assert.ok(SHORT_RE.test(code));
assert.equal(await resolveShort(env, code), 'v3.rat-dai-token');
assert.equal(await resolveShort(env, 'khong-phai-ma'), null);
assert.equal(mcpOrigin({ SOCIAL_MCP_ORIGIN: 'https://connect.socialai.dev/' }, 'https://crewzy.x', true), 'https://connect.socialai.dev');
assert.equal(mcpOrigin({ SOCIAL_MCP_ORIGIN: 'https://connect.socialai.dev' }, 'https://crewzy.x', false), 'https://crewzy.x');
assert.equal(mcpOrigin({ SOCIAL_MCP_ORIGIN: 'javascript:alert(1)' }, 'https://crewzy.x', true), 'https://crewzy.x');

// Quét logo, video website → Thư viện + Mẫu tham khảo
const m = findBrandMedia('<link rel="icon" href="/f.png"><img class="site-logo" src="/l.png"><iframe src="https://www.youtube.com/embed/abcdefg"></iframe>', new URL('https://shop.vn/'));
assert.equal(m.logo[0].url, 'https://shop.vn/l.png');
assert.equal(m.video[0].kieu, 'nhung');
const added = [];
const rehost = async (e, u, o, url) => (/f\.png|l\.png|a\.jpg/.test(url) ? { kind: 'image', link: 'https://x.test/api/media/' + url.split('/').pop() } : null);
const scan = await scanBrandMedia(env, 'brand-1', 'https://x.test', { url: 'https://shop.vn/', logo: m.logo, anh: [{ url: 'https://shop.vn/a.jpg' }, { url: 'https://shop.vn/l.png' }], video: m.video },
  { rehost, add: async (e, u, it) => { added.push(it); return 'id'; } });
assert.equal(scan.logo, 'https://x.test/api/media/l.png');
assert.deepEqual(scan.anh, ['https://x.test/api/media/a.jpg'], 'logo không lặp trong ảnh');
assert.equal(added.length, 2);
const b = await getBrand(env, 'brand-1');
assert.deepEqual(b.refs.map((r) => r.ma), ['L1', 'T1', 'V1']);
assert.equal(b.refs[2].link, 'https://www.youtube.com/watch?v=abcdefg');

// Email dashboard
const html = digestHtml({ ngay: '29/11/2026', slot: 22, so: { da_dang: 3, tra_loi: 5, lead: 2, lead_nong: 1, doanh_thu: 1500000, chot: 1 }, gio: Array.from({ length: 24 }, (_, h) => ({ dang: h === 9 ? 2 : 0, tra_loi: h === 20 ? 3 : 0, khach: 0 })),
  bai: [{ luc: new Date().toISOString(), tieu_de: 'Nhà <mới>', kenh: 'Facebook · Q7', link: 'https://facebook.com/1' }], can_goi: [{ ten: 'Anh Nam', sdt: '0909', nguon: 'Facebook', nong: true }], viec: ['Đăng bài: 3'], ngay_mai: ['07:00 Đăng bài'] },
{ origin: 'https://x.test', social: true });
assert.match(html, /Social AI/);
assert.match(html, /Nhà &lt;mới&gt;/, 'chống chèn HTML');
assert.match(html, /tel:0909/);
assert.match(html, /1\.500\.000đ/);

// Chấm quảng cáo: mẫu rẻ giữ, mẫu tiêu nhiều không ra kết quả tắt, mẫu ít dữ liệu chạy thêm
const msg = (n) => [{ action_type: 'onsite_conversion.messaging_conversation_started_7d', value: String(n) }];
assert.equal(resultOf({ actions: msg(4) }).ten, 'tin nhắn');
const sc2 = scoreAds([
  { ad_id: '1', ad_name: 'Video nhà mặt tiền', spend: '200000', impressions: '8000', ctr: '2.1', actions: msg(10) },
  { ad_id: '2', ad_name: 'Ảnh phòng khách', spend: '300000', impressions: '9000', ctr: '1.2', actions: msg(5) },
  { ad_id: '3', ad_name: 'Ảnh mặt bằng', spend: '150000', impressions: '6000', ctr: '0.3', actions: [] },
  { ad_id: '4', ad_name: 'Mẫu mới', spend: '10000', impressions: '400', ctr: '1', actions: [] },
  { ad_id: '5', ad_name: 'Mẫu vừa', spend: '250000', impressions: '7000', ctr: '1.5', actions: msg(8) },
]);
const by = Object.fromEntries(sc2.ads.map((a) => [a.id, a.de_xuat]));
assert.equal(by['1'], 'giu');
assert.equal(by['2'], 'tat', 'đắt hơn 50% trung vị');
assert.equal(by['3'], 'tat', 'tiêu tiền không ra kết quả');
assert.equal(by['4'], 'cho');
assert.equal(sc2.tong.ket_qua, 23);
assert.equal(sc2.tong.tiet_kiem, 450000);
const rep = await adsReport(env, uid, { run: async (e, u, slug) => (slug === 'METAADS_GET_AD_ACCOUNTS' ? { data: { data: [{ id: 'act_9', name: 'TK chính' }] } } : { data: { data: [{ ad_id: '1', ad_name: 'A', spend: '100', impressions: '2000', actions: msg(2) }] } }), ai: async () => '- Dồn ngân sách vào mẫu A vì giá rẻ nhất\n- Thêm 2 mẫu mới' });
assert.equal(rep.dang_xem.id, 'act_9');
assert.equal(rep.chien_luoc.length, 2);

// Bảng Social AI trong chat
assert.equal(SOCIAL_UI_URI, 'ui://social/dang.html');
const ui = socialUiHtml();
assert.match(ui, /Social AI/);
assert.match(ui, /CREWZY_DUYET_HANG_LOAT/);
assert.match(ui, /Đăng ngay/);

// Gỡ tài khoản đã nối: chỉ gỡ được tài khoản của chính khách, Fanpage theo từng tài khoản
{
  const { listAccounts, removeAccount } = await import('../src/lib/socialAccounts.js');
  let accs = [{ id: 'ca_1', createdAt: '2026-11-20T03:00:00Z' }, { id: 'ca_2', createdAt: '2026-11-29T03:00:00Z' }];
  const deleted = [];
  const composio = { connectedAccounts: { list: async () => ({ items: accs }), delete: async (id) => { deleted.push(id); accs = accs.filter((a) => a.id !== id); } } };
  store.set('inbox:acc-1', JSON.stringify({ pages: [{ id: '101', name: 'Trang A', acc: 'ca_1' }, { id: '202', name: 'Trang B', acc: 'ca_2' }] }));
  const l = await listAccounts(env, 'acc-1', 'facebook', { composio, run: async (e, u, slug, args, acc) => { assert.equal(slug, 'FACEBOOK_GET_CURRENT_USER'); return { data: { name: acc === 'ca_1' ? 'Nguyễn Trường Giang' : 'Minh Thùy' } }; } });
  assert.deepEqual(l.items.map((a) => a.ten), ['Nguyễn Trường Giang', 'Minh Thùy'], 'tên thật thay cho Tài khoản 1, 2');
  assert.equal(store.get('accname:ca_1'), 'Nguyễn Trường Giang', 'nhớ tên, lần sau khỏi hỏi lại');
  assert.deepEqual(l.items.map((a) => a.fanpage.map((p) => p.ten)), [['Trang A'], ['Trang B']]);
  const { setPage, offPages } = await import('../src/lib/socialAccounts.js');
  assert.equal((await setPage(env, 'acc-1', '202', false)).ok, true);
  assert.ok((await offPages(env, 'acc-1')).has('202'), 'tắt Fanpage');
  assert.equal((await listAccounts(env, 'acc-1', 'facebook', { composio })).items[1].fanpage[0].bat, false);
  await setPage(env, 'acc-1', '202', true);
  assert.equal((await offPages(env, 'acc-1')).size, 0, 'bật lại');
  assert.match((await setPage(env, 'acc-1', 'abc', false)).error, /không hợp lệ/);
  assert.match((await removeAccount(env, 'acc-1', 'facebook', 'ca_khac', { composio })).error, /không thuộc/);
  assert.equal(deleted.length, 0);
  assert.equal((await removeAccount(env, 'acc-1', 'facebook', 'ca_2', { composio })).ok, true);
  assert.deepEqual(deleted, ['ca_2']);
  assert.deepEqual(JSON.parse(store.get('inbox:acc-1')).pages, [], 'đọc lại Fanpage sau khi gỡ');
  assert.match((await listAccounts(env, 'acc-1', '../x', { composio })).error, /không hợp lệ/);
}

// Instagram bằng code + đổi PNG → JPEG + bài 30 ngày quá giờ / kẹt Trợ lý được đăng lại lệch 2 phút
{
  const { publishInstagram, jpegLink, prepareDue } = await import('../src/lib/postNow.js');
  const r2 = new Map([['media/abc', new Uint8Array([1, 2, 3])]]);
  const MEDIA = { async head(k) { return r2.has(k) ? {} : null; }, async get(k) { return r2.has(k) ? { body: new Response(r2.get(k)).body } : null; }, async put(k, v) { r2.set(k, v); } };
  const IMAGES = { input() { return { output: async (o) => { assert.equal(o.format, 'image/jpeg'); return { response: () => new Response(new Uint8Array([9])) }; } }; } };
  const envI = { ...env, MEDIA, IMAGES };
  assert.equal(await jpegLink(envI, 'https://x.test/api/media/abc.png'), 'https://x.test/api/media/abcj.jpg');
  assert.ok(r2.has('media/abcj'));
  assert.equal(await jpegLink(envI, 'https://x.test/api/media/abc.jpg'), 'https://x.test/api/media/abc.jpg', 'JPEG giữ nguyên');
  const calls2 = [];
  const igRun = async (e, u, slug, args) => { calls2.push({ slug, args }); return slug === 'INSTAGRAM_GET_USER_INFO' ? { data: { id: '178' } } : slug === 'INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH' ? { data: { id: '999', permalink: 'https://www.instagram.com/p/AbC/' } } : { data: { id: 'c1' } }; };
  const out = await publishInstagram(envI, uid, { ket_qua: { noi_dung: 'Bài IG', media: [{ loai: 'image', link: 'https://x.test/api/media/abc.png' }] } }, { run: igRun });
  assert.deepEqual(calls2.map((c) => c.slug), ['INSTAGRAM_GET_USER_INFO', 'INSTAGRAM_POST_IG_USER_MEDIA', 'INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH']);
  assert.equal(calls2[1].args.image_url, 'https://x.test/api/media/abcj.jpg', 'Instagram nhận JPEG');
  assert.equal(calls2[2].args.creation_id, 'c1');
  assert.equal(out.link, 'https://www.instagram.com/p/AbC/');
  // PUBLISH không trả permalink → hỏi lại INSTAGRAM_GET_IG_MEDIA bằng đúng tài khoản
  { const c3 = [];
    const run3 = async (e, u, slug, args, acc) => { c3.push({ slug, acc }); return slug === 'INSTAGRAM_GET_USER_INFO' ? { data: { id: '178' } } : slug === 'INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH' ? { data: { id: '555' } } : slug === 'INSTAGRAM_GET_IG_MEDIA' ? { data: { id: '555', permalink: 'https://www.instagram.com/p/Real/' } } : { data: { id: 'c9' } }; };
    const o3 = await publishInstagram(envI, uid, { dich: { nen: 'instagram', acc: 'ca_b' }, ket_qua: { noi_dung: 'x', media: [{ loai: 'image', link: 'https://x.test/a.jpg' }] } }, { run: run3 });
    assert.equal(o3.link, 'https://www.instagram.com/p/Real/', 'có link bài thật');
    assert.ok(c3.every((c) => c.acc === 'ca_b'), 'mọi lệnh chạy đúng tài khoản'); }
  calls2.length = 0;
  await publishInstagram(envI, uid, { ket_qua: { noi_dung: 'Carousel', media: [{ loai: 'image', link: 'https://x.test/a.jpg' }, { loai: 'image', link: 'https://x.test/b.jpg' }] } }, { run: igRun });
  assert.equal(calls2[1].slug, 'INSTAGRAM_CREATE_CAROUSEL_CONTAINER');

  // 3 bài IG đã quá giờ (giống bài 30 ngày): 1 bài kẹt ở Trợ lý quá 40 phút, 2 bài chưa xếp → xếp lại lệch 2 phút, đăng bằng code
  const U = 'ig-late';
  const t = Date.now();
  const mkIg = async (title, gio, xep) => {
    const [j] = await createJobs(env, U, [{ tieu_de: title, yeu_cau: 'x' }]);
    await submitResult(env, U, 'https://x.test', { id: j.id, tieu_de: title, loai: 'bai_dang', noi_dung: title, media: ['https://x.test/api/media/abc.jpg'], kenh: ['Instagram · Bảng tin 4:5'], trang_thai: 'cho_duyet' });
    const all = await listJobs(env, U); const k = all.find((x) => x.id === j.id); k.trang_thai = 'da_duyet'; k.gio_dang = new Date(gio).toISOString(); if (xep) k.xep_dang = new Date(xep).toISOString();
    store.set('jobs:' + U, JSON.stringify(all)); return j.id;
  };
  const a1 = await mkIg('IG 1', t - 4 * 86400e3, t - 4 * 86400e3);
  await mkIg('IG 2', t - 3 * 86400e3);
  await mkIg('IG 3', t - 2 * 86400e3);
  const n = await prepareDue(env, U, { nowMs: t, targets: [{ id: 'instagram', ten: 'Instagram', nen: 'instagram' }] });
  assert.equal(n, 3);
  let J = await listJobs(env, U);
  const gios = J.filter((x) => x.trang_thai === 'da_duyet').map((x) => Date.parse(x.gio_dang) - t).sort((p, q) => p - q);
  assert.deepEqual(gios, [0, GAP_MS, 2 * GAP_MS], 'quá giờ → lệch 2 phút từ bây giờ');
  assert.equal(J.find((x) => x.id === a1).thu_lai, 1);
  calls2.length = 0;
  const rr = await runDueForUser(env, U, { nowMs: t + 1000, run: igRun, prepare: false });
  assert.equal(rr.done.length, 1, 'mỗi lượt chỉ bài tới giờ');
  assert.equal(calls2[1].args.image_url, 'https://x.test/api/media/abc.jpg');
  J = await listJobs(env, U);
  assert.equal(J.filter((x) => x.trang_thai === 'da_dang').length, 1);
}

// Đọc web dự phòng: trang chạy bằng JavaScript (ít chữ) → đọc lại qua Jina Reader
{
  const { readWebsite } = await import('../src/lib/webRead.js');
  const old = globalThis.fetch;
  globalThis.fetch = async (u) => (String(u).startsWith('https://r.jina.ai/')
    ? Response.json({ data: { title: 'Shop Hoa Lan', description: 'Hoa lan', content: '# Shop Hoa Lan\n\n' + 'Chuyên hoa lan hồ điệp giao tận nơi. '.repeat(12) + '\n![Lan](https://shop.vn/lan.jpg)' } })
    : new Response('<html><body><div id=app></div></body></html>', { headers: { 'content-type': 'text/html' } }));
  const r = await readWebsite('https://shop.vn', { fallback: true, env: {} });
  assert.equal(r.data.tieu_de, 'Shop Hoa Lan');
  assert.ok(r.data.chu.length > 300, 'đọc được chữ của trang JavaScript');
  assert.equal(r.data.anh[0].url, 'https://shop.vn/lan.jpg');
  assert.equal((await readWebsite('https://shop.vn', { fallback: true, env: { WEB_FALLBACK: 'off' } })).data.chu.length, 0, 'tắt được');
  globalThis.fetch = old;
}

// YOUTUBE BẰNG CODE (12/12): đăng ngay không qua AI, link thật, sai thì lỗi hiện ở phiếu
{
  assert.ok(CODE_POST.includes('youtube'), 'YouTube thuộc nhóm đăng bằng code');
  const U = 'yt-1';
  const [j] = await createJobs(env, U, [{ tieu_de: 'Video nhà mới', yeu_cau: 'x', nguon: 'social' }]);
  await submitResult(env, U, 'https://x.test', { id: j.id, tieu_de: 'Video nhà mới', loai: 'bai_dang', noi_dung: 'Khám phá nhà mới quận 7 #nhamo #quan7\nBÌNH LUẬN ĐẦU TIÊN: xem thêm', media: ['https://x.test/api/media/v1.mp4'], kenh: ['YouTube'], trang_thai: 'cho_duyet' });
  const tY = Date.now();
  const scY = await schedulePerTarget(env, U, [j.id], [{ id: 'youtube', ten: 'YouTube', nen: 'youtube' }], tY, 'Bạn', tY);
  assert.equal(scY.lich.length, 1);
  const callsY = [];
  const runY = async (e, u, slug, args, acc) => { callsY.push({ slug, args, acc }); return { data: { id: 'dQw4w9WgXcQ' } }; };
  const rrY = await runDueForUser(env, U, { nowMs: tY + 1000, run: runY });
  assert.equal(rrY.done.length, 1, 'YouTube đăng bằng code');
  assert.equal(rrY.rest.length, 0, 'không chuyển Trợ lý AI');
  assert.equal(callsY[0].slug, 'YOUTUBE_UPLOAD_VIDEO');
  assert.equal(callsY[0].args.title, 'Video nhà mới');
  assert.ok(!/BÌNH LUẬN ĐẦU TIÊN/.test(callsY[0].args.description), 'mô tả bỏ phần bình luận đầu');
  assert.deepEqual(callsY[0].args.tags, ['nhamo', 'quan7'], 'tags từ hashtag');
  assert.equal(callsY[0].args.privacyStatus, 'public');
  assert.equal(callsY[0].args.categoryId, '22');
  assert.equal(callsY[0].args.videoFilePath, 'https://x.test/api/media/v1.mp4');
  let JY = await listJobs(env, U);
  assert.equal(JY[0].trang_thai, 'da_dang');
  assert.equal(JY[0].ket_qua.lien_ket.slice(-1)[0], 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'link YouTube thật');

  // Không có video → lỗi rõ ở phiếu, không gọi công cụ
  await assert.rejects(publishYouTube(env, U, { tieu_de: 'X', ket_qua: { noi_dung: 'y', media: [{ loai: 'image', link: 'https://x.test/a.jpg' }] } }, { run: runY }), /cần 1 video/);

  // Duyệt đăng ngay từ chat: YouTube có giờ (code đăng) chứ không phải "bạn tự đăng"
  const [j2] = await createJobs(env, U, [{ tieu_de: 'Video 2', yeu_cau: 'x', nguon: 'social' }]);
  await submitResult(env, U, 'https://x.test', { id: j2.id, tieu_de: 'Video 2', loai: 'bai_dang', noi_dung: 'nội dung', media: ['https://x.test/api/media/v2.mp4'], kenh: ['YouTube'], trang_thai: 'cho_duyet' });
  const ap = await socialApprove(env, U, { ids: [j2.id], cach: 'dang_ngay' }, 'Khách', { targets: [{ id: 'youtube', ten: 'YouTube', nen: 'youtube' }], postNow: async () => null });
  assert.equal(ap.data.lich[0].ban_tu_dang, false, 'đăng ngay: YouTube do Social AI đăng bằng code');
}

// TIKTOK BẰNG CODE QUA UPLOAD-POST (12/12): lấy hồ sơ → đăng async (idempotency) → hỏi trạng thái lấy link thật
{
  assert.ok(CODE_POST.includes('upload_post'), 'TikTok thuộc nhóm đăng bằng code');
  const U = 'tt-1';
  const TT_LINK = 'https://www.tiktok.com/@shopnhaxinh/video/7390000000000000001';
  const mkTT = async (title, media) => {
    const [j] = await createJobs(env, U, [{ tieu_de: title, yeu_cau: 'x', nguon: 'social' }]);
    await submitResult(env, U, 'https://x.test', { id: j.id, tieu_de: title, loai: 'bai_dang', noi_dung: title + ' hay lắm\nBÌNH LUẬN ĐẦU TIÊN: xem thêm', media, kenh: ['TikTok'], trang_thai: 'cho_duyet' });
    return j.id;
  };
  const ttRun = (calls, profiles) => async (e, u, slug, args) => {
    calls.push({ slug, args });
    if (slug === 'UPLOAD_POST_LIST_PROFILES') return { data: JSON.stringify({ profiles }) };
    if (slug === 'UPLOAD_POST_PUBLISH_POST') return { data: { request_id: 'req-tt-1' } };
    if (slug === 'UPLOAD_POST_GET_UPLOAD_STATUS') return { data: JSON.stringify({ status: 'completed', results: [{ platform: 'tiktok', url: TT_LINK }] }) };
    throw new Error('slug lạ ' + slug);
  };

  // Video: đủ luồng, link thật về phiếu, không qua AI
  const idT1 = await mkTT('TikTok 1', ['https://x.test/api/media/t1.mp4']);
  const tT = Date.now();
  await schedulePerTarget(env, U, [idT1], [{ id: 'upload_post', ten: 'TikTok', nen: 'upload_post' }], tT, 'Bạn', tT);
  const callsT = [];
  const rrT = await runDueForUser(env, U, { nowMs: tT + 1000, run: ttRun(callsT, [{ username: 'shopnhaxinh', connected: ['tiktok'] }]) });
  assert.equal(rrT.done.length, 1, 'TikTok đăng bằng code');
  assert.equal(rrT.rest.length, 0, 'không chuyển Trợ lý AI');
  assert.deepEqual(callsT.map((c) => c.slug), ['UPLOAD_POST_LIST_PROFILES', 'UPLOAD_POST_PUBLISH_POST', 'UPLOAD_POST_GET_UPLOAD_STATUS']);
  assert.equal(callsT[1].args.profile_username, 'shopnhaxinh');
  assert.deepEqual(callsT[1].args.platforms, ['tiktok']);
  assert.equal(callsT[1].args.content_type, 'video');
  assert.equal(callsT[1].args.video, 'https://x.test/api/media/t1.mp4');
  assert.equal(callsT[1].args.idempotency_key, idT1, 'chống đăng trùng khi đăng lại');
  assert.ok(!/BÌNH LUẬN ĐẦU TIÊN/.test(callsT[1].args.description), 'mô tả bỏ phần bình luận đầu');
  assert.equal(callsT[2].args.request_id, 'req-tt-1');
  let JT = await listJobs(env, U);
  assert.equal(JT.find((j) => j.id === idT1).ket_qua.lien_ket.slice(-1)[0], TT_LINK, 'link TikTok thật');

  // Ảnh: content_type photos
  const outP = await publishTikTok(env, U, { id: 'job-anh', tieu_de: 'Ảnh TikTok', dich: { nen: 'upload_post' }, ket_qua: { noi_dung: 'ảnh đẹp', media: [{ loai: 'image', link: 'https://x.test/api/media/p1.jpg' }, { loai: 'image', link: 'https://x.test/api/media/p2.jpg' }] } }, { run: ttRun([], [{ profile_username: 'shop2' }]), sleep: async () => {} });
  assert.equal(outP.link, TT_LINK);

  // Chưa có hồ sơ Upload-Post → lỗi rõ, không gọi đăng
  await assert.rejects(publishTikTok(env, U, { id: 'job-x', tieu_de: 'X', ket_qua: { noi_dung: 'y', media: [{ loai: 'video', link: 'https://x.test/v.mp4' }] } }, { run: ttRun([], []), sleep: async () => {} }), /hồ sơ Upload-Post/);

  // Upload-Post báo thất bại → lỗi mang lý do
  const failRun = async (e, u, slug) => {
    if (slug === 'UPLOAD_POST_LIST_PROFILES') return { data: { profiles: [{ username: 'shop1' }] } };
    if (slug === 'UPLOAD_POST_PUBLISH_POST') return { data: { request_id: 'r2' } };
    return { data: { status: 'failed', error: 'TikTok từ chối: video quá dài' } };
  };
  await assert.rejects(publishTikTok(env, U, { id: 'job-f', tieu_de: 'F', ket_qua: { noi_dung: 'y', media: [{ loai: 'video', link: 'https://x.test/v.mp4' }] } }, { run: failRun, sleep: async () => {} }), /thất bại/);

  // Duyệt đăng ngay từ chat: TikTok có giờ (code đăng) chứ không phải bạn tự đăng
  const idT2 = await mkTT('TikTok 2', ['https://x.test/api/media/t2.mp4']);
  const apT = await socialApprove(env, U, { ids: [idT2], cach: 'dang_ngay' }, 'Khách', { targets: [{ id: 'upload_post', ten: 'TikTok', nen: 'upload_post' }], postNow: async () => null });
  assert.equal(apT.data.lich[0].ban_tu_dang, false, 'đăng ngay: TikTok do Social AI đăng bằng code qua Upload-Post');
}

console.log('postnow: OK');
