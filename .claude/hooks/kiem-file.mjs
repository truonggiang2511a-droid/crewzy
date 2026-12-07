// MẸO 4 · Mỗi lần Claude sửa/ghi file: kiểm cú pháp ngay, lỗi thì Claude thấy và sửa liền.
// .js/.mjs → node --check · .json → JSON.parse · .jsonc → bỏ chú thích rồi parse · .html → script nội dòng --check.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { readInput, block, skipIfProjectCopy, projectDir } from './_doc.mjs';
skipIfProjectCopy(import.meta.url);

const inp = await readInput();
const file = inp.tool_input?.file_path || inp.tool_response?.filePath;
if (!file) process.exit(0);
const ext = extname(file).toLowerCase();
let text;
try { text = readFileSync(file, 'utf8'); } catch { process.exit(0); }

const checkJs = (code, label) => {
  const dir = mkdtempSync(join(tmpdir(), 'kf-'));
  const f = join(dir, 'x.mjs');
  writeFileSync(f, code);
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  rmSync(dir, { recursive: true, force: true });
  if (r.status !== 0) block(`Lỗi cú pháp ở ${label}:\n${(r.stderr || '').replaceAll(f, label).split('\n').slice(0, 12).join('\n')}`);
};
const stripJsonc = (s) => s.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, str) => str || '').replace(/,(\s*[}\]])/g, '$1');

if (ext === '.js' || ext === '.mjs') {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) block(`Lỗi cú pháp ở ${file}:\n${(r.stderr || '').split('\n').slice(0, 12).join('\n')}`);
} else if (ext === '.json') {
  try { JSON.parse(text); } catch (e) { block(`JSON hỏng ở ${file}: ${e.message}`); }
} else if (ext === '.jsonc') {
  try { JSON.parse(stripJsonc(text)); } catch (e) { block(`JSONC hỏng ở ${file}: ${e.message}`); }
} else if (ext === '.html') {
  let i = 0;
  for (const m of text.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
    i++;
    if (/type=["']?(application\/(ld\+)?json|text\/template|importmap)/i.test(m[1])) continue;
    if (m[2].trim()) checkJs(m[2], `${file} (thẻ <script> thứ ${i})`);
  }
}
process.exit(0);
