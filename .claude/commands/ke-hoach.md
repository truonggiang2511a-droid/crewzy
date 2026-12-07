---
description: Mẹo 1 · Lên kế hoạch trước, CHƯA sửa file nào. Giang duyệt rồi mới làm.
argument-hint: <việc cần làm>
---
Việc: $ARGUMENTS

CHỈ lập kế hoạch, KHÔNG sửa, tạo hay xoá file nào trong lượt này (giống Plan mode, Shift+Tab 2 lần).

1. Đọc CLAUDE.md (chỉ mục liên quan), PLAN.md + PROGRESS.md nếu có, và đúng những file code sẽ đụng tới. Không đọc lan man.
   Repo có PLAN.md: việc nằm ngoài "Làm ngay" → đề xuất ghi vào PLAN ("Làm ngay" hay "Để sau") cho Giang chốt.
2. Nói 1 câu về mục tiêu thật của việc này.
3. Kế hoạch dạng gạch đầu dòng, đánh số:
   - File sẽ sửa/tạo (đường dẫn) và sửa gì, mỗi file 1 dòng.
   - Test sẽ thêm/sửa (scripts/*test.mjs) để chứng minh chạy đúng.
   - Cách thử: npm test, wrangler dev, Playwright 390px + 1440px.
   - Có đụng quảng cáo/sự kiện chuyển đổi/khách đang dùng không? Nếu có: bật dần bằng flag (lệnh /bat-dan).
   - Chia subagent song song được không (phần nào độc lập).
4. Rủi ro thật (tốn tiền, mất dữ liệu, hỏng khách): tối đa 2 câu kèm cách né.
5. Nếu có 2 hướng đáng cân nhắc: ghi ngắn hướng phụ.

Kết thúc bằng: "Giang duyệt thì gõ: làm đi" (hoặc "/giao-viec <việc>" để AI chính điều phối cả đội).
