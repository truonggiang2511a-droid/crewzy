// SKILL KHÁCH LƯU (29/11, chế độ Social): khách ưng một bài/ảnh/video → lưu thành "skill" có MÃ S1, S2… kèm cách làm + ảnh/video mẫu.
// Lần sau khách gõ "làm theo skill S2" với AI của mình (qua link MCP) hoặc trong Social AI → AI đọc đúng cách làm và mẫu.
// KV skills:<uid> = [{ ma, ten, cach_lam, media:[{link, loai}], tao, sua }] (≤50). Ghi KV chỉ khi lưu/xoá (Free 1.000 lượt ghi/ngày).
// LỆNH MẪU P1…: câu lệnh chuẩn để khách dán vào AI của mình; cổng MCP đưa danh sách vào instructions để khách chỉ cần gõ mã.
const MAX_SKILLS = 50;
const MAX_MEDIA = 8;
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const key = (uid) => 'skills:' + uid;

export const PROMPTS = [
  { ma: 'P1', ten: 'Viết 5 bài đăng từ thương hiệu', lenh: 'Đọc thương hiệu của tôi (CREWZY_BRAIN), viết 5 bài Facebook và Instagram khác góc nhau, dùng ảnh thật trong Kho (CREWZY_KHO), nộp một lần cả 5 bài (CREWZY_NOP_KET_QUA, bài 2–5 vào bai_khac) để tôi duyệt trên bảng rồi đăng giờ vàng.' },
  { ma: 'P2', ten: 'Bài từ ảnh vừa chụp', lenh: 'Lấy ảnh/video mới nhất tôi vừa tải lên Kho, viết bài bán hàng đúng giọng thương hiệu, câu đầu nói thẳng lợi ích, cuối bài mời nhắn tin. Cho tôi duyệt rồi đăng.' },
  { ma: 'P3', ten: 'Lịch nội dung 7 ngày', lenh: 'Lên lịch nội dung 7 ngày tới cho các kênh tôi đã kết nối: mỗi ngày 1 bài, đa dạng (ảnh, carousel, video ngắn), dùng ảnh thật trong Kho, xổ ra bảng cho tôi duyệt rồi xếp đăng giờ vàng.' },
  { ma: 'P4', ten: 'Video ngắn 9:16 theo mẫu', lenh: 'Làm 1 video ngắn 9:16 khoảng 20 giây theo mẫu video V1 của tôi (CREWZY_BRAIN ma V1): 3 giây đầu gây chú ý, có phụ đề, dùng clip thật trong Kho. Làm xong cho tôi xem rồi đăng.' },
  { ma: 'P5', ten: 'Trả lời bình luận, tin nhắn', lenh: 'Xem bình luận và tin nhắn mới trên Fanpage, soạn câu trả lời đúng giọng thương hiệu, khách để lại số điện thoại thì báo lead (CREWZY_BAO_LEAD). Cho tôi xem trước khi gửi.' },
  { ma: 'P6', ten: 'Học thương hiệu từ website', lenh: 'Đọc website của tôi (CREWZY_DOC_WEB) và các bài gần đây trên Fanpage, tóm tắt sản phẩm, giá, khách hàng, giọng văn cho tôi duyệt rồi lưu vào thương hiệu (CREWZY_LUU_BRAIN).' },
  { ma: 'P7', ten: 'Làm lại theo skill đã lưu', lenh: 'Làm theo skill S1 của tôi (CREWZY_SKILL ma S1): đọc cách làm và ảnh/video mẫu, làm 1 bài mới cùng phong cách với sản phẩm tôi đưa, cho tôi duyệt rồi đăng.' },
  { ma: 'P8', ten: 'Lưu cách làm vừa ưng thành skill', lenh: 'Tôi ưng bài vừa rồi. Lưu cách làm này thành skill mới (CREWZY_SKILL hanh_dong luu) kèm ảnh/video của bài, đặt tên ngắn dễ nhớ và báo tôi mã skill.' },
];

