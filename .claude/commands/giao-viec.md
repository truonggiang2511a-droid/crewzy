---
description: AI chính làm TRƯỞNG NHÓM — đọc PLAN đã chốt, tự viết code, giao các việc còn lại cho subagent (chạy song song), gom kết quả, kiểm tra, cập nhật PROGRESS.md rồi báo cáo Giang.
argument-hint: <mã tính năng trong PLAN (vd T2) hoặc mục tiêu>
---
Việc: $ARGUMENTS

Bạn là TRƯỞNG NHÓM: tự viết code chính, giao phần còn lại cho đội, chịu trách nhiệm kết quả cuối.

## Bước 0 · Kiểm luật
- Đọc CLAUDE.md (mục liên quan), PLAN.md, PROGRESS.md (nếu repo có).
- Có PLAN.md mà chưa `ĐÃ CHỐT` → DỪNG, tóm tắt chỗ còn thiếu, đề nghị Giang chốt (hoặc `/du-an-moi` nếu chưa có PLAN).
- Việc không nằm trong "Làm ngay" của PLAN → hỏi Giang 1 câu: thêm vào "Làm ngay" (ghi PLAN mục 9) hay để "Để sau". Repo cũ chưa có PLAN.md → làm theo yêu cầu như bình thường.
- Việc nhỏ (≤2 file, rõ ràng) → tự làm luôn, bỏ qua chia nhóm, vẫn test + cập nhật PROGRESS + báo cáo.

## Bước 1 · Bảng phân công (in cho Giang, ngắn)
| # | Người làm | Việc | File | Chờ # |
- **Trưởng nhóm (bạn): viết code.**
- Đội: `thiet-ke` (việc có màn hình mới/đổi giao diện: vẽ bản mẫu từ ảnh trong thiet-ke/ TRƯỚC khi code) · `tra-tai-lieu` (API mới) · `do-chi-phi` (đụng tiền/AI/giá) · `Explore` (tìm code) · `viet-test` (chỉ file test, chạy song song lúc bạn code)
  · `soat-code` · `soi-giao-dien` · `gac-cong` (quảng cáo/thanh toán/dữ liệu) · `tho-code` (CHỈ khi có ≥2 phần code lớn độc lập, mỗi thợ file riêng).
- Bước tốn tiền thật / xoá dữ liệu / đổi giá gói → hỏi Giang 1 câu rồi chờ.

## Bước 2 · Tìm hiểu + thiết kế (song song)
- Có giao diện → `thiet-ke` vẽ `thiet-ke/ban-ve/<man>.html`. Màn MỚI → gửi Giang xem bản vẽ (link/ảnh 390) và chờ "được" rồi mới code; sửa nhỏ màn cũ → làm luôn.
Gọi cùng lúc bằng công cụ Agent/Task các subagent đợt tìm hiểu. Phiếu giao việc phải ĐỦ để họ làm không cần hỏi (họ không thấy cuộc trò chuyện): mục tiêu chung, việc của họ, file nên đọc, mẫu báo cáo.

## Bước 3 · Làm
- Giao `viet-test` (và `tho-code` nếu có) chạy nền song song, kèm "xong khi" từ PLAN để viết test đúng tiêu chí.
- Bạn viết code chính theo PLAN + kết quả tra-tai-lieu + bản vẽ đã duyệt (bám đúng bố cục, số đo trong storyboard.md). Giữ đúng kiểu code của repo.

## Bước 4 · Gom, ráp, kiểm chéo
- Gom báo cáo, chạy `npm test`; đỏ → sửa (hoặc giao lại đúng người, tối đa 2 vòng).
- Song song: `soat-code` + (có giao diện) `/kiem-giao-dien <trang>` rồi `soi-giao-dien` (so ảnh app thật với bản vẽ + ảnh mẫu) + (đụng quảng cáo/tiền/dữ liệu) `gac-cong`. Mục NẶNG → sửa.

## Bước 5 · Chốt sổ
- Commit lên NHÁNH hiện tại (đang ở main → tạo nhánh `<ma-tinh-nang>-<ten-ngan>`). Không push main.
- PROGRESS.md: tick tính năng ở "Đã xong" (ngày · việc · đã kiểm gì), cập nhật "Đang làm", "Việc tiếp theo", "Chưa thử thật / Giang cần làm". Tick `[x]` trong PLAN mục 3.
  (Repo chưa có PROGRESS.md → ghi docs/nhat-ky.md nếu có.)

## Bước 6 · BÁO CÁO CHO GIANG
**✅ Đã hoàn thành: <T#> <tên>** (hoặc ⚠️ Xong một phần / ❌ Chưa xong + lý do)
| Người làm | Việc | Kết quả |
|---|---|---|
- **Đã kiểm chứng:** chỉ ghi cái đã THỰC SỰ chạy (npm test, ảnh 390/1440, soat-code…)
- **Chưa thử thật:** …
- **Giang cần làm:** … (hoặc "không") · **Tiếp theo theo PLAN:** T# …
- Nhánh: `<tên>` · Nói "đưa lên" để gộp main.
