// BÁO CÁO QUẢNG CÁO + ĐỀ XUẤT TỐI ƯU (29/11 tối, Giang: "báo cáo quảng cáo, đề xuất tối ưu sau test giữ mẫu nào, tắt mẫu nào không hiệu quả, đề xuất chiến lược").
// Meta Ads qua Composio (metaads, khách đã nối ở Kênh). Tên công cụ/tham số kiểm ở docs.composio.dev/toolkits/metaads.md 29/11:
//   METAADS_GET_AD_ACCOUNTS {fields, limit} · METAADS_GET_INSIGHTS {object_id, level, fields, date_preset} · METAADS_LIST_ADS {ad_account_id, fields, limit}
//   METAADS_SET_AD_OBJECT_STATUS {object_id, status: ACTIVE|PAUSED} (chỉ khi khách bấm Tắt/Bật trên app).
// Chấm điểm bằng luật (không đoán): kết quả = tin nhắn/khách tiềm năng/mua/bấm link (ưu tiên theo thứ tự đó), so với giá mỗi kết quả TRUNG VỊ của tài khoản.
// Lời khuyên chiến lược do AI viết từ số liệu đã chấm (Workers AI tạm), lỗi AI thì vẫn trả bảng chấm.
import { runTool } from './notify.js';
import { kvGetJson, kvPutJson } from './common.js';

const FIELDS = 'ad_id,ad_name,adset_id,adset_name,campaign_name,spend,impressions,reach,frequency,clicks,ctr,cpc,cpm,actions,cost_per_action_type';
const RESULT_TYPES = [
  ['onsite_conversion.messaging_conversation_started_7d', 'tin nhắn'],
  ['lead', 'khách để lại thông tin'], ['onsite_conversion.lead_grouped', 'khách để lại thông tin'],
  ['purchase', 'đơn mua'], ['offsite_conversion.fb_pixel_purchase', 'đơn mua'],
  ['link_click', 'lượt bấm link'],
];
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const listOf = (d) => (Array.isArray(d) ? d : Array.isArray(d && d.data) ? d.data : Array.isArray(d && d.data && d.data.data) ? d.data.data : []);

