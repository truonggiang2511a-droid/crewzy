// Đọc JSON Claude Code gửi vào hook qua stdin.
export async function readInput() {
  let s = '';
  for await (const c of process.stdin) s += c;
  try { return JSON.parse(s || '{}'); } catch { return {}; }
}
// exit 2 + stderr = Claude đọc được lý do và tự sửa (PostToolUse/Stop) hoặc bị chặn (PreToolUse).
export function block(msg) { process.stderr.write(msg.trim() + '\n'); process.exit(2); }
