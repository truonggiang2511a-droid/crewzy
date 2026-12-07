---
description: Mẹo 9 · Sửa lỗi kiểu chuyên nghiệp — viết test tái hiện lỗi (đỏ) trước, rồi mới sửa (xanh). Lỗi không quay lại được.
argument-hint: <mô tả lỗi / dán log / ảnh chụp>
---
Lỗi: $ARGUMENTS

1. Tìm NGUYÊN NHÂN GỐC theo đường đi dữ liệu (trang → /api/... → src/lib/... → KV/D1/Composio). Không vá triệu chứng.
   Có log/ảnh thì đọc kỹ trước. Thiếu thông tin để tái hiện → hỏi Giang đúng 1 câu.
2. Viết test tái hiện: thêm vào file scripts/<khu-vuc>test.mjs đang có (hoặc tạo mới theo mẫu scripts/_mau-test-loi.mjs
   — repo không có mẫu thì lấy `~/.claude/giang-kit/scripts/_mau-test-loi.mjs` — và thêm vào "test" trong package.json). Chạy → PHẢI thấy đỏ đúng chỗ lỗi. Chưa đỏ = chưa tái hiện đúng, làm lại bước này.
3. Sửa code nhỏ nhất có thể → chạy test đó → xanh → `npm test` toàn bộ → xanh.
4. Lỗi có giao diện → /kiem-giao-dien trang đó.
5. Ghi 1 dòng vào PROGRESS.md "Nhật ký ngắn" (repo chưa có thì docs/nhat-ky.md): lỗi gì, nguyên nhân gốc, sửa ở đâu, test nào giữ.