export async function listSkills(env, uid) {
  try { const v = await env.KV.get(key(uid), { type: 'json' }); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

function cleanMedia(list) {
  const out = [];
  for (const m of Array.isArray(list) ? list : []) {
    const raw = typeof m === 'string' ? m : m && m.link;
    let u;
    try { u = new URL(String(raw || '').trim()); } catch (e) { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const link = u.toString().slice(0, 600);
    const loai = (m && m.loai) === 'video' || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(link) ? 'video' : (m && m.loai) === 'link' ? 'link' : /\.(jpe?g|png|webp|gif|avif)(\?|$)|\/api\/(img|media)\//i.test(link) ? 'image' : 'link';
    if (!out.some((x) => x.link === link)) out.push({ link, loai });
    if (out.length >= MAX_MEDIA) break;
  }
  return out;
}

function nextCode(list) {
  const used = new Set(list.map((s) => s.ma));
  let n = 1;
  while (used.has('S' + n)) n++;
  return 'S' + n;
}

// Lưu mới (không có ma) hoặc sửa skill có sẵn (có ma). Trả { skill } hoặc { error }.
export async function saveSkill(env, uid, input) {
  const ten = clip(input && input.ten, 80);
  const cach_lam = clip(input && input.cach_lam, 3000);
  if (!ten) return { error: 'Đặt tên ngắn cho skill (ví dụ "Bài giới thiệu nhà có ảnh mặt tiền").' };
  if (!cach_lam && !(input && Array.isArray(input.media) && input.media.length)) return { error: 'Ghi cách làm hoặc kèm ít nhất 1 ảnh/video mẫu.' };
  const list = await listSkills(env, uid);
  const ma = String((input && input.ma) || '').trim().toUpperCase();
  const now = new Date().toISOString();
  let s = ma && list.find((x) => x.ma === ma);
  if (s) Object.assign(s, { ten, cach_lam, media: cleanMedia(input.media), sua: now });
  else {
    if (list.length >= MAX_SKILLS) return { error: `Đã có ${MAX_SKILLS} skill. Xoá bớt skill cũ rồi lưu tiếp.` };
    s = { ma: nextCode(list), ten, cach_lam, media: cleanMedia(input && input.media), tao: now };
    list.push(s);
  }
  await env.KV.put(key(uid), JSON.stringify(list));
  return { skill: s };
}

export async function removeSkill(env, uid, ma) {
  const list = await listSkills(env, uid);
  const left = list.filter((x) => x.ma !== String(ma || '').trim().toUpperCase());
  if (left.length === list.length) return { error: 'Không thấy skill ' + ma + '.' };
  await env.KV.put(key(uid), JSON.stringify(left));
  return { ok: true };
}

// Khối chữ cho instructions của cổng MCP (ngắn: chỉ mã + tên; chi tiết đọc bằng CREWZY_SKILL).
export function skillsBlock(list) {
  const lines = ['# Skill khách đã lưu (mã S…)'];
  lines.push(list.length
    ? list.map((s) => `${s.ma}: ${s.ten}${s.media && s.media.length ? ` (${s.media.length} mẫu)` : ''}`).join('; ') + '\nKhách gõ "skill S2" hoặc "làm như S2" → gọi CREWZY_SKILL {hanh_dong:"xem", ma:"S2"} đọc cách làm + ảnh/video mẫu rồi làm đúng phong cách đó.'
    : 'Chưa có. Khi khách nói ưng một bài/ảnh/video, gợi ý lưu thành skill bằng CREWZY_SKILL {hanh_dong:"luu"} để lần sau chỉ cần gọi mã.');
  lines.push('# Lệnh mẫu (mã P…)\nKhách chỉ gõ mã thì làm theo lệnh tương ứng: ' + PROMPTS.map((p) => `${p.ma} = ${p.lenh}`).join(' | '));
  return lines.join('\n');
}

export const SKILL_TOOL_DEFS = [{
  type: 'function',
  function: {
    name: 'CREWZY_SKILL',
    description: 'Skill khách đã lưu (mã S1, S2…): cách làm + ảnh/video mẫu khách ưng ý. hanh_dong "xem" không có ma → danh sách; có ma → đủ cách làm và link mẫu để làm lại đúng phong cách. "luu" → lưu cách làm vừa làm khách ưng (ten, cach_lam viết thành các bước dùng lại được: góc nội dung, cấu trúc bài, khổ ảnh/video, màu, nhạc, prompt đã dùng; media = link ảnh/video của bài đó) — hỏi khách đồng ý trước, rồi báo khách mã skill. "xoa" → xoá theo ma (hỏi trước).',
    parameters: {
      type: 'object',
      properties: {
        hanh_dong: { type: 'string', enum: ['xem', 'luu', 'xoa'] },
        ma: { type: 'string', description: 'Mã skill, ví dụ S2. Khi luu: có ma = sửa skill đó, không có = tạo mới.' },
        ten: { type: 'string', description: 'Tên ngắn, dễ nhớ.' },
        cach_lam: { type: 'string', description: 'Các bước, quy tắc, prompt để làm lại y phong cách.' },
        media: { type: 'array', items: { type: 'string' }, description: 'Link ảnh/video mẫu (link Crewzy /api/media… hoặc https công khai), tối đa 8.' },
      },
      required: ['hanh_dong'],
    },
  },
}];

export async function skillTool(env, uid, args) {
  const a = args || {};
  if (a.hanh_dong === 'luu') {
    const r = await saveSkill(env, uid, a);
    return r.error ? { error: r.error } : { data: { da_luu: r.skill, nhac_khach: `Đã lưu skill ${r.skill.ma}. Lần sau chỉ cần gõ "làm theo skill ${r.skill.ma}".` } };
  }
  if (a.hanh_dong === 'xoa') { const r = await removeSkill(env, uid, a.ma); return r.error ? { error: r.error } : { data: { da_xoa: String(a.ma).toUpperCase() } }; }
  const list = await listSkills(env, uid);
  if (a.ma) {
    const s = list.find((x) => x.ma === String(a.ma).trim().toUpperCase());
    return s ? { data: { ...s, huong_dan: 'Làm đúng cách làm và phong cách của mẫu (bố cục, màu, nhịp, giọng văn), thay bằng nội dung/sản phẩm mới khách đưa. Thông tin thật lấy từ Brain và Kho.' } } : { error: 'Không có skill ' + a.ma + '. Danh sách: ' + (list.map((x) => x.ma + ' ' + x.ten).join('; ') || 'chưa có') };
  }
  return { data: { skill: list.map((s) => ({ ma: s.ma, ten: s.ten, so_mau: (s.media || []).length })), lenh_mau: PROMPTS } };
}
