// GOOGLE DRIVE CHO SOCIAL AI (30/11): khách nối Google Drive (Composio toolkit googledrive) → xem ảnh/video trong Drive,
// chọn file → Crewzy tải về R2 + vào Thư viện (nguồn 'drive') → dùng để đăng bài hoặc làm nội dung.
// AI của khách (link MCP + Trợ lý): CREWZY_DRIVE {tim | thu_muc} để xem, {lay: [id]} để lấy về Thư viện thành link cố định đăng được.
// Composio: GOOGLEDRIVE_FIND_FILE (q, folder_id, fields, orderBy, pageSize, pageToken) · GOOGLEDRIVE_DOWNLOAD_FILE (fileId → downloaded_file_content
// có link tải tạm) — docs.composio.dev/toolkits/googledrive.md, kiểm 30/11.
import { runTool } from './notify.js';
import { putMedia } from './media.js';
import { addItem } from './library.js';

const FOLDER = 'application/vnd.google-apps.folder';
const MAX_LAY = 10;
export const DRIVE_MAX_BYTES = 95 * 1024 * 1024; // cùng trần R2 của /api/upload

const kindOfMime = (m) => (/^image\//.test(m) ? 'image' : /^video\//.test(m) ? 'video' : /^audio\//.test(m) ? 'audio' : m === FOLDER ? 'folder' : 'doc');

function dataOf(r) {
  let d = r && (r.data !== undefined ? r.data : r);
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { /* để nguyên */ } }
  return d && typeof d === 'object' ? d : {};
}
// Composio hay bọc thêm 1 tầng (data.response_data, data.data…) → tìm mảng files ở đâu cũng được.
function findKey(o, key, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 4) return undefined;
  if (o[key] !== undefined) return o[key];
  for (const v of Object.values(o)) { const f = findKey(v, key, depth + 1); if (f !== undefined) return f; }
  return undefined;
}
// Link tải tạm trong kết quả DOWNLOAD (s3url / url / downloadUrl…), ưu tiên trường có tên rõ.
export function downloadLink(r) {
  const d = dataOf(r);
  const box = findKey(d, 'downloaded_file_content') || d;
  if (typeof box === 'string' && /^https:\/\//.test(box)) return { url: box };
  for (const k of ['s3url', 's3_url', 'url', 'download_url', 'downloadUrl', 'file_url']) {
    const v = findKey(box, k);
    if (typeof v === 'string' && /^https:\/\//.test(v)) return { url: v, mime: findKey(box, 'mimetype') || findKey(box, 'mime_type') || findKey(box, 'mimeType') || '', name: findKey(box, 'name') || '' };
  }
  return null;
}

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

// Xem Drive: ảnh, video (và thư mục để đi vào). loai: image|video|all · tim: tên chứa · thu_muc: id thư mục ('root' = My Drive).
export async function listDrive(env, uid, { tim, loai, thu_muc, trang, acc } = {}, run = runTool) {
  const type = loai === 'image' ? "mimeType contains 'image/'" : loai === 'video' ? "mimeType contains 'video/'" : "(mimeType contains 'image/' or mimeType contains 'video/')";
  const parts = ['trashed = false'];
  if (thu_muc) parts.push(`'${esc(thu_muc)}' in parents`);
  if (tim) parts.push(`name contains '${esc(String(tim).slice(0, 80))}'`);
  // Trong một thư mục: hiện cả thư mục con để khách đi tiếp; tìm toàn Drive: chỉ ảnh/video.
  parts.push(thu_muc && !tim ? `(${type} or mimeType = '${FOLDER}')` : type);
  const args = {
    q: parts.join(' and '),
    orderBy: 'folder,modifiedTime desc',
    pageSize: 40,
    fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,thumbnailLink,webViewLink)',
    ...(trang ? { pageToken: String(trang) } : {}),
  };
  const r = await run(env, uid, 'GOOGLEDRIVE_FIND_FILE', args, acc);
  const d = dataOf(r);
  const files = findKey(d, 'files') || [];
  return {
    files: (Array.isArray(files) ? files : []).map((f) => ({
      id: String(f.id || ''), ten: String(f.name || ''), loai: kindOfMime(String(f.mimeType || '')), mime: String(f.mimeType || ''),
      size: Number(f.size || 0), luc: f.modifiedTime || null, anh_nho: f.thumbnailLink || null, link: f.webViewLink || null,
    })).filter((f) => f.id),
    trang_sau: findKey(d, 'nextPageToken') || null,
  };
}

// Lấy file từ Drive về Thư viện. files: [{id, ten?, mime?, size?}] hoặc [id]. Trả {da_lay:[{id, loai, link, ten}], loi:[{id, ly_do}]}.
export async function importDrive(env, uid, origin, files, { acc, note, run = runTool, fetcher = fetch } = {}) {
  const list = (Array.isArray(files) ? files : []).map((f) => (typeof f === 'string' ? { id: f } : f)).filter((f) => f && /^[A-Za-z0-9_-]{10,100}$/.test(String(f.id || ''))).slice(0, MAX_LAY);
  const out = { da_lay: [], loi: [] };
  for (const f of list) {
    try {
      if (f.size && f.size > DRIVE_MAX_BYTES) { out.loi.push({ id: f.id, ten: f.ten, ly_do: 'File lớn hơn 95MB, tải bản nhẹ hơn lên Drive hoặc dán link.' }); continue; }
      const r = await run(env, uid, 'GOOGLEDRIVE_DOWNLOAD_FILE', { fileId: f.id }, acc);
      const dl = downloadLink(r);
      if (!dl) { out.loi.push({ id: f.id, ten: f.ten, ly_do: 'Drive không trả file (có thể là Google Docs/Sheets hoặc không có quyền).' }); continue; }
      const res = await fetcher(dl.url, { redirect: 'follow' });
      if (!res.ok) { out.loi.push({ id: f.id, ten: f.ten, ly_do: 'Không tải được file từ Drive (' + res.status + ').' }); continue; }
      // Link tải tạm hay trả application/octet-stream → lấy loại file từ Drive.
      let ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!/^(image|video|audio)\//.test(ct)) ct = String(f.mime || dl.mime || '').toLowerCase();
      if (!/^(image|video|audio)\//.test(ct)) { res.body && res.body.cancel(); out.loi.push({ id: f.id, ten: f.ten, ly_do: 'Không phải ảnh/video.' }); continue; }
      const len = Number(res.headers.get('content-length') || 0);
      if (len > DRIVE_MAX_BYTES) { res.body && res.body.cancel(); out.loi.push({ id: f.id, ten: f.ten, ly_do: 'File lớn hơn 95MB.' }); continue; }
      const body = len > 0 && env.MEDIA ? res.body : new Uint8Array(await res.arrayBuffer());
      if (!len && body.length > DRIVE_MAX_BYTES) { out.loi.push({ id: f.id, ten: f.ten, ly_do: 'File lớn hơn 95MB.' }); continue; }
      const link = await putMedia(env, uid, origin, body, ct, 'drive:' + f.id, null, len || body.length);
      const ten = String(f.ten || dl.name || '').slice(0, 120);
      const kind = kindOfMime(ct);
      await addItem(env, uid, { url: link, kind, name: ten, source: 'drive', size: len || body.length || 0, note: note || '' });
      out.da_lay.push({ id: f.id, loai: kind, link, ten });
    } catch (e) {
      out.loi.push({ id: f.id, ten: f.ten, ly_do: String((e && e.message) || 'lỗi').slice(0, 160) });
    }
  }
  return out;
}

export const DRIVE_TOOL_DEFS = [
  { type: 'function', function: {
    name: 'CREWZY_DRIVE',
    description: 'Google Drive của khách (khách đã nối Drive ở Kênh). Xem ảnh/video trong Drive (tim theo tên, thu_muc = id thư mục, loai) hoặc LẤY file về Thư viện bằng lay = [id] để có link cố định dùng đăng bài (CREWZY_NOP_KET_QUA), làm ảnh mẫu, dựng video. Khách nói "lấy video trong Drive", "ảnh trong thư mục X" thì dùng công cụ này, không bảo khách tải lên lại. Tối đa 10 file mỗi lần lấy, mỗi file ≤95MB.',
    parameters: { type: 'object', properties: {
      tim: { type: 'string', description: 'Tên file/thư mục chứa từ này.' },
      thu_muc: { type: 'string', description: 'Id thư mục để xem bên trong ("root" = My Drive). Lấy id thư mục từ kết quả lần xem trước.' },
      loai: { type: 'string', enum: ['image', 'video', 'all'], description: 'Chỉ ảnh, chỉ video, hoặc cả hai.' },
      trang: { type: 'string', description: 'trang_sau của lần xem trước để xem tiếp.' },
      lay: { type: 'array', items: { type: 'string' }, description: 'Id các file cần lấy về Thư viện (≤10).' },
      ghi_chu: { type: 'string', description: 'Ghi chú khi lấy về để tìm lại (vd. video review căn Bình Chánh).' },
    } },
  } },
];

export async function driveTool(env, uid, origin, args, { connected, run, fetcher } = {}) {
  const has = Array.isArray(connected) ? connected.includes('googledrive') : true;
  if (!has) return { error: 'Khách chưa nối Google Drive. Bảo khách vào Social AI → Kênh → Google Drive → Kết nối (hoặc Crewzy → Kết nối → Google Drive), rồi thử lại.', ket_noi: origin + '/social#kenh' };
  const a = args || {};
  try {
    if (Array.isArray(a.lay) && a.lay.length) {
      const r = await importDrive(env, uid, origin, a.lay, { note: a.ghi_chu, run, fetcher });
      return r.da_lay.length
        ? { data: { ...r, ghi_chu: 'Đã lưu vào Thư viện. Dùng các link này để nộp bài (CREWZY_NOP_KET_QUA anh/video), làm ảnh mẫu hoặc dựng video.' } }
        : { error: 'Không lấy được file nào: ' + r.loi.map((x) => (x.ten || x.id) + ' — ' + x.ly_do).join('; ') };
    }
    const r = await listDrive(env, uid, { tim: a.tim, loai: a.loai, thu_muc: a.thu_muc, trang: a.trang }, run);
    return { data: { ...r, so_luong: r.files.length, ghi_chu: r.files.length ? 'Muốn dùng file nào: gọi lại CREWZY_DRIVE với lay = [id]. Mục loai "folder" là thư mục: xem bên trong bằng thu_muc = id.' : 'Không thấy ảnh/video phù hợp. Thử tim tên khác, hoặc thu_muc = "root" để xem My Drive.' } };
  } catch (e) {
    return { error: 'Không đọc được Google Drive: ' + String((e && e.message) || 'lỗi').slice(0, 160) + '. Nếu khách vừa đổi mật khẩu Google, cần nối lại Drive ở Kênh.' };
  }
}

