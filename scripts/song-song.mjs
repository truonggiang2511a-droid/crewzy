// MẸO 8 · Chạy nhiều Claude song song, mỗi việc một thư mục + một nhánh (git worktree), không đè nhau.
//   node scripts/song-song.mjs tao <ten>   → ../<repo>-<ten> trên nhánh <ten> (từ origin/main), npm ci, chép .dev.vars
//   node scripts/song-song.mjs ds          → danh sách thư mục đang mở
//   node scripts/song-song.mjs xoa <ten>   → gỡ thư mục (nhánh giữ lại trên git để gộp/xem sau)
import { spawnSync } from 'node:child_process';
import { existsSync, copyFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error(`Lỗi: ${cmd} ${args.join(' ')}`); process.exit(r.status || 1); }
};
const root = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim();
if (!root) { console.error('Chạy trong thư mục repo.'); process.exit(1); }
const [cmd, rawName] = process.argv.slice(2);
const name = String(rawName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
const dir = resolve(root, '..', `${basename(root)}-${name}`);

if (cmd === 'tao' && name) {
  if (existsSync(dir)) { console.log(`Đã có ${dir} — mở thẳng thư mục đó.`); process.exit(0); }
  run('git', ['fetch', 'origin', 'main'], root);
  const hasBranch = spawnSync('git', ['rev-parse', '--verify', '--quiet', name], { cwd: root }).status === 0;
  run('git', hasBranch ? ['worktree', 'add', dir, name] : ['worktree', 'add', '-b', name, dir, 'origin/main'], root);
  if (existsSync(join(root, '.dev.vars'))) copyFileSync(join(root, '.dev.vars'), join(dir, '.dev.vars'));
  if (existsSync(join(root, 'package-lock.json'))) run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['ci', '--no-audit', '--no-fund'], dir);
  const n = spawnSync('git', ['worktree', 'list'], { cwd: root, encoding: 'utf8' }).stdout.trim().split('\n').length;
  console.log(`\nXONG: ${dir} (nhánh ${name})\nMở cửa sổ terminal mới:\n  cd "${dir}"\n  claude\nChạy thử cổng riêng: npx wrangler dev --local --port ${8786 + n}`);
} else if (cmd === 'ds') {
  run('git', ['worktree', 'list'], root);
} else if (cmd === 'xoa' && name) {
  run('git', ['worktree', 'remove', dir], root);
  console.log(`Đã gỡ ${dir}. Nhánh "${name}" vẫn còn: gộp bằng /dua-len hoặc xoá bằng git branch -d ${name}.`);
} else {
  console.log('Dùng: node scripts/song-song.mjs tao <ten> | ds | xoa <ten>');
}
