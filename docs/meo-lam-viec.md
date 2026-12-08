# claude-kit — Bộ làm dự án của Giang (bản gọn 08/12/2026)

## Cài (1 lần cho cả laptop, chạy lại = cập nhật)
Bấm đúp **CAI-DAT.bat** (cần Node.js + Git for Windows). Gỡ: **GO-CAI-DAT.bat**.

## 6 lệnh (gõ trong Claude Code)
| Lệnh | Khi nào |
|---|---|
| `/du-an-moi <ten-thu-muc> <ý tưởng>` | Mở app mới: dựng thư mục chuẩn + soạn PLAN (tính năng, A–Z, giá có lãi) → Giang nói **"chốt"** |
| `/giao-viec T1` | Làm từng tính năng trong PLAN: AI chính viết code, đội tra tài liệu/vẽ/test/soát → báo cáo |
| `/sua-giao-dien <màn> [ý sửa]` | Làm/sửa giao diện (theo ảnh mẫu nếu có), tự chụp 390 + 1440 và sửa tới khi đẹp |
| `/sua-loi <lỗi / ảnh / log>` | Viết test bắt lỗi → sửa → lỗi không quay lại |
| `/dua-len` | Chỉ khi Giang nói **"đưa lên"**: soát → gộp main → Cloudflare tự deploy → kiểm bản thật |
| `/chot-phien` | Chat dài: ghi PROGRESS + đưa câu mở chat mới |

Mở chat mới bất kỳ lúc nào: **"Đọc CLAUDE.md, PLAN.md, PROGRESS.md rồi làm Việc tiếp theo"**

## 5 subagent (AI chính tự gọi, Giang không cần nhớ)
tra-tai-lieu (API, giá, chi phí) · thiet-ke (vẽ màn mới từ ảnh mẫu) · viet-test · soat-code (soát lỗi + gác quảng cáo/thanh toán/dữ liệu) · soi-giao-dien (chấm ảnh)

## Hành trình 1 app
```
Ý tưởng  → /du-an-moi … → đọc tóm tắt PLAN → "chốt"
Làm      → /giao-viec T1 … Tn   (giao diện: /sua-giao-dien · lỗi: /sua-loi)
Lên web  → "đưa lên" → /dua-len
```

## 3 file mỗi dự án
CLAUDE.md = luật (ngắn) · PLAN.md = bản thiết kế Giang chốt (chưa chốt thì AI không được code) · PROGRESS.md = sổ tiến độ AI tự ghi

## Giao diện giống mẫu
Bỏ ảnh app/web mẫu vào `thiet-ke/` (hoặc gửi ảnh trong chat) + mỗi ảnh 1 dòng trong `thiet-ke/ghi-chu.md`:
`tên ảnh | màn của app mình | lấy gì (cụ thể) | mức giống Y/G/C | không lấy gì` — Y y hệt bố cục · G giống tinh thần · C chỉ chi tiết đã ghi.
thiet-ke/ không lên web (chỉ public/ lên). Repo công khai thì nên để Private.

## Lưới an toàn tự động (hook)
Chặn push thẳng main, deploy tay, xoá dữ liệu thật, đọc .dev.vars · chặn code khi PLAN chưa chốt · kiểm cú pháp mỗi lần sửa · chạy npm test trước khi AI báo xong (code không đổi thì bỏ qua).

## Thư mục chuẩn
`D:\Thư Mục Tổng\Giang-Workspace\apps\<ten-app>\` → CLAUDE.md · PLAN.md · PROGRESS.md · thiet-ke\ · docs\ · src\ · public\ · migrations\ · scripts\ · wrangler.jsonc · package.json

## Cờ tính năng (FLAGS_JSON trên Cloudflare, đổi không cần deploy)
`{"ten":{"pct":0}}` chỉ admin · `{"pct":5}` 5% khách · `{"pct":100}` tất cả · `{"tat":true}` TẮT KHẨN
