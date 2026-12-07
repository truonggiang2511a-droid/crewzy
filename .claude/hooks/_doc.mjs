// Dùng chung cho các hook của bộ claude-kit.
import { existsSync, realpathSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

// Đọc JSON Claude Code gửi vào hook qua stdin.
export async function readInput() {
  let s = '';
  for await (const c of process.stdin) s += c;
  try { return JSON.parse(s || '{}'); } catch { return {}; }
}
// exit 2 + stderr = Claude đọc được lý do và tự sửa (PostToolUse/Stop) hoặc bị chặn (PreToolUse).
export function block(msg) { process.stderr.write(msg.trim() + '\n'); process.exit(2); }

export const projectDir = () => process.env.CLAUDE_PROJECT_DIR || process.cwd();

// Bản cài cả máy (~/.claude/giang-kit/hooks) tự nhường khi repo có bản riêng cùng tên trong .claude/hooks → không chạy 2 lần.
export function skipIfProjectCopy(metaUrl) {
  const me = fileURLToPath(metaUrl);
  const local = join(projectDir(), '.claude', 'hooks', basename(me));
  try { if (existsSync(local) && realpathSync(local) !== realpathSync(me)) process.exit(0); } catch {}
}
