// CHẾ ĐỘ SOCIAL (29/11): giao diện gọn /social.html cho đăng bài, chăm sóc khách, kênh, báo cáo. Dùng chung dữ liệu Crewzy.
// Công tắc: biến SOCIAL_MODE = 'all' (mặc định từ 29/11 chiều, mở cho mọi khách) | 'admin' (chỉ ADMIN_EMAILS thấy) | 'off'.
// Chưa bật đăng nhập Google (chạy thử cục bộ) thì mở sẵn.
// Gói Social nằm RIÊNG ở đây, không đổi gói Crewzy đang bán. Ưu đãi tháng: giảm 50% cho 3 đơn tháng đầu của gói Pro, Business
// với khách chưa từng mua gói Crewzy (tắt: SOCIAL_PROMO=off). Credit mỗi tháng đặt để giá đã giảm vẫn cao hơn chi phí credit (≈50đ/credit).
// 29/11 chiều (Giang): đổi ưu đãi thành "thanh toán 1 tháng tặng thêm 1 tháng" (đơn tháng ĐẦU của khách mới, mọi gói), giá giữ nguyên.
// Starter: 5 kênh mạng xã hội, chatbot trả lời bình luận/tin nhắn, KHÔNG AI viết bài, KHÔNG kết nối quảng cáo, KHÔNG MCP; mua thêm thương hiệu.
// Pro 5 thương hiệu, Business 10 thương hiệu, đủ tính năng. Hạn mức nằm ở billing.js PLAN_FEATURES.social_*.
export function socialAllowed(env, email) {
  const mode = String(env.SOCIAL_MODE || 'all').toLowerCase();
  if (mode === 'off') return false;
  if (mode === 'all') return true;
  if (!String(env.GOOGLE_CLIENT_ID || '').trim()) return true;
  const list = String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  return !!email && list.includes(String(email).toLowerCase());
}

const BASE = [
  { id: 'social_starter', ten: 'Gói Starter', thang: 199000, credits: 1500, nhan: '',
    loi_ich: ['Kết nối 5 kênh + 5 Fanpage', 'Đăng 60 bài/tháng', 'Chatbot trả lời bình luận, tin nhắn', '1 thương hiệu (mua thêm được)', '2GB lưu trữ'] },
  { id: 'social_pro', ten: 'Gói Pro', thang: 399000, credits: 3000, nhan: 'Phổ biến nhất 🔥',
    loi_ich: ['Kết nối 30 kênh + 10 Fanpage (Fanpage tính riêng)', 'Nhiều tài khoản cùng nền tảng + quảng cáo', 'Đăng 300 bài/tháng', 'AI viết bài + chatbot thông minh', '5 thương hiệu', 'Kết nối AI của bạn (MCP)', '10GB lưu trữ'] },
  { id: 'social_business', ten: 'Gói Business', thang: 699000, credits: 6000, nhan: 'Dành cho doanh nghiệp',
    loi_ich: ['Không giới hạn kênh (mỗi nền tảng tới 10 tài khoản)', '50 Fanpage từ nhiều tài khoản Facebook', 'Đăng không giới hạn', 'AI nâng cao + CRM', '10 thương hiệu', 'Kết nối AI của bạn (MCP)', '30GB lưu trữ', 'Hỗ trợ ưu tiên 24/7'] },
];
export const YEAR_DISCOUNT = 0.2;
export const yearPrice = (monthly) => Math.round(monthly * 12 * (1 - YEAR_DISCOUNT));
export const SOCIAL_PLANS = BASE.flatMap((p) => [
  { id: p.id, ten: p.ten, gia: p.thang, credits: p.credits, ngay: 30 },
  { id: p.id + '_nam', ten: p.ten + ' (1 năm)', gia: yearPrice(p.thang), credits: p.credits * 12, ngay: 365 },
]);
export const socialPlanList = () => BASE.map((p) => ({ id: p.id, ten: p.ten, nhan: p.nhan, thang: p.thang, nam: yearPrice(p.thang), loi_ich: p.loi_ich }));

export const PROMO = { tang_thang: 1, so_lan: 1, goi: ['social_starter', 'social_pro', 'social_business'] };
export const ADDON_BRAND_VND = 100000; // mua thêm 1 thương hiệu cho gói Starter (billing.js PRICE.thuong_hieu_thang)
// Số đơn tháng còn được giảm giá (0 = hết hoặc không đủ điều kiện).
export async function promoLeft(env, uid) {
  if (String(env.SOCIAL_PROMO || '').toLowerCase() === 'off' || !env.DB || !uid) return 0;
  const r = await env.DB.prepare(`SELECT
      COALESCE(SUM(CASE WHEN item LIKE 'social!_%' ESCAPE '!' THEN 0 ELSE 1 END), 0) AS cu,
      COALESCE(SUM(CASE WHEN item LIKE 'social!_%' ESCAPE '!' THEN 1 ELSE 0 END), 0) AS moi
    FROM orders WHERE uid = ?1 AND status = 'paid' AND kind = 'plan'`).bind(uid).first();
  if (r && r.cu > 0) return 0;
  return Math.max(0, PROMO.so_lan - ((r && r.moi) || 0));
}
// Đơn tháng đầu (gói tháng, kể cả có mua thêm thương hiệu) của khách còn ưu đãi → cộng thêm 30 ngày, giá không đổi.
export const promoDays = (planId, days, left) => (left > 0 && PROMO.goi.includes(String(planId).split('+')[0]) ? days + 30 * PROMO.tang_thang : days);
