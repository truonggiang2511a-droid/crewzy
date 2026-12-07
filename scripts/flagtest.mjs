// Cờ tính năng (src/lib/flags.js): node scripts/flagtest.mjs
import assert from 'node:assert/strict';
import { flagOn, flagsFor, bucket } from '../src/lib/flags.js';

const env = (flags, extra = {}) => ({ FLAGS_JSON: JSON.stringify(flags), ADMIN_EMAILS: 'giang@x.com, boss@y.com', ...extra });

assert.equal(flagOn({}, 'moi', { uid: 'u1' }), false, 'không khai báo → tắt (code cũ chạy)');
assert.equal(flagOn({ FLAGS_JSON: '{hỏng' }, 'moi', { uid: 'u1' }), false, 'JSON hỏng → mọi cờ tắt, không lỗi');
assert.equal(flagOn(env({ moi: { pct: 0 } }), 'moi', { uid: 'u1', email: 'GIANG@x.com' }), true, 'admin luôn bật để thử trước');
assert.equal(flagOn(env({ moi: { pct: 0, admin: false } }), 'moi', { uid: 'u1', email: 'giang@x.com' }), false, 'admin:false thì admin cũng như khách');
assert.equal(flagOn(env({ moi: { pct: 0 } }), 'moi', { uid: 'u1', email: 'khach@z.com' }), false, 'pct 0 → khách thường tắt');
assert.equal(flagOn(env({ moi: { emails: ['Khach@z.com'] } }), 'moi', { uid: 'u1', email: 'khach@z.com' }), true, 'bật riêng theo email');
assert.equal(flagOn(env({ moi: { uids: ['u7'] } }), 'moi', { uid: 'u7' }), true, 'bật riêng theo uid');
assert.equal(flagOn(env({ moi: { pct: 100, tat: true } }), 'moi', { uid: 'u1', email: 'giang@x.com' }), false, 'tắt khẩn thắng tất cả, kể cả admin');
assert.equal(flagOn(env({ moi: { pct: 100 } }), 'moi', {}), true, 'pct 100 → bật cả khi chưa đăng nhập');
assert.equal(flagOn(env({ moi: { pct: 50 } }), 'moi', {}), false, 'chưa có uid và pct < 100 → tắt');

// Tỷ lệ gần đúng và ổn định: tăng 5% → 25% thì nhóm 5% cũ vẫn được bật.
const uids = Array.from({ length: 4000 }, (_, i) => 'g-' + (100000 + i * 7919));
const on = (pct) => new Set(uids.filter((u) => flagOn(env({ moi: { pct } }), 'moi', { uid: u })));
const p5 = on(5), p25 = on(25);
assert.ok(p5.size > 4000 * 0.03 && p5.size < 4000 * 0.07, '5% ≈ 5% khách (' + p5.size + '/4000)');
assert.ok(p25.size > 4000 * 0.21 && p25.size < 4000 * 0.29, '25% ≈ 25% khách (' + p25.size + '/4000)');
assert.ok([...p5].every((u) => p25.has(u)), 'tăng % không làm khách đã bật bị tắt');
assert.equal(bucket('moi', 'u1'), bucket('moi', 'u1'), 'cùng khách luôn cùng nhóm');
assert.notDeepEqual(uids.slice(0, 50).map((u) => bucket('a', u)), uids.slice(0, 50).map((u) => bucket('b', u)), 'mỗi cờ chia nhóm khác nhau');

assert.deepEqual(flagsFor(env({ a: { pct: 100 }, b: { tat: true } }), { uid: 'u1' }), { a: true, b: false }, 'flagsFor trả mọi cờ cho trình duyệt');
console.log('flagtest OK');
