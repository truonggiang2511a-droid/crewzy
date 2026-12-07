// MẸO 4 + 9 · Trước khi Claude báo "xong": nếu có file code đổi mà chưa commit, chạy npm test.
// Test hỏng → Claude không được dừng, phải đọc lỗi và sửa (tối đa 1 vòng ép, tránh lặp vô tận).
import { spawnSync } from 'node:child_process';
import { readInput, block, skipIfProjectCopy, projectDir } from './_doc.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
skipIfProjectCopy(import.meta.url);

const inp = await readInput();
if (inp.stop_hook_active) process.exit(0);
// Repo không có "test" trong package.json (vd dự án EA, video) → bỏ qua.
let hasTest = false;
try { hasTest = !!JSON.parse(readFileSync(join(projectDir(), 'package.json'), 'utf8')).scripts?.test; } catch {}
if (!hasTest) process.exit(0);
const git = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8', cwd: projectDir() });
if (git.status !== 0) process.exit(0);
const changed = git.stdout.split('\n').map((l) => l.slice(3).trim()).filter(Boolean);
if (!changed.some((f) => /\.(m?js|html|jsonc?|sql)$/i.test(f) && !f.startsWith('.claude/'))) process.exit(0);
const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['test', '--silent'], { encoding: 'utf8', cwd: projectDir(), shell: process.platform === 'win32', timeout: 280e3 });
if (r.status === 0) process.exit(0);
const out = ((r.stdout || '') + '\n' + (r.stderr || '')).split('\n').filter((l) => !/Upgrade available/.test(l));
block(`npm test HỎNG sau khi sửa (${changed.length} file đổi). Đọc lỗi, tìm nguyên nhân gốc rồi sửa; không được báo xong khi test còn đỏ.\n` + out.slice(-30).join('\n'));
