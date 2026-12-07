// MẪU TEST TÁI HIỆN LỖI (mẹo 9) — chép thành scripts/<khu-vuc>test.mjs rồi thêm vào "test" trong package.json.
// Thứ tự: viết test → chạy thấy ĐỎ đúng chỗ lỗi → sửa code → XANH → npm test toàn bộ.
// Mẹo: cố định đồng hồ bằng Date.now = () => <mốc> để test không hỏng khi ngày thật trôi qua.
import assert from 'node:assert/strict';
// import { hamCanThu } from '../src/lib/<file>.js';

// KV giả trong bộ nhớ (đủ cho phần lớn src/lib dùng env.KV)
const mem = new Map();
const KV = {
  get: async (k, o) => { const v = mem.get(k); return v == null ? null : (o?.type === 'json' ? JSON.parse(v) : v); },
  put: async (k, v) => { mem.set(k, String(v)); },
  delete: async (k) => { mem.delete(k); },
};
const env = { KV, TEST_OFFLINE: '1' };
const NOW = Date.parse('2026-12-07T03:00:00Z'); // 10:00 giờ VN
Date.now = () => NOW;

// LỖI: <Giang báo gì, ngày nào>. NGUYÊN NHÂN GỐC: <…>
// const kq = await hamCanThu(env, 'u1', { ... });
// assert.equal(kq.data.x, 'đúng', 'mô tả hành vi đúng');

console.log('<ten>test OK');
