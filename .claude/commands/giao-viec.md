---
description: AI chính làm TRƯỞNG NHÓM — chia việc cho các subagent (mỗi người một việc, chạy song song), gom kết quả, kiểm tra, rồi báo cáo Giang đã hoàn thành.
argument-hint: <mục tiêu, vd: thêm nút xuất báo cáo PDF ở trang Kết quả>
---
Mục tiêu của Giang: $ARGUMENTS

Bạn là TRƯỞNG NHÓM. Bạn chia việc, giao việc, gom kết quả và chịu trách nhiệm kết quả cuối. Việc nhỏ (≤2 file, rõ ràng) thì tự làm luôn, không chia — chia nhóm chỉ khi nhanh hơn thật.

## Bước 1 · Hiểu và chia việc
- Đọc CLAUDE.md (mục liên quan) + đúng những file sẽ đụng. Nói mục tiêu thật trong 1 câu.
- Lập BẢNG PHÂN CÔNG (in cho Giang xem, ngắn):
  | # | Người làm | Việc | File được sửa | Đầu ra | Chờ việc # |
- Người làm chọn trong đội:
  `tra-tai-lieu` (tra API thật) · `do-chi-phi` (tốn bao nhiêu/khách/tháng) · `Explore` (tìm code) ·
  `tho-code` (viết code — mỗi thợ một nhóm file RIÊNG, không chồng nhau) · `viet-test` (chỉ file test) ·
  `soat-code` (soát lỗi) · `soi-giao-dien` (chấm ảnh) · `gac-cong` (quảng cáo/thanh toán/dữ liệu).
- Hai việc cùng sửa một file → gộp cho một thợ, hoặc cho chạy nối tiếp.
- Có bước tốn tiền thật, xoá dữ liệu, đổi giá gói, hoặc 2 hướng đều hợp lý → hỏi Giang đúng 1 câu rồi chờ. Còn lại: làm luôn.

## Bước 2 · Giao việc theo đợt (gọi subagent bằng công cụ Agent/Task, các việc trong cùng đợt gọi CÙNG LÚC, tối đa 5)
- Đợt 1 — tìm hiểu (chỉ đọc): tra-tai-lieu, do-chi-phi, Explore… nếu cần.
- Đợt 2 — làm: các `tho-code` + `viet-test` song song.
- Mỗi phiếu giao việc phải ĐỦ để người nhận làm mà không cần hỏi (họ không thấy cuộc trò chuyện):
  mục tiêu chung 1 câu · việc của bạn · file ĐƯỢC SỬA · file nên đọc · kết quả đợt 1 liên quan (cách gọi API…) · cách tự kiểm · mẫu báo cáo.

## Bước 3 · Gom và ráp
- Đọc báo cáo từng người. Mục "cần trưởng nhóm xử lý" → tự xử lý hoặc giao thêm.
- Chạy `npm test` (nếu repo có). Đỏ → giao lại ĐÚNG người làm phần đó kèm lỗi (tối đa 2 vòng), rồi tự sửa nốt nếu còn.

## Bước 4 · Kiểm tra chéo (song song)
- `soat-code` soát toàn bộ thay đổi. Có giao diện → `/kiem-giao-dien` chụp 390px + 1440px rồi `soi-giao-dien` chấm.
- Đụng trang quảng cáo/thanh toán/dữ liệu → thêm `gac-cong`.
- Mục NẶNG → sửa (giao lại thợ hoặc tự sửa). Mục nhẹ → ghi vào báo cáo.

## Bước 5 · Chốt
- Commit lên NHÁNH hiện tại (không phải main; đang ở main thì tạo nhánh mới). Không push main — chỉ `/dua-len` khi Giang nói "đưa lên".
- Ghi 1–3 dòng docs/nhat-ky.md (nếu repo có).

## Bước 6 · BÁO CÁO CHO GIANG (ngắn, Giang đọc trên điện thoại)
**✅ Đã hoàn thành: <mục tiêu>** (hoặc ⚠️ Xong một phần / ❌ Chưa xong + lý do)
| Người làm | Việc | Kết quả |
|---|---|---|
| … | … | ✅ / ⚠️ … |
- **Đã kiểm chứng:** <npm test đạt, ảnh 390/1440 đạt, soat-code ỔN…> — chỉ ghi cái đã THỰC SỰ chạy.
- **Chưa thử thật:** <…>
- **Giang cần làm:** <đặt khoá, bật cờ, nói "đưa lên"…> (hoặc "không")
- Nhánh: `<tên nhánh>` · Ảnh: <đường dẫn ảnh nếu có>
