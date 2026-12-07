// LUẬT CHỐT PLAN · Repo có PLAN.md mà chưa ghi "ĐÃ CHỐT" → chặn sửa code (src/, public/, migrations/, render/).
// Được sửa tự do: PLAN.md, PROGRESS.md, CLAUDE.md, docs/, scripts/, .claude/. Repo không có PLAN.md (dự án cũ) → không chặn.
import { readFileSync, existsSync } from 'node:fs';
import { join, relative, isAbsolute } from 'node:path';
import { readInput, block, skipIfProjectCopy, projectDir } from './_doc.mjs';
skipIfProjectCopy(import.meta.url);

const inp = await readInput();
const file = inp.tool_input?.file_path || inp.tool_input?.notebook_path;
if (!file) process.exit(0);
const root = projectDir();
const plan = join(root, 'PLAN.md');
if (!existsSync(plan)) process.exit(0);
const rel = relative(root, isAbsolute(file) ? file : join(root, file)).replaceAll('\\', '/');
if (rel.startsWith('..') || !/^(src|public|migrations|render)\//.test(rel)) process.exit(0);
// Chỉ xét DÒNG ĐẦU TIÊN có chữ của PLAN.md (chú thích bên dưới có thể nhắc chữ "ĐÃ CHỐT").
const first = readFileSync(plan, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).find((l) => l.trim()) || '';
if (/^\s*Trạng thái:\s*(ĐÃ CHỐT|DA CHOT)\b/i.test(first.normalize('NFC'))) process.exit(0);
block(`CHẶN: PLAN.md chưa chốt nên chưa được viết code (${rel}).
Làm: hoàn thiện PLAN.md → tóm tắt cho Giang duyệt → Giang nói "chốt" → đổi dòng đầu thành "Trạng thái: ĐÃ CHỐT <ngày>" rồi mới code.`);
