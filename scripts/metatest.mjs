// App Meta riêng: chọn auth config theo công tắc + 2 địa chỉ gọi lại của Meta. Chạy: node scripts/metatest.mjs
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { ownAuthConfigs, parseSignedRequest, handleMeta } from '../src/lib/metaApp.js';

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const SECRET = 'app_secret_test';
function signed(data, secret = SECRET) {
  const payload = b64u(JSON.stringify(data));
  return b64u(createHmac('sha256', secret).update(payload).digest()) + '.' + payload;
}

const store = new Map();
const KV = { async get(k, o) { const v = store.get(k); if (v == null) return null; return (o === 'json' || (o && o.type === 'json')) ? JSON.parse(v) : v; }, async put(k, v) { store.set(k, v); } };
const CFG = JSON.stringify({ facebook: 'ac_fbOwn123', instagram: 'ac_igOwn456', tiktok: 'ac_xx99', metaads: 'sai' });
const env = { KV, ADMIN_EMAILS: 'chu@example.com', META_APP_SECRET: SECRET, OWN_AUTH_CONFIGS_JSON: CFG, PUBLIC_ORIGIN: 'https://crewzy.test' };

// Công tắc: mặc định chỉ admin, all cho mọi người, off tắt; bỏ nền tảng không phải Meta và mã sai
assert.deepEqual(ownAuthConfigs(env, 'chu@example.com'), { facebook: 'ac_fbOwn123', instagram: 'ac_igOwn456' });
assert.deepEqual(ownAuthConfigs(env, 'khach@example.com'), {});
assert.deepEqual(ownAuthConfigs({ ...env, OWN_APP_FOR: 'all' }, 'khach@example.com').facebook, 'ac_fbOwn123');
assert.deepEqual(ownAuthConfigs({ ...env, OWN_APP_FOR: 'off' }, 'chu@example.com'), {});
assert.deepEqual(ownAuthConfigs({ ...env, OWN_AUTH_CONFIGS_JSON: '{hỏng' }, 'chu@example.com'), {});
assert.deepEqual(ownAuthConfigs({ ADMIN_EMAILS: 'chu@example.com' }, 'chu@example.com'), {}, 'chưa đặt biến = như cũ');

// signed_request: đúng chữ ký mới nhận
const good = signed({ algorithm: 'HMAC-SHA256', user_id: '1234567890', issued_at: 1 });
assert.equal((await parseSignedRequest(good, SECRET)).user_id, '1234567890');
assert.equal(await parseSignedRequest(signed({ algorithm: 'HMAC-SHA256', user_id: '1' }, 'khac'), SECRET), null);
assert.equal(await parseSignedRequest('rac', SECRET), null);
assert.equal(await parseSignedRequest(signed({ algorithm: 'NONE', user_id: '1' }), SECRET), null);

const post = (path, body) => handleMeta(new Request('https://x' + path, { method: 'POST', body: new URLSearchParams({ signed_request: body }) }), env);

// Xoá dữ liệu: trả url + mã, tra cứu được trạng thái
let r = await post('/api/meta/data-deletion', good);
assert.equal(r.status, 200);
const j = await r.json();
assert.match(j.confirmation_code, /^[A-Z0-9]{8}$/);
assert.equal(j.url, 'https://crewzy.test/xoa-du-lieu.html?ma=' + j.confirmation_code);
r = await handleMeta(new Request('https://x/api/meta/data-deletion?ma=' + j.confirmation_code.toLowerCase()), env);
assert.equal((await r.json()).trang_thai, 'da_nhan');
assert.equal((await handleMeta(new Request('https://x/api/meta/data-deletion?ma=KHONGCO1'), env)).status, 404);
assert.equal(JSON.parse(store.get('metadelidx')).length, 1);

// Chữ ký sai / thiếu khoá → từ chối, không ghi gì
assert.equal((await post('/api/meta/data-deletion', signed({ algorithm: 'HMAC-SHA256', user_id: '9' }, 'khac'))).status, 400);
assert.equal((await handleMeta(new Request('https://x/api/meta/deauthorize', { method: 'POST', body: new URLSearchParams({ signed_request: good }) }), { KV })).status, 503);
assert.equal(JSON.parse(store.get('metadelidx')).length, 1);

// Gỡ app
r = await post('/api/meta/deauthorize', good);
assert.equal(r.status, 200);
assert.ok(store.get('metadeauth:1234567890'));

console.log('metatest OK');
