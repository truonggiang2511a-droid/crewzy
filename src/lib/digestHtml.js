// EMAIL DASHBOARD HẰNG NGÀY (29/11 tối, Giang: "nếu khách kết nối Gmail thì báo cáo rõ ràng kiểu dashboard sinh động 1 ngày làm những gì").
// HTML gửi qua GMAIL_SEND_EMAIL (is_html). Chỉ dùng bảng + style nội dòng (Gmail bỏ <style>, không chạy JS, không có SVG ổn định):
// đầu thư màu thương hiệu, 4 ô số lớn, biểu đồ cột theo giờ (ô bảng cao theo số việc), dòng thời gian bài đã đăng có link, khách cần gọi, việc ngày mai.
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => (n || 0).toLocaleString('vi-VN') + 'đ';
const hhmm = (iso) => { const d = new Date(Date.parse(iso || 0) + 7 * 3600e3); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const FONT = "font-family:'Be Vietnam Pro',Arial,Helvetica,sans-serif";

function tile(label, value, sub, color) {
  return `<td width="25%" style="padding:6px" valign="top"><div style="background:#ffffff;border:1px solid #e7eaf5;border-radius:14px;padding:14px 12px;${FONT}">
<div style="font-size:12px;color:#646a8c">${esc(label)}</div><div style="font-size:26px;font-weight:800;color:${color};line-height:1.2;margin-top:4px">${esc(value)}</div>
<div style="font-size:11.5px;color:#8a90b0;margin-top:2px">${esc(sub || '')}</div></div></td>`;
}

export function digestHtml(d, { origin = '', social = true, text = '' } = {}) {
  const s = (d && d.so) || {};
  const brand = social ? 'Social AI' : 'Crewzy';
  const link = origin + (social ? '/social#bao-cao' : '/ket-qua.html');
  // Biểu đồ 6:00–23:00: cột chồng bài đăng (xanh) + trả lời khách (tím) + khách mới (cam).
  const hours = ((d && d.gio) || []).map((g, h) => ({ h, ...g })).filter((g) => g.h >= 6);
  const max = Math.max(1, ...hours.map((g) => g.dang + g.tra_loi + g.khach));
  const H = 90;
  const bars = hours.map((g) => {
    const seg = (n, c) => (n ? `<div style="height:${Math.max(4, Math.round((n / max) * H))}px;background:${c};border-radius:3px;margin-top:2px"></div>` : '');
    const tot = g.dang + g.tra_loi + g.khach;
    return `<td valign="bottom" align="center" style="padding:0 1px;height:${H + 20}px">${tot ? `<div style="font-size:9px;color:#646a8c;${FONT}">${tot}</div>` : ''}${seg(g.khach, '#f28c18')}${seg(g.tra_loi, '#7b5cf0')}${seg(g.dang, '#1f6bf5')}${tot ? '' : '<div style="height:2px;background:#eef0f7;border-radius:2px"></div>'}</td>`;
  }).join('');
  const labels = hours.map((g) => `<td align="center" style="font-size:9px;color:#8a90b0;${FONT};padding-top:4px">${g.h % 3 === 0 ? g.h + 'h' : ''}</td>`).join('');
  const posts = (d.bai || []).map((b) => `<tr><td width="52" valign="top" style="padding:8px 0;font-size:13px;font-weight:700;color:#1f6bf5;${FONT}">${hhmm(b.luc)}</td>
<td valign="top" style="padding:8px 0;border-left:2px solid #dfe5ff;padding-left:12px;${FONT}"><div style="font-size:13.5px;font-weight:600;color:#0d1442">${esc(b.tieu_de)}</div>
<div style="font-size:12px;color:#646a8c">${esc(b.kenh)}${b.link ? ` · <a href="${esc(b.link)}" style="color:#1f6bf5;text-decoration:none">Xem bài →</a>` : ''}</div></td></tr>`).join('');
  const calls = (d.can_goi || []).map((l) => `<tr><td style="padding:7px 0;border-top:1px solid #f0f1f7;font-size:13px;${FONT}"><b>${esc(l.ten)}</b>${l.nong ? ' <span style="background:#fff1e6;color:#c2410c;border-radius:99px;padding:1px 7px;font-size:11px">Nóng</span>' : ''}<div style="font-size:12px;color:#646a8c">${esc(l.nguon)}</div></td>
<td align="right" style="padding:7px 0;border-top:1px solid #f0f1f7;${FONT}">${l.sdt ? `<a href="tel:${esc(l.sdt)}" style="background:#13a45f;color:#fff;border-radius:99px;padding:6px 12px;font-size:12px;font-weight:700;text-decoration:none">Gọi ${esc(l.sdt)}</a>` : ''}</td></tr>`).join('');
  const tomorrow = (d.ngay_mai || []).slice(0, 8).map((x) => `<li style="margin:3px 0">${esc(x)}</li>`).join('');
  const did = (d.viec || []).map((x) => `<span style="display:inline-block;background:#eef2ff;color:#3d47c9;border-radius:99px;padding:4px 10px;margin:3px 4px 3px 0;font-size:12px">${esc(x)}</span>`).join('');
  const box = (title, inner) => `<tr><td style="padding:8px 6px"><div style="background:#ffffff;border:1px solid #e7eaf5;border-radius:16px;padding:16px;${FONT}"><div style="font-size:14px;font-weight:700;color:#0d1442;margin-bottom:8px">${title}</div>${inner}</div></td></tr>`;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f5f7fd"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fd"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px">
<tr><td style="padding:0 6px 8px"><div style="background:linear-gradient(95deg,#2477fb,#7b5cf0);background-color:#3f6ff8;border-radius:18px;padding:20px;color:#ffffff;${FONT}">
<div style="font-size:13px;opacity:.9">${esc(brand)} · ${d.slot === 22 ? 'Tổng kết cuối ngày' : 'Số liệu 18:00'}</div>
<div style="font-size:22px;font-weight:800;margin-top:4px">Hôm nay ${d.ngay ? esc(d.ngay) : ''} đội AI đã làm gì</div>
<div style="font-size:13px;opacity:.9;margin-top:6px">${s.gio_tiet_kiem ? `Tiết kiệm khoảng ${esc(String(s.gio_tiet_kiem).replace('.', ','))} giờ công · ` : ''}${s.credit || 0} credit đã dùng</div></div></td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${tile('Bài đã đăng', s.da_dang || 0, 'hôm nay', '#1f6bf5')}${tile('AI trả lời', s.tra_loi || 0, 'bình luận, tin nhắn', '#7b5cf0')}${tile('Khách mới', s.lead || 0, (s.lead_nong || 0) + ' khách nóng', '#f28c18')}${tile('Doanh thu', money(s.doanh_thu), (s.chot || 0) + ' đơn chốt', '#13a45f')}
</tr></table></td></tr>
${box('Hoạt động theo giờ', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${bars}</tr><tr>${labels}</tr></table>
<div style="font-size:11.5px;color:#646a8c;margin-top:8px"><span style="color:#1f6bf5">■</span> Bài đăng &nbsp; <span style="color:#7b5cf0">■</span> Trả lời khách &nbsp; <span style="color:#f28c18">■</span> Khách mới</div>`)}
${posts ? box('Bài đã đăng hôm nay', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${posts}</table>`) : ''}
${did ? box('AI đã làm', did) : ''}
${calls ? box(`Khách cần gọi (${s.can_goi || 0})`, `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${calls}</table>`) : ''}
${box('Còn chờ bạn', `<div style="font-size:13px;color:#2b3160">${s.cho_duyet || 0} bài chờ duyệt · ${s.cho_ai || 0} việc AI sắp làm · tháng này ${s.chot_thang || 0} đơn, ${money(s.doanh_thu_thang)}</div>`)}
${tomorrow ? box('Ngày mai', `<ul style="margin:0;padding-left:18px;font-size:13px;color:#2b3160">${tomorrow}</ul>`) : ''}
<tr><td align="center" style="padding:14px 6px 4px"><a href="${esc(link)}" style="display:inline-block;background:#1f6bf5;color:#ffffff;border-radius:14px;padding:13px 26px;font-size:14px;font-weight:700;text-decoration:none;${FONT}">Mở ${esc(brand)} xem chi tiết</a></td></tr>
<tr><td align="center" style="padding:10px 6px;font-size:11px;color:#8a90b0;${FONT}">Email tự động của ${esc(brand)} gửi tới chủ doanh nghiệp. Tắt ở ${esc(brand)} → Kênh → Email báo cáo.</td></tr>
</table></td></tr></table>
<div style="display:none;max-height:0;overflow:hidden">${esc(String(text).slice(0, 200))}</div></body></html>`;
}