export function resultOf(row) {
  const acts = Array.isArray(row.actions) ? row.actions : [];
  for (const [type, ten] of RESULT_TYPES) {
    const a = acts.find((x) => x.action_type === type);
    if (a && num(a.value) > 0) return { n: num(a.value), ten };
  }
  return { n: 0, ten: (acts.length ? 'kết quả' : 'kết quả') };
}
const median = (xs) => { const a = xs.filter((x) => x > 0).sort((p, q) => p - q); if (!a.length) return 0; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

// Chấm từng mẫu: giu (giữ + tăng ngân sách) · tat (tắt) · doi_mau (khách xem lặp, làm mẫu mới) · cho (chưa đủ dữ liệu, chạy thêm).
export function scoreAds(rows) {
  const ads = rows.map((r) => {
    const res = resultOf(r);
    const spend = num(r.spend), imp = num(r.impressions);
    return { id: String(r.ad_id || ''), ten: r.ad_name || 'Mẫu quảng cáo', nhom: r.adset_name || '', chien_dich: r.campaign_name || '', adset_id: String(r.adset_id || ''),
      chi: Math.round(spend), hien_thi: imp, tiep_can: num(r.reach), tan_suat: Math.round(num(r.frequency) * 10) / 10, bam: num(r.clicks), ctr: Math.round(num(r.ctr) * 100) / 100,
      cpc: Math.round(num(r.cpc)), ket_qua: res.n, loai_kq: res.ten, gia_kq: res.n ? Math.round(spend / res.n) : 0 };
  });
  const med = median(ads.map((a) => a.gia_kq));
  const spendMed = median(ads.map((a) => a.chi));
  for (const a of ads) {
    const enough = a.hien_thi >= 1000 || (med && a.chi >= 2 * med) || (spendMed && a.chi >= spendMed);
    let k = 'cho', ly_do = 'Chưa đủ dữ liệu (dưới 1.000 lượt hiển thị), để chạy thêm 2–3 ngày.';
    if (enough && !a.ket_qua && med && a.chi >= 2 * med) { k = 'tat'; ly_do = `Đã tiêu ${a.chi.toLocaleString('vi-VN')}đ (gấp đôi giá 1 kết quả trung bình) mà chưa ra kết quả nào.`; }
    else if (enough && a.ket_qua && med && a.gia_kq >= 1.5 * med) { k = 'tat'; ly_do = `Giá mỗi ${a.loai_kq} ${a.gia_kq.toLocaleString('vi-VN')}đ, đắt hơn 50% so với mức trung bình ${Math.round(med).toLocaleString('vi-VN')}đ.`; }
    else if (enough && a.hien_thi >= 1000 && a.ctr < 0.5 && !a.ket_qua) { k = 'tat'; ly_do = `Tỉ lệ bấm ${a.ctr}% (dưới 0,5%): mẫu chưa hút người xem.`; }
    else if (a.ket_qua >= 2 && (!med || a.gia_kq <= 0.8 * med || ads.filter((x) => x.ket_qua).length === 1)) { k = 'giu'; ly_do = `${a.ket_qua} ${a.loai_kq}, giá ${a.gia_kq.toLocaleString('vi-VN')}đ mỗi kết quả, rẻ hơn mức trung bình. Giữ và tăng ngân sách 20% mỗi 2–3 ngày.`; }
    else if (enough && a.ket_qua) { k = 'giu_xem'; ly_do = `Ra ${a.ket_qua} ${a.loai_kq}, giá ở mức trung bình. Giữ chạy, theo dõi thêm.`; }
    if (a.tan_suat >= 3 && k !== 'tat') { k = k === 'giu' ? 'giu' : 'doi_mau'; ly_do += ` Mỗi người đã xem ${a.tan_suat} lần: làm mẫu mới (ảnh/video, câu mở đầu khác) để khỏi nhàm.`; }
    a.de_xuat = k; a.ly_do = ly_do;
  }
  const order = { giu: 0, giu_xem: 1, doi_mau: 2, cho: 3, tat: 4 };
  ads.sort((p, q) => order[p.de_xuat] - order[q.de_xuat] || q.ket_qua - p.ket_qua || q.chi - p.chi);
  const tong = ads.reduce((s, a) => ({ chi: s.chi + a.chi, ket_qua: s.ket_qua + a.ket_qua, bam: s.bam + a.bam, hien_thi: s.hien_thi + a.hien_thi }), { chi: 0, ket_qua: 0, bam: 0, hien_thi: 0 });
  tong.gia_kq = tong.ket_qua ? Math.round(tong.chi / tong.ket_qua) : 0;
  tong.ctr = tong.hien_thi ? Math.round((tong.bam / tong.hien_thi) * 10000) / 100 : 0;
  tong.trung_vi_gia_kq = Math.round(med);
  tong.tiet_kiem = ads.filter((a) => a.de_xuat === 'tat').reduce((s, a) => s + a.chi, 0);
  return { ads, tong };
}

async function insightsRows(env, uid, accId, preset, run) {
  try {
    const r = await run(env, uid, 'METAADS_GET_INSIGHTS', { object_id: accId, level: 'ad', fields: FIELDS, date_preset: preset, limit: 100 });
    const rows = listOf(r && r.data);
    if (rows.length) return rows;
  } catch (e) { console.error('ads insights account failed', uid, e && e.message); }
  // Dự phòng: liệt kê mẫu quảng cáo rồi đọc số liệu từng mẫu (≤20).
  const ads = listOf((await run(env, uid, 'METAADS_LIST_ADS', { ad_account_id: accId, fields: 'id,name,effective_status', limit: 50 })).data)
    .filter((a) => !/DELETED|ARCHIVED/.test(a.effective_status || '')).slice(0, 20);
  const out = [];
  for (const a of ads) {
    try { const r = await run(env, uid, 'METAADS_GET_INSIGHTS', { object_id: String(a.id), level: 'ad', fields: FIELDS, date_preset: preset }); out.push(...listOf(r && r.data)); }
    catch (e) { /* mẫu chưa có số liệu */ }
  }
  return out;
}

export async function adsReport(env, uid, { acc, preset = 'last_7d', run = runTool, ai, fresh = false } = {}) {
  const P = ['last_7d', 'last_14d', 'last_30d', 'yesterday', 'today'].includes(preset) ? preset : 'last_7d';
  const ck = `adsrep:${uid}:${acc || ''}:${P}`;
  if (!fresh) { const c = await kvGetJson(env, ck).catch(() => null); if (c && Date.now() - c.luc < 30 * 60e3) return { ...c, bo_nho: true }; }
  const accounts = listOf((await run(env, uid, 'METAADS_GET_AD_ACCOUNTS', { fields: 'id,account_id,name,currency,account_status', limit: 50 })).data)
    .map((a) => ({ id: String(a.id || ('act_' + a.account_id)).replace(/^(?!act_)/, 'act_'), ten: a.name || a.account_id || a.id, tien_te: a.currency || 'VND' }));
  if (!accounts.length) return { tai_khoan: [], ads: [], tong: null, ghi_chu: 'Tài khoản Meta đã nối chưa có tài khoản quảng cáo nào.' };
  const pick = accounts.find((a) => a.id === acc) || accounts[0];
  const { ads, tong } = scoreAds(await insightsRows(env, uid, pick.id, P, run));
  let chien_luoc = [];
  if (ai && ads.length) {
    try {
      const lines = ads.slice(0, 25).map((a) => `- ${a.ten} | nhóm ${a.nhom} | chi ${a.chi} | hiển thị ${a.hien_thi} | CTR ${a.ctr}% | ${a.ket_qua} ${a.loai_kq} | giá/kq ${a.gia_kq} | tần suất ${a.tan_suat} | đề xuất ${a.de_xuat}`).join('\n');
      const txt = await ai(`Số liệu quảng cáo Meta ${P} (tiền tệ ${pick.tien_te}). Tổng chi ${tong.chi}, ${tong.ket_qua} kết quả, giá/kết quả ${tong.gia_kq}, CTR ${tong.ctr}%.\n${lines}\n\n`
        + 'Viết 4–6 gạch đầu dòng chiến lược tối ưu cho chủ doanh nghiệp Việt Nam không rành quảng cáo: dồn ngân sách vào mẫu nào, tắt mẫu nào, mẫu mới nên thử góc nội dung gì (dựa trên tên mẫu thắng), '
        + 'ngân sách và lịch kiểm tra lại. Chỉ dùng số liệu trên, không bịa. Mỗi dòng bắt đầu bằng "- ", ngắn gọn, tiếng Việt.');
      chien_luoc = String(txt || '').split('\n').map((x) => x.replace(/^[-*•\d.)\s]+/, '').trim()).filter((x) => x.length > 8).slice(0, 6);
    } catch (e) { console.error('ads ai failed', uid, e && e.message); }
  }
  if (!chien_luoc.length && ads.length) {
    const win = ads.filter((a) => a.de_xuat === 'giu'), lose = ads.filter((a) => a.de_xuat === 'tat');
    if (win.length) chien_luoc.push(`Dồn ngân sách vào ${win.slice(0, 3).map((a) => '"' + a.ten + '"').join(', ')}: tăng 20% mỗi 2–3 ngày nếu giá mỗi kết quả còn giữ được.`);
    if (lose.length) chien_luoc.push(`Tắt ${lose.length} mẫu kém, tiết kiệm khoảng ${tong.tiet_kiem.toLocaleString('vi-VN')}đ mỗi ${P === 'last_30d' ? 'tháng' : 'tuần'}.`);
    chien_luoc.push('Mỗi tuần thêm 2–3 mẫu mới cùng góc với mẫu thắng (đổi ảnh/video, câu mở đầu) để luôn có mẫu thay thế.');
    chien_luoc.push('Kiểm tra lại sau 3 ngày, mỗi mẫu cần tối thiểu 1.000 lượt hiển thị trước khi kết luận.');
  }
  const out = { luc: Date.now(), ky: P, tai_khoan: accounts, dang_xem: pick, ads, tong, chien_luoc };
  await kvPutJson(env, ck, out, { expirationTtl: 3600 }).catch(() => {});
  return out;
}

export async function setAdStatus(env, uid, adId, on, { run = runTool } = {}) {
  if (!/^\d{5,25}$/.test(String(adId || ''))) return { error: 'Mã quảng cáo không hợp lệ.' };
  await run(env, uid, 'METAADS_SET_AD_OBJECT_STATUS', { object_id: String(adId), status: on ? 'ACTIVE' : 'PAUSED' });
  return { ok: true };
}
