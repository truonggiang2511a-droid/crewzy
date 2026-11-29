// Kiểm tra chọn tài khoản khi thương hiệu phụ nối nhiều tài khoản cùng nền tảng (29/11/2026).
import assert from 'node:assert/strict';
import { multiExecuteAs, listConnectionsAs, pickAccount, toolkitOf } from '../src/lib/mcpBrand.js';

const env = { KV: { get: async () => null, put: async () => {} } };
const IG = [
  { id: 'ca_ig1', so: 1, ten: '@traingoansogaihu' },
  { id: 'ca_ig2', so: 2, ten: '@crewzy.ai' },
];
const listAccounts = async (_env, _uid, tk) => ({ items: tk === 'instagram' ? IG : [] });
const listAccountIds = async (_env, _uid, tk) => (tk === 'instagram' ? IG.map((a) => a.id) : []);
const calls = [];
const run = async (slug, args, acc) => { calls.push({ slug, acc }); return { successful: true, data: { ok: true, acc } }; };
const deps = { listAccounts, listAccountIds };

// toolkitOf / pickAccount
assert.equal(toolkitOf('INSTAGRAM_POST_IG_USER_MEDIA_PUBLISH'), 'instagram');
assert.equal(toolkitOf('GOOGLESHEETS_BATCH_GET'), 'googlesheets');
assert.equal(pickAccount(IG, '2').id, 'ca_ig2');
assert.equal(pickAccount(IG, 'ca_ig1').id, 'ca_ig1');
assert.equal(pickAccount(IG, '@crewzy.ai').id, 'ca_ig2');
assert.equal(pickAccount(IG, 'CREWZY.AI').id, 'ca_ig2');
assert.equal(pickAccount(IG, 'khongco'), null);
assert.equal(pickAccount(IG, ''), null);

// 1) Ghi account theo tên → chạy đúng connectedAccountId
let r = await multiExecuteAs(env, 'u-b3', { tools: [{ tool_slug: 'INSTAGRAM_GET_USER_INFO', account: '@crewzy.ai', arguments: { ig_user_id: 'me' } }] }, run, deps);
assert.equal(calls.at(-1).acc, 'ca_ig2');
assert.equal(r.data.results[0].successful, true);
assert.equal(r.data.results[0].tai_khoan, '@crewzy.ai');

// 2) Ghi account theo số thứ tự
await multiExecuteAs(env, 'u-b3', { tools: [{ tool_slug: 'INSTAGRAM_GET_USER_INFO', account: '1', arguments: {} }] }, run, deps);
assert.equal(calls.at(-1).acc, 'ca_ig1');

// 3) Account không khớp → KHÔNG chạy, báo danh sách
const before = calls.length;
r = await multiExecuteAs(env, 'u-b3', { tools: [{ tool_slug: 'INSTAGRAM_GET_USER_INFO', account: '@nguoila', arguments: {} }] }, run, deps);
assert.equal(calls.length, before, 'không được chạy bằng tài khoản mặc định khi account sai');
assert.equal(r.data.results[0].successful, false);
assert.match(r.data.results[0].error, /@traingoansogaihu/);
assert.match(r.data.results[0].error, /ca_ig2/);

// 4) Không ghi account → chạy tài khoản mặc định + nhắc có nhiều tài khoản
r = await multiExecuteAs(env, 'u-b3', { tools: [{ tool_slug: 'INSTAGRAM_GET_USER_INFO', arguments: {} }] }, run, deps);
assert.equal(calls.at(-1).acc, '');
assert.match(r.data.ghi_chu, /instagram có nhiều tài khoản/);

// 5) Nền tảng 1 tài khoản → không nhắc
r = await multiExecuteAs(env, 'u-b3', { tools: [{ tool_slug: 'GMAIL_GET_PROFILE', arguments: {} }] }, run, deps);
assert.doesNotMatch(r.data.ghi_chu, /nhiều tài khoản/);

// 6) MANAGE_CONNECTIONS list ở thương hiệu phụ → trả danh sách; add/remove → null (giữ lời nhắc vào trang Kết nối)
const l = await listConnectionsAs(env, 'u-b3', { toolkits: [{ name: 'instagram', action: 'list' }] }, deps);
assert.equal(l.data.tai_khoan.instagram.length, 2);
assert.equal(l.data.tai_khoan.instagram[1].account, 'ca_ig2');
assert.equal(l.data.tai_khoan.instagram[1].ten, '@crewzy.ai');
assert.equal(await listConnectionsAs(env, 'u-b3', { toolkits: [{ name: 'instagram', action: 'add' }] }, deps), null);
assert.equal(await listConnectionsAs(env, 'u-b3', { toolkits: [{ name: 'instagram', action: 'remove', account_id: 'ca_ig1' }] }, deps), null);

console.log('accounttest: OK');
