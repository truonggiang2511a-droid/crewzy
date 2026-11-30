// Kênh mới của Social (30/11): X/Threads/Bluesky qua Upload-Post, Reddit, Telegram. Chạy: node scripts/channeltest.mjs
import assert from 'node:assert/strict';
import { socialTargets, expandTargets, slugOf } from '../src/lib/postNow.js';

const store = new Map();
const KV = { async get(k, o) { const v = store.get(k); if (v == null) return null; return (o === 'json' || (o && o.type === 'json')) ? JSON.parse(v) : v; }, async put(k, v) { store.set(k, v); } };
const env = { KV };

assert.equal(slugOf('X (Twitter)'), 'x');
assert.equal(slugOf('Twitter'), 'x');
assert.equal(slugOf('Bluesky'), 'bluesky');
assert.equal(slugOf('Telegram (kênh)'), 'telegram');
assert.equal(slugOf('Reddit'), 'reddit');
assert.equal(slugOf('Instagram'), 'instagram', 'không nhầm Instagram thành X');
assert.equal(slugOf('Pinterest'), 'pinterest');

// Có Upload-Post → thêm X, Threads, Bluesky; Reddit + Telegram nối thẳng
let t = await socialTargets(env, 'u1', { connected: { upload_post: 1, reddit: 1, telegram: 1 } });
assert.deepEqual(t.map((x) => x.id), ['upload_post', 'reddit', 'telegram', 'x', 'threads', 'bluesky']);
assert.equal(t.find((x) => x.id === 'x').qua, 'upload_post');
// Threads nối thẳng thì không thêm bản qua Upload-Post
t = await socialTargets(env, 'u1', { connected: { upload_post: 1, threads: 1 } });
assert.equal(t.filter((x) => x.nen === 'threads').length, 1);
assert.equal(t.find((x) => x.nen === 'threads').qua, undefined);
// Không Upload-Post → không có X/Bluesky
t = await socialTargets(env, 'u1', { connected: { reddit: 1 } });
assert.ok(!t.some((x) => x.nen === 'x' || x.nen === 'bluesky'));

// Tên kênh từ bài → đúng đích; khách chọn trong bảng → đúng đích
t = await socialTargets(env, 'u1', { connected: { upload_post: 1, reddit: 1 } });
assert.deepEqual(expandTargets(['TikTok', 'X (Twitter)', 'Bluesky'], t).map((x) => x.id), ['upload_post', 'x', 'bluesky']);
assert.deepEqual(expandTargets([], t, ['threads', 'reddit']).map((x) => x.id), ['reddit', 'threads']);
console.log('channeltest OK');
