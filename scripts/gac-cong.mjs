// MẸO 7 · Quét thay đổi của nhánh hiện tại so với origin/main, liệt kê chỗ có thể đụng quảng cáo/chuyển đổi/thanh toán/dữ liệu khách.
// Subagent gac-cong đọc kết quả này rồi xét từng mục. Chạy tay: node scripts/gac-cong.mjs [nhánh-gốc]
import { spawnSync } from 'node:child_process';

const base = process.argv[2] || 'origin/main';
const git = (...a) => spawnSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20 }).stdout || '';
spawnSync('git', ['fetch', '--quiet', 'origin', 'main']);
const range = `${base}...HEAD`;
const files = git('diff', '--name-status', range).trim().split('\n').filter(Boolean).map((l) => { const [s, ...p] = l.split('\t'); return { s, f: p.at(-1), old: p[0] }; });
const diff = git('diff', '-U0', range);
if (!files.length) { console.log(`Không có thay đổi so với ${base}.`); process.exit(0); }

const hits = [];
const add = (nhom, muc, chi_tiet) => hits.push({ nhom, muc, chi_tiet });

// 1) Từng dòng thêm/bớt chạm từ khoá nhạy cảm
const RULES = [
  ['CHUYỂN ĐỔI', /\b(fbq|ttq|gtag|dataLayer|_fbp|_fbc|event_id|capi|conversion|pixel|zaloPixel|CompleteRegistration|Purchase|\bLead\b|InitiateCheckout|utm_)/i],
  ['THANH TOÁN', /\b(sepay|billing|PLANS_JSON|TOPUPS_JSON|PRICES_JSON|PLAN_FEATURES|credits?\b|charge\(|grant\(|vietqr)/i],
  ['XÁC THỰC', /\b(resolveUid|readSession|SESSION_SECRET|verifyGoogleIdToken|ADMIN_EMAILS)\b/],
  ['KHOÁ BÍ MẬT', /\b(ak_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{10,}|xox[bp]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,})/],
  ['DỮ LIỆU', /\b(DROP\s+TABLE|DROP\s+COLUMN|DELETE\s+FROM|TRUNCATE|RENAME\s+(TO|COLUMN))\b/i],
];
let file = '';
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) { file = line.slice(6); continue; }
  if (!/^[+-][^+-]/.test(line)) continue;
  if (file === 'package.json' && /"test":/.test(line)) continue; // thêm/bớt file test
  // Tài liệu, test, bộ công cụ: chỉ soi khoá bí mật (từ khoá ở đó là mô tả, không chạy thật)
  const noCode = /^(\.claude\/|docs\/)|\.md$|test\.mjs$|^scripts\/(gac-cong|_mau-test-loi)\.mjs$/.test(file);
  for (const [nhom, re] of RULES) if ((!noCode || nhom === 'KHOÁ BÍ MẬT') && re.test(line)) add(nhom, file, `${line[0] === '+' ? 'thêm' : 'BỎ'}: ${line.slice(1).trim().slice(0, 140)}`);
}
// 2) Theo file
for (const { s, f, old } of files) {
  if (/^D/.test(s) && f.startsWith('public/')) add('TRANG QUẢNG CÁO', f, 'XOÁ file công khai — link quảng cáo/khách cũ trỏ tới sẽ 404');
  if (/^R/.test(s) && old?.startsWith('public/')) add('TRANG QUẢNG CÁO', old, `ĐỔI TÊN → ${f} — cần chuyển hướng link cũ`);
  if (f === 'wrangler.jsonc' || f === 'wrangler.toml' || f === 'wrangler.json') add('CẤU HÌNH', f, 'đổi cấu hình Worker (binding/cron/route) — xem kỹ diff');
  if (f.startsWith('migrations/')) add('DỮ LIỆU', f, 'migration D1 mới/đổi — phải áp lên D1 thật bằng tay, kiểm tra không xoá dữ liệu');
  if (/^src\/routes\//.test(f) && /^D/.test(s)) add('TRANG QUẢNG CÁO', f, 'XOÁ route API — trang/app đang gọi sẽ lỗi');
  if (f === 'public/_headers' || f === 'public/_redirects') add('CẤU HÌNH', f, 'đổi header/chuyển hướng toàn site');
}
// 3) Khoá KV đổi tên: chuỗi tiền tố 'xxx:' trong src/ bị bỏ và không còn ở đâu trong code
const kvRe = /['"`]([a-z][a-z0-9_]{1,20}):(?:['"`]|\$\{)/g; // 'jobs:' + uid · `mem:${uid}`
const removed = new Set(), added = new Set();
file = '';
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) { file = line.slice(6); continue; }
  if (!/^src\/.*\.js$/.test(file) || !/^[+-][^+-]/.test(line)) continue;
  for (const m of line.matchAll(kvRe)) (line[0] === '-' ? removed : added).add(m[1]);
}
const stillUsed = (k) => spawnSync('git', ['grep', '-qE', `['"\`]${k}:(['"\`]|\\$\\{)`, 'HEAD', '--', 'src']).status === 0; // chỉ tính chuỗi trong code
for (const k of removed) if (!added.has(k) && !stillUsed(k)) add('DỮ LIỆU', 'khoá KV', `tiền tố "${k}:" không còn trong code — dữ liệu khách cũ dưới khoá này còn được đọc không?`);

console.log(`So với ${base}: ${files.length} file đổi.`);
if (!hits.length) { console.log('Không thấy thay đổi chạm quảng cáo, chuyển đổi, thanh toán, xác thực, dữ liệu, cấu hình.'); process.exit(0); }
const by = {};
for (const h of hits) (by[h.nhom] ||= []).push(h);
for (const [nhom, list] of Object.entries(by)) {
  console.log(`\n## ${nhom} (${list.length})`);
  for (const h of list.slice(0, 25)) console.log(`- ${h.muc}: ${h.chi_tiet}`);
  if (list.length > 25) console.log(`- … và ${list.length - 25} dòng nữa`);
}
