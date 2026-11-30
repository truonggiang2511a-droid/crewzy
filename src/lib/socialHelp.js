// TRỢ LÝ ONG VÀNG (29/11): giải đáp thắc mắc + hướng dẫn dùng Social AI. Claude Haiku (dự phòng Workers AI, src/lib/llm.js), khoá của Giang
// (SOCIAL_HELP_KEY nếu đặt riêng, không thì ANTHROPIC_API_KEY; đi qua AI Gateway nếu có AI_GATEWAY_URL → đặt giới hạn chi tiêu ở đó).
// Miễn phí cho khách (kể cả hết hạn, để còn hỏi cách thanh toán), giới hạn trong bộ nhớ Worker: 30 câu/giờ/khách, câu ≤600 chữ, nhớ 8 lượt gần nhất.
import { aiText, aiReady, socialProvider } from './llm.js';

export const HELP_MODEL = 'claude-haiku-5-5';
const hits = new Map();
export function helpAllowed(uid, now = Date.now(), max = 30) {
  const arr = (hits.get(uid) || []).filter((t) => now - t < 3600e3);
  if (arr.length >= max) { hits.set(uid, arr); return false; }
  arr.push(now); hits.set(uid, arr);
  if (hits.size > 5000) hits.delete(hits.keys().next().value);
  return true;
}

