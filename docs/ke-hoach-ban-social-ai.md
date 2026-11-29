# Kế hoạch bán Social AI (29/11/2026)

## 1. Khoá và cài đặt cần có (Cloudflare → Workers → crewzy → Settings → Variables and Secrets)

| Biến | Đã có trên bản thật? | Dùng cho | Ghi chú |
|---|---|---|---|
| COMPOSIO_API_KEY | Có | Kết nối Facebook, Instagram, YouTube… và link nối AI (MCP) | Dùng chung với Crewzy |
| ANTHROPIC_API_KEY | Có | AI viết bài, AI học thương hiệu | Trừ credit theo token (admin không bị trừ) |
| SESSION_SECRET, GOOGLE_CLIENT_ID | Có | Đăng nhập Google | |
| ADMIN_EMAILS | Có | Ai được vào Social khi SOCIAL_MODE=admin | |
| SEPAY_WEBHOOK_KEY, SEPAY_BANK, SEPAY_ACCOUNT, SEPAY_ACCOUNT_NAME | Có | Thanh toán VietQR, tự kích hoạt gói | |
| SOCIAL_MODE | Chưa (mặc định admin) | `all` = mở cho mọi khách | Chỉ đổi khi xong mục 2 |
| SOCIAL_PROMO | Không cần | `off` để tắt ưu đãi 50% | |
| AI_GATEWAY_URL | Tuỳ chọn | Xem chi phí AI, đặt trần chi tiêu | |

Không cần khoá mới cho tính năng camera, chỉnh màu (chạy trên máy khách), skill, lệnh mẫu.

## 2. Việc phải xong trước khi mở bán (SOCIAL_MODE=all)

1. **App Meta riêng trên Composio** (Facebook + Instagram): app quản lý chung của Composio chỉ để thử. Tạo app trên developers.facebook.com,
   xin quyền pages_manage_posts, pages_read_engagement, pages_messaging, instagram_content_publish → dán Client ID/Secret vào auth config Composio.
   Thời gian duyệt của Meta thường vài ngày tới vài tuần.
2. **Giới hạn theo gói**: trần bài/tháng (60, 300, không giới hạn), số kênh (3 / không giới hạn), khoá MCP cho Business — hoặc sửa chữ trên thẻ gói cho khớp.
3. **Thử thật trên điện thoại**: đăng nhập → kết nối Fanpage → chụp ảnh → AI viết → đăng giờ vàng → bài lên Fanpage; cài Claude → gõ P1.
4. **Thanh toán**: thử 1 đơn nhỏ (PLANS_JSON tạm) để chắc SePay kích hoạt gói Social.
5. Trang giới thiệu riêng cho Social AI + chính sách, điều khoản (đã có ở Crewzy, cần nhắc tên Social AI).

## 3. Định vị và giá

- Khách: chủ shop, môi giới, spa, quán… tự đăng bài, không có người làm marketing.
- Lời hứa: "Chụp một tấm, AI viết bài, đăng nhiều kênh đúng giờ vàng, khách nhắn được ghi lại."
- Giá giữ như thẻ gói: Starter 199k, Pro 399k (giảm 50% 3 tháng đầu), Business 699k; năm giảm 20%.

## 4. Kênh bán (làm theo thứ tự)

1. Tuần 1: 10 khách quen (môi giới BĐS trong nhóm của Giang) dùng thử miễn phí 7 ngày, thu góp ý, quay video màn hình thật.
2. Tuần 2: video dọc 30 giây "chụp ảnh → bài lên Fanpage" chạy Facebook/TikTok Ads trỏ về trang giới thiệu (đo Lead + Purchase).
3. Tuần 3: chương trình giới thiệu: khách giới thiệu được 1 khách trả tiền → tặng 1 tháng.
4. Sau 30 khách trả tiền: mở gói Business cho agency nhỏ (nhiều thương hiệu, MCP).

## 5. Số cần theo dõi mỗi tuần

Khách đăng ký · khách kết nối được ≥1 kênh · khách đăng bài đầu tiên trong 24 giờ · tỉ lệ trả tiền sau dùng thử · chi phí AI / khách / tháng (giữ dưới 30% giá gói).
