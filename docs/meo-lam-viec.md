# 10 mẹo làm dự án với Claude Code — bộ công cụ trong `.claude/` (07/12/2026)

Cài một lần, dùng cho mọi phiên. Gõ `/` trong Claude Code để thấy các lệnh.

| # | Mẹo | Cách dùng | Nằm ở đâu |
|---|-----|-----------|-----------|
| 1 | Lên kế hoạch trước khi code | `Shift+Tab` 2 lần (Plan mode) **hoặc** `/ke-hoach <việc>` → duyệt → gõ "làm đi" | .claude/commands/ke-hoach.md |
| 2 | Mỗi việc một phiên sạch | Đổi việc: `/clear`. Chat dài: `/chot-phien` (ghi nhật ký + prompt mở chat mới) | .claude/commands/chot-phien.md |
| 3 | Claude tự nhìn kết quả | `/kiem-giao-dien /social` → tự chụp 390px + 1440px, tự sửa ≤3 vòng. Chấm độc lập: subagent `soi-giao-dien` | commands/kiem-giao-dien.md · agents/soi-giao-dien.md |
| 4 | Hook tự kiểm tra | TỰ CHẠY: sửa file → kiểm cú pháp ngay; trước khi báo "xong" → `npm test`, đỏ thì Claude phải sửa | .claude/settings.json · .claude/hooks/ |
| 5 | Bật dần cho ít khách | `/bat-dan <ten_co>` → code mới bọc `flagOn()`. Bật/tắt bằng biến FLAGS_JSON trên Cloudflare, không deploy lại | src/lib/flags.js · commands/bat-dan.md |
| 6 | Lệnh riêng cho việc lặp | `/dua-len` = test → gác cổng → gộp main → kiểm bản thật → nhật ký | .claude/commands/dua-len.md |
| 7 | Subagent gác cổng | Tự gọi trong `/dua-len`; hỏi tay: "nhờ gac-cong xem nhánh này" | agents/gac-cong.md · scripts/gac-cong.mjs |
| 8 | Nhiều Claude song song | `/song-song việc A \| việc B` hoặc `node scripts/song-song.mjs tao <ten>` | scripts/song-song.mjs |
| 9 | Sửa lỗi bằng test tái hiện | `/sua-loi <mô tả/log>` → test đỏ → sửa → xanh | commands/sua-loi.md · scripts/_mau-test-loi.mjs |
| 10 | Gửi ảnh thay vì tả | Kéo thả ảnh chụp / dán log thẳng vào Claude (Windows: `Win+Shift+S` rồi `Ctrl+V` trong terminal) | thói quen |

## /giao-viec — AI chính làm trưởng nhóm (dùng nhiều nhất)
Gõ: `/giao-viec <mục tiêu>` (vd `/giao-viec thêm nút xuất báo cáo PDF ở trang Kết quả`).
AI chính: lập bảng phân công → giao các subagent chạy song song (tra tài liệu → thợ code + viết test → soát code + chấm giao diện)
→ gom, chạy test, giao sửa lại nếu lỗi → commit lên nhánh → BÁO CÁO: ai làm gì, kết quả, đã kiểm chứng gì, Giang cần làm gì.
Việc nhỏ (≤2 file) AI tự làm luôn, không chia nhóm cho tốn token.

## 7 subagent (AI chính tự gọi theo mô tả, hoặc gọi đích danh: "nhờ <tên> …")
| Tên | Việc | Sửa code? | Model |
|---|---|---|---|
| tho-code | Viết code đúng các file được trưởng nhóm giao (nhiều thợ song song không đè nhau) | Có, chỉ file được giao | Sonnet |
| gac-cong | Trước khi gộp main: quảng cáo, Pixel/chuyển đổi, thanh toán, dữ liệu khách | Không | Sonnet |
| soi-giao-dien | Chấm ảnh chụp 390px + 1440px như khách khó tính | Không | Sonnet |
| tra-tai-lieu | Tra tài liệu thật trước khi dùng API mới (Composio, Cloudflare, Meta, SePay…) | Không | Haiku |
| soat-code | Soát diff: thiếu kiểm phiên/credit, ghi KV quá nhiều, cron đăng trùng, lỗi im lặng | Không | Sonnet |
| viet-test | Viết test tính năng mới / test tái hiện lỗi | Chỉ file test | Sonnet |
| do-chi-phi | Tính năng tốn bao nhiêu/khách/tháng, có lãi so với gói không | Không | Haiku |
Có sẵn trong Claude Code, không cần tạo: Explore (tìm code), Plan (lập kế hoạch).
Quy trình gợi ý một tính năng: tra-tai-lieu → (AI chính code ‖ viet-test viết test song song) → soat-code → /kiem-giao-dien → /dua-len (gac-cong).

## Lưới an toàn tự động (hook, không cần nhớ)
- **Chặn** push thẳng `main`, `wrangler deploy`, force push, xoá dữ liệu D1/KV/R2 thật, `rm -rf` thư mục gốc, `git reset --hard`.
  Chỉ `/dua-len` mới push được main (thêm `DUA_LEN=1`).
- **Không cho đọc** `.dev.vars` (khoá bí mật).
- Sửa `.js/.mjs/.json/.jsonc/.html` → kiểm cú pháp tức thì (cả `<script>` trong HTML).
- Có file code đổi mà chưa commit → trước khi dừng chạy `npm test`.

## Cờ tính năng (mẹo 5) — biến FLAGS_JSON
Cloudflare → Worker → Settings → Variables and Secrets → thêm `FLAGS_JSON` (Text):
- Chỉ admin thử: `{"ten_co":{"pct":0}}` · 5% khách: `{"ten_co":{"pct":5}}` · tất cả: `{"ten_co":{"pct":100}}`
- Bật riêng: `{"ten_co":{"emails":["khach@vidu.com"]}}` · **Tắt khẩn**: `{"ten_co":{"tat":true}}`
Lưu là có hiệu lực ngay, không build lại code. Tăng % thì khách đã bật vẫn giữ (chia theo uid ổn định).

## Mẹo nhỏ khác
- `Esc` = ngắt Claude đang làm · `Esc` 2 lần = quay về tin nhắn trước để sửa lệnh.
- Bài khó: thêm "nghĩ kỹ" / "ultrathink" vào lệnh.
- `#` đầu dòng = ghi nhanh một ghi chú vào CLAUDE.md.
- Hỏi "tốn bao nhiêu token": `/cost` · xem ngữ cảnh đầy chưa: `/context`.

## Gắn bộ này vào repo khác
Chép `.claude/` + `scripts/song-song.mjs`, `scripts/gac-cong.mjs`, `scripts/_mau-test-loi.mjs`, `src/lib/flags.js`, `docs/meo-lam-viec.md`.
Repo không có `npm test` thì hook test-cuoi tự bỏ qua bước test.
