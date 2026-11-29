// TRỢ LÝ ONG VÀNG (29/11): nút con ong bay nhẹ ở góc, bấm mở khung hỏi đáp → POST /api/social/help (Claude Haiku, khoá của Giang).
// Lịch sử hội thoại nằm trong sessionStorage (đóng tab là hết). Link "#kenh", "#thanh-toan"… trong câu trả lời bấm được.
(function () {
  var KEY = 'social.bee.v1', msgs = [];
  try { msgs = JSON.parse(sessionStorage.getItem(KEY) || '[]') || []; } catch (e) { msgs = []; }
  var uid = ''; try { uid = localStorage.getItem('vpai.uid') || ''; } catch (e) { /* trống */ }
  var CHIPS = ['Kết nối Fanpage thế nào?', 'Nối nhiều Facebook', 'Dùng thử còn bao lâu?', 'Cách thanh toán gói', 'Nối giọng Vbee', 'Bật chatbot trả lời khách'];
  var BEE = '<svg viewBox="0 0 64 64" aria-hidden="true"><g class="bee-fly">' +
    '<ellipse class="bee-wing w1" cx="25" cy="20" rx="10" ry="13" transform="rotate(-25 25 20)"/><ellipse class="bee-wing w2" cx="39" cy="20" rx="10" ry="13" transform="rotate(25 39 20)"/>' +
    '<path d="M50 38l7 2-7 3z" fill="#3b2a12"/>' +
    '<ellipse cx="33" cy="38" rx="19" ry="15" fill="#ffc928"/>' +
    '<path d="M27 24.5c-2.6 4-3.8 8.6-3.8 13.5s1.2 9.5 3.8 13.5M37 23.6c-2.4 4.3-3.6 9-3.6 14.4s1.2 10.1 3.6 14.4M46 27.5c-1.8 3.2-2.7 6.8-2.7 10.5s.9 7.3 2.7 10.5" fill="none" stroke="#3b2a12" stroke-width="4.2" stroke-linecap="round"/>' +
    '<circle cx="17" cy="36" r="10" fill="#ffd84d"/><circle cx="14" cy="34" r="2.6" fill="#1d1406"/><circle cx="13.2" cy="33.1" r=".9" fill="#fff"/><circle cx="20.5" cy="34" r="2.6" fill="#1d1406"/><circle cx="19.7" cy="33.1" r=".9" fill="#fff"/>' +
    '<path d="M14 39.5q3.2 2.6 6.4 0" fill="none" stroke="#1d1406" stroke-width="1.6" stroke-linecap="round"/><circle cx="11" cy="38.5" r="1.7" fill="#ff9a8b" opacity=".8"/><circle cx="23.5" cy="38.5" r="1.7" fill="#ff9a8b" opacity=".8"/>' +
    '<path d="M14 27c-1.5-4-4-6-6.5-6.5M20 27c1-4 3-6.5 5.5-7.5" fill="none" stroke="#3b2a12" stroke-width="1.8" stroke-linecap="round"/><circle cx="7.5" cy="20.5" r="2" fill="#3b2a12"/><circle cx="25.8" cy="19.3" r="2" fill="#3b2a12"/></g></svg>';

  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'bee press'; btn.setAttribute('aria-label', 'Hỏi trợ lý Ong Vàng'); btn.innerHTML = BEE + '<span class="bee-tip">Hỏi em nhé!</span>';
  var box = document.createElement('section');
  box.className = 'beechat'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Trợ lý Ong Vàng');
  box.innerHTML = '<header><span class="bee-av">' + BEE + '</span><div><b>Ong Vàng</b><small>Trợ lý hướng dẫn dùng Social AI</small></div><button type="button" class="bee-x" aria-label="Đóng">×</button></header>' +
    '<div class="bee-log" aria-live="polite"></div><div class="bee-chips"></div>' +
    '<form class="bee-form"><input class="field" maxlength="600" placeholder="Hỏi cách dùng app…" aria-label="Câu hỏi"><button type="submit" class="btn primary" aria-label="Gửi">➤</button></form>';
  document.body.appendChild(btn); document.body.appendChild(box);
  var log = box.querySelector('.bee-log'), chips = box.querySelector('.bee-chips'), form = box.querySelector('form'), input = form.querySelector('input'), busy = false;

  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Chữ thường + **đậm** + link #man-hinh bấm được (không nhận HTML từ AI).
  function fmt(t) { return esc(t).replace(/\*\*([^*]{1,80})\*\*/g, '<b>$1</b>').replace(/(^|[\s(])#([a-z][a-z-]{1,20})\b/g, '$1<a href="#$2" data-bee-go>#$2</a>').replace(/\n/g, '<br>'); }
  function draw() {
    log.innerHTML = '<div class="bm a">Chào anh/chị 👋 Em là <b>Ong Vàng</b>. Anh/chị cần hướng dẫn gì trong Social AI: kết nối kênh, đăng bài, chatbot, thanh toán… cứ hỏi em nhé.</div>' +
      msgs.map(function (m) { return '<div class="bm ' + (m.role === 'user' ? 'u' : 'a') + (m.err ? ' err' : '') + '">' + (m.role === 'user' ? esc(m.content) : fmt(m.content)) + '</div>'; }).join('') +
      (busy ? '<div class="bm a typing"><i></i><i></i><i></i></div>' : '');
    chips.innerHTML = msgs.length ? '' : CHIPS.map(function (c) { return '<button type="button" class="chip">' + esc(c) + '</button>'; }).join('');
    log.scrollTop = log.scrollHeight;
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.filter(function (m) { return !m.err; }).slice(-16))); } catch (e) { /* trống */ } }
  function ask(q) {
    q = String(q || '').trim();
    if (!q || busy) return;
    msgs.push({ role: 'user', content: q.slice(0, 600) }); busy = true; draw(); input.value = '';
    fetch('/api/social/help', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ uid: uid, messages: msgs.filter(function (m) { return !m.err; }).slice(-8).map(function (m) { return { role: m.role, content: m.content }; }) }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Có lỗi, thử lại.'); return j; }); })
      .then(function (j) { msgs.push({ role: 'assistant', content: j.tra_loi }); })
      .catch(function (e) { msgs.push({ role: 'assistant', content: e.message, err: true }); })
      .then(function () { busy = false; save(); draw(); });
  }
  function open(v) { box.hidden = !v; btn.classList.toggle('on', v); if (v) { draw(); setTimeout(function () { input.focus(); }, 60); } }
  btn.addEventListener('click', function () { open(box.hidden); });
  box.querySelector('.bee-x').addEventListener('click', function () { open(false); });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  chips.addEventListener('click', function (e) { var c = e.target.closest('.chip'); if (c) ask(c.textContent); });
  log.addEventListener('click', function (e) { if (e.target.closest('[data-bee-go]') && window.matchMedia('(max-width: 760px)').matches) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) open(false); });
  // Trang có thanh toán nổi ở đáy hoặc đang soạn bài: đưa ong lên cao để không che nút.
  function place() { var r = location.hash.replace(/^#\/?/, '').split('?')[0]; document.body.classList.toggle('bee-up', r === 'thanh-toan' || r === 'bat-dau' || r === 'tao'); document.body.classList.toggle('bee-notabs', /^(thanh-toan|bat-dau|tao)$/.test(r)); }
  window.addEventListener('hashchange', place); place();
  // Gợi ý lần đầu: bóng chữ "Hỏi em nhé!" hiện 5 giây.
  try { if (!localStorage.getItem('social.bee.tip')) { btn.classList.add('tip'); localStorage.setItem('social.bee.tip', '1'); setTimeout(function () { btn.classList.remove('tip'); }, 5000); } } catch (e) { /* trống */ }
})();
