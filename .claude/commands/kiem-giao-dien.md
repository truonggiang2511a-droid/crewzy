---
description: Mẹo 3 · Claude tự mở app bằng Playwright, chụp 390px + 1440px, so với yêu cầu/ảnh mẫu, tự sửa tới khi đạt (tối đa 3 vòng).
argument-hint: <trang cần kiểm, vd /social hoặc /cho-duyet.html> [ảnh mẫu nếu có]
---
Trang: $ARGUMENTS

1. Chạy `npx wrangler dev --local --port 8787` ở nền (đã chạy thì dùng lại). Chờ http://127.0.0.1:8787 trả 200.
2. Dùng Playwright (MCP playwright nếu có, không thì script `npx playwright` với `channel="chrome"`):
   - Mở trang ở khổ 390×844 và 1440×900, chụp toàn trang vào thư mục tạm `.anh-duyet/` (không commit).
   - Đọc lỗi console và request lỗi (4xx/5xx).
   - Bấm thử các nút chính trên trang (dùng `button:visible:has-text("…")`).
3. Tự nhìn ảnh, chấm theo: chữ tràn/đè, nút bị che trên điện thoại, chữ tiếng Việt lỗi dấu, khoảng trắng lệch, lỗi console.
   Có bản vẽ thiet-ke/ban-ve/ hoặc ảnh mẫu trong thiet-ke/ (+ ghi-chu.md) thì so từng vùng theo mức giống Y/G/C.
4. Có lỗi → sửa → chụp lại. Tối đa 3 vòng. Không đạt sau 3 vòng thì dừng, báo Giang chỗ còn vướng.
5. Báo Giang: 2 ảnh cuối (390 + 1440) + 1–3 dòng đã sửa gì. Không khen chung chung.
