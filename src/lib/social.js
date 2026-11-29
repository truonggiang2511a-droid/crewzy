// CHẾ ĐỘ SOCIAL (29/11): giao diện gọn /social.html cho đăng bài, chăm sóc khách, kênh, báo cáo. Dùng chung dữ liệu Crewzy.
// Công tắc: biến SOCIAL_MODE = 'admin' (mặc định, chỉ ADMIN_EMAILS thấy) | 'all' (mở cho mọi khách) | 'off'.
// Chưa bật đăng nhập Google (chạy thử cục bộ) thì mở sẵn.
// Gói Social nằm RIÊNG ở đây, không đổi gói Crewzy đang bán. Ưu đãi tháng: giảm 50% cho 3 đơn tháng đầu của gói Pro, Business
// với khách chưa từng mua gói Crewzy (tắt: SOCIAL_PROMO=off). Credit mỗi tháng đặt để giá đã giảm vẫn cao hơn chi phí credit (≈50đ/credit).
export function socialAllowed(env, email) {
  const mode = String(env.SOCIAL_MODE || 'admin').toLowerCase();
  if (mode === 'off') return false;
  if (mode === 'all') return true;
  if (!String(env.GOOGLE_CLIENT_ID || '').trim()) return true;
  const list = String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  return !!email && list.includes(String(email).toLowerCase());
}

const BASE = [
  { id: 'social_starter', ten: 'Gói Starter', thang: 199000, credits: 1500, nhan: '',
    loi_ich: ['Kết nối 3 kênh', 'Đăng 60 bài/tháng', 'AI trả lời cơ bản', '2GB lưu trữ'] },
  { id: 'social_pro', ten: 'Gói Pro', thang: 399000, credits: 3000, nhan: 'Phổ biến nhất 🔥',
    loi_ich: ['Kết nối không giới hạn', 'Đăng 300 bài/tháng', 'AI trả lời thông minh', '10GB lưu trữ', 'Báo cáo chi tiết'] },
  { id: 'social_business', ten: 'Gói Business', thang: 699000, credits: 6000, nhan: 'Dành cho doanh nghiệp',
    loi_ich: ['Không giới hạn kênh', 'Đăng không giới hạn', 'AI nâng cao + CRM', '30GB lưu trữ', 'Hỗ trợ ưu tiên 24/7', 'Kết nối MCP'] },
];
export const YEAR_DISCOUNT = 0.2;
export const yearPrice = (monthly) => Math.round(monthly * 12 * (1 - YEAR_DISCOUNT));
export const SOCIAL_PLANS = BASE.flatMap((p) => [
  { id: p.id, ten: p.ten, gia: p.thang, credits: p.credits, ngay: 30 },
  { id: p.id + '_nam', ten: p.ten + ' (1 năm)', gia: yearPrice(p.thang), credits: p.credits * 12, ngay: 365 },
]);
export const socialPlanList = () => BASE.map((p) => ({ id: p.id, ten: p.ten, nhan: p.nhan, thang: p.thang, nam: yearPrice(p.thang), loi_ich: p.loi_ich }));

export const PROMO = { phan_tram: 50, so_thang: 3, goi: ['social_pro', 'social_business'] };
// Số đơn tháng còn được giảm giá (0 = hết hoặc không đủ điều kiện).
export async function promoLeft(env, uid) {
  if (String(env.SOCIAL_PROMO || '').toLowerCase() === 'off' || !env.DB || !uid) return 0;
  const r = await env.DB.prepare(`SELECT
      COALESCE(SUM(CASE WHEN item LIKE 'social!_%' ESCAPE '!' THEN 0 ELSE 1 END), 0) AS cu,
      COALESCE(SUM(CASE WHEN item LIKE 'social!_%' ESCAPE '!' THEN 1 ELSE 0 END), 0) AS moi
    FROM orders WHERE uid = ?1 AND status = 'paid' AND kind = 'plan'`).bind(uid).first();
  if (r && r.cu > 0) return 0;
  return Math.max(0, PROMO.so_thang - ((r && r.moi) || 0));
}
export const promoAmount = (planId, amount, left) => (left > 0 && PROMO.goi.includes(planId) ? Math.round(amount * (100 - PROMO.phan_tram) / 100) : amount);
