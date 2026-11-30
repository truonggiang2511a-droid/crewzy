// Chế độ Social: một trang, đổi tab bằng #hash (không tải lại trang). Vẽ ngay từ dữ liệu đã nhớ, rồi cập nhật từ /api/social.
// 29/11: làm đẹp theo 2 ảnh mẫu (Trang chủ, Thanh toán) — biểu tượng màu tự vẽ (F), cùng một phong cách cho mọi tab. API, giá, thanh toán giữ nguyên.
(function () {
  'use strict';
  var app = document.getElementById('app'), tabsEl = document.getElementById('tabs'), toastEl = document.getElementById('toast');
  function lsGet(s, k) { try { return window[s].getItem(k); } catch (e) { return null; } }
  function lsSet(s, k, v) { try { window[s].setItem(k, v); } catch (e) {} }
  var uid = lsGet('localStorage', 'vpai.uid');
  if (!uid || !/^[a-z0-9-]{8,64}$/.test(uid)) {
    uid = (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).toLowerCase();
    lsSet('localStorage', 'vpai.uid', uid);
  }

  var D = null, loadErr = '', locked = false, lastRoute = '';
  var S = { lich: 'sap', thu: 'khach', libf: 'all', cycle: 'thang', plan: 'social_pro', method: 'bank', draft: { text: '', topic: '', media: [], kenh: {}, cach: 'gio_vang', gio: '' }, lib: null, uploading: 0, busy: false,
    autoColor: lsGet('localStorage', 'social.autoColor') !== '0', writing: false, ai: null, bd: null, learning: false, skillForm: null, refForm: { loai: 'video_mau', link: '', ghi_chu: '' }, picking: false };

  // Biểu tượng nét (svg.i)
  var P = {
    home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>', cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    chat: '<path d="M12 4c4.9 0 8.5 3.1 8.5 7.3s-3.6 7.3-8.5 7.3c-1 0-2-.15-2.9-.42L4.5 20l1.2-3.7C4.3 15 3.5 13.3 3.5 11.3 3.5 7.1 7.1 4 12 4z"/><path d="M8 11.3h.01M12 11.3h.01M16 11.3h.01"/>',
    share: '<circle cx="12" cy="6" r="2.6"/><circle cx="5.5" cy="18" r="2.6"/><circle cx="18.5" cy="18" r="2.6"/><path d="M10.8 8.3 6.7 15.7M13.2 8.3l4.1 7.4"/>',
    chart: '<path d="M5 20v-7M12 20V5M19 20v-9"/>', bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>', right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>',
    wand: '<path d="m4 20 11-11M13 7l4 4M18 3v3M16.5 4.5h3M7 5v2M6 6h2M19.5 14v2M18.5 15h2"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m6 12.5 4 4L18 8"/>', alert: '<path d="M12 8v5M12 16.5h.01"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', play: '<path d="M8 5v14l11-7z"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>', link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>', phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4.5" height="6.5" rx="1.8"/><rect x="16.5" y="13" width="4.5" height="6.5" rx="1.8"/><path d="M19 19.5c0 1.5-1.8 2.2-4 2.2h-2"/>',
    camera: '<path d="M3.5 8.5A2.5 2.5 0 0 1 6 6h2l1.6-2.2h4.8L16 6h2a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5z"/><circle cx="12" cy="12.8" r="3.6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>', save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7M8 20v-6h8v6"/>',
    image: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.6"/><path d="m5 18 5-5 3 3 3-3 4 4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4.5V11h-6.5"/>',
    out: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'
  };
  function ic(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }

  // Biểu tượng màu tự vẽ (svg.fi, khung 48×48, màu chuyển từ DEFS)
  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    [['gB', '#4aa3ff', '#1d5fee'], ['gV', '#b993ff', '#7349ec'], ['gG', '#43d98f', '#0c9752'], ['gO', '#ffc24f', '#f2780f'], ['gY', '#ffdc63', '#f59e0b'], ['gP', '#ff79b8', '#de2a7b'], ['gR', '#ff8f7f', '#e5383b']].map(function (g) {
      return '<linearGradient id="' + g[0] + '" gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="44" y2="44"><stop offset="0" stop-color="' + g[1] + '"/><stop offset="1" stop-color="' + g[2] + '"/></linearGradient>';
    }).join('') +
    // Khối 3D hoạt hình: thân trắng bóng, mũi xanh, cánh cam đỏ, lửa vàng cam, mây mềm, vàng kim (vương miện).
    '<linearGradient id="rkBody" x1="0" x2="1"><stop offset="0" stop-color="#cfd9ef"/><stop offset=".28" stop-color="#ffffff"/><stop offset=".62" stop-color="#f1f4fb"/><stop offset="1" stop-color="#aebce0"/></linearGradient>' +
    '<linearGradient id="rkNose" x1="0" x2="1"><stop offset="0" stop-color="#3f7ef2"/><stop offset=".35" stop-color="#8cc1ff"/><stop offset=".7" stop-color="#4d8df7"/><stop offset="1" stop-color="#1f4fc4"/></linearGradient>' +
    '<linearGradient id="rkFin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a"/><stop offset=".45" stop-color="#ff6a4d"/><stop offset="1" stop-color="#c9302f"/></linearGradient>' +
    '<linearGradient id="rkFin2" x1="0" x2="1"><stop offset="0" stop-color="#ff7d5c"/><stop offset=".5" stop-color="#ffa07e"/><stop offset="1" stop-color="#d63c33"/></linearGradient>' +
    '<radialGradient id="rkWin" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#bfe6ff"/><stop offset=".45" stop-color="#3f97ff"/><stop offset="1" stop-color="#1745b8"/></radialGradient>' +
    '<linearGradient id="rkRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a9b8dc"/></linearGradient>' +
    '<linearGradient id="rkNoz" x1="0" x2="1"><stop offset="0" stop-color="#8e9cc0"/><stop offset=".4" stop-color="#dfe5f3"/><stop offset="1" stop-color="#7d8bb1"/></linearGradient>' +
    '<radialGradient id="rkFire" cx=".5" cy=".1" r=".95"><stop offset="0" stop-color="#fffbd1"/><stop offset=".3" stop-color="#ffd34a"/><stop offset=".65" stop-color="#ff8a2b"/><stop offset="1" stop-color="#ff5a3d" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="rkCloud" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f3f5fc"/><stop offset="1" stop-color="#d9e0f2"/></radialGradient>' +
    '<filter id="rkSoft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#3a4a8c" flood-opacity=".22"/></filter>' +
    '<linearGradient id="crGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ffd23f"/><stop offset=".75" stop-color="#f6a412"/><stop offset="1" stop-color="#e0850b"/></linearGradient>' +
    '<linearGradient id="crSide" x1="0" x2="1"><stop offset="0" stop-color="#ffe680" stop-opacity=".9"/><stop offset="1" stop-color="#e8900c" stop-opacity=".0"/></linearGradient>' +
    '<linearGradient id="crBand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf4a"/><stop offset=".55" stop-color="#f29a10"/><stop offset="1" stop-color="#d27908"/></linearGradient>' +
    '<radialGradient id="crBall" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd84d"/><stop offset="1" stop-color="#e99a0e"/></radialGradient>' +
    '<radialGradient id="crGem" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff0c4"/><stop offset=".45" stop-color="#ffb02e"/><stop offset="1" stop-color="#e2700a"/></radialGradient>' +
    '</defs></svg>';
  var DOTS3 = '<circle cx="15.5" cy="22.6" r="2.8" fill="#fff"/><circle cx="24" cy="22.6" r="2.8" fill="#fff"/><circle cx="32.5" cy="22.6" r="2.8" fill="#fff"/>';
  var BUBBLE = 'M24 7c10.5 0 19 6.9 19 15.6S34.5 38 24 38c-2.4 0-4.7-.4-6.8-1L8 41l2.7-7.6C7 30.6 5 26.8 5 22.6 5 13.9 13.5 7 24 7z';
  var F = {
    cal: '<rect x="4" y="9" width="34" height="31" rx="7" fill="url(#gB)"/><path d="M4 18h34" stroke="#fff" stroke-opacity=".5" stroke-width="2"/><rect x="11" y="5" width="4" height="9" rx="2" fill="#1648c4"/><rect x="27" y="5" width="4" height="9" rx="2" fill="#1648c4"/>' +
      '<g fill="#fff"><rect x="10" y="23" width="5" height="4" rx="1.5"/><rect x="18.5" y="23" width="5" height="4" rx="1.5"/><rect x="27" y="23" width="5" height="4" rx="1.5" opacity=".7"/><rect x="10" y="30.5" width="5" height="4" rx="1.5"/><rect x="18.5" y="30.5" width="5" height="4" rx="1.5" opacity=".7"/></g>' +
      '<circle cx="37" cy="36" r="9.5" fill="#fff"/><circle cx="37" cy="36" r="7.3" fill="#1d5fee"/><path d="M37 32v4.4l2.9 1.8" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
    bubble: '<path d="' + BUBBLE + '" fill="url(#gV)"/>' + DOTS3,
    chat: '<path d="' + BUBBLE + '" fill="url(#gG)"/>' + DOTS3,
    link: '<g fill="none" stroke="url(#gG)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 27.5l7-7"/><path d="M22 15l3.5-3.5a8 8 0 0 1 11.3 11.3L33 26.5"/><path d="M26 33l-3.5 3.5a8 8 0 0 1-11.3-11.3L15 21.5"/></g>',
    bars: '<rect x="7" y="22" width="9" height="19" rx="3" fill="url(#gO)" opacity=".7"/><rect x="19.5" y="8" width="9" height="33" rx="3" fill="url(#gO)"/><rect x="32" y="15" width="9" height="26" rx="3" fill="url(#gO)" opacity=".88"/>',
    gem: '<path d="M24 3.5 43 15v18L24 44.5 5 33V15z" fill="url(#gV)"/><path d="M24 3.5 43 15 24 26 5 15z" fill="#fff" opacity=".16"/><path d="M14.5 30.5 13 18.5l6.2 5L24 15l4.8 8.5 6.2-5-1.5 12z" fill="#fff"/>' +
      '<path d="M38 32l1.7 3.4 3.7.6-2.7 2.6.6 3.7L38 40.6l-3.3 1.7.6-3.7-2.7-2.6 3.7-.6z" fill="#ffc53d" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>',
    video: '<rect x="4" y="11" width="28" height="26" rx="7" fill="url(#gB)"/><path d="M34 20.5 44 14v20l-10-6.5z" fill="url(#gB)"/><path d="M15 18.5v11l9-5.5z" fill="#fff"/>',
    users: '<circle cx="33" cy="16.5" r="6" fill="url(#gV)" opacity=".6"/><path d="M30 26.3c7.6-.6 14 3.8 14 11.7v1h-9.5c0-5.6-1.8-9.9-4.5-12.7z" fill="url(#gV)" opacity=".6"/><circle cx="18" cy="16" r="7.5" fill="url(#gV)"/><path d="M4 38c0-8 6.3-13 14-13s14 5 14 13v1H4z" fill="url(#gV)"/>',
    cloud: '<path d="M17 38h-3a10.5 10.5 0 0 1-1.2-20.9A15 15 0 0 1 42 13a11.5 11.5 0 0 1 4 24.8L43 38" fill="none" stroke="url(#gB)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 45V23M22 30.5l8-8 8 8" fill="none" stroke="url(#gB)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>',
    crown: '<g filter="url(#rkSoft)"><path d="M7.5 36 4 16.5l10.2 7.8L24 10.5l9.8 13.8L44 16.5 40.5 36z" fill="url(#crGold)"/><path d="M24 10.5l9.8 13.8L30 36H18l-3.8-11.7z" fill="#fff" opacity=".22"/><path d="M4 16.5l10.2 7.8L12 36H7.5z" fill="url(#crSide)" opacity=".7"/>' +
      '<path d="M7 35.5h34a2 2 0 0 1 2 2V41a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-3.5a2 2 0 0 1 2-2z" fill="url(#crBand)"/><path d="M8 37.2h32" stroke="#fff2b8" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>' +
      '<circle cx="4.2" cy="15.6" r="3.3" fill="url(#crBall)"/><circle cx="24" cy="9.2" r="3.6" fill="url(#crBall)"/><circle cx="43.8" cy="15.6" r="3.3" fill="url(#crBall)"/>' +
      '<path d="M24 22.5l2.6 4.3-2.6 4.6-2.6-4.6z" fill="url(#crGem)" stroke="#fff3c4" stroke-width=".8"/></g>' +
      '<path class="tw" d="M41 3.5l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1z" fill="#ffc53d"/><path class="tw d2" d="M6.5 2.5l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="#ffc53d"/><path class="tw d3" d="M46 25l.6 1.3 1.3.6-1.3.6-.6 1.3-.6-1.3-1.3-.6 1.3-.6z" fill="#ffc53d"/>',
    diamond: '<path d="M13 8h22l9 11.5L24 42 4 19.5z" fill="url(#gB)"/><path d="M4 19.5h40L24 42z" fill="#1648c4" opacity=".3"/><path d="M13 8l5 11.5L24 8l6 11.5L35 8" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="1.6" stroke-linejoin="round"/><path d="M18 19.5 24 42l6-22.5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/>',
    doc: '<rect x="9" y="5" width="30" height="38" rx="6" fill="url(#gB)"/><path d="M16 15h16M16 22h16M16 29h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    shield: '<path d="M24 4 40 10v12c0 10-6.8 16.6-16 20-9.2-3.4-16-10-16-20V10z" fill="url(#gG)"/><path d="m16.5 23.5 5.2 5.2 10-10.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
    tag: '<path d="M5 9a4 4 0 0 1 4-4h13.3a4 4 0 0 1 2.8 1.2l17.7 17.7a4 4 0 0 1 0 5.6L29.5 42.8a4 4 0 0 1-5.6 0L6.2 25.1A4 4 0 0 1 5 22.3z" fill="url(#gG)"/><circle cx="15" cy="15" r="3.6" fill="#fff"/><path d="M22 30l8-8" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>',
    gift: '<rect x="6" y="20" width="36" height="22" rx="4" fill="url(#gO)"/><rect x="4" y="13" width="40" height="9" rx="3" fill="#ffb02e"/><rect x="21" y="13" width="6" height="29" fill="#ef3d43"/><path d="M24 13c-4-6-11-7-11-2.5S20 13 24 13zm0 0c4-6 11-7 11-2.5S28 13 24 13z" fill="#ef3d43"/>',
    card: '<rect x="4" y="10" width="40" height="28" rx="6" fill="url(#gB)"/><rect x="4" y="17" width="40" height="5" fill="#1648c4" opacity=".55"/><rect x="10" y="28" width="12" height="4" rx="2" fill="#fff"/><circle cx="34" cy="30" r="3" fill="#fff" opacity=".7"/><circle cx="37.5" cy="30" r="3" fill="#fff" opacity=".45"/>',
    wallet: '<rect x="5" y="9" width="38" height="30" rx="8" fill="url(#gP)"/><path d="M5 16h38" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><rect x="27" y="20" width="16" height="10" rx="5" fill="#fff" opacity=".92"/><circle cx="33" cy="25" r="2.3" fill="#de2a7b"/>',
    bank: '<path d="M24 4 44 15H4z" fill="url(#gB)"/><rect x="4" y="15" width="40" height="3" fill="#1648c4"/><g fill="url(#gB)"><rect x="8" y="20" width="5" height="15" rx="1.5"/><rect x="17" y="20" width="5" height="15" rx="1.5"/><rect x="26" y="20" width="5" height="15" rx="1.5"/><rect x="35" y="20" width="5" height="15" rx="1.5"/></g><rect x="4" y="37" width="40" height="5" rx="2" fill="url(#gB)"/><circle cx="24" cy="10.5" r="2" fill="#fff"/>',
    qr: '<g fill="#1d2550"><rect x="5" y="5" width="15" height="15" rx="3.5"/><rect x="28" y="5" width="15" height="15" rx="3.5"/><rect x="5" y="28" width="15" height="15" rx="3.5"/><rect x="37" y="28" width="6" height="6" rx="1.5"/><rect x="28" y="37" width="6" height="6" rx="1.5"/></g><g fill="#fff"><rect x="9" y="9" width="7" height="7" rx="1.5"/><rect x="32" y="9" width="7" height="7" rx="1.5"/><rect x="9" y="32" width="7" height="7" rx="1.5"/></g><rect x="28" y="28" width="6" height="6" rx="1.5" fill="#ef3d43"/><rect x="37" y="37" width="6" height="6" rx="1.5" fill="#1d5fee"/>',
    image: '<rect x="5" y="7" width="38" height="34" rx="8" fill="url(#gB)"/><circle cx="17" cy="18" r="4" fill="#fff"/><path d="M5 34l10.5-10.5 8 8L30 25l13 13v-5 0a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8z" fill="#fff" opacity=".88"/>',
    spark: '<path d="M22 5l4.5 12.5L39 22l-12.5 4.5L22 39l-4.5-12.5L5 22l12.5-4.5z" fill="url(#gV)"/><path d="M38 31l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="#ffc53d"/>',
    house: '<path d="M6 22 24 6l18 16v17a4 4 0 0 1-4 4h-8V31H18v12h-8a4 4 0 0 1-4-4z" fill="url(#gO)"/><rect x="20" y="31" width="8" height="12" rx="1.5" fill="#fff" opacity=".85"/>',
    camera: '<rect x="4" y="13" width="40" height="28" rx="8" fill="url(#gB)"/><path d="M16 13.5l3.2-5.5h9.6l3.2 5.5z" fill="#1648c4"/><circle cx="24" cy="27" r="9.5" fill="#fff"/><circle cx="24" cy="27" r="6" fill="#1d5fee"/><circle cx="21.8" cy="24.8" r="1.8" fill="#fff" opacity=".8"/><circle cx="37" cy="19.5" r="2" fill="#fff" opacity=".85"/>',
    rec: '<rect x="4" y="11" width="28" height="26" rx="7" fill="url(#gR)"/><path d="M34 20.5 44 14v20l-10-6.5z" fill="url(#gR)"/><circle cx="18" cy="24" r="5.5" fill="#fff"/>',
    clock: '<circle cx="24" cy="24" r="19" fill="url(#gB)"/><path d="M24 13v11.5l7.5 4.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  function fi(n) { return '<svg class="fi" viewBox="0 0 ' + (n === 'cloud' ? '60 48' : '48 48') + '" aria-hidden="true">' + F[n] + '</svg>'; }
  document.body.insertAdjacentHTML('afterbegin', DEFS);

  var LOGO = '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a678f4"/><stop offset="1" stop-color="#2a86f7"/></linearGradient></defs><path d="M7 9c0-4 4-6 7.5-4l27 15c3.5 2 3.5 6 0 8l-27 15C11 45 7 43 7 39z" fill="url(#lg)"/><path d="M18 17.5v13L29.5 24z" fill="#fff"/></svg>';
  var ROCKET = '<svg class="rocket" viewBox="0 0 120 120" aria-hidden="true">' +
    '<g opacity=".95"><ellipse cx="58" cy="108" rx="44" ry="7" fill="#c9d3ef" opacity=".55"/><g class="rk-cloud" fill="url(#rkCloud)"><circle cx="34" cy="98" r="11"/><circle cx="52" cy="92" r="15"/><circle cx="73" cy="96" r="12"/><circle cx="90" cy="101" r="8"/><rect x="22" y="97" width="76" height="12" rx="6"/></g></g>' +
    '<g class="rk-fly"><g transform="rotate(40 62 56)" filter="url(#rkSoft)">' +
    '<g class="rk-fire"><path d="M54 78c-1 9 3 17 8 27 5-10 9-18 8-27z" fill="url(#rkFire)"/><path d="M57.5 78c-.5 6 1.5 11 4.5 17 3-6 5-11 4.5-17z" fill="#fff6bf"/></g>' +
    '<path d="M47 56c-8 3-13 10-14 21 5-3 10-4 14-3z" fill="url(#rkFin)"/><path d="M77 56c8 3 13 10 14 21-5-3-10-4-14-3z" fill="url(#rkFin)"/>' +
    '<rect x="51" y="71" width="22" height="8" rx="3.5" fill="url(#rkNoz)"/>' +
    '<path d="M62 10c15 11 20 31 16 62H46c-4-31 1-51 16-62z" fill="url(#rkBody)"/>' +
    '<path d="M62 10c7.5 5.5 12.5 13 15 22H47c2.5-9 7.5-16.5 15-22z" fill="url(#rkNose)"/><path d="M47 32h30" stroke="#c3cde6" stroke-width="1.2"/>' +
    '<circle cx="62" cy="46" r="9.5" fill="url(#rkRing)"/><circle cx="62" cy="46" r="7" fill="url(#rkWin)"/><ellipse cx="59.3" cy="43.2" rx="2.4" ry="1.7" fill="#fff" opacity=".85"/>' +
    '<path d="M62 58c-3 0-4.5 5-4.5 11v7c0 2 9 2 9 0v-7c0-6-1.5-11-4.5-11z" fill="url(#rkFin2)"/></g></g></svg>';

  var CHANNELS = [
    ['facebook', 'Facebook Fanpage', 'social'], ['instagram', 'Instagram', 'social'], ['youtube', 'YouTube', 'social'],
    // TikTok: Composio chưa có đăng nhập TikTok dùng chung (cần app TikTok đã duyệt) → đăng công khai qua Upload-Post (khoá API của khách, cũng nối qua Composio).
    ['upload_post', 'TikTok', 'social'],
    // X, Threads (30/11): Composio không có đăng nhập dùng chung (X bỏ từ 2/2026, Threads chưa có) → đăng qua Upload-Post (cột 4 = kênh trung gian).
    ['x', 'X (Twitter)', 'social', 'upload_post'], ['threads', 'Threads', 'social', 'upload_post'],
    ['linkedin', 'LinkedIn', 'social'], ['pinterest', 'Pinterest', 'social'], ['gmail', 'Gmail', 'email'], ['googledrive', 'Google Drive', 'storage'], ['metaads', 'Meta Ads', 'ads'], ['googleads', 'Google Ads', 'ads'], ['tiktok_ads', 'TikTok Ads', 'ads']
  ];
  function logo(slug) { return '<img src="https://logos.composio.dev/api/' + (slug === 'tiktok_ads' || slug === 'upload_post' ? 'tiktok' : slug === 'x' ? 'twitter' : slug) + '" alt="" loading="lazy">'; }
  // Kênh đi qua kênh trung gian (X/Threads/Bluesky qua Upload-Post): coi là đã nối khi trung gian đã nối.
  function linked(c) { return D.kenh && (c[3] ? D.kenh[c[3]] : D.kenh[c[0]]); }

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) || /^\/api\//.test(String(u || '')) ? String(u) : '#'; }
  function vnd(n) { return Number(n || 0).toLocaleString('vi-VN') + 'đ'; }
  function when(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }); }
  var toastT;
  function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 3800); }
  function req(url, opts) {
    return fetch(url, Object.assign({ cache: 'no-store', credentials: 'same-origin' }, opts || {})).then(function (r) {
      return r.json().catch(function () { return { error: 'Máy chủ chưa sẵn sàng.' }; }).then(function (j) {
        if (r.status === 401) { location.replace('dang-nhap.html?next=social.html'); }
        if (!r.ok) { var e = new Error(j.error || 'Có lỗi, thử lại.'); e.data = j; throw e; }
        return j;
      });
    });
  }
  function post(url, body) { return req(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ uid: uid }, body)) }); }

  // ---------- Dữ liệu ----------
  var CACHE = 'social.cache.v1';
  try { D = JSON.parse(lsGet('sessionStorage', CACHE) || 'null'); } catch (e) { D = null; }
  var loading = false, loadedAt = 0;
  function load() {
    if (loading) return;
    loading = true;
    req('/api/social?uid=' + encodeURIComponent(uid)).then(function (d) {
      var changed = JSON.stringify(d) !== JSON.stringify(D), first = !D;
      D = d; loadErr = ''; loadedAt = Date.now(); lsSet('sessionStorage', CACHE, JSON.stringify(d));
      if (d.goi && d.goi.dung_thu && d.goi.dung_thu.vua_bat) toast('Đã bật dùng thử miễn phí ' + d.goi.dung_thu.ngay + ' ngày: kết nối ' + d.goi.dung_thu.so_kenh + ' kênh, dùng mọi tính năng.');
      // Không vẽ đè khi khách đang soạn bài hoặc đang xem mã QR (lần tải đầu thì luôn vẽ).
      var typing = document.activeElement && app.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (first || (changed && !typing && route() !== 'tao' && !document.querySelector('.qr'))) render();
      drawTabs();
    }).catch(function (e) {
      if (e.data && e.data.khoa) { locked = true; D = null; lsSet('sessionStorage', CACHE, 'null'); render(); }
      else { loadErr = e.message; if (!D) render(); else toast('Chưa cập nhật được: ' + e.message); }
    }).then(function () { loading = false; });
  }

  function reloadNow(cb) { loading = false; req('/api/social?uid=' + encodeURIComponent(uid)).then(function (d) { D = d; loadedAt = Date.now(); lsSet('sessionStorage', CACHE, JSON.stringify(d)); render(); cb && cb(); }).catch(function (e) { toast(e.message); render(); }); }

  // ---------- Khung ----------
  // Giữa thanh dưới là nút camera (chụp, quay, chọn ảnh → tạo bài). Hộp thư vào từ Trang chủ (ô, chuông, số liệu).
  var TABS = [['', 'Trang chủ', 'home'], ['lich', 'Lịch đăng', 'cal'], null, ['kenh', 'Kênh', 'share'], ['bao-cao', 'Báo cáo', 'chart']];
  var NOTABS = { 'thanh-toan': 1, tao: 1, 'bat-dau': 1 };
  function route() { return location.hash.replace(/^#\/?/, '').split('?')[0]; }
  function drawTabs() {
    var r = route(), n = D ? D.so.tin_can_xu_ly : 0;
    tabsEl.hidden = locked || !!NOTABS[r];
    app.classList.toggle('notabs', tabsEl.hidden);
    tabsEl.innerHTML = TABS.map(function (t) {
      if (!t) return '<button type="button" class="cam press" data-cam aria-label="Chụp ảnh, quay video để đăng"><span>' + ic('camera') + '</span></button>';
      return '<a class="press" href="#' + t[0] + '"' + (t[0] === r ? ' aria-current="page"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span>' + (t[0] === '' && n ? '<i class="badge">' + n + '</i>' : '') + '</a>';
    }).join('');
  }
  function bar(title, extra) { return '<header class="bar"><a class="iconbtn press" href="#" aria-label="Về trang chủ">' + ic('left') + '</a><h1>' + title + '</h1>' + (extra || '') + '</header>'; }
  function empty(icon, title, text, action) { return '<div class="card empty"><span class="art">' + fi(icon) + '</span><b>' + title + '</b><p>' + text + '</p>' + (action || '') + '</div>'; }
  function channelCount() { return D && D.kenh ? CHANNELS.filter(function (c) { return D.kenh[c[0]]; }).length : 0; }
  function seg(key, items) { return '<div class="seg" role="group" aria-label="Lọc">' + items.map(function (i) { return '<button type="button" data-seg="' + key + '" data-v="' + i[0] + '" aria-pressed="' + (S[key] === i[0]) + '">' + i[1] + (i[2] != null ? '<i>' + i[2] + '</i>' : '') + '</button>'; }).join('') + '</div>'; }
  function firstName() { return ((D.user.ten || '').trim().split(/\s+/).pop() || ''); }
  function avatarHtml() { var u = D.user, n = firstName() || D.thuong_hieu || 'B'; return u.anh ? '<img src="' + esc(safeUrl(u.anh)) + '" alt="" referrerpolicy="no-referrer">' : esc(n.charAt(0).toUpperCase()); }

  // ---------- Trang chủ ----------
  function vHome() {
    var name = firstName() || 'bạn', n = channelCount();
    var alerts = D.so.cho_duyet + D.so.can_goi;
    var status = D.kenh === null ? ['warn', 'alert', 'Chưa kiểm tra được trạng thái kênh, chạm để xem']
      : n ? ['', 'check', n + ' kênh đã kết nối · sẵn sàng đăng'] : ['warn', 'alert', 'Chưa kết nối kênh nào, chạm để kết nối'];
    function tile(href, icon, title, sub, badge) {
      return '<a class="card tile press" href="' + href + '"><span class="ico">' + fi(icon) + (badge ? '<i class="badge">' + badge + '</i>' : '') + '</span><div><b>' + title + '</b><small>' + sub + '</small></div>' + ic('right') + '</a>';
    }
    function stat(href, attr, icon, num, label) { return '<a class="stat press" href="' + href + '" ' + attr + '>' + fi(icon) + '<b data-num="' + num + '">' + num + '</b><span>' + label + '</span></a>'; }
    return '<header class="top">' + LOGO + '<div class="grow"><h1>Social AI</h1><p>Đăng bài • Chăm sóc khách • Tăng doanh thu</p></div>' +
      '<a class="iconbtn press" href="#lich" data-go-lich="duyet" aria-label="Việc cần xem: ' + alerts + '">' + ic('bell') + (alerts ? '<i class="badge">' + alerts + '</i>' : '') + '</a>' +
      '<a class="avatar press" href="#tai-khoan" aria-label="Tài khoản">' + avatarHtml() + '</a></header>' +
      trialBanner() + setupCard() +
      '<section class="hello"><div class="hello-top"><h2><span class="hug" aria-hidden="true">🤗</span>Xin chào, ' + esc(name) + '! 👋</h2><p>Hôm nay bạn muốn làm gì?</p>' + ROCKET + '</div>' +
      '<div class="card stats"><div class="stats-row">' +
      stat('#lich', 'data-go-lich="dang"', 'video', D.so.da_dang, 'Bài đã đăng') +
      stat('#hop-thu', 'data-go-thu="tin"', 'chat', D.so.tin_can_xu_ly, 'Tin cần xử lý') +
      stat('#hop-thu', 'data-go-thu="khach"', 'users', D.so.khach_tiem_nang, 'Khách tiềm năng') + '</div>' +
      '<a class="status press ' + status[0] + '" href="#kenh"><span class="dot">' + ic(status[1]) + '</span><span>' + status[2] + '</span>' + ic('right') + '</a></div></section>' +
      '<section class="upload">' + fi('cloud') + '<h3>Tải ảnh hoặc video lên</h3><p>Đăng lên nhiều nền tảng cùng lúc</p>' +
      '<a class="btn primary wide big press" href="#tao">' + ic('wand') + '+ Tạo bài đăng</a></section>' +
      '<div class="grid2">' + tile('#lich', 'cal', 'Lịch đăng', 'Quản lý bài viết đã lên lịch') +
      tile('#hop-thu', 'bubble', 'Hộp thư AI', D.bot && D.bot.bot ? '● Chatbot đang trực 24/7' : 'Trả lời bình luận, tin nhắn', D.so.tin_can_xu_ly) +
      tile('#kenh', 'link', 'Kênh kết nối', 'Facebook, TikTok, YouTube…') +
      tile('#bao-cao', 'bars', 'Báo cáo', 'Theo dõi hiệu quả và khách hàng') + '</div>' +
      '<div class="banner">' + fi('gem') + '<div><b>Thư viện nội dung</b><small>Lưu và tái sử dụng hình ảnh, video, bài viết</small></div><a class="btn go press" href="#thu-vien">Xem ngay ›</a></div>';
  }

  // ---------- Bài đăng ----------
  var ST = { cho_lam: ['Chờ AI làm', ''], dang_lam: ['AI đang làm', 'go'], cho_duyet: ['Chờ bạn duyệt', 'wait'], da_duyet: ['Đã lên lịch', 'go'], da_dang: ['Đã đăng', 'ok'], xong: ['Xong', 'ok'], tu_choi: ['Đã từ chối', ''] };
  function thumb(j) {
    var m = (j.media || [])[0];
    if (!m) return '<span class="thumb">' + ic('wand') + '</span>';
    if (m.loai === 'video') return '<span class="thumb"><video src="' + esc(safeUrl(m.link)) + '#t=0.5" muted playsinline preload="metadata"></video><span class="play">' + ic('play') + '</span></span>';
    if (m.loai === 'image') return '<span class="thumb"><img src="' + esc(safeUrl(m.link)) + '" alt="" loading="lazy"></span>';
    return '<span class="thumb">' + ic('link') + '</span>';
  }
  function jobCard(j) {
    var st = ST[j.trang_thai] || [j.trang_thai, ''], acts = '';
    if (j.trang_thai === 'cho_duyet') {
      acts = '<div class="row-btns">' + (j.loai === 'bai_dang' ? '<button type="button" class="btn primary" data-approve="' + esc(j.id) + '">' + ic('check') + 'Duyệt, đăng giờ vàng</button>' : '') + '<button type="button" class="btn soft" data-expand>Xem đầy đủ</button></div>';
    } else if ((j.lien_ket || []).length) {
      acts = '<div class="row-btns"><a class="btn soft press" href="' + esc(safeUrl(j.lien_ket[0])) + '" target="_blank" rel="noopener">' + ic('ext') + 'Mở bài đã đăng</a></div>';
    }
    // Bài đã duyệt nhưng quá giờ (hoặc chưa có giờ) mà chưa lên: cho bấm Đăng ngay (Facebook, Instagram đăng bằng code trong vài giây).
    var late = j.trang_thai === 'da_duyet' && (!j.gio_dang || Date.parse(j.gio_dang) < Date.now() - 5 * 60000);
    if (late) acts = '<div class="row-btns"><button type="button" class="btn primary" data-postnow="' + esc(j.id) + '">' + ic('play') + 'Đăng ngay</button></div>';
    if (j.trang_thai === 'cho_duyet' && j.ghi_chu && /Chưa đăng được/.test(j.ghi_chu)) acts = '<p class="err">' + esc(j.ghi_chu) + '</p>' + acts;
    // Bài tự soạn: tiêu đề = dòng đầu nội dung → phần mô tả bỏ dòng đó cho khỏi lặp.
    var desc = String(j.noi_dung || ''), t0 = String(j.tieu_de || '');
    if (t0 && desc.indexOf(t0) === 0) desc = desc.slice(t0.length).replace(/^\s+/, '');
    var due = j.trang_thai === 'da_duyet' && j.gio_dang && Date.parse(j.gio_dang) <= Date.now() + 60000;
    var time = late ? (j.gio_dang ? '⚠ Quá giờ ' + when(j.gio_dang) + ', chưa lên' : '⚠ Chưa có giờ đăng') : due ? '⏳ Đang đăng…' : j.gio_dang && j.trang_thai !== 'da_dang' ? '⏰ ' + when(j.gio_dang) : when(j.cap_nhat);
    return '<article class="card item' + (S.flash === j.id ? ' flash' : '') + '">' + thumb(j) + '<div class="body"><div class="meta"><span class="pill ' + st[1] + '">' + st[0] + '</span><span>' + time + '</span></div>' +
      '<b>' + esc(j.tieu_de) + '</b>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + ((j.kenh || []).length ? '<div class="chans">' + j.kenh.map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('') + '</div>' : '') + acts + '</div></article>';
  }
  function dayKey(t) { var d = new Date(t); return isNaN(d) ? '' : d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function vLich() {
    var G = { sap: ['da_duyet', 'cho_lam', 'dang_lam'], duyet: ['cho_duyet'], dang: ['da_dang', 'xong'] };
    var cnt = function (k) { return D.bai.filter(function (j) { return G[k].indexOf(j.trang_thai) >= 0; }).length; };
    var list = D.bai.filter(function (j) { return G[S.lich].indexOf(j.trang_thai) >= 0; });
    if (S.lich === 'sap') list.sort(function (a, b) { return (a.gio_dang || '~').localeCompare(b.gio_dang || '~'); });
    // Dải 7 ngày tới: số bài đã hẹn giờ mỗi ngày (dữ liệu thật từ gio_dang).
    var WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], days = [], total = 0, i;
    for (i = 0; i < 7; i++) { var dt = new Date(Date.now() + i * 86400000); days.push({ k: dayKey(dt), wd: i ? WD[dt.getDay()] : 'Nay', d: dt.getDate(), n: 0 }); }
    D.bai.forEach(function (j) { if (!j.gio_dang || ['da_dang', 'xong', 'tu_choi'].indexOf(j.trang_thai) >= 0) return; var k = dayKey(j.gio_dang); days.forEach(function (x) { if (x.k === k) { x.n++; total++; } }); });
    var tn = feat(), quota = tn.bai_thang ? '<div class="quota"><span>Đã đăng tháng này</span><b>' + (tn.da_dang_thang || 0) + '/' + tn.bai_thang + ' bài</b><div class="prog"><i style="width:' + Math.min(100, Math.round((tn.da_dang_thang || 0) / tn.bai_thang * 100)) + '%"></i></div></div>' : '';
    var week = '<section class="card week"><div class="week-head">' + fi('cal') + '<b>7 ngày tới</b><span>' + (total ? total + ' bài đã hẹn giờ' : 'Chưa có bài hẹn giờ') + '</span></div>' + quota + '<div class="days">' +
      days.map(function (x, n) { return '<div class="' + (n === 0 ? 'today' : '') + (x.n ? ' has' : '') + '" title="' + x.n + ' bài">' + x.wd + '<b>' + x.d + '</b><i></i></div>'; }).join('') + '</div></section>';
    week = week.replace('<svg class="fi"', '<svg class="fi" style="width:30px;height:30px"');
    var emptyTxt = { sap: ['Chưa có bài sắp đăng', 'Tạo bài mới rồi chọn giờ vàng hoặc hẹn giờ, bài sẽ hiện ở đây.'], duyet: ['Không có bài chờ duyệt', 'Bài AI soạn hoặc bản nháp của bạn sẽ chờ duyệt ở đây.'], dang: ['Chưa có bài đã đăng', 'Bài đăng thành công lên kênh sẽ hiện ở đây.'] }[S.lich];
    return bar('Lịch đăng', '<a class="iconbtn press" href="#tao" aria-label="Tạo bài đăng">' + ic('plus') + '</a>') + week +
      seg('lich', [['sap', 'Sắp đăng', cnt('sap')], ['duyet', 'Chờ duyệt', cnt('duyet')], ['dang', 'Đã đăng', cnt('dang')]]) +
      '<div class="list">' + (list.length ? list.map(jobCard).join('') : empty('clock', emptyTxt[0], emptyTxt[1])) + '</div>' +
      '<a class="btn primary wide press" href="#tao">' + ic('plus') + 'Tạo bài đăng</a>';
  }

  // ---------- Tạo bài ----------
  function postable() { return CHANNELS.filter(function (c) { return c[2] === 'social' && linked(c); }); }
  function vTao() {
    var d = S.draft, ch = postable(), off = S.uploading || S.busy ? ' disabled' : '';
    // Mặc định chọn sẵn mọi kênh đã kết nối (khách hay quên chọn kênh nên bấm đăng không được).
    if (!d.kenhTouched && ch.length && !Object.keys(d.kenh).some(function (k) { return d.kenh[k]; })) ch.forEach(function (c) { d.kenh[c[0]] = true; });
    var previews = d.media.map(function (m, i) {
      return '<figure>' + (m.video ? '<video src="' + esc(safeUrl(m.link)) + '#t=0.5" muted playsinline preload="metadata"></video><span class="vtag">Video</span>' : '<img src="' + esc(safeUrl(m.link)) + '" alt="">') +
        (!m.video ? (m.fixed ? '<span class="vtag ok">✨ Đã chỉnh màu</span>' : '<button type="button" class="fix" data-fix="' + i + '" aria-label="Chỉnh màu tự động">✨ Chỉnh màu</button>') : '') +
        '<button type="button" class="rm" data-rm="' + i + '" aria-label="Bỏ tệp">' + ic('x') + '</button></figure>';
    }).join('');
    return bar('Tạo bài đăng', '<button type="button" class="iconbtn press" data-cam aria-label="Chụp ảnh, quay video">' + ic('camera') + '</button>') +
      '<label class="upload tap">' + fi('cloud') + '<h3>' + (S.uploading ? 'Đang tải ' + S.uploading + ' tệp…' : d.media.length ? 'Thêm ảnh hoặc video' : 'Chọn ảnh hoặc video') + '</h3><p>' + (d.media.length ? 'Đã chọn ' + d.media.length + '/10 tệp' : 'Tối đa 10 tệp · hoặc bấm camera để chụp, quay') + '</p><input type="file" accept="image/*,video/*" multiple data-file hidden></label>' +
      '<div class="chips"><button type="button" class="chip" data-autocolor aria-pressed="' + S.autoColor + '">✨ Tự chỉnh màu ảnh</button><a class="chip press" href="#thu-vien">' + ic('image') + 'Thư viện</a>' + (driveOn() ? '<a class="chip press" href="#thu-vien?drive=1">📁 Google Drive</a>' : '') + '</div>' +
      (previews ? '<div class="previews">' + previews + '</div>' : '') +
      (!feat().ai_viet ? lockCard('AI viết bài có ở gói Pro', 'Gói Starter có chatbot trả lời bình luận, tin nhắn. Nâng gói để AI viết bài theo thương hiệu.') :
      '<section class="card aiw"><div class="aiw-head">' + fi('spark') + '<div><b>AI viết bài từ thương hiệu</b><small>Đúng giọng văn, sản phẩm, ưu đãi của bạn' + (d.media.length ? ', hợp với ảnh vừa chọn' : '') + '</small></div></div>' +
      '<input class="field" data-topic maxlength="600" placeholder="Ý chính (không bắt buộc): ưu đãi cuối tuần, sản phẩm mới…" value="' + esc(d.topic) + '">' +
      '<button type="button" class="btn primary" data-aiwrite' + (S.writing ? ' disabled' : '') + '>' + (S.writing ? '<span class="spin"></span>AI đang viết…' : '✨ ' + (d.text ? 'Viết lại bằng AI' : 'AI viết bài')) + '</button></section>') +
      '<div class="compose"><textarea class="field" data-text maxlength="5000" aria-label="Nội dung bài đăng" placeholder="Viết nội dung bài đăng, hoặc bấm AI viết bài…">' + esc(d.text) + '</textarea><span class="count" data-count>' + d.text.length + '/5000</span></div>' +
      '<h2 class="sect">Đăng lên' + (ch.length ? '<small>' + ch.filter(function (c) { return d.kenh[c[0]]; }).length + ' kênh đã chọn</small>' : '') + '</h2>' +
      (ch.length ? '<div class="chips">' + ch.map(function (c) { return '<button type="button" class="chip" data-kenh="' + c[0] + '" aria-pressed="' + !!d.kenh[c[0]] + '">' + logo(c[0]) + c[1] + '</button>'; }).join('') + '</div>'
        : empty('link', 'Chưa có kênh để đăng', 'Kết nối Fanpage, Instagram hoặc YouTube trước. Bạn vẫn lưu nháp được.', '<a class="btn soft press" href="#kenh">Kết nối kênh</a>')) +
      fanpagePick(d) +
      '<h2 class="sect">Thời gian</h2><div class="chips">' + [['gio_vang', 'Giờ vàng'], ['dang_ngay', 'Đăng ngay'], ['hen_gio', 'Chọn giờ']].map(function (o) { return '<button type="button" class="chip" data-cach="' + o[0] + '" aria-pressed="' + (d.cach === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      (d.cach === 'hen_gio' ? '<input class="field" type="datetime-local" data-gio aria-label="Giờ đăng" value="' + esc(d.gio) + '">' : '') +
      '<p class="hint">' + (d.cach === 'dang_ngay' ? 'Facebook lên ngay khi bấm, nhiều Fanpage thì cách nhau 2 phút để không bị coi là spam. Kênh khác lên trong khoảng 15 phút.' : d.cach === 'gio_vang' ? 'Bài tự đăng vào khung giờ vàng kế tiếp, lúc khách hay lướt mạng.' : 'Chọn ngày giờ trong vòng 60 ngày tới.') + '</p>' +
      (d.err ? '<p class="err" role="alert">' + esc(d.err) + '</p>' : '') +
      '<div class="stack"><button type="button" class="btn primary wide big" data-send="' + d.cach + '"' + off + '>' + (S.busy ? '<span class="spin"></span>' : ic('check')) + (d.cach === 'dang_ngay' ? 'Duyệt và đăng' : 'Duyệt và lên lịch') + '</button>' +
      '<button type="button" class="btn soft wide" data-send="nhap"' + off + '>Lưu nháp</button></div>';
  }

  // Chọn Fanpage (Facebook đã chọn + có từ 2 trang): mặc định đăng mọi trang, bỏ chọn trang không muốn.
  function fanpagePick(d) {
    var pages = (D && D.fanpage) || [];
    if (!d.kenh.facebook || pages.length < 2) return '';
    d.pages = d.pages || {};
    var on = pages.filter(function (p) { return d.pages[p.id] !== false; }).length;
    return '<div class="card pagepick"><div class="chart-head"><b>Fanpage</b><span>' + on + '/' + pages.length + ' trang · cách nhau 2 phút</span></div><div class="chips">' +
      pages.map(function (p) { return '<button type="button" class="chip" data-page="' + esc(p.id) + '" aria-pressed="' + (d.pages[p.id] !== false) + '">' + esc(p.ten) + '</button>'; }).join('') + '</div></div>';
  }
  function chosenTargets(d) {
    var pages = (D && D.fanpage) || [], out = [];
    postable().forEach(function (c) {
      if (!d.kenh[c[0]]) return;
      if (c[0] === 'facebook' && pages.length) pages.forEach(function (p) { if (!d.pages || d.pages[p.id] !== false) out.push(p.id); });
      else out.push(c[0]);
    });
    return out;
  }
  // Chỉnh màu tự động (chạy ngay trên máy khách, không tốn credit): kéo giãn sáng tối từng kênh màu theo phân vị 0,5%–99,5%,
  // đưa độ sáng trung bình về gần 0,5 bằng gamma nhẹ, tăng độ bão hoà 10%. Ảnh lớn thu về cạnh dài 2560px, xuất JPEG 0,9.
  function loadImg(src) {
    return new Promise(function (ok, no) {
      var url = typeof src === 'string' ? src : URL.createObjectURL(src), im = new Image();
      im.onload = function () { ok(im); if (typeof src !== 'string') setTimeout(function () { URL.revokeObjectURL(url); }, 1000); };
      im.onerror = function () { no(new Error('Không đọc được ảnh.')); };
      im.src = url;
    });
  }
  function enhance(src) {
    return loadImg(src).then(function (im) {
      var k = Math.min(1, 2560 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
      var img = cx.getImageData(0, 0, w, h), px = img.data, n = w * h, hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)], i, c;
      for (i = 0; i < px.length; i += 4) { hist[0][px[i]]++; hist[1][px[i + 1]]++; hist[2][px[i + 2]]++; }
      var lo = [], hi = [];
      for (c = 0; c < 3; c++) {
        var acc = 0, a = 0, b = 255;
        for (i = 0; i < 256; i++) { acc += hist[c][i]; if (acc > n * 0.005) { a = i; break; } }
        acc = 0;
        for (i = 255; i >= 0; i--) { acc += hist[c][i]; if (acc > n * 0.005) { b = i; break; } }
        if (b - a < 60) { var mid = (a + b) / 2; a = Math.max(0, mid - 30); b = Math.min(255, mid + 30); } // ảnh ít tương phản: không kéo quá tay
        lo.push(Math.min(a, 40)); hi.push(Math.max(b, 215));
      }
      var lut = [0, 1, 2].map(function (c) { var t = new Uint8ClampedArray(256); for (var v = 0; v < 256; v++) t[v] = (v - lo[c]) * 255 / (hi[c] - lo[c]); return t; });
      var sum = 0;
      for (i = 0; i < px.length; i += 16) sum += 0.299 * lut[0][px[i]] + 0.587 * lut[1][px[i + 1]] + 0.114 * lut[2][px[i + 2]];
      var mean = sum / Math.ceil(n / 4) / 255, gamma = Math.max(0.82, Math.min(1.22, Math.log(0.5) / Math.log(Math.max(0.05, Math.min(0.95, mean)))));
      var g = new Uint8ClampedArray(256); for (i = 0; i < 256; i++) g[i] = 255 * Math.pow(i / 255, gamma);
      for (i = 0; i < px.length; i += 4) {
        var r = g[lut[0][px[i]]], gg = g[lut[1][px[i + 1]]], bb = g[lut[2][px[i + 2]]], y = 0.299 * r + 0.587 * gg + 0.114 * bb;
        px[i] = y + (r - y) * 1.1; px[i + 1] = y + (gg - y) * 1.1; px[i + 2] = y + (bb - y) * 1.1;
      }
      cx.putImageData(img, 0, 0);
      return new Promise(function (ok, no) { cv.toBlob(function (bl) { bl ? ok(bl) : no(new Error('Không xuất được ảnh.')); }, 'image/jpeg', 0.9); });
    });
  }
  function uploadBlob(blob, name) {
    return req('/api/upload?uid=' + encodeURIComponent(uid) + '&ten=' + encodeURIComponent(String(name || 'tep').slice(0, 100)), { method: 'POST', headers: { 'content-type': blob.type || 'application/octet-stream' }, body: blob });
  }
  function uploadFiles(files) {
    Array.prototype.slice.call(files || [], 0, Math.max(0, 10 - S.draft.media.length)).forEach(function (f) {
      S.uploading++;
      var isImg = /^image\//.test(f.type) && !/gif|svg/.test(f.type), fixed = isImg && S.autoColor;
      (fixed ? enhance(f).then(function (bl) { return uploadBlob(bl, f.name.replace(/\.\w+$/, '') + '.jpg'); }).catch(function () { fixed = false; return uploadBlob(f, f.name); }) : uploadBlob(f, f.name))
        .then(function (j) { S.draft.media.push({ link: j.link, video: j.loai === 'video' || /^video\//.test(f.type), fixed: fixed }); S.lib = null; })
        .catch(function (e) { toast(e.message); })
        .then(function () { S.uploading--; if (route() === 'tao') render(); });
    });
    render();
  }
  // Chỉnh màu ảnh đã có (ảnh từ Thư viện hoặc tải lên khi đang tắt tự chỉnh): tải ảnh về, chỉnh, tải lên bản mới.
  function fixMedia(i, btn) {
    var m = S.draft.media[i];
    if (!m || m.video) return;
    btn.disabled = true; btn.innerHTML = '<span class="spin" style="width:14px;height:14px;border-width:2px"></span>';
    fetch(m.link, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('Không tải được ảnh gốc.'); return r.blob(); })
      .then(enhance).then(function (bl) { return uploadBlob(bl, 'chinh-mau.jpg'); })
      .then(function (j) { m.link = j.link; m.fixed = true; S.lib = null; toast('Đã chỉnh màu ảnh.'); })
      .catch(function (e) { toast(e.message || 'Chưa chỉnh được ảnh này.'); })
      .then(function () { if (route() === 'tao') render(); });
  }
  function aiWrite() {
    var d = S.draft;
    if (S.writing) return;
    S.writing = true; if (route() === 'tao') render();
    var names = postable().filter(function (c) { return d.kenh[c[0]]; }).map(function (c) { return c[1]; });
    post('/api/social/write', { chu_de: d.topic, kenh: names, media: d.media.length }).then(function (j) {
      d.text = j.noi_dung; d.err = '';
      toast(j.thieu_thuong_hieu ? 'AI đã viết. Điền Thương hiệu để bài đúng sản phẩm, giọng văn hơn.' : 'AI đã viết xong, bạn sửa thêm nếu cần.');
    }).catch(function (e) { d.err = e.message; }).then(function () { S.writing = false; if (route() === 'tao') render(); });
  }
  function send(cach) {
    var d = S.draft;
    var names = postable().filter(function (c) { return d.kenh[c[0]]; }).map(function (c) { return c[1]; });
    if (!d.text.trim() && !d.media.length) { d.err = 'Viết nội dung hoặc chọn ảnh, video trước khi đăng.'; render(); return; }
    if (cach !== 'nhap' && !names.length) { d.err = postable().length ? 'Chọn ít nhất một kênh ở mục "Đăng lên".' : 'Chưa kết nối kênh nào. Vào tab Kênh để kết nối Fanpage trước, hoặc bấm Lưu nháp.'; render(); return; }
    if (cach === 'hen_gio' && !d.gio) { d.err = 'Chọn ngày giờ đăng.'; render(); return; }
    d.err = '';
    var gio = d.gio ? d.gio + '+07:00' : '';
    S.busy = true; render();
    if (cach !== 'nhap' && d.kenh.facebook && ((D && D.fanpage) || []).length > 1 && !chosenTargets(d).filter(function (x) { return /^facebook:/.test(x); }).length) { d.err = 'Chọn ít nhất một Fanpage.'; render(); return; }
    post('/api/social/post', { noi_dung: d.text, media: d.media.map(function (m) { return m.link; }), kenh: names, cach: cach, gio: gio, dich: cach === 'nhap' ? undefined : chosenTargets(d) }).then(function (j) {
      S.draft = { text: '', topic: '', media: [], kenh: {}, cach: 'gio_vang', gio: '' };
      S.lich = cach === 'nhap' ? 'duyet' : 'sap'; S.busy = false; S.flash = j.id; location.hash = 'lich';
      var L = j.lich || [], loi = L.filter(function (x) { return x.loi; })[0];
      toast(cach === 'nhap' ? 'Đã lưu nháp ở mục Chờ duyệt.'
        : cach === 'dang_ngay' ? (j.da_dang ? '✓ Đã đăng lên ' + j.da_dang + ' trang' + (L.length > j.da_dang ? ', ' + (L.length - j.da_dang) + ' trang còn lại cách nhau 2 phút' : '') + '.' : loi ? 'Chưa đăng được: ' + loi.loi : 'Đã duyệt. Bài đang được đăng.')
        : 'Đã lên lịch ' + L.length + ' lượt đăng' + (j.gio ? ', bắt đầu ' + j.gio : '') + '.');
      load();
    }).catch(function (e) { S.busy = false; d.err = e.message; render(); });
  }

  // ---------- Nút camera (thanh dưới) ----------
  var sheet = document.getElementById('sheet');
  Array.prototype.forEach.call(sheet.querySelectorAll('[data-ico]'), function (el) { el.innerHTML = F[el.getAttribute('data-ico')] ? fi(el.getAttribute('data-ico')) : ''; });
  function openSheet() { sheet.hidden = false; requestAnimationFrame(function () { sheet.classList.add('on'); }); }
  function closeSheet() { sheet.classList.remove('on'); setTimeout(function () { sheet.hidden = true; }, 180); }
  sheet.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) closeSheet();
    if (e.target.closest('[data-aiwrite-sheet]')) { closeSheet(); if (!feat().ai_viet) { toast('AI viết bài có ở gói Pro.'); location.hash = 'thanh-toan'; return; } location.hash = 'tao'; if (!S.draft.text) setTimeout(aiWrite, 50); }
  });
  ['camPhoto', 'camVideo', 'pickFiles'].forEach(function (id) {
    var inp = document.getElementById(id);
    inp.addEventListener('change', function () { var f = inp.files; closeSheet(); if (f && f.length) { if (route() !== 'tao') location.hash = 'tao'; uploadFiles(f); } inp.value = ''; });
  });
  tabsEl.addEventListener('click', function (e) { if (e.target.closest('[data-cam]')) openSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  app.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-drvq]') && S.drv) { e.preventDefault(); S.drv.q = e.target.value; S.drv.tim = String(S.drv.q).trim(); loadDrive(); } });

  // ---------- Hộp thư ----------
  function vThu() {
    var body;
    if (S.thu === 'tin') {
      body = D.cham_soc.length ? D.cham_soc.map(jobCard).join('') : empty('bubble', 'Chưa có tin cần xử lý', 'Khi AI soạn trả lời bình luận hoặc tin nhắn, bản soạn sẽ hiện ở đây để bạn xem.', '<a class="btn soft press" href="#ai">Nhờ AI trả lời (lệnh P5)</a>');
    } else {
      body = D.khach.length ? D.khach.map(function (l) {
        var tel = String(l.sdt || '').replace(/[^\d+]/g, ''), lv = l.muc_do === 'nong' ? 'hot' : l.muc_do === 'am' ? 'warm' : '';
        var ini = String(l.ten || '?').trim().split(/\s+/).pop().charAt(0).toUpperCase() || '?';
        return '<article class="card item"><span class="who ' + lv + '">' + esc(ini) + '</span><div class="body"><div class="meta">' + (lv === 'hot' ? '<span class="pill hot">Khách nóng</span>' : lv === 'warm' ? '<span class="pill warm">Quan tâm</span>' : '') +
          '<span class="pill">' + esc(D.trang_thai_khach[l.trang_thai] || l.trang_thai) + '</span><span>' + esc(l.nguon) + ' · ' + when(l.luc) + '</span></div>' +
          '<b>' + esc(l.ten) + (l.sdt ? ' · ' + esc(l.sdt) : '') + '</b>' + (l.nhu_cau ? '<p>' + esc(l.nhu_cau) + '</p>' : '') + '<div class="row-btns">' + (tel ? '<a class="btn primary press" href="tel:' + tel + '">' + ic('phone') + 'Gọi</a>' : '') +
          (l.trang_thai === 'moi' ? '<button type="button" class="btn soft" data-called="' + esc(l.id) + '">Đã gọi</button>' : '') + '</div></div></article>';
      }).join('') : empty('users', 'Chưa có khách tiềm năng', 'Khách để lại số điện thoại hoặc hỏi mua sẽ được lưu ở đây.');
    }
    var sum = '<section class="card sum">' + fi('bubble') + '<div><b>' + (D.so.can_goi ? D.so.can_goi + ' khách đang chờ gọi' : 'Hộp thư gọn gàng') + '</b><small>Hôm nay: ' + (D.so.hom_nay || 0) + ' khách mới' + (D.so.nong_hom_nay ? ', ' + D.so.nong_hom_nay + ' khách nóng' : '') + '</small></div></section>';
    return bar('Hộp thư AI') + botCard() + sum + seg('thu', [['khach', 'Khách tiềm năng', D.so.khach_tiem_nang], ['tin', 'Tin cần xử lý', D.so.tin_can_xu_ly]]) + '<div class="list">' + body + '</div>';
  }

  // Thẻ Chatbot: trực Fanpage 15 phút kể cả khi tắt app + email báo cáo 22:00 (máy chủ chạy, không cần mở app).
  function botCard() {
    var b = D.bot || {}, fb = D.kenh && D.kenh.facebook, gm = D.kenh && D.kenh.gmail;
    var sw = function (k, on, title, sub, need) {
      return '<div class="sw-row"><div><b>' + title + '</b><small>' + sub + '</small>' + (need || '') + '</div><button type="button" class="sw" role="switch" aria-checked="' + !!on + '" data-bot="' + k + '" aria-label="' + title + '"><i></i></button></div>';
    };
    return '<section class="card botc"><div class="aiw-head">' + fi('bubble') + '<div><b>Chatbot bán hàng</b><small>Đọc thương hiệu, trả lời đúng giá, ưu tiên xin số điện thoại, gửi ảnh thật trong Thư viện để tư vấn. Có số là lưu ngay vào Khách tiềm năng.</small></div></div>' +
      sw('bot', b.bot, 'Tự trả lời bình luận, tin nhắn', 'Chạy nền 24/7, cả khi bạn tắt app (Fanpage, kiểm tra mỗi 15 phút)', fb ? '' : '<a class="need" href="#kenh">Cần kết nối Facebook Fanpage ›</a>') +
      sw('bao_cao', b.bao_cao, 'Email báo cáo hằng ngày', 'Lúc 22:00: bài đã đăng, tin đã trả lời, khách mới, khách cần gọi', gm ? '' : '<a class="need" href="#kenh">Cần kết nối Gmail ›</a>') +
      '<a class="btn ghost" href="#thuong-hieu">' + ic('wand') + 'Huấn luyện chatbot ›</a></section>';
  }

  // ---------- Kênh ----------
  function vKenh() {
    var avail = CHANNELS.filter(function (c) { return c[2] === 'social' || c[2] === 'ads'; }), n = avail.filter(function (c) { return D.kenh && D.kenh[c[0]]; }).length;
    var F = feat(), maxTk = F.tai_khoan || 10;
    var group = function (g) {
      return CHANNELS.filter(function (c) { return c[2] === g || (g === 'social' && c[2] === 'soon'); }).map(function (c) {
        var k = D.kenh && D.kenh[c[0]];
        if (c[3]) return viaRow(c);
        // Tên thật từng tài khoản (Nguyễn Văn A, @tenkenh, email) thay cho "N tài khoản": tải ngầm danh sách khi mở Kênh.
        S.acc = S.acc || {};
        if (k && S.acc[c[0]] === undefined) loadAcc(c[0]);
        var accL = Array.isArray(S.acc[c[0]]) ? S.acc[c[0]] : null;
        var accNames = accL ? accL.map(function (x) { return x.ten || ('Tài khoản ' + x.so); }) : [];
        var sub = D.kenh === null ? '<small>Chưa kiểm tra được</small>' : k ? '<small class="on">● ' + (accNames.length ? esc(accNames.slice(0, 3).join(' · ')) + (accNames.length > 3 ? ' +' + (accNames.length - 3) : '') : k + ' tài khoản' + (c[0] === 'upload_post' ? ' Upload-Post' : '')) + '</small>' + (c[0] === 'facebook' && accL ? '<small>' + accL.reduce(function (n, x) { return n + (x.fanpage || []).filter(function (p) { return p.bat; }).length; }, 0) + ' Fanpage đang dùng</small>' : '') : c[2] === 'soon' ? '<small>Sắp có</small>' : '<small>' + (c[0] === 'upload_post' ? 'Đăng video, ảnh qua Upload-Post' : 'Chưa kết nối') + '</small>';
        var lockAds = c[2] === 'ads' && !F.quang_cao, full = k && k >= maxTk;
        var open = k && S.accOpen && S.accOpen[c[0]];
        return '<div class="card ch"><span class="lg">' + logo(c[0]) + '</span><div><b>' + c[1] + '</b>' + sub + (k ? '<button type="button" class="mini-link" data-acc="' + c[0] + '" aria-expanded="' + !!open + '">' + (open ? 'Đóng ▴' : 'Quản lý, gỡ tài khoản ▾') + '</button>' : '') + '</div>' +
          (c[2] === 'soon' ? '<span class="pill">Sắp có</span>' : lockAds ? '<a class="btn soft fixw press" href="#thanh-toan">🔒 Gói Pro</a>' : full ? '<span class="pill">Tối đa ' + maxTk + '</span>' : '<button type="button" class="btn ' + (k ? 'soft' : 'outline') + ' fixw" data-connect="' + c[0] + '"' + (k ? ' data-more="1"' : '') + '>' + (k ? '+ Tài khoản' : 'Kết nối') + '</button>') + '</div>' +
          (open ? accPanel(c[0], c[1]) : '');
      }).join('');
    };
    var lim = F.so_kenh, used = F.da_noi || 0;
    var limText = lim ? 'Đã dùng ' + used + '/' + lim + ' kênh' + (F.fanpage ? ' · ' + F.fanpage + ' Fanpage tính riêng' : '') : 'Không giới hạn kênh · mỗi nền tảng tới ' + maxTk + ' tài khoản';
    var sum = '<section class="card sum">' + fi('link') + '<div><b>' + (D.kenh === null ? 'Chưa kiểm tra được kênh' : n ? 'Đã kết nối ' + n + ' nền tảng' : 'Chưa kết nối kênh nào') + '</b><small>' + limText + '</small>' +
      '<div class="prog"><i style="width:' + (lim ? Math.min(100, Math.round(used / lim * 100)) : Math.round(n / avail.length * 100)) + '%"></i></div></div>' + (lim && used >= lim ? '<a class="btn primary fixw press" href="#thanh-toan">Nâng gói</a>' : '') + '</section>';
    var tk = D.kenh && D.kenh.upload_post ? '<p class="hint">TikTok, X, Threads đăng qua Upload-Post: nền tảng nào chưa thấy bài thì mở Upload-Post, nối nền tảng đó trong hồ sơ của bạn.</p>' : '<p class="hint">TikTok, X, Threads: tạo tài khoản ở upload-post.com, nối các nền tảng đó trong hồ sơ, lấy khoá API rồi bấm Kết nối ở một trong các dòng này và dán khoá. Một khoá dùng cho cả 3, bài đăng công khai ngay.</p>';
    var igBox = S.igLink ? '<section class="card igbox"><b>Nối Instagram trên điện thoại</b><p>Nếu bấm thẳng, máy sẽ mở app Instagram và báo "Trang cá nhân không tồn tại". Làm 3 bước:</p>' +
      '<ol><li>Bấm <b>Chép link</b> bên dưới.</li><li>Mở <b>tab mới</b> trên Safari/Chrome, <b>dán vào thanh địa chỉ</b> rồi bấm Đi.</li><li>Đăng nhập Instagram (tài khoản Business hoặc Creator), bấm Cho phép. Xong sẽ tự quay lại đây.</li></ol>' +
      '<div class="row-btns"><button type="button" class="btn primary" data-copy="' + esc(S.igLink) + '">' + ic('copy') + 'Chép link</button><a class="btn soft press" href="' + esc(S.igLink) + '" rel="noopener">Mở thử</a><button type="button" class="btn ghost" data-igclose>Đóng</button></div></section>' : '';
    return bar('Kênh kết nối') + igBox + trialBanner() + sum + multiGuide() + '<h2 class="sect">Mạng xã hội</h2><div class="list">' + group('social') + '</div>' + tk + '<h2 class="sect">Bot Telegram<small>Báo khách, báo cáo, giao việc cho AI</small></h2>' + tgBlock() +
      '<h2 class="sect">Lưu trữ<small>Lấy ảnh, video có sẵn trong Drive để đăng</small></h2><div class="list">' + group('storage') + '</div>' +
      '<h2 class="sect">Email báo cáo<small>Gửi báo cáo hằng ngày cho bạn</small></h2><div class="list">' + group('email') + '</div><h2 class="sect">Nền tảng quảng cáo</h2><div class="list">' + group('ads') + '</div>' +
      (D.kenh && D.kenh.metaads ? '<a class="banner press" href="#quang-cao">' + fi('bars') + '<div><b>Báo cáo quảng cáo</b><small>Giữ mẫu nào, tắt mẫu nào, chiến lược tuần tới</small></div>' + ic('right') + '</a>' : '') +
      '<a class="banner press" href="#ai">' + fi('spark') + '<div><b>Kết nối AI của bạn (MCP)</b><small>Claude, ChatGPT làm nội dung theo thương hiệu và thư viện</small></div>' + ic('right') + '</a>' +
      '<p class="hint legal-links">Social AI chỉ đăng khi bạn duyệt hoặc hẹn giờ, không bán dữ liệu. <a href="chinh-sach.html">Chính sách bảo mật</a> · <a href="dieu-khoan.html">Điều khoản</a> · <a href="xoa-du-lieu.html">Xoá dữ liệu</a></p>';
  }
  // ---------- Bot Telegram của Social AI (30/11) ----------
  function loadTg() { S.tg = 'loading'; req('/api/social/telegram?uid=' + encodeURIComponent(uid)).then(function (j) { S.tg = j; }).catch(function () { S.tg = { san_sang: false, loi: true }; }).then(function () { if (route() === 'kenh') render(); }); }
  function tgBlock() {
    if (S.tg === undefined) loadTg();
    var T = S.tg, head = '<span class="lg"><img src="https://logos.composio.dev/api/telegram" alt=""></span>';
    if (!T || T === 'loading') return '<div class="card ch">' + head + '<div><b>Telegram</b><small>Đang kiểm tra…</small></div></div>';
    if (!T.san_sang) return '<div class="card ch">' + head + '<div><b>Telegram</b><small>' + (T.loi ? 'Chưa kiểm tra được' : 'Bot đang được bật, sắp có') + '</small></div><span class="pill">Sắp có</span></div>';
    if (!T.da_noi) return '<div class="card tgc"><div class="ch tg-top">' + head + '<div><b>Telegram</b><small>Nhận báo khách mới, báo cáo 22:00, nhắn việc để AI làm</small></div>' +
      '<button type="button" class="btn primary fixw" data-tglink' + (S.tgBusy ? ' disabled' : '') + '>' + (S.tgBusy ? '<span class="spin"></span>' : 'Nối Telegram') + '</button></div>' +
      (S.tgWait ? '<p class="hint">Đã mở Telegram. Bấm <b>Start / Bắt đầu</b> trong bot @' + esc(T.bot) + ', trang này tự nhận trong vài giây. Không mở được? <a href="' + esc(safeUrl(S.tgWait)) + '" target="_blank" rel="noopener">Mở lại link</a></p>' : '') + '</div>';
    var sw = function (k, on, title, sub) { return '<div class="sw-row"><div><b>' + title + '</b><small>' + sub + '</small></div><button type="button" class="sw" role="switch" aria-checked="' + !!on + '" data-tgsw="' + k + '" aria-label="' + title + '"><i></i></button></div>'; };
    return '<div class="card tgc"><div class="ch tg-top">' + head + '<div><b>Telegram</b><small class="on">● Đã nối · ' + esc(T.ten || 'Telegram') + '</small></div>' +
      '<a class="btn soft fixw press" href="https://t.me/' + esc(T.bot) + '" target="_blank" rel="noopener">Mở bot</a></div>' +
      sw('lead', T.lead, 'Báo khách mới', 'Khách để lại số điện thoại là bot nhắn ngay') +
      sw('bao_cao', T.bao_cao, 'Báo cáo 22:00', 'Bài đã đăng, khách mới, việc chờ duyệt') +
      '<p class="hint">Nhắn việc cho bot, ví dụ <i>"viết 3 bài giới thiệu sản phẩm mới, đăng giờ vàng"</i>: AI của bạn nhận việc, hoặc bấm "Để Trợ lý làm ngay". Lệnh: /baocao · /khach · /duyet.</p>' +
      '<button type="button" class="btn ghost danger" data-tgcut>Ngắt Telegram</button></div>';
  }
  function tgClick(el, h, a) {
    if (h('data-tglink')) {
      S.tgBusy = true; render();
      var win = window.open('about:blank', '_blank');
      post('/api/social/telegram', { action: 'noi' }).then(function (j) {
        S.tgWait = j.link; if (win) win.location.href = j.link; else location.href = j.link;
        var n = 0, poll = setInterval(function () {
          if (++n > 40 || route() !== 'kenh') { clearInterval(poll); return; }
          req('/api/social/telegram?uid=' + encodeURIComponent(uid)).then(function (s) { if (s.da_noi) { clearInterval(poll); S.tg = s; S.tgWait = null; toast('Đã nối Telegram.'); render(); } }).catch(function () {});
        }, 4000);
      }).catch(function (x) { if (win) win.close(); toast(x.message); }).then(function () { S.tgBusy = false; render(); });
      return true;
    }
    if (h('data-tgsw')) {
      var k = a('data-tgsw'), b = { action: 'bat' }; b[k] = !(S.tg && S.tg[k]);
      post('/api/social/telegram', b).then(function (j) { S.tg.lead = j.lead; S.tg.bao_cao = j.bao_cao; render(); }).catch(function (x) { toast(x.message); });
      return true;
    }
    if (h('data-tgcut')) {
      if (!window.confirm('Ngắt Telegram? Bot sẽ thôi báo khách và nhận việc.')) return true;
      post('/api/social/telegram', { action: 'ngat' }).then(function () { S.tg = undefined; toast('Đã ngắt Telegram.'); render(); }).catch(function (x) { toast(x.message); });
      return true;
    }
    return false;
  }
  // Dòng kênh đi qua Upload-Post: chưa nối Upload-Post → Kết nối (nối Upload-Post); đã nối → nhắc bật nền tảng này trong hồ sơ Upload-Post.
  function viaRow(c) {
    var on = D.kenh && D.kenh[c[3]];
    return '<div class="card ch"><span class="lg">' + logo(c[0]) + '</span><div><b>' + c[1] + '</b>' +
      (D.kenh === null ? '<small>Chưa kiểm tra được</small>' : on ? '<small class="on">● Qua Upload-Post</small><small>Nhớ nối ' + c[1] + ' trong hồ sơ Upload-Post</small>' : '<small>Đăng qua Upload-Post (1 khoá cho TikTok, X, Threads)</small>') + '</div>' +
      (on ? '<a class="btn soft fixw press" href="https://app.upload-post.com" target="_blank" rel="noopener">Mở trang</a>' : '<button type="button" class="btn outline fixw" data-connect="' + c[3] + '">Kết nối</button>') + '</div>';
  }
  // Danh sách tài khoản đã nối của 1 nền tảng + nút Gỡ (/api/social/accounts).
  function loadAcc(slug) {
    S.acc = S.acc || {}; S.acc[slug] = 'loading';
    req('/api/social/accounts?toolkit=' + slug + '&uid=' + encodeURIComponent(uid)).then(function (j) { S.acc[slug] = j.items || []; })
      .catch(function (e) { S.acc[slug] = { error: e.message }; }).then(function () { if (/^(kenh|bat-dau)$/.test(route())) render(); });
  }
  function accPanel(slug, name) {
    S.acc = S.acc || {};
    var L = S.acc[slug];
    if (L === undefined) { loadAcc(slug); L = 'loading'; }
    var inner = L === 'loading' ? '<div class="acc-row"><span class="spin dark"></span>Đang đọc tài khoản…</div>'
      : L.error ? '<div class="acc-row err">' + esc(L.error) + '</div>'
      : !L.length ? '<div class="acc-row">Không còn tài khoản nào.</div>'
      : L.map(function (a) {
        var fp = a.fanpage || [], on = fp.filter(function (p) { return p.bat; }).length;
        return '<div class="acc-row"><div><b>' + (a.ten ? esc(a.ten) : 'Tài khoản ' + a.so) + '</b><small>' + (a.tao && !isNaN(new Date(a.tao)) ? 'Nối ngày ' + new Date(a.tao).toLocaleDateString('vi-VN') : '') + (fp.length ? ' · dùng ' + on + '/' + fp.length + ' Fanpage' : '') + '</small></div>' +
          '<button type="button" class="btn ghost danger" data-accrm="' + esc(a.id) + '" data-accslug="' + slug + '" data-accname="' + esc(name) + '" data-acclabel="' + esc(a.ten || ('Tài khoản ' + a.so)) + '">Gỡ</button></div>' +
          (fp.length ? '<div class="chips fp-chips">' + fp.map(function (p) { return '<button type="button" class="chip" data-fp="' + esc(p.id) + '" data-fpslug="' + slug + '" aria-pressed="' + !!p.bat + '">' + esc(p.ten) + '</button>'; }).join('') + '</div>' : '');
      }).join('');
    return '<div class="card accs">' + inner + '<p class="hint">' + (slug === 'facebook' ? 'Chạm vào tên Fanpage để bật/tắt: trang tắt không đăng tới, chatbot không trực. ' : '') + 'Gỡ chỉ ngắt Social AI khỏi tài khoản đó, không xoá gì trên ' + esc(name) + '. Muốn nối lại thì bấm "+ Tài khoản".</p></div>';
  }
  // Hướng dẫn nối nhiều tài khoản cùng nền tảng (nhiều Fanpage từ nhiều Facebook cá nhân). Composio giữ mọi tài khoản đã nối, nối thêm không mất tài khoản cũ.
  function multiGuide() {
    return '<details class="card guide"' + (S.guideOpen ? ' open' : '') + '><summary>' + fi('users') + '<div><b>Nối nhiều Fanpage từ nhiều tài khoản Facebook</b><small>Tài khoản cũ vẫn giữ, Fanpage của mọi tài khoản đều đăng và trả lời được</small></div>' + ic('right') + '</summary>' +
      '<ol><li><b>Đăng xuất Facebook cũ trên trình duyệt này.</b> Mở facebook.com → ảnh đại diện → Đăng xuất. (Hoặc khi Facebook hỏi "Tiếp tục với tên…", bấm <i>Không phải bạn?</i> / <i>Dùng tài khoản khác</i>.)</li>' +
      '<li><b>Quay lại đây, bấm "+ Tài khoản" ở dòng Facebook Fanpage</b>, đăng nhập tài khoản Facebook mới.</li>' +
      '<li><b>Tick chọn tất cả Fanpage</b> muốn dùng khi Facebook hỏi quyền, bấm Tiếp tục → Lưu.</li>' +
      '<li>Xong: tài khoản cũ vẫn còn, số tài khoản tăng lên. Lặp lại cho tài khoản tiếp theo.</li></ol>' +
      '<p class="hint">Instagram đăng nhập qua Facebook nên làm giống trên. YouTube: Google hiện bảng chọn tài khoản, chọn tài khoản khác. LinkedIn, Pinterest: đăng xuất trên web của nền tảng trước rồi bấm "+ Tài khoản". Fanpage tính riêng, không trừ vào số kênh của gói.</p>' +
      '<a class="btn soft wide" href="https://www.facebook.com/" target="_blank" rel="noopener">' + ic('right') + 'Mở Facebook để đăng xuất</a></details>';
  }

  // ---------- Báo cáo ----------
  function vBaoCao() {
    var days = [], i;
    for (i = 6; i >= 0; i--) { var dt = new Date(Date.now() - i * 86400000); days.push({ k: dayKey(dt), label: dt.getDate() + '/' + (dt.getMonth() + 1), n: 0, today: i === 0 }); }
    D.bai.forEach(function (j) { if (j.trang_thai !== 'da_dang') return; var k = dayKey(j.cap_nhat); days.forEach(function (x) { if (x.k === k) x.n++; }); });
    var max = Math.max.apply(null, days.map(function (x) { return x.n; }).concat([1])), week = days.reduce(function (s, x) { return s + x.n; }, 0);
    var k = function (icon, v, l) { return '<div class="card kpi">' + fi(icon) + '<b>' + v + '</b><span>' + l + '</span></div>'; };
    var src = D.so.theo_nguon || {}, names = Object.keys(src).sort(function (a, b) { return src[b].lead - src[a].lead; }).slice(0, 6);
    var smax = Math.max.apply(null, names.map(function (n) { return src[n].lead; }).concat([1]));
    return bar('Báo cáo') + '<div class="kpis">' + k('video', D.so.da_dang, 'Bài đã đăng') + k('users', D.so.khach_tiem_nang, 'Khách đang chăm') + k('tag', D.so.chot_thang || 0, 'Đơn chốt tháng này') + k('bars', vnd(D.so.doanh_thu_thang || 0), 'Doanh thu tháng này') + '</div>' +
      '<section class="card chart"><div class="chart-head"><b>Bài đã đăng 7 ngày qua</b><span>Tổng ' + week + ' bài</span></div><div class="chart-bars">' + days.map(function (x) {
        return '<div class="' + (x.n ? '' : 'zero') + (x.today ? ' today' : '') + '"><em>' + (x.n || '') + '</em><i style="height:' + Math.max(4, Math.round(x.n / max * 104)) + 'px"></i><span>' + (x.today ? 'Nay' : x.label) + '</span></div>';
      }).join('') + '</div></section>' +
      (names.length ? '<section class="card src"><div class="chart-head"><b>Khách theo nguồn tháng này</b><span>' + (D.so.thang || 0) + ' khách</span></div>' + names.map(function (n) {
        return '<div class="src-row"><span>' + esc(n) + '</span><div class="prog"><i style="width:' + Math.round(src[n].lead / smax * 100) + '%"></i></div><b>' + src[n].lead + '</b></div>';
      }).join('') + '</section>' : '') +
      '<a class="banner press" href="#quang-cao">' + fi('bars') + '<div><b>Báo cáo quảng cáo</b><small>Mẫu nào nên giữ, mẫu nào nên tắt, chiến lược tuần tới</small></div>' + ic('right') + '</a>' +
      '<p class="hint">Số liệu ghi nhận trong app. Quảng cáo Facebook, Instagram: mở Báo cáo quảng cáo (cần kết nối Meta Ads ở tab Kênh).</p>';
  }

  // ---------- Quảng cáo (29/11 tối): /api/social/ads → chấm từng mẫu Giữ / Chạy thêm / Đổi mẫu / Tắt + chiến lược ----------
  var ADS_TAG = { giu: ['Giữ · tăng ngân sách', 'ok'], giu_xem: ['Giữ · theo dõi', 'ok'], doi_mau: ['Làm mẫu mới', 'warn'], cho: ['Chạy thêm', ''], tat: ['Nên tắt', 'bad'] };
  function loadAds(fresh) {
    S.ads = 'loading';
    req('/api/social/ads?uid=' + encodeURIComponent(uid) + '&ky=' + (S.adsKy || 'last_7d') + (S.adsAcc ? '&acc=' + encodeURIComponent(S.adsAcc) : '') + (fresh ? '&moi=1' : ''))
      .then(function (j) { S.ads = j; }).catch(function (e) { S.ads = { noi: !(e.data && e.data.noi === false), error: e.message, nang_goi: e.data && e.data.nang_goi }; })
      .then(function () { if (route() === 'quang-cao') render(); });
  }
  function vAds() {
    if (!feat().quang_cao) return bar('Quảng cáo') + lockCard('Báo cáo quảng cáo có ở gói Pro', 'Xem mẫu nào ra khách rẻ, mẫu nào tốn tiền, và chiến lược tối ưu mỗi tuần.');
    S.adsKy = S.adsKy || 'last_7d';
    var want = S.adsKy + '|' + (S.adsAcc || '');
    if (S.ads === undefined || S.ads === null || (S.ads !== 'loading' && S.adsFor !== want)) { S.adsFor = want; loadAds(); }
    var A = S.ads;
    var head = bar('Quảng cáo', '<button type="button" class="iconbtn press" data-adsre aria-label="Tải lại">' + ic('refresh') + '</button>');
    if (!A || A === 'loading') return head + '<div class="card empty"><span class="spin"></span><p>Đang đọc số liệu quảng cáo…</p></div>';
    if (A.noi === false) return head + empty('bars', 'Chưa kết nối Meta Ads', 'Kết nối tài khoản quảng cáo Facebook, Instagram để Social AI đọc số liệu và đề xuất mẫu nên giữ, nên tắt.', '<button type="button" class="btn primary" data-connect="metaads">Kết nối Meta Ads</button>');
    if (A.error) return head + empty('cloud', 'Chưa đọc được số liệu', esc(A.error), '<button type="button" class="btn primary" data-adsre>Thử lại</button>');
    var T = A.tong || { chi: 0, ket_qua: 0, gia_kq: 0, ctr: 0, tiet_kiem: 0 }, ads = A.ads || [];
    var cnt = function (k) { return ads.filter(function (a) { return a.de_xuat === k || (k === 'giu' && a.de_xuat === 'giu_xem'); }).length; };
    var k = function (icon, v, l) { return '<div class="card kpi">' + fi(icon) + '<b>' + v + '</b><span>' + l + '</span></div>'; };
    var accSel = (A.tai_khoan || []).length > 1 ? '<select class="field" data-adsacc aria-label="Tài khoản quảng cáo">' + A.tai_khoan.map(function (t) { return '<option value="' + esc(t.id) + '"' + (A.dang_xem && A.dang_xem.id === t.id ? ' selected' : '') + '>' + esc(t.ten) + '</option>'; }).join('') + '</select>' : '';
    var list = ads.length ? ads.map(function (a) {
      var tg = ADS_TAG[a.de_xuat] || ['', ''];
      return '<article class="card adrow ' + a.de_xuat + '"><div class="adrow-top"><b>' + esc(a.ten) + '</b><span class="pill ' + tg[1] + '">' + tg[0] + '</span></div>' +
        '<small>' + esc(a.chien_dich) + (a.nhom ? ' · ' + esc(a.nhom) : '') + '</small>' +
        '<div class="adstats"><span><em>Chi</em>' + vnd(a.chi) + '</span><span><em>Kết quả</em>' + a.ket_qua + ' ' + esc(a.loai_kq) + '</span><span><em>Giá/kq</em>' + (a.gia_kq ? vnd(a.gia_kq) : '—') + '</span><span><em>CTR</em>' + a.ctr + '%</span></div>' +
        '<p class="why">' + esc(a.ly_do) + '</p>' +
        (a.de_xuat === 'tat' ? '<button type="button" class="btn soft" data-adoff="' + esc(a.id) + '">Tắt mẫu này</button>' : '') + '</article>';
    }).join('') : empty('bars', 'Chưa có số liệu', 'Kỳ này chưa có mẫu quảng cáo nào chạy. Thử kỳ dài hơn.', '');
    return head + accSel + seg('adsKy', [['last_7d', '7 ngày'], ['last_14d', '14 ngày'], ['last_30d', '30 ngày']]) +
      '<div class="kpis ads-kpis">' + k('tag', vnd(T.chi), 'Đã chi') + k('users', T.ket_qua, 'Kết quả') + k('bars', T.gia_kq ? vnd(T.gia_kq) : '—', 'Giá mỗi kết quả') + k('spark', String(T.ctr).replace('.', ',') + '%', 'Tỉ lệ bấm (CTR)') + '</div>' +
      '<section class="card verdict"><div class="chart-head"><b>Sau thử nghiệm</b><span>' + ads.length + ' mẫu</span></div><div class="vrow"><span class="ok">' + cnt('giu') + '<em>Giữ</em></span><span>' + cnt('cho') + '<em>Chạy thêm</em></span><span class="warn">' + cnt('doi_mau') + '<em>Làm mẫu mới</em></span><span class="bad">' + cnt('tat') + '<em>Nên tắt</em></span></div>' +
      (T.tiet_kiem ? '<p class="hint">Tắt các mẫu kém tiết kiệm khoảng ' + vnd(T.tiet_kiem) + ' mỗi kỳ.</p>' : '') + '</section>' +
      ((A.chien_luoc || []).length ? '<section class="card strat"><div class="aiw-head">' + fi('spark') + '<div><b>Chiến lược đề xuất</b><small>AI đọc số liệu kỳ này</small></div></div><ul>' + A.chien_luoc.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>' : '') +
      '<h2 class="sect">Từng mẫu quảng cáo</h2><div class="list">' + list + '</div>' +
      '<p class="hint">Luật chấm: so giá mỗi kết quả (tin nhắn, khách để lại thông tin, đơn mua) với mức trung bình của tài khoản; mẫu dưới 1.000 lượt hiển thị chưa kết luận.' + (A.bo_nho ? ' Số liệu lưu tạm 30 phút, bấm ↻ để đọc mới.' : '') + '</p>';
  }

  // ---------- Thư viện ----------
  function loadLib() {
    S.lib = 'loading';
    req('/api/kho?uid=' + encodeURIComponent(uid)).then(function (j) { S.lib = j.muc || []; }).catch(function (e) { S.lib = []; toast(e.message); }).then(function () { if (/^(thu-vien|ai)$/.test(route())) render(); });
  }
  function libMedia() { return Array.isArray(S.lib) ? S.lib.filter(function (m) { return m.kind === 'image' || m.kind === 'video'; }) : null; }
  function vThuVien() {
    if (S.lib === null) loadLib();
    var all = libMedia(), items = all && all.filter(function (m) { return S.libf === 'all' || m.kind === S.libf; });
    var c = function (k) { return all ? all.filter(function (m) { return m.kind === k; }).length : null; };
    return bar('Thư viện nội dung', '<label class="iconbtn press tap" aria-label="Tải lên">' + ic('plus') + '<input type="file" accept="image/*,video/*" multiple data-libfile hidden></label>') +
      '<div class="banner">' + fi('gem') + '<div><b>Ảnh, video thật của thương hiệu</b><small>Chạm để đưa vào bài mới. AI của bạn cũng đọc được thư viện này.</small></div></div>' +
      driveBlock() +
      seg('libf', [['all', 'Tất cả', all ? all.length : null], ['image', 'Ảnh', c('image')], ['video', 'Video', c('video')]]) +
      (items === null ? '<div class="empty"><span class="spin"></span></div>' : items.length ? '<div class="previews">' + items.map(function (m) {
        return '<figure><button type="button" class="use" data-use="' + esc(m.id) + '" aria-label="Dùng ' + esc(m.name || 'tệp') + '">' + (m.kind === 'video' ? '<video src="' + esc(safeUrl(m.url)) + '#t=0.5" muted playsinline preload="metadata"></video><span class="vtag">Video</span>' : '<img src="' + esc(safeUrl(m.url)) + '" alt="" loading="lazy">') + '</button>' +
          '<button type="button" class="rm" data-rmlib="' + esc(m.id) + '" aria-label="Xoá khỏi thư viện">' + ic('trash') + '</button></figure>';
      }).join('') + '</div>' : empty('image', all && all.length ? 'Không có tệp ở mục này' : 'Thư viện đang trống', 'Tải ảnh, video thật của thương hiệu lên để dùng lại nhiều lần.', '<label class="btn primary press tap">' + ic('plus') + 'Tải lên<input type="file" accept="image/*,video/*" multiple data-libfile hidden></label>'));
  }
  // ---------- Google Drive (30/11): xem ảnh/video trong Drive, chọn → lấy về Thư viện (R2) để đăng hoặc cho AI làm nội dung ----------
  function driveOn() { return !!(D.kenh && D.kenh.googledrive); }
  function driveBlock() {
    if (/drive=1/.test(location.hash) && !(S.drv && S.drv.open) && driveOn()) { S.drv = { open: true, path: [], sel: {}, loai: 'all' }; history.replaceState(null, '', '#thu-vien'); loadDrive(); }
    if (!driveOn()) return '<div class="card drv-cta">' + '<img class="drv-logo" src="https://logos.composio.dev/api/googledrive" alt="">' +
      '<div><b>Lấy ảnh, video từ Google Drive</b><small>Quay, dựng xong bỏ vào Drive là đăng được. AI của bạn cũng lấy được tệp trong Drive.</small></div>' +
      '<button type="button" class="btn soft fixw" data-connect="googledrive">Kết nối</button></div>';
    var V = S.drv;
    if (!V || !V.open) return '<button type="button" class="card drv-cta drv-open press" data-drvopen><img class="drv-logo" src="https://logos.composio.dev/api/googledrive" alt="">' +
      '<div><b>Lấy từ Google Drive</b><small>Chọn ảnh, video trong Drive để đưa vào thư viện</small></div>' + ic('right') + '</button>';
    var crumbs = [{ id: '', ten: 'Mới nhất' }].concat(V.path.length ? V.path : [{ id: 'root', ten: 'Drive của tôi' }]);
    var n = Object.keys(V.sel).length;
    var list = V.items === 'loading' ? '<div class="empty"><span class="spin dark"></span></div>'
      : V.err ? '<p class="err">' + esc(V.err) + '</p>'
      : !(V.items || []).length ? '<p class="hint">Không thấy ảnh, video nào' + (V.tim ? ' khớp "' + esc(V.tim) + '"' : ' ở đây') + '.</p>'
      : '<div class="drv-grid">' + V.items.map(function (f) {
        if (f.loai === 'folder') return '<button type="button" class="drv-item drv-dir press" data-drvdir="' + esc(f.id) + '" data-drvname="' + esc(f.ten) + '"><span class="drv-ico">📁</span><span class="drv-name">' + esc(f.ten) + '</span></button>';
        var on = !!V.sel[f.id];
        return '<button type="button" class="drv-item" data-drvsel="' + esc(f.id) + '" aria-pressed="' + on + '">' +
          '<span class="drv-thumb">' + (f.anh_nho ? '<img src="' + esc(safeUrl(f.anh_nho)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '<span class="drv-ico">' + (f.loai === 'video' ? '🎬' : '🖼️') + '</span>' + (f.loai === 'video' ? '<span class="vtag">Video</span>' : '') + '<span class="drv-check">' + (on ? '✓' : '') + '</span></span>' +
          '<span class="drv-name">' + esc(f.ten) + '</span><small>' + (f.size ? (f.size / 1048576).toFixed(f.size > 10485760 ? 0 : 1) + ' MB' : '') + (f.size > 99614720 ? ' · quá 95MB' : '') + '</small></button>';
      }).join('') + '</div>';
    return '<section class="card drv">' +
      '<div class="drv-head"><img class="drv-logo" src="https://logos.composio.dev/api/googledrive" alt=""><b>Google Drive</b><button type="button" class="iconbtn" data-drvclose aria-label="Đóng">✕</button></div>' +
      '<div class="drv-search"><input type="search" data-drvq placeholder="Tìm theo tên tệp" value="' + esc(V.q || '') + '" enterkeyhint="search"><button type="button" class="btn soft" data-drvgo>Tìm</button></div>' +
      '<div class="chips">' + crumbs.map(function (c, i) { var cur = !V.tim && (V.path.length ? i === V.path.length : i === 0); return '<button type="button" class="chip" data-drvcrumb="' + i + '" aria-pressed="' + cur + '">' + esc(c.ten) + '</button>'; }).join('<span class="drv-sep">›</span>') + '</div>' +
      '<div class="chips">' + [['all', 'Ảnh + video'], ['image', 'Ảnh'], ['video', 'Video']].map(function (x) { return '<button type="button" class="chip" data-drvloai="' + x[0] + '" aria-pressed="' + (V.loai === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      list + (V.next && Array.isArray(V.items) ? '<button type="button" class="btn ghost" data-drvmore>Xem thêm</button>' : '') +
      (n ? '<div class="drv-bar"><span style="white-space:nowrap">' + n + '/10 tệp</span><button type="button" class="btn primary" data-drvget' + (V.busy ? ' disabled' : '') + '>' + (V.busy ? '<span class="spin"></span>Đang lấy…' : 'Lấy về Thư viện') + '</button></div>' : '<p class="hint">Chạm ảnh, video để chọn (tối đa 10, mỗi tệp ≤95MB). Thư mục: chạm để mở.</p>') +
      '</section>';
  }
  function loadDrive(more) {
    var V = S.drv; if (!V) return;
    var here = V.path.length ? V.path[V.path.length - 1].id : '';
    var qs = '/api/social/drive?uid=' + encodeURIComponent(uid) + '&loai=' + encodeURIComponent(V.loai || 'all') + (V.tim ? '&tim=' + encodeURIComponent(V.tim) : '') + (here && !V.tim ? '&thu_muc=' + encodeURIComponent(here) : '') + (more && V.next ? '&trang=' + encodeURIComponent(V.next) : '');
    if (!more) V.items = 'loading';
    V.err = ''; render();
    req(qs).then(function (j) { V.items = (more && Array.isArray(V.items) ? V.items : []).concat(j.files || []); V.next = j.trang_sau || null; })
      .catch(function (e) { V.items = []; V.err = e.message; }).then(function () { if (route() === 'thu-vien') render(); });
  }
  function driveClick(el, h, a) {
    var V = S.drv;
    if (h('data-drvopen')) { S.drv = { open: true, path: [], sel: {}, loai: 'all' }; loadDrive(); return true; }
    if (!V) return false;
    if (h('data-drvclose')) { S.drv = null; render(); return true; }
    if (h('data-drvdir')) { if (!V.path.length) V.path.push({ id: 'root', ten: 'Drive của tôi' }); V.path.push({ id: a('data-drvdir'), ten: a('data-drvname') }); V.tim = ''; V.q = ''; loadDrive(); return true; }
    if (h('data-drvcrumb')) { var i = Number(a('data-drvcrumb')); V.path = i === 0 ? [] : !V.path.length ? [{ id: 'root', ten: 'Drive của tôi' }] : V.path.slice(0, i); V.tim = ''; V.q = ''; loadDrive(); return true; }
    if (h('data-drvloai')) { V.loai = a('data-drvloai'); loadDrive(); return true; }
    if (h('data-drvgo')) { V.tim = String(V.q || '').trim(); loadDrive(); return true; }
    if (h('data-drvmore')) { loadDrive(true); return true; }
    if (h('data-drvsel')) {
      var id = a('data-drvsel'), f = (V.items || []).filter(function (x) { return x.id === id; })[0];
      if (V.sel[id]) delete V.sel[id];
      else if (f && f.size > 99614720) { toast('Tệp lớn hơn 95MB, xuất bản nhẹ hơn rồi bỏ vào Drive.'); return true; }
      else if (Object.keys(V.sel).length >= 10) { toast('Tối đa 10 tệp mỗi lần.'); return true; }
      else V.sel[id] = f || { id: id };
      render(); return true;
    }
    if (h('data-drvget')) {
      var files = Object.keys(V.sel).map(function (k) { var f = V.sel[k]; return { id: f.id, ten: f.ten, mime: f.mime, size: f.size }; });
      V.busy = true; render();
      toast('Đang lấy ' + files.length + ' tệp từ Drive…');
      post('/api/social/drive', { files: files }).then(function (j) {
        V.sel = {};
        var ok = (j.da_lay || []).length, bad = (j.loi || []);
        toast(ok ? 'Đã lấy ' + ok + ' tệp về Thư viện' + (bad.length ? ', ' + bad.length + ' tệp lỗi: ' + bad[0].ly_do : '.') : (bad[0] ? bad[0].ly_do : 'Không lấy được tệp nào.'));
        if (ok) loadLib();
      }).catch(function (x) { toast(x.message); }).then(function () { V.busy = false; render(); });
      return true;
    }
    return false;
  }
  function uploadLib(files) {
    var list = Array.prototype.slice.call(files || [], 0, 20), left = list.length;
    if (!left) return;
    toast('Đang tải ' + left + ' tệp…');
    list.forEach(function (f) {
      uploadBlob(f, f.name).catch(function (e) { toast(e.message); }).then(function () { if (--left === 0) { toast('Đã tải lên thư viện.'); loadLib(); } });
    });
  }

  // ---------- Tài khoản ----------
  function vTaiKhoan() {
    var a = D.goi.tai_khoan, u = D.user;
    var until = a && a.het_han ? new Date(a.het_han).toLocaleDateString('vi-VN') : '';
    var plan = a && a.ten_goi ? '<span class="pill ' + (a.con_han ? 'ok' : 'wait') + '">' + esc(a.ten_goi) + (a.con_han ? (until ? ' · đến ' + until : '') : ' · hết hạn') + '</span>' : '<span class="pill">Chưa có gói</span>';
    var row = function (href, icon, t, s) { return '<a class="press" href="' + href + '">' + fi(icon) + '<div><b>' + t + '</b><small>' + s + '</small></div>' + ic('right') + '</a>'; };
    return bar('Tài khoản') + '<section class="card profile"><span class="avatar">' + avatarHtml() + '</span><div><b>' + esc(u.ten || D.thuong_hieu || 'Tài khoản của bạn') + '</b><small>' + esc(u.email || 'Chưa đăng nhập Google') + '</small>' + plan + '</div></section>' +
      '<nav class="card menu">' + row('#thanh-toan', 'crown', 'Gói dịch vụ, thanh toán', 'Nâng cấp, gia hạn') + row('#thuong-hieu', 'spark', 'Thương hiệu', 'AI học từ website, Fanpage') +
      row('#ai', 'link', 'Kết nối AI, skill', 'Cài Claude, lệnh mẫu, mẫu tham khảo, skill') + row('#thu-vien', 'image', 'Thư viện nội dung', 'Ảnh, video đã tải lên') + row('#kenh', 'bubble', 'Kênh kết nối', 'Facebook, Instagram, YouTube…') + '</nav>' +
      (u.email ? '<button type="button" class="btn danger wide" data-logout>' + ic('out') + 'Đăng xuất</button>' : '');
  }

  // ---------- Kết nối AI (MCP) + lệnh mẫu + mẫu tham khảo + skill ----------
  var LINK_KEY = 'social.aiLink.v2', mkLink = null;
  function aiLink() { return lsGet('localStorage', LINK_KEY) || ''; }
  function ensureLink() {
    if (aiLink()) return Promise.resolve(aiLink());
    if (mkLink) return mkLink;
    mkLink = req('/api/mcp-link?app=social&uid=' + encodeURIComponent(uid)).then(function (j) { lsSet('localStorage', LINK_KEY, j.url); return j.url; }).then(function (u) { mkLink = null; return u; }, function (e) { mkLink = null; throw e; });
    return mkLink;
  }
  var claudeUrl = function (l) { return 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=' + encodeURIComponent('Social AI') + '&connectorUrl=' + encodeURIComponent(l); };
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { toast('Đã chép.'); }, fallback); return; } } catch (e) {}
    fallback();
    function fallback() { var x = document.createElement('textarea'); x.value = t; x.style.position = 'fixed'; x.style.opacity = '0'; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); toast('Đã chép.'); } catch (e) { toast('Chưa chép được, giữ tay để chép.'); } document.body.removeChild(x); }
  }
  function loadAi() {
    S.ai = 'loading';
    Promise.all([
      req('/api/mcp-links?uid=' + encodeURIComponent(uid)).catch(function () { return { links: [] }; }),
      req('/api/brand?uid=' + encodeURIComponent(uid)).catch(function () { return { brand: {} }; }),
      req('/api/social/skills?uid=' + encodeURIComponent(uid)).catch(function () { return { skill: [], lenh_mau: [] }; })
    ]).then(function (r) {
      S.ai = { links: r[0].links || [], brand: r[1].brand || {}, skill: r[2].skill || [], lenh: r[2].lenh_mau || [] };
      if (!S.bd) S.bd = brandDraft(S.ai.brand);
      if (/^(ai|thuong-hieu|bat-dau)$/.test(route())) render();
    });
    if (route() === 'ai' && feat().mcp) ensureLink().catch(function () {});
  }
  var REF_LABEL = { video_mau: 'Video mẫu', anh_mau: 'Ảnh mẫu', logo: 'Logo', tu_lieu: 'Tư liệu, link', nhac: 'Nhạc nền', giong_mau: 'Giọng mẫu' };
  function mediaThumb(link, loai) {
    var u = esc(safeUrl(link));
    if (loai === 'video' || loai === 'video_mau') return /\/api\/media\/|\.(mp4|mov|webm)(\?|$)/i.test(link) ? '<video src="' + u + '#t=0.5" muted playsinline preload="metadata"></video>' : '<span class="lnk">' + ic('play') + '</span>';
    if (loai === 'image' || loai === 'anh_mau' || loai === 'logo') return '<img src="' + u + '" alt="" loading="lazy">';
    return '<span class="lnk">' + ic('link') + '</span>';
  }
  function vAI() {
    if (!feat().mcp) return bar('Kết nối AI') + lockCard('Kết nối AI của bạn có ở gói Pro', 'Nối Claude của bạn để AI đọc thương hiệu, thư viện, skill rồi làm và đăng bài giúp bạn.') +
      '<section class="card aihero">' + fi('spark') + '<div><b>Gói Pro có gì thêm?</b><small>AI viết bài, Cài đặt Claude 1 bấm, lệnh mẫu P1–P8, skill S1…, 5 thương hiệu, kết nối quảng cáo.</small></div></section>';
    if (S.ai === null) loadAi();
    var A = S.ai && S.ai !== 'loading' ? S.ai : null;
    var used = A ? A.links.filter(function (l) { return l.dung; }).sort(function (a, b) { return String(b.dung.luc).localeCompare(String(a.dung.luc)); })[0] : null;
    var st = used ? '<span class="pill ok">✓ Đã nối với ' + esc(used.dung.ten) + ' · ' + when(used.dung.luc) + '</span>' : '<span class="pill">Chưa nối AI nào</span>';
    var head = bar('Kết nối AI') +
      '<section class="card aihero">' + fi('spark') + '<div><b>Nối AI của bạn với Social AI</b><small>AI đọc thương hiệu, thư viện, skill của bạn rồi viết bài, làm ảnh, video và đăng giúp bạn.</small>' + st + '</div></section>' +
      '<div class="list"><div class="card aic"><span class="lg"><img src="https://logos.composio.dev/api/claude" alt=""></span><div><b>Claude</b><small>App điện thoại, máy tính, claude.ai</small></div><button type="button" class="btn primary" data-install-claude>Cài đặt Claude</button></div>' +
      '<div class="card aic off"><span class="lg"><img src="https://logos.composio.dev/api/openai" alt=""></span><div><b>ChatGPT</b><small>Đang hoàn thiện</small></div><span class="pill">Sắp có</span></div></div>' +
      '<ol class="card steps"><li><b>Bấm Cài đặt Claude</b><span>Claude mở sẵn màn thêm kết nối tên Social AI.</span></li><li><b>Bấm Kết nối (Connect)</b><span>Chỉ một lần, không cần điền gì.</span></li><li><b>Trong khung chat bấm +, bật Social AI</b><span>Rồi gõ mã lệnh bên dưới, ví dụ "P1".</span></li></ol>' +
      (aiLink() ? '<div class="card linkbox">' + ic('link') + '<code>' + esc(aiLink()) + '</code><button type="button" class="mini" data-copylink aria-label="Chép link">' + ic('copy') + '</button></div>' : '') +
      '<button type="button" class="btn ghost" data-copylink>' + ic('copy') + 'Dùng AI khác có MCP? Chép link kết nối Social AI</button>';
    if (!A) return head + '<div class="empty"><span class="spin"></span></div>';
    // Chữ cho khách đọc/chép: bỏ tên công cụ kỹ thuật (CREWZY_…) — AI của khách đã biết qua hướng dẫn của cổng MCP.
    var plain = function (t) { return String(t || '').replace(/\s*\(CREWZY_[^)]*\)/g, ''); };
    var prompts = '<h2 class="sect">Lệnh mẫu<small>Gõ mã với AI của bạn</small></h2><div class="card codes">' + A.lenh.map(function (p0) {
      var p = { ma: p0.ma, ten: p0.ten, lenh: plain(p0.lenh) };
      return '<div class="code-row"><span class="code">' + p.ma + '</span><div><b>' + esc(p.ten) + '</b><small>' + esc(p.lenh) + '</small></div><div class="code-btns"><button type="button" class="mini" data-copy="' + esc(p.lenh) + '" aria-label="Chép lệnh ' + p.ma + '">' + ic('copy') + '</button>' +
        '<a class="mini" href="https://claude.ai/new?q=' + encodeURIComponent(p.lenh) + '" target="_blank" rel="noopener" aria-label="Mở Claude với lệnh ' + p.ma + '">' + ic('ext') + '</a></div></div>';
    }).join('') + '</div>';
    var refs = (A.brand.refs || []);
    var rf = S.refForm;
    var refHtml = '<h2 class="sect">Mẫu tham khảo<small>AI xem để làm giống</small></h2>' +
      (refs.length ? '<div class="refs">' + refs.map(function (r) {
        return '<div class="card ref"><span class="th">' + mediaThumb(r.link, r.loai) + '</span><div><span class="code">' + esc(r.ma || '') + '</span><b>' + esc(REF_LABEL[r.loai] || r.loai) + '</b><small>' + esc(r.ghi_chu || r.tom_tat || r.link) + '</small></div>' +
          '<button type="button" class="mini" data-copy="' + esc('Làm theo mẫu ' + (r.ma || '') + ' của tôi') + '" aria-label="Chép lệnh">' + ic('copy') + '</button><button type="button" class="mini" data-rmref="' + esc(r.link) + '" aria-label="Xoá mẫu">' + ic('trash') + '</button></div>';
      }).join('') + '</div>' : '<p class="hint">Chưa có mẫu. Thêm video viral, ảnh quảng cáo bạn thích, logo… mỗi mẫu có mã (V1, A1, L1) để gõ với AI.</p>') +
      '<div class="card panel"><div class="chips">' + ['video_mau', 'anh_mau', 'logo', 'tu_lieu'].map(function (k) { return '<button type="button" class="chip" data-rftype="' + k + '" aria-pressed="' + (rf.loai === k) + '">' + REF_LABEL[k] + '</button>'; }).join('') + '</div>' +
      '<input class="field" data-rf="link" placeholder="Dán link (TikTok, YouTube, ảnh…) https://" value="' + esc(rf.link) + '"><input class="field" data-rf="ghi_chu" maxlength="300" placeholder="Ghi chú: thích điểm gì ở mẫu này" value="' + esc(rf.ghi_chu) + '">' +
      '<div class="row-btns"><button type="button" class="btn primary" data-addref>Thêm mẫu</button><label class="btn soft press tap">' + ic('plus') + 'Tải file lên<input type="file" accept="image/*,video/*,audio/*" data-reffile hidden></label></div></div>';
    var sf = S.skillForm;
    var skills = '<h2 class="sect">Skill đã lưu<small>Cách làm bạn ưng</small></h2>' +
      (A.skill.length ? '<div class="list">' + A.skill.map(function (k) {
        return '<article class="card skill"><div class="skill-top"><span class="code s">' + k.ma + '</span><b>' + esc(k.ten) + '</b></div>' + (k.cach_lam ? '<p>' + esc(k.cach_lam) + '</p>' : '') +
          ((k.media || []).length ? '<div class="thumbs">' + k.media.map(function (m) { return '<span class="th">' + mediaThumb(m.link, m.loai) + '</span>'; }).join('') + '</div>' : '') +
          '<div class="row-btns"><button type="button" class="btn soft" data-copy="' + esc('Làm theo skill ' + k.ma + ' của tôi: ') + '">' + ic('copy') + 'Chép lệnh "skill ' + k.ma + '"</button><button type="button" class="btn ghost" data-rmskill="' + k.ma + '">' + ic('trash') + 'Xoá</button></div></article>';
      }).join('') + '</div>' : '<p class="hint">Chưa có skill. Ưng bài nào thì lưu lại kèm ảnh, video; lần sau chỉ cần gõ "làm theo skill S1". AI của bạn cũng tự lưu được khi bạn nói "lưu thành skill" (lệnh P8).</p>') +
      (sf ? '<section class="card panel"><b>Skill mới</b><input class="field" data-sf="ten" maxlength="80" placeholder="Tên ngắn, ví dụ: Bài giới thiệu nhà có ảnh mặt tiền" value="' + esc(sf.ten) + '">' +
        '<textarea class="field" data-sf="cach_lam" maxlength="3000" placeholder="Cách làm: góc nội dung, cấu trúc bài, khổ ảnh/video, màu, nhạc, prompt đã dùng…">' + esc(sf.cach_lam) + '</textarea>' +
        (sf.media.length ? '<div class="thumbs">' + sf.media.map(function (m, i) { return '<span class="th">' + mediaThumb(m.link, m.loai) + '<button type="button" data-sfrm="' + i + '" aria-label="Bỏ">' + ic('x') + '</button></span>'; }).join('') + '</div>' : '') +
        '<div class="row-btns"><button type="button" class="btn soft" data-pick>' + ic('image') + (S.picking ? 'Đóng thư viện' : 'Chọn từ thư viện') + '</button><label class="btn soft press tap">' + ic('plus') + 'Tải lên<input type="file" accept="image/*,video/*" multiple data-skillfile hidden></label></div>' +
        (S.picking ? pickGrid() : '') +
        '<div class="row-btns"><button type="button" class="btn primary" data-saveskill>' + ic('save') + 'Lưu skill</button><button type="button" class="btn ghost" data-skillclose>Huỷ</button></div></section>'
        : '<button type="button" class="btn outline wide" data-skillopen>' + ic('plus') + 'Lưu skill mới</button>');
    return head + prompts + refHtml + skills;
  }
  function pickGrid() {
    if (S.lib === null) loadLib();
    var all = libMedia();
    if (!all) return '<div class="empty"><span class="spin"></span></div>';
    if (!all.length) return '<p class="hint">Thư viện trống. Bấm Tải lên để thêm ảnh, video.</p>';
    var sel = S.skillForm.media.map(function (m) { return m.link; });
    return '<div class="previews pick">' + all.slice(0, 30).map(function (m) {
      return '<figure><button type="button" class="use" data-pickitem="' + esc(m.id) + '" aria-pressed="' + (sel.indexOf(m.url) >= 0) + '">' + (m.kind === 'video' ? '<video src="' + esc(safeUrl(m.url)) + '#t=0.5" muted playsinline preload="metadata"></video>' : '<img src="' + esc(safeUrl(m.url)) + '" alt="" loading="lazy">') + '</button></figure>';
    }).join('') + '</div>';
  }
  function saveBrand(next) {
    var b = Object.assign({}, S.ai.brand, next);
    return post('/api/brand', { brand: b }).then(function (j) { S.ai.brand = j.brand || b; return S.ai.brand; });
  }

  // ---------- Thương hiệu ----------
  var BF = [
    ['name', 'Tên doanh nghiệp', 'Ví dụ: Nhà Xinh Minh Thùy', 1], ['industry', 'Ngành, lĩnh vực', 'Ví dụ: Bất động sản, spa, cà phê', 1],
    ['products', 'Sản phẩm, dịch vụ chính', 'Kể sản phẩm, điểm nổi bật, giá nếu muốn AI nhắc', 3], ['customers', 'Khách hàng mục tiêu', 'Ai hay mua, ở đâu, cần gì', 2],
    ['voice', 'Giọng văn', 'Thân thiện, xưng em gọi anh chị, ít emoji…', 2], ['offers', 'Giá, ưu đãi, chính sách', 'Chỉ ghi điều đang áp dụng thật', 2],
    ['visual', 'Nhận diện: logo, màu, phong cách ảnh', 'Tự điền khi AI quét logo từ website. Ví dụ: màu chủ đạo #0B5FFF, ảnh sáng, tối giản', 2],
    ['dos', 'Nên nói', 'Điều luôn nhắc trong bài', 2], ['donts', 'Không được nói', 'Điều cấm nói, cấm hứa', 2], ['faq', 'Câu hỏi khách hay hỏi', 'Câu hỏi và câu trả lời', 3], ['hashtags', 'Hashtag, từ khoá', '#tenthuonghieu #sanpham', 1]
  ];
  function brandDraft(b) {
    var links = String(b.links || ''), web = (links.match(/Website:\s*(\S+)/i) || [])[1] || '', fan = (links.match(/Fanpage:\s*(\S+)/i) || [])[1] || '';
    if (!web && !fan) { var u = links.match(/https?:\/\/\S+/g) || []; u.forEach(function (x) { if (/facebook\.com|fb\.com/i.test(x)) fan = fan || x; else web = web || x; }); }
    var d = { web: web, fan: fan };
    BF.forEach(function (f) { d[f[0]] = b[f[0]] || ''; });
    return d;
  }
  function vBrand() {
    if (S.ai === null) loadAi();
    if (!S.bd) return bar('Thương hiệu') + '<div class="empty"><span class="spin"></span></div>';
    var d = S.bd, filled = BF.filter(function (f) { return String(d[f[0]] || '').trim(); }).length;
    return bar('Thương hiệu') + bizBar() +
      '<section class="card learn">' + '<div class="aiw-head">' + fi('spark') + '<div><b>AI học thương hiệu</b><small>Dán website, Fanpage. AI đọc rồi điền sẵn, bạn chỉ cần kiểm tra.</small></div></div>' +
      '<input class="field" data-bf="web" inputmode="url" placeholder="Website: tenmien.vn" value="' + esc(d.web) + '">' +
      '<input class="field" data-bf="fan" inputmode="url" placeholder="Fanpage: facebook.com/tenpage" value="' + esc(d.fan) + '">' +
      '<button type="button" class="btn primary" data-learn' + (S.learning ? ' disabled' : '') + '>' + (S.learning ? '<span class="spin"></span>AI đang đọc…' : '✨ AI học thương hiệu') + '</button>' +
      '<p class="hint">AI lấy luôn logo, màu, ảnh, video trên website vào Thư viện và Mẫu tham khảo. Fanpage: kết nối Facebook ở <a href="#kenh">Kênh</a> để AI đọc được bài trên trang.</p>' + scanHtml() + '</section>' +
      '<div class="card prog-card"><div class="chart-head"><b>Hồ sơ thương hiệu</b><span>' + filled + '/' + BF.length + ' mục</span></div><div class="prog"><i style="width:' + Math.round(filled / BF.length * 100) + '%"></i></div></div>' +
      '<section class="card form">' + BF.map(function (f) {
        return '<label><span>' + f[1] + '</span>' + (f[3] > 1 ? '<textarea class="field" rows="' + f[3] + '" data-bf="' + f[0] + '" placeholder="' + esc(f[2]) + '">' + esc(d[f[0]]) + '</textarea>' : '<input class="field" data-bf="' + f[0] + '" placeholder="' + esc(f[2]) + '" value="' + esc(d[f[0]]) + '">') + '</label>';
      }).join('') + '</section>' +
      '<div class="savebar"><button type="button" class="btn primary wide big" data-savebrand>' + ic('save') + 'Lưu thương hiệu</button></div>' + vbeeCard() + trainCard() +
      '<a class="banner press" href="#ai">' + fi('gem') + '<div><b>Mẫu tham khảo, skill cho AI</b><small>Video, ảnh bạn thích có mã V1, A1, S1 để gõ với AI</small></div>' + ic('right') + '</a>';
  }
  // Kết quả quét hình ảnh website: logo + màu đo từ logo + ảnh/video đã lưu.
  function scanHtml() {
    var h = S.scan;
    if (!h || !(h.logo || (h.anh || []).length || (h.video || []).length || (h.nhung || []).length)) return '';
    var codes = (h.refs || []).filter(function (r) { return /Website|website/.test(r.ghi_chu || ''); }).map(function (r) { return r.ma; }).filter(Boolean);
    return '<div class="scan"><div class="scan-top">' + (h.logo ? '<span class="scan-logo"><img src="' + esc(safeUrl(h.logo)) + '" alt="Logo"></span>' : '') +
      '<div><b>Đã lấy từ website</b><small>' + (h.logo ? 'Logo · ' : '') + (h.anh || []).length + ' ảnh' + ((h.video || []).length + (h.nhung || []).length ? ' · ' + ((h.video || []).length + (h.nhung || []).length) + ' video' : '') + (codes.length ? ' · mã ' + codes.slice(0, 6).join(', ') : '') + '</small>' +
      ((h.mau || []).length ? '<span class="swatches">' + h.mau.map(function (c) { return '<i style="background:' + esc(c) + '" title="' + esc(c) + '"></i>'; }).join('') + '<em>' + esc(h.mau.join(' · ')) + '</em></span>' : '') + '</div></div>' +
      ((h.anh || []).length || (h.video || []).length ? '<div class="thumbs">' + (h.video || []).map(function (u) { return '<span class="th"><video src="' + esc(safeUrl(u)) + '#t=0.5" muted playsinline preload="metadata"></video></span>'; }).join('') + (h.anh || []).slice(0, 8).map(function (u) { return '<span class="th"><img src="' + esc(safeUrl(u)) + '" alt="" loading="lazy"></span>'; }).join('') + '</div>' : '') +
      '<a class="mini-link" href="#ai">Xem Mẫu tham khảo →</a></div>';
  }
  // Màu chủ đạo của logo (ảnh đã lưu ở /api/media cùng tên miền nên canvas đọc được): gom màu, bỏ nền trắng/trong suốt, lấy 3 màu nhiều nhất.
  function logoColors(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () {
        try {
          var n = 48, c = document.createElement('canvas'); c.width = n; c.height = n;
          var x = c.getContext('2d'); x.drawImage(im, 0, 0, n, n);
          var d = x.getImageData(0, 0, n, n).data, b = {};
          for (var i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 128) continue;
            var r = d[i], g = d[i + 1], bl = d[i + 2];
            if (Math.min(r, g, bl) > 232) continue;
            var k = (r >> 5) + ',' + (g >> 5) + ',' + (bl >> 5), o = b[k] || (b[k] = { n: 0, r: 0, g: 0, b: 0 });
            o.n++; o.r += r; o.g += g; o.b += bl;
          }
          var hex = function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); };
          // Bỏ màu gần giống màu đã chọn (viền răng cưa pha 2 màu) để còn đúng màu thật của logo.
          var pickC = [];
          Object.keys(b).map(function (k) { return b[k]; }).filter(function (o) { return o.n > 8; }).sort(function (p, q) { return q.n - p.n; }).forEach(function (o) {
            var c = [o.r / o.n, o.g / o.n, o.b / o.n];
            if (pickC.length < 3 && pickC.every(function (q) { return Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) + Math.abs(q[2] - c[2]) > 90; }) && o.n > 0.04 * 2304) pickC.push(c);
          });
          res(pickC.map(function (c) { return ('#' + hex(c[0]) + hex(c[1]) + hex(c[2])).toUpperCase(); }));
        } catch (e) { res([]); }
      };
      im.onerror = function () { res([]); };
      im.src = src;
    });
  }
  // Giọng đọc Vbee của khách (/api/social/vbee): App ID + Token tạo ở studio.vbee.vn/apps. Token lưu mã hoá trên máy chủ, không trả về trình duyệt.
  var VBEE_LOGO = 'https://www.google.com/s2/favicons?domain=vbee.vn&sz=128';
  function loadVbee() { S.vb = 'loading'; req('/api/social/vbee?uid=' + encodeURIComponent(uid)).then(function (j) { S.vb = j; }).catch(function () { S.vb = { da_noi: false }; }).then(function () { if (route() === 'thuong-hieu') render(); }); }
  function vbeeCard() {
    if (S.vb === undefined || S.vb === null) loadVbee();
    var V = S.vb && S.vb !== 'loading' ? S.vb : null, f = S.vbf || (S.vbf = { app_id: '', token: '' }), on = V && V.da_noi;
    var voices = Array.isArray(S.vbv) ? S.vbv : null;
    return '<section class="card vbee"><div class="vb-head"><span class="vb-logo"><img src="' + VBEE_LOGO + '" alt="Vbee" width="34" height="34" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode(\'Vbee\'))"></span><div><b>Giọng đọc Vbee</b><small>Giọng Việt tự nhiên cho video, AI đọc kịch bản bằng giọng của bạn</small></div>' +
      (V ? '<span class="pill ' + (on ? 'ok' : '') + '">' + (on ? '● Đã kết nối' : 'Chưa kết nối') + '</span>' : '<span class="spin dark"></span>') + '</div>' +
      '<details class="vb-box"' + (on && !S.vbOpen ? '' : ' open') + '><summary>🔑 Dùng tài khoản Vbee của anh/chị' + (on ? ' <em>· đã kết nối</em>' : '') + '</summary>' +
      '<ol><li>Đăng nhập <a href="https://studio.vbee.vn/apps" target="_blank" rel="noopener">studio.vbee.vn/apps</a> → <b>Tích hợp API</b> → <b>Tạo ứng dụng</b>, chọn hạn <b>Vĩnh viễn</b>.</li><li>Chép <b>App ID</b> và <b>Token</b> của ứng dụng, dán vào đây rồi bấm <b>Kết nối</b>.</li></ol>' +
      '<label><span>App ID</span><input class="field" data-vbf="app_id" autocomplete="off" spellcheck="false" placeholder="' + (on ? esc(V.app_id) : 'a5e827b0-…') + '" value="' + esc(f.app_id) + '"></label>' +
      '<label><span>Token</span><input class="field" type="password" data-vbf="token" autocomplete="off" spellcheck="false" placeholder="' + (on ? 'Đã lưu, dán Token mới nếu đổi' : 'Dán Token') + '" value="' + esc(f.token) + '"></label>' +
      '<p class="err">' + esc(S.vbErr || '') + '</p>' +
      '<div class="row-btns"><button type="button" class="btn primary fixw" data-vbsave' + (S.vbBusy ? ' disabled' : '') + '>' + (S.vbBusy ? '<span class="spin"></span>Đang kiểm tra' : on ? 'Kết nối lại' : 'Kết nối') + '</button>' + (on ? '<button type="button" class="btn ghost fixw" data-vbcut>Ngắt kết nối</button>' : '') + '</div>' +
      '<p class="hint">Token được mã hoá trên máy chủ Social AI, chỉ dùng để tạo giọng cho bạn, không hiện lại trên màn hình. Tiền giọng Vbee trừ vào tài khoản Vbee của anh/chị.</p></details>' +
      (on ? '<div class="vb-voice"><span>Giọng mặc định cho video</span>' + (voices ? '<select class="field" data-vbpick><option value="">Chọn giọng…</option>' + voices.map(function (g) { return '<option value="' + esc(g.code) + '"' + (g.code === V.giong ? ' selected' : '') + '>' + (g.rieng ? '⭐ ' : '') + esc(g.name) + (g.gender === 'male' ? ' · nam' : ' · nữ') + '</option>'; }).join('') + '</select><small class="hint">Giọng có ⭐ là giọng riêng/giọng nhân bản của anh/chị.</small>'
        : '<button type="button" class="btn soft" data-vbvoices>' + (S.vbv === 'loading' ? '<span class="spin dark"></span>Đang tải giọng' : (V.giong ? 'Đang dùng: ' + esc(V.giong) + ' · Đổi giọng' : 'Chọn giọng')) + '</button>') + '</div>' : '') + '</section>';
  }
  // Huấn luyện chatbot = bộ nhớ AI (KV mem:<uid>, /api/bo-nho): chatbot, AI viết bài và AI của khách qua MCP đều đọc mỗi lượt.
  // Khách sửa/từ chối bài, câu trả lời → AI tự ghi thêm (jobs.js) nên càng dùng càng thông minh.
  var TRAIN = [['thong_tin', 'Kiến thức, câu trả lời'], ['quy_tac', 'Quy tắc bắt buộc'], ['tu_ngu', 'Cách xưng hô, từ ngữ']];
  function loadMem() { S.mem = 'loading'; req('/api/bo-nho?uid=' + encodeURIComponent(uid)).then(function (j) { S.mem = j.items || []; }).catch(function () { S.mem = []; }).then(function () { if (route() === 'thuong-hieu') render(); }); }
  function trainCard() {
    if (S.mem === undefined || S.mem === null) loadMem();
    var t = S.train || (S.train = { loai: 'thong_tin', noi_dung: '' }), list = Array.isArray(S.mem) ? S.mem : null;
    return '<section class="card panel train"><div class="aiw-head">' + fi('bubble') + '<div><b>Huấn luyện chatbot</b><small>Dạy chatbot trả lời khách đúng ý bạn. Ví dụ: "Khách hỏi giá thì báo 5,6 tỷ, có hỗ trợ vay, xin số để gửi sổ" hoặc "Luôn xưng em, gọi anh chị".</small></div></div>' +
      '<div class="chips">' + TRAIN.map(function (k) { return '<button type="button" class="chip" data-trtype="' + k[0] + '" aria-pressed="' + (t.loai === k[0]) + '">' + k[1] + '</button>'; }).join('') + '</div>' +
      '<textarea class="field" rows="3" maxlength="400" data-tr placeholder="Câu hỏi khách hay hỏi và câu trả lời mẫu, hoặc quy tắc…">' + esc(t.noi_dung) + '</textarea>' +
      '<button type="button" class="btn primary" data-trsave>' + ic('plus') + 'Dạy chatbot</button>' +
      (list === null ? '<div class="empty"><span class="spin"></span></div>' : list.length ? '<div class="mem">' + list.slice(0, 40).map(function (m) {
        return '<div class="mem-row"><span class="pill">' + esc((TRAIN.filter(function (k) { return k[0] === m.loai; })[0] || [0, m.loai === 'gop_y' ? 'Góp ý khi duyệt' : m.loai === 'phong_cach' ? 'Phong cách' : 'Cách làm'])[1]) + '</span><p>' + esc(m.noi_dung) + '</p><button type="button" class="mini" data-trrm="' + esc(m.id) + '" aria-label="Xoá">' + ic('trash') + '</button></div>';
      }).join('') + '</div>' : '<p class="hint">Chưa có bài học nào. Mỗi lần bạn sửa hoặc từ chối câu trả lời, AI cũng tự ghi nhớ.</p>') + '</section>';
  }

  function brandPayload() {
    var d = S.bd, out = {};
    BF.forEach(function (f) { out[f[0]] = String(d[f[0]] || '').trim(); });
    var others = String(S.ai.brand.links || '').split('\n').filter(function (l) { return l.trim() && !/^(Website|Fanpage):/i.test(l.trim()) && l.trim() !== d.web && l.trim() !== d.fan; });
    out.links = others.concat(d.web ? ['Website: ' + d.web.trim()] : [], d.fan ? ['Fanpage: ' + d.fan.trim()] : []).join('\n');
    return out;
  }

  // ---------- Thanh toán ----------
  // Mã gói gửi máy chủ: social_<gói>[_nam][+th<n>] (Starter mua thêm thương hiệu, 100.000đ/tháng/thương hiệu, billing.js priceOf).
  function quote() {
    var g = D.goi, p = g.ds.filter(function (x) { return x.id === S.plan; })[0] || g.ds[0], year = S.cycle === 'nam';
    var th = p.id === 'social_starter' ? (S.addon || 0) : 0, per = g.them_thuong_hieu || 100000;
    var id = p.id + (year ? '_nam' : '') + (th ? '+th' + th : ''), pay = (year ? p.nam : p.thang) + th * per * (year ? 12 : 1);
    var gift = !year && g.uu_dai && g.uu_dai.goi.indexOf(p.id) >= 0;
    return { id: id, pay: pay, gift: gift, name: p.ten, th: th };
  }
  function trialCard(T) {
    if (!T) return '';
    var st = T.dang_dung ? '<span class="pill ok">Đang dùng · còn ' + leftText(T.het_han) + '</span>' : T.het ? '<span class="pill wait">Đã hết hạn</span>' : '<span class="pill">Tự bật khi xong bước Thương hiệu</span>';
    return '<section class="card trialc">' + fi('gift') + '<div><b>Dùng thử 0đ · ' + T.ngay + ' ngày</b><small>' + T.so_kenh + ' kênh + ' + T.so_kenh + ' Fanpage, đủ tính năng: AI viết bài, chatbot, MCP, quảng cáo. Mỗi tài khoản 1 lần.</small></div>' + st + '</section>';
  }
  function vPay() {
    var g = D.goi, a = g.tai_khoan, q = quote(), year = S.cycle === 'nam', T = trial();
    var cards = g.ds.map(function (p) {
      var id = p.id + (year ? '_nam' : ''), sel = S.plan === p.id;
      var using = a && a.con_han && String(a.plan || '').split('+')[0] === id;
      return '<article class="card plan' + (p.id === 'social_business' ? ' biz' : '') + '" data-sel="' + sel + '" data-card="' + p.id + '">' + (p.nhan ? '<span class="tag">' + p.nhan + '</span>' : '') +
        '<b>' + p.ten + '</b><div class="price">' + vnd(year ? p.nam : p.thang) + '<small>' + (year ? '/năm' : '/tháng') + '</small></div><ul>' + p.loi_ich.map(function (t) { return '<li><span>' + esc(t) + (/MCP/.test(t) ? '<em>Mới</em>' : '') + '</span></li>'; }).join('') + '</ul>' +
        '<button type="button" class="btn ' + (sel ? 'primary' : 'outline') + '" data-plan="' + p.id + '" aria-pressed="' + sel + '">' + (using ? '✓ Đang sử dụng' : sel ? '✓ Đã chọn' : 'Chọn gói') + '</button></article>';
    }).join('');
    var method = function (id, icon, label, ready) { return '<button type="button" class="method" data-method="' + id + '" aria-pressed="' + (S.method === id) + '"' + (ready ? '' : ' disabled') + '>' + fi(icon) + '<span>' + label + '</span>' + (ready ? '' : '<em>Sắp có</em>') + '</button>'; };
    return bar('Thanh toán', '<a class="iconbtn press" href="chinh-sach.html" aria-label="Hỗ trợ">' + ic('headset') + '</a>') +
      (T && T.het ? '<section class="up-hero over">' + fi('crown') + '<div><h2>Đã hết ' + T.ngay + ' ngày dùng thử</h2><p>Chọn gói để chatbot, lịch đăng và AI chạy tiếp. Kênh, thương hiệu, bài viết vẫn giữ nguyên.</p></div>' + ROCKET + '</section>'
        : '<section class="up-hero">' + fi('crown') + '<div><h2>Nâng cấp gói dịch vụ</h2><p>Mở khóa nhiều tính năng hơn, phát triển kinh doanh mạnh mẽ hơn!</p></div>' + ROCKET + '</section>') +
      trialCard(T) +
      '<div class="plans-head"><h2 class="sect">' + fi('diamond') + 'Gói dịch vụ</h2><div class="cycle" role="group" aria-label="Chu kỳ"><button type="button" data-cycle="thang" aria-pressed="' + !year + '">Hàng tháng</button><button type="button" data-cycle="nam" aria-pressed="' + year + '">Hàng năm</button><em>Tiết kiệm 20%</em></div></div>' +
      '<div class="plans">' + cards + '</div>' +
      '<h2 class="sect">' + ic('card') + 'Phương thức thanh toán</h2><div class="methods">' + method('card', 'card', 'Thẻ tín dụng / Ghi nợ', false) + method('momo', 'wallet', 'Ví MoMo', false) + method('bank', 'bank', 'Chuyển khoản ngân hàng', true) + method('qr', 'qr', 'Quét mã VietQR', true) + '</div>' +
      (S.plan === 'social_starter' ? '<section class="card addon"><div><b>Mua thêm thương hiệu</b><small>+' + vnd(g.them_thuong_hieu || 100000) + '/tháng mỗi thương hiệu, tối đa 4</small></div><div class="stepper"><button type="button" data-addon="-1" aria-label="Bớt"' + ((S.addon || 0) <= 0 ? ' disabled' : '') + '>−</button><b>' + (S.addon || 0) + '</b><button type="button" data-addon="1" aria-label="Thêm"' + ((S.addon || 0) >= 4 ? ' disabled' : '') + '>+</button></div></section>' : '') +
      (g.uu_dai ? '<h2 class="sect">' + fi('gift').replace('class="fi"', 'class="fi" style="width:26px;height:26px"') + 'Ưu đãi hiện có</h2><div class="offer">' + fi('tag') + '<div><b>Thanh toán 1 tháng, tặng thêm 1 tháng</b><small>Áp dụng cho đơn đầu tiên trả theo tháng (mọi gói). Từ tháng thứ 3 tính đúng giá gói.</small></div><span class="tick">' + ic('check') + '</span></div>' : '') +
      '<section class="total' + (T && T.het ? ' hot' : '') + '"><div class="total-row"><div class="total-l">' + fi('doc') + '<strong>Tổng thanh toán</strong></div><div class="total-r">' + (q.gift ? '<span class="gift">+1 tháng tặng</span>' : '') + '<b>' + vnd(q.pay) + '</b></div></div>' +
      '<div class="total-row bot"><div class="safe">' + fi('shield') + '<span>Thanh toán an toàn và bảo mật</span></div>' +
      '<button type="button" class="btn primary" data-pay>' + ic('card') + 'Thanh toán ngay →</button></div></section><div data-order></div>' +
      '<a class="help press" href="chinh-sach.html">' + ic('help') + 'Cần hỗ trợ? Liên hệ ngay ›</a>';
  }
  var pollT;
  function payNow(btn) {
    var box = app.querySelector('[data-order]'), q = quote(), label = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Đang tạo mã…';
    post('/api/billing/order', { item: q.id }).then(function (j) {
      var d = j.don;
      var row = function (l, v, copy) { return '<div class="qr-row"><span>' + l + '</span><b>' + esc(v) + '</b>' + (copy ? '<button type="button" data-copy="' + esc(copy) + '">Chép</button>' : '') + '</div>'; };
      box.innerHTML = '<div class="card qr">' + (d.qr ? '<img src="' + esc(safeUrl(d.qr)) + '" alt="Mã VietQR chuyển khoản">' : '') + row('Ngân hàng', d.ngan_hang) + row('Số tài khoản', d.so_tk, d.so_tk) + (d.chu_tk ? row('Chủ tài khoản', d.chu_tk) : '') + row('Số tiền', vnd(d.amount), String(d.amount)) + row('Nội dung', d.code, d.code) + '<p data-pay-state style="text-align:center;font-size:13.5px">Đang chờ tiền về…</p></div>';
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      btn.disabled = false; btn.innerHTML = label;
      var tries = 0;
      clearTimeout(pollT);
      (function poll() {
        pollT = setTimeout(function () {
          if (!document.body.contains(box)) return;
          req('/api/billing/order?id=' + encodeURIComponent(d.id)).then(function (r) {
            if (r.don.status === 'paid') { box.querySelector('[data-pay-state]').innerHTML = '<b style="color:var(--green)">Đã nhận tiền. Gói đã được kích hoạt.</b>'; load(); } else if (++tries < 200) poll();
          }).catch(function () { if (++tries < 200) poll(); });
        }, tries < 75 ? 4000 : 15000);
      })();
    }).catch(function (e) { btn.disabled = false; btn.innerHTML = label; toast(e.message); });
  }

  // ---------- 3 bước bắt buộc khi vào app: thương hiệu → kênh → thanh toán (bỏ qua được bằng X) ----------
  // Bấm X ở bước nào cũng thoát vào app (29/11 chiều); phiên sau nhắc lại, Trang chủ có thẻ "Hoàn tất thiết lập".
  function skipPay() { return lsGet('sessionStorage', 'social.skipPay') === '1'; }
  function startLeft() { var b = D && D.bat_dau; return b ? [!b.thuong_hieu && ['#thuong-hieu', 'Nhập tên thương hiệu', 'AI viết bài, chatbot trả lời đúng sản phẩm của bạn'], !b.kenh && ['#kenh', 'Kết nối kênh', 'Facebook Fanpage, Instagram, YouTube, TikTok…'], !b.da_tra && ['#thanh-toan', 'Chọn gói', 'Dùng tiếp sau khi hết dùng thử']].filter(Boolean) : []; }
  function needStart() { return !skipPay() && startLeft().length > 0; }
  function startStep() { var b = D.bat_dau; return !b.thuong_hieu ? 1 : !b.kenh ? 2 : 3; }
  function vStart() {
    var st = startStep(), names = ['Thương hiệu', 'Kết nối kênh', 'Thanh toán'];
    var head = '<header class="start-head">' + LOGO + '<div class="grow"><h1>' + (st === 3 && trial() && trial().het ? 'Hết thời gian dùng thử' : 'Thiết lập Social AI') + '</h1><p>Bước ' + st + '/3 · ' + names[st - 1] + '</p></div>' +
      '<button type="button" class="iconbtn press" data-skippay aria-label="Để sau, vào app">' + ic('x') + '</button></header>' +
      '<ol class="stepper3">' + names.map(function (n, i) { return '<li class="' + (i + 1 < st ? 'done' : i + 1 === st ? 'on' : '') + '"><span>' + (i + 1 < st ? '✓' : i + 1) + '</span>' + n + '</li>'; }).join('') + '</ol>';
    if (st === 1) {
      if (S.ai === null) loadAi();
      if (!S.bd) return head + '<div class="card skel" style="height:320px"></div>';
      var d = S.bd, f = function (k, label, ph, rows) { return '<label><span>' + label + '</span>' + (rows ? '<textarea class="field" rows="' + rows + '" data-bf="' + k + '" placeholder="' + esc(ph) + '">' + esc(d[k]) + '</textarea>' : '<input class="field" data-bf="' + k + '" placeholder="' + esc(ph) + '" value="' + esc(d[k]) + '">') + '</label>'; };
      return head + '<section class="card form"><div class="aiw-head">' + fi('doc') + '<div><b>Tự nhập thông tin</b><small>Chỉ cần tên doanh nghiệp, các ô khác điền sau cũng được.</small></div></div>' + f('name', 'Tên doanh nghiệp *', 'Ví dụ: Nhà Xinh Minh Thùy') + f('industry', 'Ngành, lĩnh vực', 'Bất động sản, spa, cà phê…') + f('products', 'Sản phẩm, dịch vụ chính', 'Sản phẩm, điểm nổi bật, giá nếu muốn AI nhắc', 3) + f('customers', 'Khách hàng mục tiêu', 'Ai hay mua, cần gì', 2) + '</section>' +
        '<section class="card learn"><div class="aiw-head">' + fi('spark') + '<div><b>Hoặc để AI học giúp</b><small>Có website hoặc Fanpage thì dán vào, AI điền sẵn các ô ở trên. Không có thì bỏ qua.</small></div></div>' +
        '<input class="field" data-bf="web" inputmode="url" placeholder="Website: tenmien.vn" value="' + esc(d.web) + '"><input class="field" data-bf="fan" inputmode="url" placeholder="Fanpage: facebook.com/tenpage" value="' + esc(d.fan) + '">' +
        '<button type="button" class="btn soft fixw" data-learn' + (S.learning ? ' disabled' : '') + '>' + (S.learning ? '<span class="spin dark"></span>AI đang đọc' : '✨ AI học thương hiệu') + '</button></section>' +
        '<p class="err" data-err>' + esc(S.startErr || '') + '</p><button type="button" class="btn primary wide big" data-start1>Lưu và tiếp tục →</button>';
    }
    if (st === 2) {
      var list = CHANNELS.filter(function (c) { return c[2] === 'social'; }).map(function (c) {
        var k = D.kenh && D.kenh[c[0]];
        return '<div class="card ch"><span class="lg">' + logo(c[0]) + '</span><div><b>' + c[1] + '</b>' + (k ? '<small class="on">● Đã kết nối</small>' : '<small>' + (c[0] === 'upload_post' ? 'Qua Upload-Post' : 'Chưa kết nối') + '</small>') + '</div>' +
          '<button type="button" class="btn ' + (k ? 'soft' : 'outline') + ' fixw" data-connect="' + c[0] + '">' + (k ? '+ Thêm' : 'Kết nối') + '</button></div>';
      }).join('');
      var T2 = trial();
      return head + (T2 && T2.dang_dung ? '<section class="card trialc">' + fi('gift') + '<div><b>Đã bật dùng thử miễn phí ' + T2.ngay + ' ngày</b><small>Kết nối tối đa ' + T2.so_kenh + ' kênh + ' + T2.so_kenh + ' Fanpage, dùng mọi tính năng kể cả MCP. Không cần thẻ, không tự trừ tiền.</small></div></section>' : '') + '<section class="card sum">' + fi('link') + '<div><b>Kết nối ít nhất 1 kênh</b><small>Facebook Fanpage là kênh nên nối đầu tiên: đăng bài và chatbot trả lời khách.</small></div></section>' +
        '<div class="list">' + list + '</div><button type="button" class="btn primary wide big" data-recheck>' + ic('check') + 'Tôi đã kết nối, tiếp tục</button>';
    }
    return head + vPay().replace(/^<header class="bar">[\s\S]*?<\/header>/, '');
  }

  // ---------- Khoá tính năng theo gói ----------
  function feat() { return (D && D.goi && D.goi.tinh_nang) || { ai_viet: true, mcp: true, quang_cao: true }; }
  // Dùng thử 0đ (29/11): còn bao lâu, đã hết chưa.
  function trial() { return (D && D.goi && D.goi.dung_thu) || null; }
  function leftText(ms) { var h = Math.max(0, Math.floor((ms - Date.now()) / 3600000)); return h >= 24 ? Math.floor(h / 24) + ' ngày ' + (h % 24) + ' giờ' : h ? h + ' giờ' : 'dưới 1 giờ'; }
  function setupCard() {
    var left = startLeft();
    if (!left.length) return '';
    return '<section class="card setup"><div class="aiw-head">' + fi('spark') + '<div><b>Hoàn tất thiết lập · còn ' + left.length + ' bước</b><small>Làm lúc nào cũng được, xong là app chạy đủ tính năng.</small></div></div>' +
      left.map(function (x) { return '<a class="setup-row press" href="' + x[0] + '"><span class="dot"></span><div><b>' + x[1] + '</b><small>' + x[2] + '</small></div>' + ic('right') + '</a>'; }).join('') + '</section>';
  }
  function trialBanner() {
    var t = trial();
    if (!t || !t.dang_dung) return '';
    return '<a class="trialbar press" href="#thanh-toan">' + fi('gift') + '<div><b>Đang dùng thử miễn phí · còn ' + leftText(t.het_han) + '</b><small>' + t.so_kenh + ' kênh, đủ tính năng kể cả AI viết bài và MCP. Chọn gói trước khi hết hạn để không gián đoạn.</small></div><span class="btn primary fixw">Chọn gói</span></a>';
  }
  function lockCard(title, text) {
    return '<section class="card lock">' + fi('crown') + '<div><b>' + title + '</b><small>' + text + '</small></div><a class="btn primary fixw press" href="#thanh-toan">Nâng gói</a></section>';
  }

  // ---------- Nhiều thương hiệu (dùng /api/doanh-nghiep của Crewzy; gói Starter 1 + mua thêm, Pro 5, Business 10) ----------
  function loadBiz() { S.biz = 'loading'; fetch('/api/doanh-nghiep?uid=' + encodeURIComponent(uid), { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (j) { S.biz = j; }).catch(function () { S.biz = { items: [], dang_chon: 0, toi_da: 1, chinh: 'Thương hiệu chính' }; }).then(function () { if (route() === 'thuong-hieu') render(); }); }
  function bizBar() {
    if (S.biz === undefined || S.biz === null) loadBiz();
    var B = S.biz && S.biz !== 'loading' ? S.biz : null;
    if (!B) return '<div class="bizbar"><span class="chip skel" style="width:140px"></span></div>';
    var all = [{ n: 0, ten: B.chinh || 'Thương hiệu chính' }].concat(B.items || []);
    return '<section class="bizbar"><div class="chips">' + all.map(function (b) { return '<button type="button" class="chip" data-biz="' + b.n + '" aria-pressed="' + (Number(B.dang_chon || 0) === b.n) + '">' + esc(b.ten) + '</button>'; }).join('') +
      '<button type="button" class="chip add" data-biznew aria-label="Thêm thương hiệu">' + ic('plus') + 'Thêm</button></div>' +
      '<small class="hint">' + (B.admin ? all.length + ' thương hiệu · Admin tạo không giới hạn.' : all.length + '/' + (B.toi_da || 1) + ' thương hiệu theo gói.') + ' Mỗi thương hiệu có hồ sơ, kênh, thư viện riêng.</small>' +
      (S.bizNew !== undefined && S.bizNew !== null ? '<div class="newbiz"><input class="field" data-biznewname maxlength="80" placeholder="Tên thương hiệu mới" value="' + esc(S.bizNew) + '"><button type="button" class="btn primary fixw" data-bizsave>Tạo</button></div>' : '') + '</section>';
  }
  function resetAll() { D = null; S.ai = null; S.bd = null; S.biz = null; S.mem = null; S.lib = null; lsSet('sessionStorage', CACHE, 'null'); render(); load(); }

  // Số đếm chạy lên khi mở Trang chủ (chỉ khi đổi tab).
  function countUp() {
    Array.prototype.forEach.call(app.querySelectorAll('[data-num]'), function (el) {
      var to = Number(el.getAttribute('data-num')) || 0, t0 = performance.now();
      if (!to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      (function step(t) { var k = Math.min(1, (t - t0) / 650); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); })(t0);
    });
  }

  var SKELETON = '<div class="skel" style="height:52px;border-radius:16px"></div><div class="skel" style="height:220px"></div><div class="skel" style="height:190px"></div><div class="grid2"><div class="skel" style="height:104px"></div><div class="skel" style="height:104px"></div></div>';
  var VIEWS = { '': vHome, lich: vLich, tao: vTao, 'hop-thu': vThu, kenh: vKenh, 'bao-cao': vBaoCao, 'thu-vien': vThuVien, 'tai-khoan': vTaiKhoan, 'thanh-toan': vPay, ai: vAI, 'thuong-hieu': vBrand, 'bat-dau': vStart, 'quang-cao': vAds };
  // Giữ ô đang gõ khi trang vẽ lại (tải xong danh sách, dữ liệu nền…): nhớ ô, vị trí con trỏ, rồi trả lại.
  var FIELD_ATTRS = ['data-drvq', 'data-bf', 'data-sf', 'data-rf', 'data-tr', 'data-biznewname', 'data-vbf', 'data-text', 'data-topic', 'data-gio'];
  // Hết văng chữ (29/11 tối): bàn phím tiếng Việt trên điện thoại đang ghép chữ (Telex/VNI) thì mọi lần thay innerHTML đều làm mất chữ,
  // kể cả khi trả lại focus. Nên vẽ lại do dữ liệu nền (tải xong danh sách, Vbee, bộ nhớ…) HOÃN tới khi khách rời ô; chỉ vẽ ngay khi khách bấm/đổi tab.
  var userAct = false, pendingDraw = false;
  function typingNow() {
    var ae = document.activeElement;
    return !!(ae && app.contains(ae) && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !/^(file|checkbox|radio|button|submit|range|color)$/i.test(ae.type))));
  }
  ['click', 'change', 'submit'].forEach(function (t) { app.addEventListener(t, function () { userAct = true; setTimeout(function () { userAct = false; }, 0); }, true); });
  app.addEventListener('focusout', function () { setTimeout(function () { if (pendingDraw && !typingNow()) render(); }, 120); });
  function render() {
    if (!userAct && typingNow() && route() === lastRoute) { pendingDraw = true; return; }
    pendingDraw = false;
    var ae = document.activeElement, keep = null;
    if (ae && app.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) {
      var an = FIELD_ATTRS.filter(function (n) { return ae.hasAttribute(n); })[0];
      if (an) keep = { sel: '[' + an + '="' + ae.getAttribute(an) + '"]', a: ae.selectionStart, b: ae.selectionEnd, v: ae.value };
    }
    draw();
    if (keep) {
      var el = app.querySelector(keep.sel);
      if (el) {
        if (el.value !== keep.v) el.value = keep.v;
        try { el.focus({ preventScroll: true }); if (keep.a !== null) el.setSelectionRange(keep.a, keep.b); } catch (x) { /* ô không hỗ trợ con trỏ */ }
      }
    }
  }
  function draw() {
    var r = route(), keepY = r === lastRoute ? window.scrollY : 0;
    var strip = app.querySelector('.plans'), keepX = strip && r === lastRoute ? strip.scrollLeft : null;
    drawTabs();
    if (locked) { app.innerHTML = empty('shield', 'Chế độ Social chưa mở', 'Tài khoản này chưa được mở chế độ Social.', '<a class="btn primary press" href="index.html">Về Crewzy</a>'); return; }
    if (!D) { app.innerHTML = loadErr ? empty('cloud', 'Chưa tải được dữ liệu', esc(loadErr), '<button type="button" class="btn primary" data-retry>Thử lại</button>') : SKELETON; return; }
    // Bắt buộc 3 bước đầu (thương hiệu, kênh, thanh toán bỏ qua được) trước khi dùng app.
    if (needStart() && r !== 'bat-dau' && !(r === 'thanh-toan' && startStep() === 3)) { location.replace('#bat-dau'); return; }
    if (r === 'bat-dau' && !needStart()) { location.replace('#'); return; }
    tabsEl.hidden = locked || !!NOTABS[r]; app.classList.toggle('notabs', tabsEl.hidden);
    app.innerHTML = (VIEWS[r] || vHome)();
    if (r !== lastRoute && r === '') countUp();
    // Chỉ chạy hiệu ứng hiện dần khi đổi tab, không chạy lại khi cập nhật cùng tab.
    if (r === lastRoute) Array.prototype.forEach.call(app.children, function (el) { el.style.animation = 'none'; });
    strip = app.querySelector('.plans');
    if (strip && strip.scrollWidth > strip.clientWidth) {
      var sel = strip.querySelector('[data-sel=true]');
      strip.scrollLeft = keepX !== null ? keepX : sel.offsetLeft - strip.offsetLeft - (strip.clientWidth - sel.offsetWidth) / 2;
    }
    window.scrollTo(0, keepY); lastRoute = r;
  }

  app.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('guide')) S.guideOpen = e.target.open; }, true);
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-seg],[data-go-lich],[data-go-thu],[data-kenh],[data-cach],[data-page],[data-rm],[data-send],[data-approve],[data-called],[data-connect],[data-use],[data-cycle],[data-plan],[data-card],[data-method],[data-pay],[data-copy],[data-retry],[data-logout],' +
      '[data-vbsave],[data-vbcut],[data-vbvoices],[data-skippay],[data-start1],[data-recheck],[data-addon],[data-biznew],[data-bizsave],[data-biz],[data-bot],[data-trtype],[data-trsave],[data-trrm],[data-cam],[data-aiwrite],[data-fix],[data-autocolor],[data-expand],[data-rmlib],[data-install-claude],[data-copylink],[data-rftype],[data-addref],[data-rmref],[data-skillopen],[data-skillclose],[data-pick],[data-pickitem],[data-sfrm],[data-saveskill],[data-rmskill],[data-learn],[data-savebrand],[data-adsre],[data-adoff],[data-acc],[data-accrm],[data-fp],[data-postnow],[data-igclose],[data-drvopen],[data-drvclose],[data-drvdir],[data-drvcrumb],[data-drvloai],[data-drvgo],[data-drvmore],[data-drvsel],[data-drvget],[data-tglink],[data-tgsw],[data-tgcut]');
    if (!el) return;
    var a = function (n) { return el.getAttribute(n); };
    if (extraClick(el, a)) return;
    if (el.hasAttribute('data-go-lich')) { S.lich = a('data-go-lich'); return; }
    if (el.hasAttribute('data-go-thu')) { S.thu = a('data-go-thu'); return; }
    if (el.hasAttribute('data-seg')) { S[a('data-seg')] = a('data-v'); render(); }
    else if (el.hasAttribute('data-kenh')) { S.draft.kenhTouched = true; S.draft.kenh[a('data-kenh')] = !S.draft.kenh[a('data-kenh')]; S.draft.err = ''; render(); }
    else if (el.hasAttribute('data-cach')) { S.draft.cach = a('data-cach'); render(); }
    else if (el.hasAttribute('data-page')) { S.draft.pages = S.draft.pages || {}; S.draft.pages[a('data-page')] = S.draft.pages[a('data-page')] === false; S.draft.err = ''; render(); }
    else if (el.hasAttribute('data-rm')) { S.draft.media.splice(Number(a('data-rm')), 1); render(); }
    else if (el.hasAttribute('data-send')) send(a('data-send'));
    else if (el.hasAttribute('data-approve')) {
      el.disabled = true;
      var job = D.bai.filter(function (j) { return j.id === a('data-approve'); })[0];
      if (job && !(job.kenh || []).length) { el.disabled = false; toast('Bài chưa ghi kênh đăng. Mở "Xem đầy đủ" để kiểm tra.'); return; }
      if (!window.confirm('Duyệt bài này và tự đăng vào khung giờ vàng kế tiếp?')) { el.disabled = false; return; }
      post('/api/social/approve', { id: a('data-approve') }).then(function (j) { toast('Đã duyệt, đăng lúc ' + j.gio + '.'); load(); }).catch(function (x) { el.disabled = false; toast(x.message); });
    } else if (el.hasAttribute('data-called')) {
      el.disabled = true;
      post('/api/leads', { action: 'cap_nhat', id: a('data-called'), trang_thai: 'da_goi' }).then(function () { toast('Đã đánh dấu đã gọi.'); load(); }).catch(function (x) { el.disabled = false; toast(x.message); });
    } else if (el.hasAttribute('data-connect')) {
      // Thêm tài khoản thứ 2 trở đi: lần bấm đầu nhắc đăng xuất tài khoản cũ trên web nền tảng (nếu không, nền tảng tự đăng nhập lại tài khoản cũ).
      var slugC = a('data-connect');
      S.moreAsk = S.moreAsk || {};
      if (el.hasAttribute('data-more') && /^(facebook|instagram|linkedin|pinterest)$/.test(slugC) && !S.moreAsk[slugC]) {
        S.moreAsk[slugC] = 1; S.guideOpen = true; render();
        var gd = app.querySelector('.guide'); if (gd) gd.scrollIntoView({ behavior: 'smooth', block: 'start' });
        toast('Đăng xuất tài khoản cũ trên web ' + (slugC === 'instagram' ? 'Facebook/Instagram' : slugC) + ' trước, rồi bấm lại "+ Tài khoản".');
        return;
      }
      el.disabled = true; el.innerHTML = '<span class="spin" style="width:16px;height:16px;border-width:2px"></span>Đang mở';
      req('/api/connect?toolkit=' + a('data-connect') + '&back=social&uid=' + encodeURIComponent(uid)).then(function (j) {
        // Instagram trên điện thoại: bấm link instagram.com là máy tự mở app Instagram → báo "Trang cá nhân không tồn tại". Dán link vào thanh địa chỉ trình duyệt thì không bị.
        if (slugC === 'instagram' && /iPhone|iPad|Android/i.test(navigator.userAgent)) { S.igLink = j.redirectUrl; if (route() !== 'kenh') location.hash = 'kenh'; render(); window.scrollTo(0, 0); return; }
        location.href = j.redirectUrl;
      }).catch(function (x) { toast(x.message); render(); if (x.data && x.data.nang_goi) location.hash = 'thanh-toan'; });
    } else if (el.hasAttribute('data-use')) {
      var m = S.lib.filter(function (x) { return x.id === a('data-use'); })[0];
      if (m && S.draft.media.length < 10) { S.draft.media.push({ link: m.url, video: m.kind === 'video' }); location.hash = 'tao'; toast('Đã thêm vào bài đăng.'); }
    } else if (el.hasAttribute('data-cycle')) { S.cycle = a('data-cycle'); render(); }
    else if (el.hasAttribute('data-plan')) { S.plan = a('data-plan'); render(); }
    else if (el.hasAttribute('data-card')) { if (S.plan !== a('data-card')) { S.plan = a('data-card'); render(); } }
    else if (el.hasAttribute('data-method')) { S.method = a('data-method'); render(); }
    else if (el.hasAttribute('data-pay')) payNow(el);
    else if (el.hasAttribute('data-copy')) copyText(a('data-copy'));
    else if (el.hasAttribute('data-retry')) { loadErr = ''; render(); load(); }
    else if (el.hasAttribute('data-logout')) {
      el.disabled = true; lsSet('sessionStorage', CACHE, 'null');
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(function () {}).then(function () { location.replace('dang-nhap.html?next=social.html'); });
    }
  });
  app.addEventListener('input', function (e) {
    var t = e.target;
    if (t.matches('[data-drvq]')) { if (S.drv) S.drv.q = t.value; return; }
    if (t.matches('[data-text]')) { S.draft.text = t.value; var c = app.querySelector('[data-count]'); if (c) c.textContent = t.value.length + '/5000'; }
    else if (t.matches('[data-gio]')) S.draft.gio = t.value;
    else if (t.matches('[data-topic]')) S.draft.topic = t.value;
    else if (t.matches('[data-bf]') && S.bd) S.bd[t.getAttribute('data-bf')] = t.value;
    else if (t.matches('[data-sf]') && S.skillForm) S.skillForm[t.getAttribute('data-sf')] = t.value;
    else if (t.matches('[data-rf]')) S.refForm[t.getAttribute('data-rf')] = t.value;
    else if (t.matches('[data-tr]') && S.train) S.train.noi_dung = t.value;
    else if (t.matches('[data-biznewname]')) S.bizNew = t.value;
    else if (t.matches('[data-vbf]')) { S.vbf = S.vbf || {}; S.vbf[t.getAttribute('data-vbf')] = t.value.trim(); }
  });
  app.addEventListener('change', function (e) {
    var t = e.target, f = t.files;
    if (t.matches('[data-adsacc]')) { S.adsAcc = t.value; render(); return; }
    if (t.matches('[data-vbpick]') && t.value) { post('/api/social/vbee', { action: 'giong', code: t.value }).then(function () { S.vb.giong = t.value; toast('Đã chọn giọng mặc định.'); }).catch(function (x) { toast(x.message); }); return; }
    if (t.matches('[data-file]')) uploadFiles(f);
    else if (t.matches('[data-libfile]')) uploadLib(f);
    else if (t.matches('[data-reffile]') && f && f[0]) {
      toast('Đang tải mẫu lên…');
      uploadBlob(f[0], f[0].name).then(function (j) {
        var loai = j.loai === 'video' ? 'video_mau' : j.loai === 'audio' ? 'nhac' : S.refForm.loai === 'logo' ? 'logo' : 'anh_mau';
        return addRef({ loai: loai, link: j.link, ghi_chu: S.refForm.ghi_chu || f[0].name });
      }).catch(function (x) { toast(x.message); });
    } else if (t.matches('[data-skillfile]') && f && S.skillForm) {
      Array.prototype.slice.call(f, 0, 8).forEach(function (file) {
        uploadBlob(file, file.name).then(function (j) { if (S.skillForm && S.skillForm.media.length < 8) S.skillForm.media.push({ link: j.link, loai: j.loai === 'video' ? 'video' : 'image' }); S.lib = null; render(); }).catch(function (x) { toast(x.message); });
      });
    }
    t.value && (t.value = '');
  });
  function addRef(r) {
    var refs = (S.ai.brand.refs || []).slice(), before = refs.length;
    refs.push(r);
    return saveBrand({ refs: refs }).then(function (b) {
      var ok = (b.refs || []).length > before;
      if (ok) { S.refForm = { loai: S.refForm.loai, link: '', ghi_chu: '' }; toast('Đã thêm mẫu ' + (b.refs[b.refs.length - 1].ma || '') + '.'); } else toast('Link mẫu phải là link https công khai.');
      render();
    });
  }
  // Các nút của trang Tạo bài (AI viết, chỉnh màu), Thư viện, Kết nối AI, Skill, Thương hiệu.
  function extraClick(el, a) {
    var h = function (n) { return el.hasAttribute(n); };
    if (h('data-cam')) { openSheet(); return true; }
    if (driveClick(el, h, a)) return true;
    if (tgClick(el, h, a)) return true;
    if (h('data-vbsave')) {
      var vf = S.vbf || {};
      if (!vf.app_id || !vf.token) { S.vbErr = 'Dán cả App ID và Token.'; render(); return true; }
      S.vbErr = ''; S.vbBusy = true; render();
      post('/api/social/vbee', { action: 'noi', app_id: vf.app_id, token: vf.token }).then(function (j) { S.vb = j; S.vbf = { app_id: '', token: '' }; S.vbv = null; toast('Đã kết nối Vbee' + (j.so_giong ? ': ' + j.so_giong + ' giọng' : '') + '.'); })
        .catch(function (x) { S.vbErr = x.message; }).then(function () { S.vbBusy = false; render(); });
      return true;
    }
    if (h('data-vbcut')) { post('/api/social/vbee', { action: 'ngat' }).then(function () { S.vb = { da_noi: false }; S.vbv = null; toast('Đã ngắt Vbee.'); render(); }).catch(function (x) { toast(x.message); }); return true; }
    if (h('data-vbvoices')) { S.vbv = 'loading'; render(); req('/api/social/vbee?giong=1&uid=' + encodeURIComponent(uid)).then(function (j) { S.vbv = j.giong || []; }).catch(function (x) { S.vbv = null; toast(x.message); }).then(render); return true; }
    if (h('data-skippay')) { lsSet('sessionStorage', 'social.skipPay', '1'); location.replace('#'); return true; }
    if (h('data-start1')) {
      var bd = S.bd || {};
      if (!String(bd.name || '').trim()) { S.startErr = 'Nhập tên doanh nghiệp (các ô khác điền sau cũng được).'; render(); var nf = app.querySelector('[data-bf=name]'); if (nf) nf.focus(); return true; }
      S.startErr = ''; el.disabled = true; el.innerHTML = '<span class="spin"></span>Đang lưu';
      saveBrand(brandPayload()).then(function () { D.bat_dau.thuong_hieu = true; toast('Đã lưu thương hiệu.'); render(); load(); }).catch(function (x) { S.startErr = x.message; render(); });
      return true;
    }
    if (h('data-recheck')) { el.disabled = true; el.innerHTML = '<span class="spin"></span>Đang kiểm tra'; loadedAt = 0; reloadNow(function () { if (D.bat_dau && !D.bat_dau.kenh) toast('Chưa thấy kênh nào. Bấm Kết nối ở Facebook Fanpage trước.'); }); return true; }
    if (h('data-addon')) { S.addon = Math.max(0, Math.min(4, (S.addon || 0) + Number(a('data-addon')))); render(); return true; }
    if (h('data-biznew')) { S.bizNew = S.bizNew === null || S.bizNew === undefined ? '' : null; render(); var inp = app.querySelector('[data-biznewname]'); if (inp) inp.focus(); return true; }
    if (h('data-bizsave')) {
      if (!String(S.bizNew || '').trim()) { toast('Nhập tên thương hiệu mới.'); return true; }
      el.disabled = true;
      post('/api/doanh-nghiep', { action: 'tao', ten: S.bizNew, app: 'social' }).then(function () { S.bizNew = null; toast('Đã tạo thương hiệu mới. Điền hồ sơ và kết nối kênh cho thương hiệu này.'); resetAll(); })
        .catch(function (x) { el.disabled = false; toast(x.message); if (x.data && x.data.nang_goi) location.hash = 'thanh-toan'; });
      return true;
    }
    if (h('data-biz')) {
      if (el.getAttribute('aria-pressed') === 'true') return true;
      post('/api/doanh-nghiep', { action: 'chon', n: Number(a('data-biz')) }).then(function () { toast('Đã chuyển thương hiệu.'); resetAll(); }).catch(function (x) { toast(x.message); });
      return true;
    }
    if (h('data-bot')) {
      var k = a('data-bot'), on = el.getAttribute('aria-checked') !== 'true', body = {};
      body[k] = on; el.disabled = true;
      post('/api/social/bot', body).then(function (j) { D.bot = j; toast(k === 'bot' ? (on ? 'Đã bật chatbot. Chatbot trực Fanpage cả khi bạn tắt app.' : 'Đã tắt chatbot.') : (on ? 'Đã bật email báo cáo lúc 22:00 mỗi ngày.' : 'Đã tắt email báo cáo.')); render(); })
        .catch(function (x) { el.disabled = false; toast(x.message); });
      return true;
    }
    if (h('data-trtype')) { S.train.loai = a('data-trtype'); render(); return true; }
    if (h('data-trsave')) {
      if (String(S.train.noi_dung || '').trim().length < 4) { toast('Viết nội dung cần dạy chatbot.'); return true; }
      el.disabled = true;
      post('/api/bo-nho', { action: 'them', loai: S.train.loai, noi_dung: S.train.noi_dung }).then(function (j) { S.mem = j.items || S.mem; S.train.noi_dung = ''; toast('Chatbot đã học thêm.'); render(); }).catch(function (x) { el.disabled = false; toast(x.message); });
      return true;
    }
    if (h('data-trrm')) {
      post('/api/bo-nho', { action: 'xoa', id: a('data-trrm') }).then(function (j) { S.mem = j.items || []; toast('Đã xoá.'); render(); }).catch(function (x) { toast(x.message); });
      return true;
    }
    if (h('data-aiwrite')) { aiWrite(); return true; }
    if (h('data-fix')) { fixMedia(Number(a('data-fix')), el); return true; }
    if (h('data-autocolor')) { S.autoColor = !S.autoColor; lsSet('localStorage', 'social.autoColor', S.autoColor ? '1' : '0'); render(); return true; }
    if (h('data-expand')) { var card = el.closest('.item'); if (card) { card.classList.toggle('open'); el.textContent = card.classList.contains('open') ? 'Thu gọn' : 'Xem đầy đủ'; } return true; }
    if (h('data-rmlib')) {
      if (!window.confirm('Xoá tệp này khỏi thư viện?')) return true;
      el.disabled = true;
      post('/api/kho', { action: 'xoa', id: a('data-rmlib') }).then(function () { toast('Đã xoá.'); loadLib(); }).catch(function (x) { el.disabled = false; toast(x.message); });
      return true;
    }
    if (h('data-install-claude')) {
      var l = aiLink();
      if (l) { location.href = claudeUrl(l); return true; }
      el.disabled = true; el.innerHTML = '<span class="spin"></span>Đang chuẩn bị';
      ensureLink().then(function (u) { location.href = claudeUrl(u); }).catch(function (x) { el.disabled = false; el.textContent = 'Cài đặt Claude'; toast(x.message); });
      return true;
    }
    if (h('data-copylink')) { var cl = aiLink(); if (cl) copyText(cl); else ensureLink().then(function (u) { toast('Link đã sẵn sàng, bấm lại để chép.'); lsSet('localStorage', LINK_KEY, u); }).catch(function (x) { toast(x.message); }); return true; }
    if (h('data-rftype')) { S.refForm.loai = a('data-rftype'); render(); return true; }
    if (h('data-addref')) {
      var link = String(S.refForm.link || '').trim();
      if (!/^https:\/\//i.test(link)) { toast('Dán link bắt đầu bằng https://'); return true; }
      el.disabled = true; addRef({ loai: S.refForm.loai, link: link, ghi_chu: S.refForm.ghi_chu }).catch(function (x) { el.disabled = false; toast(x.message); });
      return true;
    }
    if (h('data-rmref')) {
      if (!window.confirm('Xoá mẫu này?')) return true;
      saveBrand({ refs: (S.ai.brand.refs || []).filter(function (r) { return r.link !== a('data-rmref'); }) }).then(function () { toast('Đã xoá mẫu.'); render(); }).catch(function (x) { toast(x.message); });
      return true;
    }
    if (h('data-skillopen')) { S.skillForm = { ten: '', cach_lam: '', media: [] }; render(); return true; }
    if (h('data-skillclose')) { S.skillForm = null; S.picking = false; render(); return true; }
    if (h('data-pick')) { S.picking = !S.picking; render(); return true; }
    if (h('data-pickitem')) {
      var it = (S.lib || []).filter(function (x) { return x.id === a('data-pickitem'); })[0], sf = S.skillForm;
      if (it && sf) { var k = sf.media.map(function (m) { return m.link; }).indexOf(it.url); if (k >= 0) sf.media.splice(k, 1); else if (sf.media.length < 8) sf.media.push({ link: it.url, loai: it.kind }); render(); }
      return true;
    }
    if (h('data-sfrm')) { S.skillForm.media.splice(Number(a('data-sfrm')), 1); render(); return true; }
    if (h('data-saveskill')) {
      el.disabled = true;
      post('/api/social/skills', { action: 'luu', ten: S.skillForm.ten, cach_lam: S.skillForm.cach_lam, media: S.skillForm.media }).then(function (j) {
        S.ai.skill.push(j.skill); S.skillForm = null; S.picking = false; toast('Đã lưu skill ' + j.skill.ma + '. Gõ "làm theo skill ' + j.skill.ma + '" với AI của bạn.'); render();
      }).catch(function (x) { el.disabled = false; toast(x.message); });
      return true;
    }
    if (h('data-rmskill')) {
      if (!window.confirm('Xoá skill ' + a('data-rmskill') + '?')) return true;
      post('/api/social/skills', { action: 'xoa', ma: a('data-rmskill') }).then(function () { S.ai.skill = S.ai.skill.filter(function (k) { return k.ma !== a('data-rmskill'); }); toast('Đã xoá skill.'); render(); }).catch(function (x) { toast(x.message); });
      return true;
    }
    if (h('data-acc')) { var sl = a('data-acc'); S.accOpen = S.accOpen || {}; S.accOpen[sl] = !S.accOpen[sl]; if (S.accOpen[sl]) loadAcc(sl); render(); return true; }
    if (h('data-fp')) {
      var fps = a('data-fpslug'), fid = a('data-fp'), now = el.getAttribute('aria-pressed') === 'true';
      el.setAttribute('aria-pressed', String(!now));
      post('/api/social/accounts', { action: 'trang', page_id: fid, bat: !now }).then(function () {
        (S.acc[fps] || []).forEach(function (x) { (x.fanpage || []).forEach(function (p) { if (p.id === fid) p.bat = !now; }); });
        toast(now ? 'Đã tắt Fanpage này trong Social AI.' : 'Đã bật lại Fanpage.'); render(); load();
      }).catch(function (x) { el.setAttribute('aria-pressed', String(now)); toast(x.message); });
      return true;
    }
    if (h('data-accrm')) {
      var slg = a('data-accslug');
      if (!window.confirm('Gỡ "' + (a('data-acclabel') || 'tài khoản này') + '" khỏi Social AI?\n\nBài hẹn giờ và chatbot của tài khoản này sẽ dừng. Không xoá gì trên ' + a('data-accname') + '.')) return true;
      el.disabled = true; el.innerHTML = '<span class="spin dark"></span>';
      post('/api/social/accounts', { action: 'go', toolkit: slg, id: a('data-accrm') }).then(function () { toast('Đã gỡ tài khoản.'); loadAcc(slg); load(); })
        .catch(function (x) { el.disabled = false; el.textContent = 'Gỡ'; toast(x.message); });
      return true;
    }
    if (h('data-igclose')) { S.igLink = null; render(); return true; }
    if (h('data-postnow')) {
      el.disabled = true; el.innerHTML = '<span class="spin"></span>Đang đăng';
      post('/api/social/approve', { id: a('data-postnow'), ngay: true }).then(function (j) {
        var L = j.lich || [], ok = L.filter(function (x) { return x.da_dang; }).length, loi = L.filter(function (x) { return x.loi; })[0];
        toast(ok ? '✓ Đã đăng ' + ok + ' nơi' + (L.length > ok ? ', còn ' + (L.length - ok) + ' nơi cách nhau 2 phút' : '') + '.' : loi ? 'Chưa đăng được: ' + loi.loi : 'Đang đăng, xem lại sau ít phút.');
        load();
      }).catch(function (x) { el.disabled = false; el.textContent = 'Đăng ngay'; toast(x.message); });
      return true;
    }
    if (h('data-adsre')) { loadAds(true); render(); return true; }
    if (h('data-adoff')) {
      if (!window.confirm('Tắt (tạm dừng) mẫu quảng cáo này trên Facebook? Bạn bật lại được trong Trình quản lý quảng cáo.')) return true;
      el.disabled = true;
      post('/api/social/ads', { action: 'tat', ad_id: a('data-adoff') }).then(function () { toast('Đã tạm dừng mẫu quảng cáo.'); loadAds(true); }).catch(function (x) { el.disabled = false; toast(x.message); });
      return true;
    }
    if (h('data-learn')) {
      if (!S.bd.web && !S.bd.fan) { toast('Dán link website hoặc Fanpage trước.'); return true; }
      S.learning = true; render();
      var useScan = function (hinh) {
        if (!hinh) return Promise.resolve();
        S.scan = hinh; S.lib = null;
        if (hinh.refs && S.ai && S.ai !== 'loading') S.ai.brand.refs = hinh.refs; // máy chủ đã lưu mẫu L/T/V → giữ khi bấm Lưu (POST /api/brand ghi đè cả refs)
        if (!hinh.logo) return Promise.resolve();
        return logoColors(hinh.logo).then(function (cols) {
          S.scan.mau = cols;
          var lg = (hinh.refs || []).filter(function (r) { return r.loai === 'logo'; })[0];
          if (!String(S.bd.visual || '').trim()) S.bd.visual = 'Logo' + (lg && lg.ma ? ' (mẫu ' + lg.ma + ')' : '') + ' lấy từ website.' + (cols.length ? ' Màu chủ đạo theo logo: ' + cols.join(', ') + '.' : '') + ' Ảnh, video giữ đúng màu và phong cách này.';
        });
      };
      post('/api/social/learn', { web: S.bd.web, fanpage: S.bd.fan }).then(function (j) {
        Object.keys(j.brand || {}).forEach(function (k) { if (j.brand[k]) S.bd[k] = j.brand[k]; });
        toast(j.ghi_chu || 'AI đã điền sẵn, kiểm tra rồi bấm Lưu.');
        return useScan(j.hinh);
      }).catch(function (x) { toast(x.message); return useScan(x.data && x.data.hinh); }).then(function () { S.learning = false; render(); });
      return true;
    }
    if (h('data-savebrand')) {
      el.disabled = true; el.innerHTML = '<span class="spin"></span>Đang lưu';
      saveBrand(brandPayload()).then(function (b) { S.bd = brandDraft(b); toast('Đã lưu thương hiệu. AI sẽ viết theo hồ sơ này.'); render(); load(); })
        .catch(function (x) { toast(x.message); render(); });
      return true;
    }
    return false;
  }
  window.addEventListener('hashchange', function () { render(); if (Date.now() - loadedAt > 15000) load(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - loadedAt > 30000) load(); });
  render(); load();
})();
