// Chế độ Social: một trang, đổi tab bằng #hash (không tải lại trang). Vẽ ngay từ dữ liệu đã nhớ, rồi cập nhật từ /api/social.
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
  var S = { lich: 'sap', thu: 'khach', cycle: 'thang', plan: 'social_pro', method: 'bank', draft: { text: '', media: [], kenh: {}, cach: 'gio_vang', gio: '' }, lib: null, uploading: 0, busy: false };

  var P = {
    home: '<path d="M3 11 12 3.5 21 11v9.5h-6V15H9v5.500H3z"/>', cal: '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    chat: '<path d="M12 4c4.9 0 8.5 3.1 8.5 7.300s-3.6 7.300-8.5 7.300c-1 0-2-.15-2.9-.42L4.500 20l1.2-3.7C4.3 15 3.500 13.3 3.500 11.300 3.500 7.100 7.100 4 12 4z"/><path d="M8 11.300h.01M12 11.300h.01M16 11.300h.01"/>',
    share: '<circle cx="12" cy="6" r="2.600"/><circle cx="5.500" cy="18" r="2.600"/><circle cx="18.500" cy="18" r="2.600"/><path d="M10.8 8.300 6.700 15.700M13.2 8.300l4.1 7.400"/>',
    chart: '<path d="M5 20v-6M12 20V4M19 20V10"/>', bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>', right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>',
    cloud: '<path d="M7 18H6a4 4 0 0 1-.5-7.97A6.500 6.500 0 0 1 18.200 9.5 4.300 4.300 0 0 1 17.500 18H17"/><path d="M12 21v-9M8.500 15.500 12 12l3.500 3.500"/>',
    wand: '<path d="m4 20 11-11M13 7l4 4M18 3v3M16.500 4.500h3M7 5v2M6 6h2M19.500 14v2M18.500 15h2"/>', video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10.500 5-3v9l-5-3M8 9.500v5l4-2.5z"/>',
    users: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-3.5 2.700-6 6-6s6 2.5 6 6"/><path d="M16 5.200a3.300 3.300 0 0 1 0 6.1M17.500 14.5c2.1.8 3.500 2.900 3.500 5.5"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.500 2.700 2.700L16.500 9.500"/>', alert: '<path d="M12 4 21 20H3zM12 10v4M12 17h.01"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.5-1.5"/>',
    crown: '<path d="m4 8 4.500 4L12 5l3.500 7L20 8l-1.700 11H5.700z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', image: '<rect x="3.500" y="4" width="17" height="16" rx="3"/><circle cx="9" cy="9.500" r="1.6"/><path d="m5 18 5-5 3 3 3-3 4 4"/>',
    card: '<rect x="3" y="5.500" width="18" height="13" rx="2.500"/><path d="M3 10h18M7 15h3"/>', bank: '<path d="M3 9.500 12 4l9 5.500zM5 10v7M10 10v7M14 10v7M19 10v7M3 20h18"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500H14zM17.500 17.500H20V20h-2.500zM20 14h.01M14 20h.01"/>', wallet: '<path d="M4 7.500h15v12H4zM4 7.500 16 4v3.500M15 13.500h.01"/>',
    shield: '<path d="M12 3 20 6v6c0 5-3.400 7.9-8 9-4.600-1.1-8-4-8-9V6z"/><path d="m8.500 12 2.500 2.500 4.500-5"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.5a2.5 2.5 0 1 1 3.5 2.300c-.7.3-1 .9-1 1.7M12 17h.01"/>',
    gift: '<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.500 7 6.500 7.500 4.800 8.300 3 11 4 12 7.500c1-3.500 3.700-4.500 4.5-2.700C17 6.500 15 7.500 12 7.500z"/>'
  };
  function ic(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>'; }
  var LOGO = '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a678f4"/><stop offset="1" stop-color="#2a86f7"/></linearGradient></defs><path d="M7 9c0-4 4-6 7.500-4l27 15c3.500 2 3.500 6 0 8l-27 15C11 45 7 43 7 39z" fill="url(#lg)"/><path d="M18 17.500v13L29.500 24z" fill="#fff"/></svg>';
  var ROCKET = '<svg class="rocket" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="46" cy="88" rx="40" ry="9" fill="#fff" opacity=".8"/><g transform="rotate(42 54 46)"><path d="M54 8c13 10 17 28 12 48H42C37 36 41 18 54 8z" fill="#fff" stroke="#c9d4f5"/><path d="M54 8c5 4 9 9 11 15H43c2-6 6-11 11-15z" fill="#3b82f6"/><circle cx="54" cy="35" r="7.500" fill="#2563eb" stroke="#bcd2ff" stroke-width="3"/><path d="M42 44 30 62l13-4zM66 44l12 18-13-4z" fill="#6366f1"/><path d="M46 58h16l-3 12-5 12-5-12z" fill="#fb923c"/><path d="M50 58h8l-4 17z" fill="#fde047"/></g></svg>';

  var CHANNELS = [
    ['facebook', 'Facebook Fanpage', 'social'], ['instagram', 'Instagram', 'social'], ['youtube', 'YouTube', 'social'], ['tiktok', 'TikTok', 'soon'],
    ['linkedin', 'LinkedIn', 'social'], ['pinterest', 'Pinterest', 'social'], ['metaads', 'Meta Ads', 'ads'], ['googleads', 'Google Ads', 'ads'], ['tiktok_ads', 'TikTok Ads', 'ads']
  ];
  function logo(slug) { return '<img src="https://logos.composio.dev/api/' + (slug === 'tiktok_ads' ? 'tiktok' : slug) + '" alt="" loading="lazy">'; }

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
      var changed = JSON.stringify(d) !== JSON.stringify(D);
      D = d; loadErr = ''; loadedAt = Date.now(); lsSet('sessionStorage', CACHE, JSON.stringify(d));
      // Không vẽ đè khi khách đang soạn bài hoặc đang xem mã QR.
      if (changed && route() !== 'tao' && !document.querySelector('.qr')) render();
      drawTabs();
    }).catch(function (e) {
      if (e.data && e.data.khoa) { locked = true; D = null; lsSet('sessionStorage', CACHE, 'null'); render(); }
      else { loadErr = e.message; if (!D) render(); else toast('Chưa cập nhật được: ' + e.message); }
    }).then(function () { loading = false; });
  }

  // ---------- Khung ----------
  var TABS = [['', 'Trang chủ', 'home'], ['lich', 'Lịch đăng', 'cal'], ['hop-thu', 'Hộp thư', 'chat'], ['kenh', 'Kênh', 'share'], ['bao-cao', 'Báo cáo', 'chart']];
  function route() { return location.hash.replace(/^#\/?/, '').split('?')[0]; }
  function drawTabs() {
    var r = route(), n = D ? D.so.tin_can_xu_ly : 0;
    tabsEl.hidden = locked || r === 'thanh-toan' || r === 'tao';
    tabsEl.innerHTML = TABS.map(function (t) {
      return '<a class="press" href="#' + t[0] + '"' + (t[0] === r ? ' aria-current="page"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span>' + (t[0] === 'hop-thu' && n ? '<i class="badge">' + n + '</i>' : '') + '</a>';
    }).join('');
  }
  function bar(title, extra) { return '<header class="bar"><a class="iconbtn press" href="#" aria-label="Về trang chủ">' + ic('left') + '</a><h1>' + title + '</h1>' + (extra || '') + '</header>'; }
  function empty(title, text, action) { return '<div class="card empty"><b>' + title + '</b><p>' + text + '</p>' + (action || '') + '</div>'; }
  function channelCount() { return D && D.kenh ? CHANNELS.filter(function (c) { return D.kenh[c[0]]; }).length : 0; }

  // ---------- Trang chủ ----------
  function vHome() {
    var u = D.user, name = (u.ten || '').trim().split(/\s+/).pop() || 'bạn', n = channelCount();
    var avatar = u.anh ? '<img src="' + esc(safeUrl(u.anh)) + '" alt="" referrerpolicy="no-referrer">' : esc(name.charAt(0).toUpperCase());
    var alerts = D.so.cho_duyet + D.so.can_goi;
    var status = D.kenh === null ? ['warn', 'alert', 'Chưa kiểm tra được trạng thái kênh, chạm để xem']
      : n ? ['', 'check', n + ' loại kênh đang kết nối'] : ['warn', 'alert', 'Chưa kết nối kênh nào, chạm để kết nối'];
    function tile(href, color, icon, title, sub, badge) {
      return '<a class="card tile press" href="' + href + '"><span class="ic ' + color + '">' + ic(icon) + (badge ? '<i class="badge">' + badge + '</i>' : '') + '</span><div><b>' + title + '</b><small>' + sub + '</small></div>' + ic('right') + '</a>';
    }
    return '<header class="top">' + LOGO + '<div class="grow"><h1>Social AI</h1><p>Đăng bài • Chăm sóc khách • Tăng doanh thu</p></div>' +
      '<a class="iconbtn press" href="#lich" aria-label="Việc cần xem: ' + alerts + '">' + ic('bell') + (alerts ? '<i class="badge">' + alerts + '</i>' : '') + '</a>' +
      '<a class="avatar press" href="#tai-khoan" aria-label="Tài khoản">' + avatar + '</a></header>' +
      '<section class="hello"><div class="hello-top"><h2>Xin chào, ' + esc(name) + '! 👋</h2><p>Hôm nay bạn muốn làm gì?</p>' + ROCKET + '</div>' +
      '<div class="card stats"><div class="stats-row">' +
      '<a class="stat press" href="#lich" data-go-lich="dang"><span style="color:var(--blue)">' + ic('video') + '</span><b>' + D.so.da_dang + '</b><span>Bài đã đăng</span></a>' +
      '<a class="stat press" href="#hop-thu" data-go-thu="tin"><span style="color:#12a36a">' + ic('chat') + '</span><b>' + D.so.tin_can_xu_ly + '</b><span>Tin cần xử lý</span></a>' +
      '<a class="stat press" href="#hop-thu" data-go-thu="khach"><span style="color:var(--violet)">' + ic('users') + '</span><b>' + D.so.khach_tiem_nang + '</b><span>Khách tiềm năng</span></a></div>' +
      '<a class="status press ' + status[0] + '" href="#kenh">' + ic(status[1]) + '<span>' + status[2] + '</span>' + ic('right') + '</a></div></section>' +
      '<section class="upload">' + ic('cloud') + '<h3>Tải ảnh hoặc video lên</h3><p>Đăng lên nhiều nền tảng cùng lúc</p>' +
      '<a class="btn primary wide big press" href="#tao">' + ic('wand') + '+ Tạo bài đăng</a></section>' +
      '<div class="grid2">' + tile('#lich', 'c-blue', 'cal', 'Lịch đăng', 'Quản lý bài viết đã lên lịch') +
      tile('#hop-thu', 'c-violet', 'chat', 'Hộp thư AI', 'Duyệt trả lời bình luận, tin nhắn', D.so.tin_can_xu_ly) +
      tile('#kenh', 'c-green', 'link', 'Kênh kết nối', 'Facebook, TikTok, YouTube…') +
      tile('#bao-cao', 'c-orange', 'chart', 'Báo cáo', 'Theo dõi hiệu quả và khách hàng') + '</div>' +
      '<div class="banner"><span class="ic">' + ic('crown') + '</span><div><b>Thư viện nội dung</b><small>Lưu và dùng lại hình ảnh, video, bài viết</small></div><a class="btn go press" href="#thu-vien">Xem ngay ›</a></div>';
  }

  // ---------- Bài đăng ----------
  var ST = { cho_lam: ['Chờ AI làm', ''], dang_lam: ['AI đang làm', 'go'], cho_duyet: ['Chờ bạn duyệt', 'wait'], da_duyet: ['Đã duyệt', 'go'], da_dang: ['Đã đăng', 'ok'], xong: ['Xong', 'ok'], tu_choi: ['Đã từ chối', ''] };
  function thumb(j) {
    var m = (j.media || [])[0];
    if (!m) return '<span class="thumb">' + ic('image') + '</span>';
    if (m.loai === 'video') return '<span class="thumb"><video src="' + esc(safeUrl(m.link)) + '#t=0.5" muted playsinline preload="metadata"></video></span>';
    if (m.loai === 'image') return '<span class="thumb"><img src="' + esc(safeUrl(m.link)) + '" alt="" loading="lazy"></span>';
    return '<span class="thumb">' + ic('link') + '</span>';
  }
  function jobCard(j) {
    var st = ST[j.trang_thai] || [j.trang_thai, ''], acts = '';
    if (j.trang_thai === 'cho_duyet') {
      acts = '<div class="row-btns">' + (j.loai === 'bai_dang' ? '<button class="btn primary" data-approve="' + esc(j.id) + '">Duyệt, đăng giờ vàng</button>' : '') + '<a class="btn soft press" href="cho-duyet.html?id=' + esc(j.id) + '">Xem đầy đủ</a></div>';
    } else if ((j.lien_ket || []).length) {
      acts = '<div class="row-btns"><a class="btn soft press" href="' + esc(safeUrl(j.lien_ket[0])) + '" target="_blank" rel="noopener">Mở bài đã đăng</a></div>';
    }
    return '<article class="card item">' + thumb(j) + '<div class="body"><div class="meta"><span class="pill ' + st[1] + '">' + st[0] + '</span><span>' + (j.gio_dang && j.trang_thai !== 'da_dang' ? '⏰ ' + when(j.gio_dang) : when(j.cap_nhat)) + '</span></div>' +
      '<b>' + esc(j.tieu_de) + '</b><p>' + esc(j.noi_dung) + '</p>' + ((j.kenh || []).length ? '<div class="meta">' + esc(j.kenh.join(' · ')) + '</div>' : '') + acts + '</div></article>';
  }
  function seg(key, items) { return '<div class="seg" role="group" aria-label="Lọc">' + items.map(function (i) { return '<button type="button" data-seg="' + key + '" data-v="' + i[0] + '" aria-pressed="' + (S[key] === i[0]) + '">' + i[1] + (i[2] ? ' · ' + i[2] : '') + '</button>'; }).join('') + '</div>'; }
  function vLich() {
    var G = { sap: ['da_duyet', 'cho_lam', 'dang_lam'], duyet: ['cho_duyet'], dang: ['da_dang', 'xong'] };
    var cnt = function (k) { return D.bai.filter(function (j) { return G[k].indexOf(j.trang_thai) >= 0; }).length; };
    var list = D.bai.filter(function (j) { return G[S.lich].indexOf(j.trang_thai) >= 0; });
    if (S.lich === 'sap') list.sort(function (a, b) { return (a.gio_dang || '~').localeCompare(b.gio_dang || '~'); });
    return bar('Lịch đăng') + seg('lich', [['sap', 'Sắp đăng', cnt('sap')], ['duyet', 'Chờ duyệt', cnt('duyet')], ['dang', 'Đã đăng', cnt('dang')]]) +
      '<div class="list">' + (list.length ? list.map(jobCard).join('') : empty('Chưa có bài ở mục này', 'Tạo bài mới rồi hẹn giờ, bài sẽ hiện ở đây.')) + '</div>' +
      '<a class="btn primary wide press" href="#tao">+ Tạo bài đăng</a>';
  }

  // ---------- Tạo bài ----------
  function postable() { return CHANNELS.filter(function (c) { return c[2] === 'social' && D.kenh && D.kenh[c[0]]; }); }
  function vTao() {
    var d = S.draft, ch = postable();
    var previews = d.media.map(function (m, i) { return '<figure>' + (m.video ? '<video src="' + esc(safeUrl(m.link)) + '#t=0.5" muted playsinline preload="metadata"></video>' : '<img src="' + esc(safeUrl(m.link)) + '" alt="">') + '<button type="button" data-rm="' + i + '" aria-label="Bỏ tệp">' + ic('x') + '</button></figure>'; }).join('');
    return bar('Tạo bài đăng') +
      '<label class="upload tap">' + ic('cloud') + '<h3>' + (S.uploading ? 'Đang tải ' + S.uploading + ' tệp…' : 'Chọn ảnh hoặc video') + '</h3><p style="margin:0">Tối đa 10 tệp</p><input type="file" accept="image/*,video/*" multiple data-file hidden></label>' +
      (previews ? '<div class="previews">' + previews + '</div>' : '') +
      '<textarea class="field" data-text maxlength="5000" aria-label="Nội dung bài đăng" placeholder="Viết nội dung bài đăng…">' + esc(d.text) + '</textarea>' +
      '<h2 class="sect">Đăng lên</h2>' + (ch.length ? '<div class="chips">' + ch.map(function (c) { return '<button type="button" class="chip" data-kenh="' + c[0] + '" aria-pressed="' + !!d.kenh[c[0]] + '">' + logo(c[0]) + c[1] + '</button>'; }).join('') + '</div>'
        : empty('Chưa có kênh để đăng', 'Kết nối Fanpage, Instagram hoặc YouTube trước. Bạn vẫn lưu nháp được.', '<a class="btn soft press" href="#kenh">Kết nối kênh</a>')) +
      '<h2 class="sect">Thời gian</h2><div class="chips">' + [['gio_vang', 'Giờ vàng'], ['dang_ngay', 'Đăng ngay'], ['hen_gio', 'Chọn giờ']].map(function (o) { return '<button type="button" class="chip" data-cach="' + o[0] + '" aria-pressed="' + (d.cach === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      (d.cach === 'hen_gio' ? '<input class="field" type="datetime-local" data-gio aria-label="Giờ đăng" value="' + esc(d.gio) + '">' : '') +
      (d.cach === 'dang_ngay' ? '<p style="font-size:12.5px;color:var(--muted)">Bài được đưa vào hàng đăng và lên kênh trong khoảng 15 phút.</p>' : '') +
      '<button type="button" class="btn primary wide big" data-send="' + d.cach + '"' + (S.uploading || S.busy ? ' disabled' : '') + '>' + (d.cach === 'dang_ngay' ? 'Duyệt và đăng' : 'Duyệt và lên lịch') + '</button>' +
      '<button type="button" class="btn soft wide" data-send="nhap"' + (S.uploading || S.busy ? ' disabled' : '') + '>Lưu nháp</button>';
  }
  function uploadFiles(files) {
    Array.prototype.slice.call(files, 0, Math.max(0, 10 - S.draft.media.length)).forEach(function (f) {
      S.uploading++;
      req('/api/upload?uid=' + encodeURIComponent(uid) + '&ten=' + encodeURIComponent(f.name.slice(0, 100)), { method: 'POST', headers: { 'content-type': f.type || 'application/octet-stream' }, body: f })
        .then(function (j) { S.draft.media.push({ link: j.link, video: j.loai === 'video' || /^video\//.test(f.type) }); S.lib = null; })
        .catch(function (e) { toast(e.message); })
        .then(function () { S.uploading--; if (route() === 'tao') render(); });
    });
    render();
  }
  function send(cach) {
    var d = S.draft;
    var names = postable().filter(function (c) { return d.kenh[c[0]]; }).map(function (c) { return c[1]; });
    var gio = d.gio ? d.gio + '+07:00' : '';
    S.busy = true; render();
    post('/api/social/post', { noi_dung: d.text, media: d.media.map(function (m) { return m.link; }), kenh: names, cach: cach, gio: gio }).then(function (j) {
      S.draft = { text: '', media: [], kenh: {}, cach: 'gio_vang', gio: '' };
      S.lich = cach === 'nhap' ? 'duyet' : 'sap'; S.busy = false; location.hash = 'lich';
      toast(cach === 'nhap' ? 'Đã lưu nháp ở mục Chờ duyệt.' : cach === 'dang_ngay' ? 'Đã đưa vào hàng đăng.' : 'Đã lên lịch' + (j.gio ? ' lúc ' + j.gio : '') + '.');
      load();
    }).catch(function (e) { S.busy = false; render(); toast(e.message); });
  }

  // ---------- Hộp thư ----------
  function vThu() {
    var body;
    if (S.thu === 'tin') {
      body = D.cham_soc.length ? D.cham_soc.map(jobCard).join('') : empty('Chưa có tin cần xử lý', 'Khi AI soạn trả lời bình luận hoặc tin nhắn, bản soạn sẽ hiện ở đây để bạn xem.', '<a class="btn soft press" href="quy-trinh.html">Bật tự trả lời</a>');
    } else {
      body = D.khach.length ? D.khach.map(function (l) {
        var tel = String(l.sdt || '').replace(/[^\d+]/g, '');
        return '<article class="card item"><div class="body"><div class="meta">' + (l.muc_do === 'nong' ? '<span class="pill hot">Khách nóng</span>' : '') + '<span class="pill">' + esc(D.trang_thai_khach[l.trang_thai] || l.trang_thai) + '</span><span>' + esc(l.nguon) + ' · ' + when(l.luc) + '</span></div>' +
          '<b>' + esc(l.ten) + (l.sdt ? ' · ' + esc(l.sdt) : '') + '</b><p>' + esc(l.nhu_cau) + '</p><div class="row-btns">' + (tel ? '<a class="btn primary press" href="tel:' + tel + '">Gọi</a>' : '') +
          (l.trang_thai === 'moi' ? '<button class="btn soft" data-called="' + esc(l.id) + '">Đã gọi</button>' : '') + '</div></div></article>';
      }).join('') : empty('Chưa có khách tiềm năng', 'Khách để lại số điện thoại hoặc hỏi mua sẽ được lưu ở đây.');
    }
    return bar('Hộp thư AI') + seg('thu', [['khach', 'Khách tiềm năng', D.so.khach_tiem_nang], ['tin', 'Tin cần xử lý', D.so.tin_can_xu_ly]]) + '<div class="list">' + body + '</div>';
  }

  // ---------- Kênh ----------
  function vKenh() {
    var group = function (g) {
      return CHANNELS.filter(function (c) { return c[2] === g || (g === 'social' && c[2] === 'soon'); }).map(function (c) {
        var n = D.kenh && D.kenh[c[0]];
        var sub = D.kenh === null ? 'Chưa kiểm tra được' : n ? '<span style="color:var(--green)">● Đã kết nối ' + n + ' tài khoản</span>' : c[2] === 'soon' ? 'Sắp có' : 'Chưa kết nối';
        return '<div class="card ch">' + logo(c[0]) + '<div><b>' + c[1] + '</b><small>' + sub + '</small></div>' +
          (c[2] === 'soon' ? '' : '<button class="btn ' + (n ? 'soft' : 'outline') + '" data-connect="' + c[0] + '">' + (n ? 'Thêm' : 'Kết nối') + '</button>') + '</div>';
      }).join('');
    };
    return bar('Kênh kết nối') + '<h2 class="sect">Mạng xã hội</h2><div class="list">' + group('social') + '</div><h2 class="sect">Nền tảng quảng cáo</h2><div class="list">' + group('ads') + '</div>' +
      '<a class="banner press" href="ket-noi.html?tab=ai"><span class="ic">' + ic('wand') + '</span><div><b>Kết nối AI của bạn (MCP)</b><small>Claude, ChatGPT làm nội dung theo thương hiệu và thư viện</small></div>' + ic('right') + '</a>';
  }

  // ---------- Báo cáo ----------
  function vBaoCao() {
    var days = [], i, key = function (t) { var d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
    for (i = 6; i >= 0; i--) { var dt = new Date(Date.now() - i * 86400000); days.push({ k: key(dt), label: dt.getDate() + '/' + (dt.getMonth() + 1), n: 0 }); }
    D.bai.forEach(function (j) { if (j.trang_thai !== 'da_dang') return; days.forEach(function (x) { if (x.k === key(j.cap_nhat)) x.n++; }); });
    var max = Math.max.apply(null, days.map(function (x) { return x.n; }).concat([1]));
    var k = function (v, l) { return '<div class="card kpi"><b>' + v + '</b><span>' + l + '</span></div>'; };
    return bar('Báo cáo') + '<div class="kpis">' + k(D.so.da_dang, 'Bài đã đăng') + k(D.so.khach_tiem_nang, 'Khách đang chăm') + k(D.so.chot_thang || 0, 'Đơn chốt tháng này') + k(vnd(D.so.doanh_thu_thang || 0), 'Doanh thu tháng này') + '</div>' +
      '<div class="card chart"><b>Bài đã đăng 7 ngày qua</b><div class="chart-bars">' + days.map(function (x) { return '<div><span>' + x.n + '</span><i style="height:' + Math.round(x.n / max * 80) + 'px"></i><span>' + x.label + '</span></div>'; }).join('') + '</div></div>' +
      '<p style="font-size:12px;color:var(--muted)">Số liệu ghi nhận trong app. Lượt xem, tương tác và chi phí quảng cáo xem ở báo cáo do AI lập.</p>' +
      '<a class="btn soft wide press" href="ket-qua.html">Xem việc AI đã làm</a>';
  }

  // ---------- Thư viện ----------
  function vThuVien() {
    if (S.lib === null) {
      S.lib = 'loading';
      req('/api/kho?uid=' + encodeURIComponent(uid)).then(function (j) { S.lib = j.muc || []; }).catch(function (e) { S.lib = []; toast(e.message); }).then(function () { if (route() === 'thu-vien') render(); });
    }
    var items = Array.isArray(S.lib) ? S.lib.filter(function (m) { return m.kind === 'image' || m.kind === 'video'; }) : null;
    return bar('Thư viện nội dung') + '<div class="row-btns"><a class="btn primary press" href="kho.html">Tải lên, quản lý Kho</a><a class="btn soft press" href="thuong-hieu.html">Thương hiệu</a></div>' +
      (items === null ? '<div class="empty"><span class="spin"></span></div>' : items.length ? '<p style="font-size:12.5px;color:var(--muted)">Chạm vào ảnh hoặc video để đưa vào bài đăng mới.</p><div class="previews">' + items.map(function (m) {
        return '<figure><button type="button" data-use="' + esc(m.id) + '" aria-label="Dùng ' + esc(m.name || 'tệp') + '" style="position:static;width:100%;height:100%;border-radius:0;background:none">' + (m.kind === 'video' ? '<video src="' + esc(safeUrl(m.url)) + '#t=0.5" muted playsinline preload="metadata"></video>' : '<img src="' + esc(safeUrl(m.url)) + '" alt="" loading="lazy">') + '</button></figure>';
      }).join('') + '</div>' : empty('Thư viện đang trống', 'Tải ảnh, video thật của thương hiệu lên để dùng lại.'));
  }

  // ---------- Tài khoản ----------
  function vTaiKhoan() {
    var a = D.goi.tai_khoan, row = function (href, icon, color, t, s) { return '<a class="card tile press" style="min-height:76px" href="' + href + '"><span class="ic ' + color + '">' + ic(icon) + '</span><div><b>' + t + '</b><small>' + s + '</small></div>' + ic('right') + '</a>'; };
    return bar('Tài khoản') + '<div class="card empty"><b>' + esc(D.user.ten || D.thuong_hieu || 'Tài khoản của bạn') + '</b><p>' + esc(D.user.email) + (a && a.ten_goi ? '<br>' + esc(a.ten_goi) + (a.con_han ? ' · còn hạn' : ' · hết hạn') : '') + '</p></div><div class="list">' +
      row('#thanh-toan', 'crown', 'c-violet', 'Gói dịch vụ, thanh toán', 'Nâng cấp, gia hạn') + row('thuong-hieu.html', 'wand', 'c-blue', 'Thương hiệu', 'Giọng văn, sản phẩm, mẫu ảnh và video') +
      row('ket-noi.html?tab=ai', 'link', 'c-green', 'Kết nối MCP', 'Nối AI của bạn') + row('index.html', 'home', 'c-orange', 'Về Crewzy đầy đủ', 'Quy trình, phòng ban, Trợ lý AI') + '</div>';
  }

  // ---------- Thanh toán ----------
  function quote() {
    var g = D.goi, p = g.ds.filter(function (x) { return x.id === S.plan; })[0] || g.ds[0], year = S.cycle === 'nam';
    var id = p.id + (year ? '_nam' : ''), full = year ? p.nam : p.thang, off = !year && g.uu_dai && g.uu_dai.goi.indexOf(p.id) >= 0;
    return { id: id, full: full, pay: off ? Math.round(full * (100 - g.uu_dai.phan_tram) / 100) : full, off: off, name: p.ten };
  }
  function vPay() {
    var g = D.goi, a = g.tai_khoan, q = quote(), year = S.cycle === 'nam';
    var cards = g.ds.map(function (p) {
      var id = p.id + (year ? '_nam' : ''), using = a && a.con_han && a.plan === id, sel = S.plan === p.id;
      return '<article class="card plan' + (p.id === 'social_business' ? ' biz' : '') + '" data-sel="' + sel + '" data-card="' + p.id + '">' + (p.nhan ? '<span class="tag">' + p.nhan + '</span>' : '') +
        '<b>' + p.ten + '</b><div class="price">' + vnd(year ? p.nam : p.thang) + '<small>' + (year ? '/năm' : '/tháng') + '</small></div><ul>' + p.loi_ich.map(function (t) { return '<li><span>' + esc(t) + '</span></li>'; }).join('') + '</ul>' +
        '<button type="button" class="btn ' + (sel ? 'primary' : 'outline') + '" data-plan="' + p.id + '" aria-pressed="' + sel + '">' + (using ? '✓ Đang sử dụng' : sel ? '✓ Đã chọn' : 'Chọn gói') + '</button></article>';
    }).join('');
    var method = function (id, icon, label, ready) { return '<button type="button" class="method" data-method="' + id + '" aria-pressed="' + (S.method === id) + '"' + (ready ? '' : ' disabled') + '>' + ic(icon) + '<span>' + label + '</span>' + (ready ? '' : '<em>Sắp có</em>') + '</button>'; };
    return bar('Thanh toán', '<a class="iconbtn press" href="chinh-sach.html" aria-label="Chính sách">' + ic('help') + '</a>') +
      '<section class="up-hero"><span class="crown" aria-hidden="true">👑</span><div><h2>Nâng cấp gói dịch vụ</h2><p>Mở khóa nhiều tính năng hơn, phát triển kinh doanh mạnh mẽ hơn!</p></div>' + ROCKET + '</section>' +
      '<div class="plans-head"><h2 class="sect">💎 Gói dịch vụ</h2><div class="cycle" role="group" aria-label="Chu kỳ"><button type="button" data-cycle="thang" aria-pressed="' + !year + '">Hàng tháng</button><button type="button" data-cycle="nam" aria-pressed="' + year + '">Hàng năm</button><em>Tiết kiệm 20%</em></div></div>' +
      '<div class="plans">' + cards + '</div>' +
      '<h2 class="sect">' + ic('card') + 'Phương thức thanh toán</h2><div class="methods">' + method('card', 'card', 'Thẻ tín dụng / Ghi nợ', false) + method('momo', 'wallet', 'Ví MoMo', false) + method('bank', 'bank', 'Chuyển khoản ngân hàng', true) + method('qr', 'qr', 'Quét mã VietQR', true) + '</div>' +
      (g.uu_dai ? '<h2 class="sect">' + ic('gift') + 'Ưu đãi hiện có</h2><div class="offer"><div><b>Giảm ' + g.uu_dai.phan_tram + '% cho ' + g.uu_dai.so_thang + ' tháng đầu tiên</b><small>Khách hàng mới đăng ký hàng tháng gói Pro trở lên. Còn ' + g.uu_dai.con + ' lần.</small></div>' + ic('check') + '</div>' : '') +
      '<section class="total"><div class="total-row"><strong>Tổng thanh toán</strong><span>' + (q.off ? '<s>' + vnd(q.full) + '</s> ' : '') + '<b>' + vnd(q.pay) + '</b></span></div><div class="safe">' + ic('shield') + 'Chuyển khoản qua ngân hàng, tự kích hoạt khi tiền về</div>' +
      '<button type="button" class="btn primary wide big" data-pay>' + ic('card') + 'Thanh toán ngay →</button></section><div data-order></div>' +
      '<a class="help press" href="chinh-sach.html">' + ic('help') + 'Cần hỗ trợ? Xem thông tin liên hệ ›</a>';
  }
  var pollT;
  function payNow(btn) {
    var box = app.querySelector('[data-order]'), q = quote();
    btn.disabled = true;
    post('/api/billing/order', { item: q.id }).then(function (j) {
      var d = j.don;
      var row = function (l, v, copy) { return '<div class="qr-row"><span>' + l + '</span><b>' + esc(v) + '</b>' + (copy ? '<button type="button" data-copy="' + esc(copy) + '">Chép</button>' : '') + '</div>'; };
      box.innerHTML = '<div class="card qr">' + (d.qr ? '<img src="' + esc(safeUrl(d.qr)) + '" alt="Mã VietQR chuyển khoản">' : '') + row('Ngân hàng', d.ngan_hang) + row('Số tài khoản', d.so_tk, d.so_tk) + (d.chu_tk ? row('Chủ tài khoản', d.chu_tk) : '') + row('Số tiền', vnd(d.amount), String(d.amount)) + row('Nội dung', d.code, d.code) + '<p data-pay-state style="text-align:center;font-size:13.5px">Đang chờ tiền về…</p></div>';
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      btn.disabled = false;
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
    }).catch(function (e) { btn.disabled = false; toast(e.message); });
  }

  var VIEWS = { '': vHome, lich: vLich, tao: vTao, 'hop-thu': vThu, kenh: vKenh, 'bao-cao': vBaoCao, 'thu-vien': vThuVien, 'tai-khoan': vTaiKhoan, 'thanh-toan': vPay };
  function render() {
    var r = route(), keepY = r === lastRoute ? window.scrollY : 0;
    var strip = app.querySelector('.plans'), keepX = strip && r === lastRoute ? strip.scrollLeft : null;
    drawTabs();
    if (locked) { app.innerHTML = empty('Chế độ Social chưa mở', 'Tài khoản này chưa được mở chế độ Social.', '<a class="btn primary press" href="index.html">Về Crewzy</a>'); return; }
    if (!D) { app.innerHTML = loadErr ? empty('Chưa tải được dữ liệu', esc(loadErr), '<button class="btn primary" data-retry>Thử lại</button>') : '<div class="boot"><span class="spin"></span></div>'; return; }
    app.innerHTML = (VIEWS[r] || vHome)();
    strip = app.querySelector('.plans');
    if (strip && strip.scrollWidth > strip.clientWidth) {
      var sel = strip.querySelector('[data-sel=true]');
      strip.scrollLeft = keepX !== null ? keepX : sel.offsetLeft - strip.offsetLeft - (strip.clientWidth - sel.offsetWidth) / 2;
    }
    window.scrollTo(0, keepY); lastRoute = r;
  }

  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-seg],[data-go-lich],[data-go-thu],[data-kenh],[data-cach],[data-rm],[data-send],[data-approve],[data-called],[data-connect],[data-use],[data-cycle],[data-plan],[data-method],[data-pay],[data-copy],[data-retry]');
    if (!el) return;
    var a = function (n) { return el.getAttribute(n); };
    if (el.hasAttribute('data-go-lich')) { S.lich = a('data-go-lich'); return; }
    if (el.hasAttribute('data-go-thu')) { S.thu = a('data-go-thu'); return; }
    if (el.hasAttribute('data-seg')) { S[a('data-seg')] = a('data-v'); render(); }
    else if (el.hasAttribute('data-kenh')) { S.draft.kenh[a('data-kenh')] = !S.draft.kenh[a('data-kenh')]; render(); }
    else if (el.hasAttribute('data-cach')) { S.draft.cach = a('data-cach'); render(); }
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
      el.disabled = true; el.textContent = 'Đang mở…';
      req('/api/connect?toolkit=' + a('data-connect') + '&back=social&uid=' + encodeURIComponent(uid)).then(function (j) { location.href = j.redirectUrl; }).catch(function (x) { toast(x.message); render(); });
    } else if (el.hasAttribute('data-use')) {
      var m = S.lib.filter(function (x) { return x.id === a('data-use'); })[0];
      if (m && S.draft.media.length < 10) { S.draft.media.push({ link: m.url, video: m.kind === 'video' }); location.hash = 'tao'; }
    } else if (el.hasAttribute('data-cycle')) { S.cycle = a('data-cycle'); render(); }
    else if (el.hasAttribute('data-plan')) { S.plan = a('data-plan'); render(); }
    else if (el.hasAttribute('data-method')) { S.method = a('data-method'); render(); }
    else if (el.hasAttribute('data-pay')) payNow(el);
    else if (el.hasAttribute('data-copy')) { if (navigator.clipboard) navigator.clipboard.writeText(a('data-copy')).then(function () { toast('Đã chép.'); }); }
    else if (el.hasAttribute('data-retry')) { loadErr = ''; render(); load(); }
  });
  app.addEventListener('input', function (e) {
    if (e.target.matches('[data-text]')) S.draft.text = e.target.value;
    if (e.target.matches('[data-gio]')) S.draft.gio = e.target.value;
  });
  app.addEventListener('change', function (e) { if (e.target.matches('[data-file]')) uploadFiles(e.target.files); });
  window.addEventListener('hashchange', function () { render(); if (Date.now() - loadedAt > 15000) load(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - loadedAt > 30000) load(); });
  render(); load();
})();
