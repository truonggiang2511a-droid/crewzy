// MẸO 5 + 7 · Chặn lệnh có thể làm hỏng bản thật / khách đang dùng / quảng cáo đang chạy.
// Luật Giang: làm trên nhánh mới → test → ảnh duyệt → chỉ khi Giang nói "đưa lên" mới gộp main (deploy tự chạy khi push main).
// Muốn push main hợp lệ: chạy lệnh /dua-len (lệnh đó thêm DUA_LEN=1 trước git push).
import { readInput, block, skipIfProjectCopy, projectDir } from './_doc.mjs';
skipIfProjectCopy(import.meta.url);

const cmd = String((await readInput()).tool_input?.command || '');
const ok = /\bDUA_LEN=1\b/.test(cmd);
const rules = [
  [/\bgit\s+push\b[^\n;&|]*(--force\b|-f\b|--force-with-lease)/, 'Không force push (mất code trên GitHub).', false],
  [/\bgit\s+push\b[^\n;&|]*\b(origin\s+)?(main|master)\b/, 'Push main = deploy lên bản thật. Chỉ làm khi Giang nói "đưa lên": dùng /dua-len.', true],
  [/\bgit\s+push\b[^\n;&|]*\bHEAD:(main|master)\b/, 'Push vào main = deploy. Dùng /dua-len.', true],
  [/\b(wrangler|cf)\s+deploy\b|\bnpm\s+run\s+deploy\b/, 'Không deploy tay: Workers Builds tự deploy khi gộp main (/dua-len).', true],
  [/\bwrangler\s+(versions\s+deploy|rollback|secret\s+(put|delete)|delete)\b/, 'Lệnh này đổi bản thật/khoá bí mật — để Giang làm trên dashboard.', false],
  [/\bwrangler\s+d1\s+(execute|migrations\s+apply)\b[^\n]*--remote\b[^\n]*\b(DROP|DELETE|TRUNCATE|ALTER\s+TABLE\s+\w+\s+DROP)\b/i, 'Xoá dữ liệu D1 thật — cần Giang đồng ý từng lệnh.', false],
  [/\bwrangler\s+(kv|r2)\b[^\n]*\b(delete|bulk\s+delete)\b[^\n]*--remote\b/, 'Xoá dữ liệu KV/R2 thật — cần Giang đồng ý.', false],
  [/\brm\s+-[a-z]*r[a-z]*f?\s+(\/|~|\.\.?\/?)(\s|$)/, 'rm -rf thư mục gốc/cha — chặn.', false],
  [/\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f)\b/, 'Lệnh xoá thay đổi chưa lưu — hỏi Giang trước.', false],
];
for (const [re, why, unlock] of rules) if (re.test(cmd) && !(unlock && ok)) block(`CHẶN: ${why}\nLệnh: ${cmd.slice(0, 200)}`);
process.exit(0);
