// QUÉT HÌNH ẢNH THƯƠNG HIỆU TỪ WEBSITE (29/11 tối, Giang: "khách nhập link quét phải quét luôn logo hình ảnh trong website… AI học thương hiệu từ logo, hình ảnh").
// Từ kết quả readWebsite: logo (thử lần lượt các ứng viên), ≤8 ảnh, ≤1 video file, ≤3 video nhúng (YouTube/Vimeo/TikTok).
// Ảnh/video lưu lại ở link cố định (R2, rehostUrl) → vào Thư viện (nguồn 'web') + Mẫu tham khảo của Thương hiệu: logo = L, ảnh/video thật = T, video nhúng = V.
// AI của khách (Claude qua MCP, Trợ lý) đọc qua CREWZY_BRAIN; màu chủ đạo của logo do trang tự đo (canvas) rồi ghi vào mục "Nhận diện".
import { rehostUrl } from './media.js';
import { addItem } from './library.js';
import { getBrand, putBrand, cleanBrand } from './brand.js';

const MAX_IMG = 8;
const watchUrl = (u) => {
  const yt = String(u).match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{6,})/i);
  if (yt) return 'https://www.youtube.com/watch?v=' + yt[1];
  const vm = String(u).match(/player\.vimeo\.com\/video\/(\d+)/i);
  if (vm) return 'https://vimeo.com/' + vm[1];
  return String(u).replace(/^http:/, 'https:');
};

export async function scanBrandMedia(env, uid, origin, page, { rehost = rehostUrl, add = addItem, save = true } = {}) {
  const logoUrls = (page.logo || []).map((x) => x.url);
  const imgs = (page.anh || []).map((x) => x.url).filter((u) => !logoUrls.includes(u)).slice(0, MAX_IMG);
  const files = (page.video || []).filter((v) => v.kieu === 'file').slice(0, 1).map((v) => v.url);
  const embeds = (page.video || []).filter((v) => v.kieu === 'nhung').slice(0, 3).map((v) => watchUrl(v.url));
  let logo = null;
  for (const u of logoUrls) {
    const r = await rehost(env, uid, origin, u).catch(() => null);
    if (r && r.kind === 'image' && !r.goc) { logo = r.link; break; }
  }
  const [imgRes, vidRes] = await Promise.all([
    Promise.all(imgs.map((u) => rehost(env, uid, origin, u).catch(() => null))),
    Promise.all(files.map((u) => rehost(env, uid, origin, u).catch(() => null))),
  ]);
  const anh = [...new Set(imgRes.filter((r) => r && r.kind === 'image' && !r.goc).map((r) => r.link))];
  const video = vidRes.filter((r) => r && r.kind === 'video').map((r) => r.link);
  const items = [
    ...(logo ? [{ url: logo, kind: 'image', name: 'Logo (từ website)' }] : []),
    ...anh.map((u, i) => ({ url: u, kind: 'image', name: 'Ảnh website ' + (i + 1) })),
    ...video.map((u, i) => ({ url: u, kind: 'video', name: 'Video website ' + (i + 1) })),
  ];
  await Promise.all(items.map((it) => add(env, uid, { ...it, source: 'web', note: page.url || '' }).catch(() => null)));
  let refs = null;
  if (save && (logo || anh.length || video.length || embeds.length)) {
    const prev = (await getBrand(env, uid)) || {};
    const list = [...(prev.refs || [])];
    const has = (l) => list.some((r) => r.link === l);
    if (logo && !list.some((r) => r.loai === 'logo')) list.unshift({ loai: 'logo', link: logo, ghi_chu: 'Logo lấy từ website' });
    for (const u of [...anh.slice(0, 4), ...video]) if (!has(u)) list.push({ loai: 'tu_lieu', link: u, ghi_chu: 'Ảnh/video thật lấy từ website' });
    for (const u of embeds) if (!has(u)) list.push({ loai: 'video_mau', link: u, ghi_chu: 'Video trên website' });
    const brand = { ...cleanBrand({ ...prev, refs: list }, prev), updatedAt: new Date().toISOString() };
    await putBrand(env, uid, brand);
    refs = brand.refs;
  }
  return { logo, anh, video, nhung: embeds, so_luu: items.length, refs };
}
