// Kênh mới của Social (30/11): X/Threads qua Upload-Post. Chạy: node scripts/channeltest.mjs
import assert from 'node:assert/strict';
import { socialTargets, expandTargets, slugOf } from '../src/lib/postNow.js';

const store = new Map();
const KV = { async get(k, o) { const v = store.get(k); if (v == null) return null; return (o === 'json' || (o && o.type === 'json')) ? JSON.parse(v) : v; }, async put(k, v) { store.set(k, v); } };
const env = { KV };

assert.equal(slugOf('X (Twitter)'), 'x');
assert.equal(slugOf('Twitter'), 'x');
assert.equal(slugOf('Instagram'), 'instagram', 'không nhầm Instagram thành X');
assert.equal(slugOf('Pinterest'), 'pinterest');

// Có Upload-Post → thêm X, Threads
let t = await socialTargets(env, 'u1', { connected: { upload_post: 1, linkedin: 1 } });
assert.deepEqual(t.map((x) => x.id), ['upload_post', 'linkedin', 'x', 'threads']);
assert.equal(t.find((x) => x.id === 'x').qua, 'upload_post');
// Threads nối thẳng thì không thêm bản qua Upload-Post
t = await socialTargets(env, 'u1', { connected: { upload_post: 1, threads: 1 } });
assert.equal(t.filter((x) => x.nen === 'threads').length, 1);
assert.equal(t.find((x) => x.nen === 'threads').qua, undefined);
// Không Upload-Post → không có X
t = await socialTargets(env, 'u1', { connected: { linkedin: 1 } });
assert.ok(!t.some((x) => x.nen === 'x'));

// Tên kênh từ bài → đúng đích; khách chọn trong bảng → đúng đích
t = await socialTargets(env, 'u1', { connected: { upload_post: 1, linkedin: 1 } });
assert.deepEqual(expandTargets(['TikTok', 'X (Twitter)'], t).map((x) => x.id), ['upload_post', 'x']);
assert.deepEqual(expandTargets([], t, ['threads', 'linkedin']).map((x) => x.id), ['linkedin', 'threads']);
console.log('channeltest OK');
