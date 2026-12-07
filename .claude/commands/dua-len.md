---
description: Mẹo 6 · "Đưa lên" — test, gác cổng quảng cáo, gộp nhánh vào main (deploy), kiểm tra bản thật, ghi nhật ký.
---
CHỈ chạy lệnh này khi Giang đã nói "đưa lên" (hoặc gõ /dua-len). Làm lần lượt, bước nào hỏng thì DỪNG và báo:

1. `git status` sạch (commit phần còn lại lên nhánh hiện tại). Đang ở main → dừng, hỏi nhánh nào.
2. `npm test` phải đạt.
3. Gọi subagent `gac-cong` kiểm tra thay đổi so với main. Kết luận CHẶN → dừng, báo Giang lý do + cách né.
4. Có ảnh duyệt chưa (lệnh /kiem-giao-dien)? Thay đổi có giao diện mà chưa có ảnh → làm /kiem-giao-dien trước.
5. Gộp: `git fetch origin main` → `git checkout main` → `git pull --ff-only` → `git merge --no-ff <nhánh>` → `npm test` lần nữa
   → `DUA_LEN=1 git push origin main` (hook chỉ cho push main khi có DUA_LEN=1).
6. Chờ Workers Builds deploy (~1–2 phút), kiểm tra bản thật bằng curl: trang chủ 200, /api/catalog 200, trang vừa sửa 200.
   Hỏng → báo Giang ngay + cách quay lại: `git revert -m 1 <commit gộp>` rồi `DUA_LEN=1 git push origin main`.
7. Cập nhật PROGRESS.md (Bản thật: link + ngày; Đã xong: đã lên bản thật; Chưa thử thật) — repo chưa có thì docs/nhat-ky.md; commit + `DUA_LEN=1 git push origin main`.
8. Báo Giang ngắn: đã lên, link, việc Giang cần tự làm (đặt khoá, bật flag…) nếu có.
