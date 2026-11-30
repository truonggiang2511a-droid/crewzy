# Nộp duyệt app Meta/Instagram riêng cho Crewzy · Social AI (soạn 30/11/2026)

Mục tiêu: khách nối Facebook/Instagram qua app của chính Crewzy (tên, logo Crewzy trên màn đồng ý, không giới hạn của app dùng chung),
duyệt xong chỉ đặt biến là chạy, khách đang dùng không bị ngắt.

## Đã có sẵn trong code (nhánh chuan-bi-app-meta)
| Meta hỏi | Điền |
|---|---|
| Privacy Policy URL | https://crewzy.truonggiang2511a.workers.dev/chinh-sach.html (có mục 2 "Dữ liệu Facebook và Instagram") |
| Terms of Service URL | https://crewzy.truonggiang2511a.workers.dev/dieu-khoan.html |
| User data deletion → Data deletion callback URL | https://crewzy.truonggiang2511a.workers.dev/api/meta/data-deletion |
| Deauthorize callback URL | https://crewzy.truonggiang2511a.workers.dev/api/meta/deauthorize |
| Trang hướng dẫn xoá (dự phòng) | https://crewzy.truonggiang2511a.workers.dev/xoa-du-lieu.html |
| App icon 1024×1024 | public/assets/social/icon.svg → xuất PNG |

Hai địa chỉ callback cần biến `META_APP_SECRET` (App Secret của app Meta riêng) đặt trên dashboard Cloudflare.
Yêu cầu xoá lưu KV `metadel:<mã>` + chỉ mục `metadelidx` (≤200); Giang xử lý xong thì đổi trang_thai thành `da_xoa` (tra cứu ở xoa-du-lieu.html?ma=).

## Chuyển sang app riêng (sau khi duyệt)
1. Composio → Auth Configs → tạo config Facebook (và Instagram, Meta Ads nếu cần) kiểu OAuth2 dùng App ID/Secret của app riêng; chép Redirect URL Composio đưa vào
   Meta → Facebook Login → Valid OAuth Redirect URIs. Chép mã `ac_…`.
2. Cloudflare → biến `OWN_AUTH_CONFIGS_JSON` = `{"facebook":"ac_…","instagram":"ac_…"}`. Mặc định `OWN_APP_FOR=admin`: chỉ ADMIN_EMAILS nối qua app mới.
3. Admin nối thử 1 Fanpage + 1 Instagram → đăng thử, chatbot thử. Ổn thì `OWN_APP_FOR=all`. Lỗi → `OWN_APP_FOR=off` là về như cũ.
   Tài khoản đã nối trước đó giữ app cũ (vẫn chạy); muốn đổi thì khách gỡ rồi nối lại.

## Quyền xin (chỉ xin cái app thật sự dùng, mỗi quyền 1 đoạn giải thích + video)
Kiểm lại tên quyền trên docs.composio.dev/toolkits/facebook.md và instagram.md lúc tạo auth config.
- Facebook Page: pages_show_list, pages_read_engagement, pages_manage_posts (đăng bài/ảnh/video), pages_manage_engagement + pages_read_user_content (trả lời bình luận), pages_messaging (chatbot tin nhắn), read_insights (báo cáo), business_management.
- Instagram (đăng nhập Instagram cho doanh nghiệp): instagram_business_basic, instagram_business_content_publish, instagram_business_manage_comments, instagram_business_manage_messages.
- Quảng cáo (để sau, cần Advanced Access): ads_read, ads_management.
Cần làm trước: Business Verification (giấy phép Hộ kinh doanh Nguyễn Trường Giang), App Mode Live, tài khoản thử cho reviewer.

## Video quay màn hình (1 video/quyền, tiếng Anh hoặc phụ đề Anh, quay /social trên máy tính)
1. Đăng nhập Google → Kênh → Kết nối Facebook → màn đồng ý Meta (thấy tên app) → chọn Fanpage → quay lại thấy tên Fanpage. (pages_show_list)
2. Tạo bài → viết + ảnh → Duyệt → Đăng ngay → mở Fanpage thấy bài. (pages_manage_posts, instagram_business_content_publish)
3. Bật Chatbot → bình luận thử từ tài khoản khác → 15 phút sau thấy trả lời + lead trong Khách tiềm năng. (pages_manage_engagement, pages_messaging)
4. Báo cáo → số liệu Trang/bài. (read_insights)
5. Kênh → Quản lý, gỡ tài khoản → Gỡ; mở xoa-du-lieu.html. (data deletion)

## Việc của Giang
- Tạo app Meta (loại Business), thêm sản phẩm Facebook Login for Business + Instagram API, điền các URL ở bảng trên.
- Đặt `META_APP_SECRET` trên Cloudflare (chưa đặt thì 2 callback trả 503, Meta báo lỗi khi bấm kiểm tra).
- Business Verification, quay 5 video, gửi tài khoản thử, nộp App Review.