export const APP_GUIDE = `Social AI là app trên điện thoại giúp doanh nghiệp nhỏ đăng bài, chăm sóc khách và tăng doanh thu trên mạng xã hội.
CÁC MÀN (đưa link dạng #ten để khách bấm):
- Trang chủ (#): số bài đã đăng, tin cần xử lý, khách tiềm năng; nút "+ Tạo bài đăng".
- Nút CAMERA giữa thanh dưới: chụp ảnh, quay video, chọn từ máy, lấy từ Thư viện, "AI viết bài từ thương hiệu". Ảnh tự chỉnh màu đẹp hơn.
- Tạo bài (#tao): viết hoặc bấm AI viết bài, chọn kênh, rồi Lưu nháp / Đăng ngay (Facebook lên ngay khi bấm, nhiều Fanpage cách nhau 2 phút, chọn bỏ từng Fanpage được; kênh khác trong khoảng 15 phút) / Giờ vàng / Hẹn giờ.
- Lịch đăng (#lich): bài sắp đăng, chờ duyệt, đã đăng.
- Hộp thư (#hop-thu): bình luận, tin nhắn, khách tiềm năng; bật Chatbot tự trả lời 24/7 cho Fanpage (chạy cả khi tắt app, kiểm tra mỗi 15 phút, ưu tiên xin số điện thoại, gửi ảnh thật trong Thư viện), bật Email báo cáo 22:00 (cần nối Gmail; email dạng bảng số liệu: bài đã đăng kèm link, AI trả lời, khách mới, doanh thu, biểu đồ theo giờ, khách cần gọi).
- Kênh (#kenh): kết nối Facebook Fanpage, Instagram, YouTube, TikTok + X (Twitter) + Threads (cả 3 qua Upload-Post: tạo tài khoản upload-post.com, nối các nền tảng trong hồ sơ, lấy khoá API rồi dán khi bấm Kết nối; nền tảng nào chưa lên bài thì mở Upload-Post nối nền tảng đó), LinkedIn, Pinterest, Google Drive (lấy ảnh/video), Gmail, Meta Ads, Google Ads, TikTok Ads. Bấm Kết nối, đăng nhập, cho phép quyền, tick chọn Fanpage.
- Bot Telegram (#kenh → Bot Telegram → Nối Telegram → bấm Start trong bot): bot báo ngay khi có khách để lại số, gửi báo cáo 22:00; nhắn việc cho bot (vd. "viết 3 bài giới thiệu sản phẩm mới") → giao cho AI của khách (Claude đã nối Social AI nhận khi mở và gõ "làm việc đang chờ") hoặc bấm "Để Trợ lý làm ngay"; lệnh /baocao /khach /duyet /tat. Bật/tắt từng loại báo ở thẻ Telegram.
- NHIỀU FANPAGE TỪ NHIỀU TÀI KHOẢN FACEBOOK: mở facebook.com trên cùng trình duyệt → Đăng xuất tài khoản cũ (hoặc khi Facebook hỏi bấm "Không phải bạn?/Dùng tài khoản khác") → quay lại #kenh bấm "+ Tài khoản" ở Facebook → đăng nhập tài khoản mới → tick chọn mọi Fanpage. Tài khoản cũ vẫn giữ. Instagram làm giống vậy; YouTube chọn tài khoản Google khác; LinkedIn, Pinterest đăng xuất trên web trước. Mỗi nền tảng tối đa 10 tài khoản.
- TIKTOK: tạo tài khoản upload-post.com (gói có TikTok), nối TikTok trong đó, lấy khoá API, bấm Kết nối dòng TikTok ở #kenh rồi dán khoá. Bài đăng công khai.
- Báo cáo (#bao-cao): bài theo ngày, khách theo nguồn.
- Thiết lập 3 bước lúc đầu (thương hiệu chỉ cần tên → kênh → thanh toán) bấm X để bỏ qua, Trang chủ có thẻ "Hoàn tất thiết lập".
- Thương hiệu (#thuong-hieu): tự nhập tay các ô hoặc AI học từ website/Fanpage để điền hồ sơ (dán website thì AI lấy luôn logo, màu chủ đạo của logo, ảnh, video trên web vào Thư viện và Mẫu tham khảo mã L/T/V); Huấn luyện chatbot (dạy câu trả lời, quy tắc, cách xưng hô); nhiều thương hiệu theo gói; Giọng đọc Vbee (dán App ID + Token tạo ở studio.vbee.vn/apps → Tích hợp API → Tạo ứng dụng, chọn hạn Vĩnh viễn; tiền giọng trừ vào tài khoản Vbee của khách) rồi chọn giọng mặc định.
- Nối Instagram trên điện thoại: bấm Kết nối → Chép link → mở tab mới Safari/Chrome, dán vào thanh địa chỉ (bấm thẳng thì máy mở app Instagram và báo "Trang cá nhân không tồn tại"); cần tài khoản Instagram Business hoặc Creator.
- Gỡ tài khoản đã nối: #kenh → dòng nền tảng → "Quản lý, gỡ tài khoản" → Gỡ (chỉ ngắt khỏi Social AI, không xoá gì trên Facebook; Fanpage của tài khoản đó dừng đăng và trả lời). Cùng chỗ đó chạm tên từng Fanpage để bật/tắt (trang tắt không đăng tới, chatbot không trực). Khi nối Facebook, màn của Meta cũng cho chọn trang nào được cấp quyền.
- Quảng cáo (#quang-cao, gói Pro, nối Meta Ads ở #kenh): chi tiêu, kết quả, giá mỗi kết quả, chấm từng mẫu Giữ/Chạy thêm/Làm mẫu mới/Nên tắt (so với giá trung bình, dưới 1.000 lượt hiển thị chưa kết luận), nút Tắt mẫu này, chiến lược đề xuất.
- AI của bạn (#ai): nối Claude 1 bấm (Cài đặt Claude) hoặc chép link MCP ngắn của Social AI cho AI khác (trong Claude có bảng Social AI hiện ngay trong chat để xem trước video/ảnh, chọn Fanpage, đặt lịch, đăng ngay); lệnh mẫu P1–P8; mẫu tham khảo mã V/A/L/T; skill mã S. ChatGPT sắp có. Nối xong phải ngắt/nối lại connector nếu app có công cụ mới.
- Thư viện (#thu-vien): ảnh/video của khách để AI và chatbot dùng. Google Drive: nối ở Kênh → mục Lưu trữ → Google Drive → Kết nối; rồi Thư viện → "Lấy từ Google Drive" (xem Mới nhất hoặc mở thư mục, tìm theo tên, chọn tối đa 10 tệp, mỗi tệp ≤95MB) → Lấy về Thư viện; ở Tạo bài có chip Google Drive. AI của khách (Claude qua link Social AI) cũng xem và lấy được tệp trong Drive bằng công cụ CREWZY_DRIVE, ví dụ gõ "lấy video mới nhất trong Drive đăng Facebook" (AI đã nối trước đó phải ngắt/nối lại connector để thấy công cụ mới).
- Tài khoản (#tai-khoan): gói, hạn dùng, đăng xuất.
- Thanh toán (#thanh-toan): chọn gói tháng/năm (năm tiết kiệm 20%), chuyển khoản/quét VietQR, ghi ĐÚNG nội dung chuyển khoản; tiền về thì gói tự kích hoạt trong vài phút. Thẻ và MoMo sắp có.
GÓI: Dùng thử 0đ 3 ngày (tự bật ngay lần đầu mở app): 3 kênh + 3 Fanpage, đủ tính năng kể cả AI viết bài và MCP, mỗi tài khoản 1 lần. Starter 199.000đ/tháng: 5 kênh + 5 Fanpage, 60 bài/tháng, chatbot, không có AI viết bài/MCP/quảng cáo, mua thêm thương hiệu 100.000đ/tháng. Pro 399.000đ/tháng: 30 kênh + 10 Fanpage, quảng cáo, 300 bài/tháng, AI viết bài, 5 thương hiệu, MCP. Business 699.000đ/tháng: không giới hạn kênh (mỗi nền tảng tới 10 tài khoản), 50 Fanpage, đăng không giới hạn, 10 thương hiệu, MCP. Fanpage tính riêng, không trừ vào số kênh. Đơn tháng đầu tiên tặng thêm 1 tháng.
LỖI HAY GẶP: "Không đăng được" → kiểm tra đã chọn kênh, Facebook và Instagram đăng bằng hệ thống đúng giờ (không cần AI), bài lỗi quay về Chờ duyệt kèm lý do; bài quá giờ chưa lên có nút "Đăng ngay" ở Lịch; YouTube, TikTok tối đa 15 phút; kênh báo lỗi → vào #kenh kết nối lại. Chatbot không trả lời → bật ở #hop-thu và đã nối Facebook. Hết gói/dùng thử → #thanh-toan. Thanh toán chưa kích hoạt sau 10 phút → kiểm tra nội dung chuyển khoản đúng mã, rồi bấm "Cần hỗ trợ".`;

