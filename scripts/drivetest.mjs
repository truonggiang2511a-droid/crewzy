// Google Drive cho Social AI: xem file, lấy về Thư viện (R2 giả + D1 giả), công cụ CREWZY_DRIVE. Chạy: node scripts/drivetest.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { listDrive, importDrive, driveTool, downloadLink, DRIVE_TOOL_DEFS } from '../src/lib/drive.js';
import { listItems } from '../src/lib/library.js';
import { CREWZY_TOOL_DEFS } from '../src/lib/crewzyTools.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../migrations/0003_library.sql', import.meta.url), 'utf8'));
const DB = { prepare(sql) { let p = []; const s = { bind(...a) { p = a.map((v) => (v === undefined ? null : v)); return s; },
  async run() { const r = db.prepare(sql).run(...p); return { meta: { changes: Number(r.changes) } }; },
  async first() { return db.prepare(sql).get(...p) ?? null; }, async all() { return { results: db.prepare(sql).all(...p) }; } }; return s; } };
const r2 = new Map();
const MEDIA = { async put(k, v, o) { r2.set(k, { v: new Uint8Array(await new Response(v).arrayBuffer()), ct: o.httpMetadata.contentType }); }, async head(k) { return r2.has(k) ? {} : null; } };
const env = { DB, MEDIA };
const O = 'https://crewzy.test';

// Xem: q đúng cú pháp Drive, đọc được files bọc trong data.response_data
const calls = [];
const run = async (e, uid, slug, args) => {
  calls.push({ slug, args });
  if (slug === 'GOOGLEDRIVE_FIND_FILE') return { successful: true, data: { response_data: { nextPageToken: 'tok2', files: [
    { id: 'folder00001', name: 'Video nhà Bình Chánh', mimeType: 'application/vnd.google-apps.folder' },
    { id: 'video000001abc', name: 'review-can-1.mp4', mimeType: 'video/mp4', size: '5242880', thumbnailLink: 'https://lh3.googleusercontent.com/x' },
    { id: 'photo000001abc', name: "mat tien.jpg", mimeType: 'image/jpeg', size: '2048' },
  ] } } };
  if (slug === 'GOOGLEDRIVE_DOWNLOAD_FILE') {
    if (args.fileId === 'docs00000001x') return { successful: true, data: {} };
    return { successful: true, data: { downloaded_file_content: { name: args.fileId + '.bin', mimetype: args.fileId.startsWith('video') ? 'video/mp4' : 'image/jpeg', s3url: 'https://s3.test/' + args.fileId } } };
  }
  throw new Error('không mong đợi ' + slug);
};
let r = await listDrive(env, 'u1', { thu_muc: 'root', loai: 'all' }, run);
assert.equal(r.files.length, 3);
assert.deepEqual(r.files.map((f) => f.loai), ['folder', 'video', 'image']);
assert.equal(r.files[1].size, 5242880);
assert.equal(r.trang_sau, 'tok2');
assert.match(calls[0].args.q, /'root' in parents/);
assert.match(calls[0].args.q, /mimeType = 'application\/vnd.google-apps.folder'/, 'trong thư mục có thư mục con');
await listDrive(env, 'u1', { tim: "nhà o'neil", loai: 'video' }, run);
assert.match(calls[1].args.q, /name contains 'nhà o\\'neil'/, 'thoát dấu nháy');
assert.doesNotMatch(calls[1].args.q, /folder/, 'tìm toàn Drive chỉ ảnh/video');
assert.match(calls[1].args.q, /video\//);

// Link tải: nhiều kiểu bọc
assert.equal(downloadLink({ data: { downloaded_file_content: { s3url: 'https://a.test/1' } } }).url, 'https://a.test/1');
assert.equal(downloadLink({ data: JSON.stringify({ downloaded_file_content: 'https://a.test/2' }) }).url, 'https://a.test/2');
assert.equal(downloadLink({ data: { x: 1 } }), null);

// Lấy về: link tải tạm trả octet-stream → lấy loại từ Drive; lưu R2 + Thư viện nguồn drive
const fetcher = async (u) => new Response(new Uint8Array(1234), { headers: { 'content-type': 'application/octet-stream', 'content-length': '1234' } });
const out = await importDrive(env, 'u1', O, [
  { id: 'video000001abc', ten: 'review-can-1.mp4', mime: 'video/mp4', size: 1234 },
  { id: 'photo000001abc', ten: 'mat tien.jpg' },
  { id: 'big0000000001', ten: 'qua-lon.mp4', size: 200 * 1024 * 1024 },
  { id: 'docs00000001x', ten: 'bang-gia' },
  'xấu',
], { run, fetcher });
assert.equal(out.da_lay.length, 2);
assert.equal(out.da_lay[0].loai, 'video');
assert.match(out.da_lay[0].link, /^https:\/\/crewzy\.test\/api\/media\/.+\.mp4$/);
assert.equal(out.da_lay[1].loai, 'image', 'ảnh không có mime từ Drive → dùng mimetype của link tải');
assert.equal(out.loi.length, 2, 'quá 95MB + Google Docs');
assert.match(out.loi[0].ly_do, /95MB/);
const lib = await listItems(env, 'u1');
assert.equal(lib.length, 2);
assert.ok(lib.every((i) => i.source === 'drive'));
assert.equal([...r2.values()][0].ct, 'video/mp4');

// Công cụ cho AI: chưa nối → hướng dẫn nối; đã nối → xem + lấy
const no = await driveTool(env, 'u1', O, {}, { connected: ['facebook'] });
assert.match(no.error, /chưa nối Google Drive/i);
const see = await driveTool(env, 'u1', O, { tim: 'review' }, { connected: ['googledrive'], run });
assert.equal(see.data.so_luong, 3);
const take = await driveTool(env, 'u1', O, { lay: ['photo000001abc'], ghi_chu: 'mặt tiền' }, { connected: ['googledrive'], run, fetcher });
assert.equal(take.data.da_lay.length, 1);
const fail = await driveTool(env, 'u1', O, { lay: ['docs00000001x'] }, { connected: ['googledrive'], run, fetcher });
assert.match(fail.error, /Không lấy được/);
assert.ok(CREWZY_TOOL_DEFS.some((t) => t.function.name === 'CREWZY_DRIVE'), 'AI thấy công cụ');
assert.equal(DRIVE_TOOL_DEFS.length, 1);

console.log('drivetest OK');
