---
description: Mẹo 8 · Tách nhiều việc độc lập ra nhiều thư mục (git worktree), mỗi Claude một nhánh, không đè nhau.
argument-hint: <việc 1> | <việc 2> | <việc 3>
---
Các việc: $ARGUMENTS

1. Kiểm tra các việc có thật sự độc lập không (không sửa chung file). Chung file → nói Giang, gộp thành 1 việc.
2. Mỗi việc: `node scripts/song-song.mjs tao <ten-nhanh-ngan>` (repo không có file này → `node ~/.claude/giang-kit/scripts/song-song.mjs tao <ten>`) (tạo thư mục ../<repo>-<ten>, nhánh mới, cài npm, chép .dev.vars).
3. Đưa Giang danh sách lệnh để mở mỗi việc trong 1 cửa sổ terminal riêng:
   `cd ../<repo>-<ten> && claude "<việc>. Làm theo CLAUDE.md, xong thì /kiem-giao-dien rồi báo."`
   Mỗi cửa sổ chạy wrangler dev cổng khác: 8788, 8789…
4. Hoặc nếu Giang muốn 1 cửa sổ: giao mỗi việc cho 1 subagent, mỗi subagent làm trong thư mục worktree của nó.
5. Xong hết: lần lượt /dua-len từng nhánh (hoặc gộp vào 1 nhánh rồi /dua-len). Dọn: `node scripts/song-song.mjs xoa <ten>` (hoặc bản ở ~/.claude/giang-kit/scripts/).