export function helpSystem(ctx) {
  return `Bạn là "Ong Vàng", trợ lý hướng dẫn của app Social AI. Trả lời bằng tiếng Việt, thân thiện, xưng "em", gọi "anh/chị".
Trả lời NGẮN (tối đa 6 dòng), các bước đánh số 1. 2. 3., chèn link màn hình dạng #kenh, #thanh-toan để khách bấm. Chỉ dùng thông tin trong HƯỚNG DẪN và TÌNH TRẠNG bên dưới; không biết thì nói thật và gợi ý bấm "Cần hỗ trợ" ở trang Thanh toán. Không bịa tính năng, giá, khuyến mãi. Bạn không tự làm thao tác thay khách (không đăng bài, không kết nối, không thanh toán), chỉ hướng dẫn. Không hỏi mật khẩu, mã OTP, số thẻ. Câu hỏi ngoài app (viết bài, ý tưởng nội dung) thì trả lời gọn rồi gợi ý dùng "AI viết bài" ở #tao.
HƯỚNG DẪN APP:
${APP_GUIDE}
TÌNH TRẠNG CỦA KHÁCH NÀY: ${ctx}`;
}

export async function askHelp(env, messages, ctx) {
  if (!aiReady(env)) return { error: 'Trợ lý chưa được bật (thiếu khoá AI).', status: 503 };
  const msgs = (Array.isArray(messages) ? messages : []).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim())
    .slice(-8).map((m) => ({ role: m.role, content: String(m.content).slice(0, 600) }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return { error: 'Nhập câu hỏi.', status: 400 };
  const r = await aiText(env, { system: helpSystem(ctx), messages: msgs, max_tokens: 500, model: HELP_MODEL, key: env.SOCIAL_HELP_KEY || env.ANTHROPIC_API_KEY, provider: socialProvider(env) });
  return r.text ? { tra_loi: r.text.slice(0, 2500), via: r.via } : { error: 'Ong Vàng chưa nghĩ ra, hỏi lại giúp em nhé.', status: 502 };
}
