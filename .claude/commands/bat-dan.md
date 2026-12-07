---
description: Mẹo 5 · Bọc tính năng mới bằng cờ (flag) để bật cho admin / 5% khách trước, lỗi thì tắt ngay không cần deploy.
argument-hint: <tên tính năng, vd: giao_dien_moi_cho_duyet>
---
Tính năng: $ARGUMENTS

1. Đặt tên cờ snake_case không dấu (vd `cho_duyet_v2`).
2. Repo chưa có src/lib/flags.js → chép từ `~/.claude/giang-kit/src/flags.js` (+ `~/.claude/giang-kit/scripts/flagtest.mjs` vào scripts/, thêm vào npm test).
   Phía máy chủ: `import { flagOn } from '../lib/flags.js'` → `if (flagOn(env, '<ten>', { uid, email })) { …mới… } else { …cũ giữ nguyên… }`.
   Phía trình duyệt: API trả kèm `flags: flagsFor(env, uid, email)` rồi JS đọc `flags.<ten>`.
   Code CŨ phải giữ nguyên chạy được khi cờ tắt (khách đang dùng, quảng cáo, sự kiện chuyển đổi không đổi).
3. Thêm test trong scripts/flagtest.mjs hoặc test của khu vực: cờ tắt → hành vi cũ; cờ bật → hành vi mới.
4. Báo Giang cách bật trên Cloudflare (Worker crewzy → Settings → Variables and Secrets → biến FLAGS_JSON, kiểu Text):
   - Chỉ admin thử: `{"<ten>":{"pct":0}}` (admin trong ADMIN_EMAILS luôn được bật)
   - 5% khách: `{"<ten>":{"pct":5}}` → ổn sau 1–2 ngày: 25 → 100
   - TẮT KHẨN: `{"<ten>":{"tat":true}}` (Lưu là có hiệu lực, không cần deploy code)
5. Khi đã 100% ổn định ≥1 tuần: xoá nhánh code cũ + cờ (dọn nợ).
