// Cổng MCP: khách dán https://<site>/mcp/<token> vào Claude / ChatGPT / Gemini / Grok.
// Cổng kiểm tra chữ ký token rồi chuyển tiếp yêu cầu MCP tới phiên Composio (gắn x-api-key ở máy chủ, khách không thấy khoá).
// Với token v2 (có mã khách), cổng còn:
//   - initialize: chèn "instructions" = cách làm việc + Brain thương hiệu + app đã kết nối + Skill từng app
//   - tools/list: thêm công cụ CREWZY_TAO_ANH, CREWZY_BRAIN vào danh sách công cụ Composio
//   - tools/call CREWZY_*: tự chạy trong Worker (không gửi Composio)
//   - máy chủ MCP khách nối ở Kết nối → MCP khác (OpenArt, Apify, Metricool…): thêm công cụ m<id4>_<tool> vào tools/list,
//     tools/call chạy thẳng tới máy chủ đó (token OAuth giữ ở Crewzy), ảnh/video lưu thành link /api/media cố định
import { Composio } from '@composio/core';
import { linkAllowed, touchLink, listLinks, SHORT_RE, resolveShort, linkIsSocialCached } from '../lib/mcpLinks.js';
import { SOCIAL_UI_URI, socialUiHtml } from '../lib/socialUi.js';
import { socialTargets, socialApprove } from '../lib/postNow.js';
import { listSkills, skillsBlock } from '../lib/skills.js';
import { APP_NAME, getApiKey, verifyUpstreamToken, userIdFor } from '../lib/common.js';
import { skillText, appBySlug } from '../lib/catalog.js';
import { getBrand, brandText } from '../lib/brand.js';
import { CREWZY_TOOL_DEFS, isCrewzyTool, runCrewzyTool, imageShortcut } from '../lib/crewzyTools.js';
import { UI_URI, publishUiHtml, publishTool } from '../lib/publish.js';
import { recordActivity } from '../lib/activity.js';
import { MCP_PROMPTS } from '../lib/jobs.js';
import { APP_ONLY_TOOLS, MCP_MEDIA_FREE } from '../lib/workflows.js';
import { billingOn, gate, makeMeter, getFeatures, applyFeatures } from '../lib/billing.js';
import { postQuota, mediaQuota, planNote } from '../lib/quota.js';
import { memBlock, MEM_RULE } from '../lib/memory.js';
import { loadExternalTools, callExternalTool, EXTERNAL_TOOL_RE, listServers } from '../lib/mcpServers.js';
import { collectMedia } from '../lib/media.js';
import { BRAND_TOOL, brandTool, activeUid, listBrands, ownerOf, multiExecuteAs, listConnectionsAs } from '../lib/mcpBrand.js';

const plain = (status, text) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

// Công cụ Crewzy đưa ra link MCP. CREWZY_TAO_VIDEO, CREWZY_CHO chỉ dùng trong Trợ lý AI của app (APP_ONLY_TOOLS):
// không liệt kê VÀ không cho gọi thẳng qua MCP (gọi đúng tên vẫn bị chặn, tránh tốn tiền làm video / treo Worker).
// MCP Apps (Claude, ChatGPT): CREWZY_XEM_NOI_DUNG vẽ bảng duyệt ngay trong chat (ui://crewzy/duyet.html); bảng gọi được CREWZY_DUYET_HANG_LOAT.
const UI_META = { CREWZY_XEM_NOI_DUNG: { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] } }, CREWZY_NOP_KET_QUA: { ui: { resourceUri: UI_URI, visibility: ['model', 'app'] } }, CREWZY_DUYET_HANG_LOAT: { ui: { visibility: ['model', 'app'] } } };
// Link Social AI: bảng Social AI (đặt lịch xổ Fanpage, xem trước video) hiện khi xem nội dung VÀ ngay khi AI nộp bài/video.
const SOCIAL_UI_META = { CREWZY_XEM_NOI_DUNG: { ui: { resourceUri: SOCIAL_UI_URI, visibility: ['model', 'app'] } }, CREWZY_NOP_KET_QUA: { ui: { resourceUri: SOCIAL_UI_URI, visibility: ['model', 'app'] } }, CREWZY_DUYET_HANG_LOAT: { ui: { visibility: ['model', 'app'] } } };
const MCP_TOOLS_SOCIAL = CREWZY_TOOL_DEFS.filter((t) => !APP_ONLY_TOOLS.includes(t.function.name)).map((t) => ({ name: t.function.name, description: t.function.description, inputSchema: t.function.parameters, ...(SOCIAL_UI_META[t.function.name] ? { _meta: SOCIAL_UI_META[t.function.name] } : {}) }));
const MCP_TOOLS = CREWZY_TOOL_DEFS.filter((t) => !APP_ONLY_TOOLS.includes(t.function.name)).map((t) => ({ name: t.function.name, description: t.function.description, inputSchema: t.function.parameters, ...(UI_META[t.function.name] ? { _meta: UI_META[t.function.name] } : {}) }));
const MCP_TOOL_NAMES = new Set(MCP_TOOLS.map((t) => t.name));
// MỘT BẢNG DUY NHẤT (29/11 tối, Giang: "làm xong chỉ một bảng, sửa lại cũng chỉ bảng này"): bảng đã hiện tự gọi công cụ này (chỉ bảng gọi được,
// AI không thấy: visibility app) mỗi vài giây để tự cập nhật bài AI vừa sửa. Nộp lại / xem lại bài đã có bảng → bảng mới ẩn (KV bang:<uid>).
const REFRESH_TOOL = { name: 'CREWZY_LAM_MOI_BANG', description: 'Bảng duyệt tự làm mới nội dung các bài đang hiện (chỉ bảng gọi).',
  inputSchema: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' } } }, required: ['ids'] }, _meta: { ui: { visibility: ['app'] } } };
const BOARD_TTL = 24 * 3600 * 1000;
async function boardSeen(env, uid) {
  const v = await env.KV.get('bang:' + uid, { type: 'json' }).catch(() => null);
  return (v && v.ids) || {};
}
async function markBoard(env, uid, ids, seen) {
  const t = Date.now();
  const keep = Object.entries(seen || {}).filter(([, at]) => t - at < BOARD_TTL).sort((a, b) => b[1] - a[1]).slice(0, 60);
  const next = Object.fromEntries(keep);
  ids.forEach((id) => { next[id] = t; });
  await env.KV.put('bang:' + uid, JSON.stringify({ ids: next }), { expirationTtl: 86400 }).catch(() => {});
}
const onBoard = (seen, ids, ms) => ids.length > 0 && ids.every((id) => seen[id] && Date.now() - seen[id] < ms);

// Tên AI của khách ghi lúc initialize (aiseen:<uid>) — để phiếu việc ghi "Claude nhận việc" thay vì "AI của bạn".
async function seenAi(env, uid) {
  try { const v = await env.KV.get('aiseen:' + uid, { type: 'json' }); return (v && v.ten) || 'AI của bạn'; } catch (e) { return 'AI của bạn'; }
}

async function connectedApps(env, uid) {
  try {
    const composio = new Composio({ apiKey: getApiKey(env) });
    const res = await composio.connectedAccounts.list({ userIds: [userIdFor(uid)], statuses: ['ACTIVE'], limit: 100 });
    return [...new Set((res.items || []).map((i) => i.toolkit && i.toolkit.slug).filter(Boolean))];
  } catch (e) {
    console.error('mcp list connected failed', e && e.message);
    return [];
  }
}

// Link tạo từ chế độ Social (tên "Social AI · …") → AI của khách gọi app là Social AI, ưu tiên đăng bài + skill + lệnh mẫu.
const SOCIAL_INTRO = 'Khách dùng SOCIAL AI (bản gọn của Crewzy cho đăng bài, chăm sóc khách, tăng doanh thu); khi nói với khách hãy gọi là Social AI. Social AI có: Thương hiệu (CREWZY_BRAIN, CREWZY_LUU_BRAIN), Thư viện ảnh/video thật (CREWZY_KHO, tải lên CREWZY_TAI_LEN), Google Drive của khách (CREWZY_DRIVE: xem rồi lay [id] về Thư viện để đăng/làm nội dung), mẫu tham khảo mã V/A/G/N/L/T (CREWZY_BRAIN {ma}), skill đã lưu mã S (CREWZY_SKILL), lệnh mẫu mã P, duyệt và đăng giờ vàng (bảng hiện khi CREWZY_NOP_KET_QUA → CREWZY_DUYET_HANG_LOAT), khách tiềm năng (CREWZY_BAO_LEAD). Khách gõ mã (P3, S2, V1…) là đủ để bạn biết phải làm gì. '
  + 'LÀM XONG bài/ảnh/video: nộp bằng CREWZY_NOP_KET_QUA (trang_thai cho_duyet, kèm media + kenh) → bảng Social AI tự hiện trong chat để khách xem trước, xổ chọn Fanpage và giờ đăng. NỘP MỘT LẦN: nhiều bài thì gom bài 2, 3… vào bai_khac trong cùng lần gọi; KHÔNG gọi thêm CREWZY_XEM_NOI_DUNG (ra bảng trùng), chỉ dùng nó khi khách hỏi bài chờ duyệt cũ. Khách bảo sửa: nộp lại với đúng id, bảng ở trên tự cập nhật, không có bảng mới. '
  + 'Khách bảo "đăng ngay" (hoặc bấm trên bảng): gọi CREWZY_DUYET_HANG_LOAT cach dang_ngay → Social AI đăng Fanpage và Instagram NGAY bằng code (vài giây, nhiều trang/tài khoản cách nhau 2 phút), bạn KHÔNG tự đăng Facebook/Instagram bằng công cụ khác; chỉ tự đăng kênh khác khi kết quả ghi ban_tu_dang. '
  + 'Logo, màu, ảnh thật lấy từ website khách nằm trong Mẫu tham khảo (mã L/T/V) và mục Nhận diện của CREWZY_BRAIN: làm ảnh/video luôn giữ đúng logo và màu đó.';
async function linkIsSocial(env, linkUid, k) {
  if (!linkUid || !k) return false;
  const d = await listLinks(env, linkUid).catch(() => null);
  const l = d && (d.links || []).find((x) => x.k === k);
  return !!(l && /^Social AI/.test(l.ten || ''));
}

async function buildInstructions(env, uid, social) {
  const [slugs, brand, servers, brands, saved] = await Promise.all([connectedApps(env, uid), getBrand(env, uid).catch(() => null), listServers(env, uid).catch(() => []), listBrands(env, ownerOf(uid)).catch(() => []), listSkills(env, uid)]);
  const names = slugs.map((s) => (appBySlug(s) || { name: s }).name);
  const parts = [
    ...(social ? [SOCIAL_INTRO] : []),
    `Bạn đang làm việc cho một doanh nghiệp qua ${APP_NAME}. Dùng công cụ Composio để làm việc thật trên các app khách đã kết nối:`,
    'tìm công cụ bằng COMPOSIO_SEARCH_TOOLS → chạy bằng COMPOSIO_MULTI_EXECUTE_TOOL. ' + MCP_MEDIA_FREE,
    'Luôn trả lời bằng tiếng Việt. Trước khi đăng bài, gửi tin/email cho người khác, xoá dữ liệu hay chi tiền quảng cáo: tóm tắt và hỏi người dùng đồng ý.',
    'Không bịa giá, số liệu; không đưa số điện thoại khách lên bài công khai. Làm ra kết quả thật (bài đăng, ảnh, báo cáo), không đẩy việc về cho người dùng.',
    'Quy trình chuẩn: khi chạy một quy trình (hoặc phiếu việc có quy_trinh), gọi CREWZY_QUY_TRINH với id để lấy đúng các bước, kiểm tra app thiếu và làm đúng thứ tự. Lệnh nhanh: prompts qt_<mã>.',
    'Phiếu việc: khách giao việc trong Crewzy → xem bằng CREWZY_VIEC_CAN_LAM. Làm xong MỌI sản phẩm (bài viết, báo cáo, kịch bản, danh sách khách, ảnh/video, file bạn tạo bằng skill của mình) thì nộp về Crewzy bằng CREWZY_NOP_KET_QUA (ghi nguoi_lam là tên của bạn) để khách duyệt, đăng và xem báo cáo. Việc khách đã duyệt (da_duyet): đăng/gửi rồi nộp lại trạng thái da_dang kèm link. Khách bảo "đăng luôn" ngay trong cuộc trò chuyện thì đó là đồng ý: đăng ngay rồi nộp phiếu trạng thái da_dang kèm link (không cần chờ duyệt trong Crewzy).',
    ...(brands.length > 1 ? ['# Nhiều thương hiệu\nTài khoản này có ' + brands.length + ' thương hiệu: ' + brands.map((b) => b.ten).join('; ') + '. Brain bên dưới là của thương hiệu đang làm. Khách nhắc thương hiệu khác thì gọi CREWZY_THUONG_HIEU (xem → chon) trước khi làm; đừng nói là không có thương hiệu đó. Không dùng COMPOSIO_REMOTE_WORKBENCH để đăng bài khi đang làm thương hiệu phụ.'] : []),
    '# Brain thương hiệu\n' + (brandText(brand) || 'Chưa điền (người dùng điền ở trang Brain thương hiệu của Crewzy). Hỏi khi cần.'),
    '# App đã kết nối\n' + (names.length ? names.join(', ') : 'Chưa có. Người dùng kết nối ở trang Kết nối của Crewzy.'),
  ];
  if (servers.length) {
    parts.push('# Máy chủ MCP đã nối trong Crewzy\n' + servers.map((x) => `${x.name}: công cụ có tiền tố m${x.id.slice(1, 5)}_`).join('; ')
      + '\nGọi thẳng các công cụ này (Crewzy giữ đăng nhập). Kết quả có ảnh/video thì dùng link trong media_crewzy để đăng hoặc nộp phiếu (link gốc của nhà cung cấp hay hết hạn).');
  }
  const skills = skillText(slugs);
  if (skills) parts.push('# Skill từng app\n' + skills);
  const note = planNote(await getFeatures(env, uid).catch(() => null));
  if (note) parts.push(note);
  parts.push(skillsBlock(saved));
  const mem = await memBlock(env, uid).catch(() => '');
  parts.push(MEM_RULE + (mem ? '\n' + mem : ''));
  return { text: parts.join('\n'), names };
}

// Sửa kết quả JSON-RPC trong phản hồi của Composio (JSON thường hoặc SSE "data: {...}").
function rewriteRpc(text, contentType, id, fn) {
  const patch = (obj) => { if (obj && obj.id === id && obj.result) fn(obj.result); return obj; };
  if ((contentType || '').includes('text/event-stream')) {
    return text.split('\n').map((line) => {
      if (!line.startsWith('data:')) return line;
      try { return 'data: ' + JSON.stringify(patch(JSON.parse(line.slice(5).trim()))); } catch (e) { return line; }
    }).join('\n');
  }
  try { return JSON.stringify(patch(JSON.parse(text))); } catch (e) { return text; }
}

// Tên thân thiện cho AI của khách từ clientInfo.name (claude-ai, claude-code, openai-mcp, codex-mcp-client, cursor…).
function aiName(raw) {
  const n = String(raw || '').toLowerCase();
  if (n.includes('claude-code') || n.includes('claude code')) return 'Claude Code';
  if (n.includes('claude')) return 'Claude';
  if (n.includes('codex')) return 'Codex';
  if (n.includes('openai') || n.includes('chatgpt')) return 'ChatGPT';
  if (n.includes('gemini')) return 'Gemini';
  if (n.includes('grok') || n.includes('xai')) return 'Grok';
  if (n.includes('cursor')) return 'Cursor';
  return raw ? String(raw).slice(0, 30) : 'AI của bạn';
}

export default async (request, env, ctx) => {
  const apiKey = getApiKey(env);
  if (!apiKey) return plain(500, 'Máy chủ chưa có khoá COMPOSIO_API_KEY.');
  const reqUrl = new URL(request.url);
  const seg = reqUrl.pathname.replace(/^\/mcp\//, '').split('/')[0];
  // Link ngắn /mcp/<mã 10 ký tự> → token gốc (KV mcps:<mã>), rồi kiểm chữ ký như link dài.
  const token = SHORT_RE.test(seg) ? await resolveShort(env, seg) : seg;
  if (!token) return plain(403, 'Link nối AI không hợp lệ hoặc đã bị đổi.');
  const upstream = await verifyUpstreamToken(token, apiKey);
  if (!upstream) return plain(403, 'Link nối AI không hợp lệ hoặc đã bị đổi.');
  if (upstream.protocol !== 'https:' || !upstream.hostname.endsWith('composio.dev')) return plain(403, 'Link nối AI không trỏ tới Composio.');
  const linkUid = upstream.crewzyUid || null;
  // Bật gói: link v1 (không có mã khách) không tính được credit → bắt tạo link mới. Link đã thu hồi → từ chối.
  if (!linkUid && billingOn(env)) return plain(403, 'Link nối AI này đã cũ. Vào Crewzy → Kết nối → AI của bạn để tạo link mới.');
  if (linkUid && !(await linkAllowed(env, linkUid, upstream.crewzyLink).catch(() => true))) {
    return plain(403, 'Link nối AI này đã bị thu hồi. Vào Crewzy → Kết nối → AI của bạn để tạo link mới rồi nối lại.');
  }
  // Thương hiệu đang làm (Agency): AI chọn bằng CREWZY_THUONG_HIEU, lưu theo từng link. Mọi việc phía Crewzy dùng mã của thương hiệu đó.
  const uid = linkUid ? await activeUid(env, linkUid, upstream.crewzyLink) : null;
  const otherBrand = !!uid && uid !== linkUid;

  let bodyBuf = null;
  let rpc = null;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    bodyBuf = await request.arrayBuffer();
    if (uid) { try { rpc = JSON.parse(new TextDecoder().decode(bodyBuf)); } catch (e) { rpc = null; } }
  }
  if (Array.isArray(rpc)) rpc = null; // gói nhiều yêu cầu: chuyển thẳng, không thêm phần Crewzy

  // Câu lệnh mẫu (MCP prompts): Claude Code hiện thành /mcp__crewzy__<tên>.
  if (rpc && (rpc.method === 'prompts/list' || rpc.method === 'prompts/get')) {
    const sid = { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } };
    if (rpc.method === 'prompts/list') {
      return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { prompts: MCP_PROMPTS.map((p) => ({ name: p.name, title: p.title, description: p.description })) } }, sid);
    }
    const p = MCP_PROMPTS.find((x) => x.name === (rpc.params && rpc.params.name));
    if (!p) return Response.json({ jsonrpc: '2.0', id: rpc.id, error: { code: -32602, message: 'Không có câu lệnh này' } }, sid);
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { description: p.description, messages: [{ role: 'user', content: { type: 'text', text: p.text } }] } }, sid);
  }

  // Tài nguyên giao diện (MCP Apps): bảng duyệt nội dung. Crewzy tự trả lời, không gửi Composio.
  if (rpc && (rpc.method === 'resources/list' || rpc.method === 'resources/read' || rpc.method === 'resources/templates/list')) {
    const sid = { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } };
    const res0 = { uri: UI_URI, name: 'Bảng duyệt nội dung Crewzy', mimeType: 'text/html;profile=mcp-app' };
    const res1 = { uri: SOCIAL_UI_URI, name: 'Social AI · xem trước và đặt lịch đăng', mimeType: 'text/html;profile=mcp-app' };
    if (rpc.method === 'resources/templates/list') return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { resourceTemplates: [] } }, sid);
    if (rpc.method === 'resources/list') return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { resources: [res0, res1] } }, sid);
    const want = rpc.params && rpc.params.uri;
    if (want !== UI_URI && want !== SOCIAL_UI_URI) return Response.json({ jsonrpc: '2.0', id: rpc.id, error: { code: -32002, message: 'Không có tài nguyên này' } }, sid);
    // Ảnh/video trong bảng nằm ở /api/media của site chính và (nếu có) tên miền Social AI riêng.
    const domains = [...new Set([env.PUBLIC_ORIGIN || reqUrl.origin, reqUrl.origin, ...(env.SOCIAL_MCP_ORIGIN ? [String(env.SOCIAL_MCP_ORIGIN).replace(/\/+$/, '')] : [])])];
    const meta = { ui: { csp: { resourceDomains: domains, connectDomains: [] }, prefersBorder: false } };
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { contents: [want === SOCIAL_UI_URI ? { ...res1, text: socialUiHtml(), _meta: meta } : { ...res0, text: publishUiHtml(), _meta: meta }] } }, sid);
  }

  // Chọn thương hiệu đang làm (miễn phí, không qua cổng gói).
  if (rpc && rpc.method === 'tools/call' && rpc.params && linkUid && rpc.params.name === BRAND_TOOL.name) {
    const out = await brandTool(env, linkUid, upstream.crewzyLink, rpc.params.arguments || {}, reqUrl.origin).catch((e) => ({ error: String((e && e.message) || e) }));
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: out.error ? 'Lỗi: ' + out.error : JSON.stringify(out.data) }], isError: !!out.error } }, { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } });
  }

  // Tính năng theo gói: ảnh Đẹp chỉ từ gói Tăng trưởng (hạ xuống Nhanh trước khi trừ credit).
  if (rpc && rpc.method === 'tools/call' && rpc.params && uid && rpc.params.name === 'CREWZY_TAO_ANH') {
    const feat = await getFeatures(env, uid).catch(() => null);
    // Ảnh thật trước (giống Trợ lý Crewzy): trả ảnh thật trong Kho thay vì vẽ ảnh giả, không trừ credit.
    const sc = await imageShortcut(env, uid, rpc.params.arguments || {}, feat).catch(() => null);
    if (sc) return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: JSON.stringify(sc) }] } }, { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } });
    const fx = applyFeatures(rpc.params.name, rpc.params.arguments || {}, feat);
    rpc.params.arguments = fx.args;
  }

  // Bảng duyệt tự làm mới (không tính credit, không ghi hoạt động, không ghi KV).
  if (rpc && rpc.method === 'tools/call' && rpc.params && uid && rpc.params.name === REFRESH_TOOL.name) {
    const ids = Array.isArray((rpc.params.arguments || {}).ids) ? rpc.params.arguments.ids.map(String).slice(0, 40) : [];
    const pv = ids.length ? await publishTool(env, uid, reqUrl.origin, 'CREWZY_XEM_NOI_DUNG', { ids, chi_moi: false }).catch(() => null) : null;
    const data = { bai: (pv && pv.data && pv.data.bai) || [] };
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: JSON.stringify({ so_bai: data.bai.length }) }], structuredContent: data } }, { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } });
  }

  // Hạn mức gói (23/11): bài đăng mỗi nền tảng/ngày, ảnh AI Crewzy/ngày — AI của khách đăng qua COMPOSIO_MULTI_EXECUTE_TOOL hoặc gọi thẳng.
  if (rpc && rpc.method === 'tools/call' && rpc.params && uid && /^(COMPOSIO_MULTI_EXECUTE_TOOL|CREWZY_TAO_ANH|CREWZY_DUNG_VIDEO)$|_(POST|PUBLISH|UPLOAD|SHARE)/i.test(rpc.params.name || '')) {
    const featQ = await getFeatures(env, uid).catch(() => null);
    const over = (await mediaQuota(env, uid, featQ, rpc.params.name).catch(() => null)) || (await postQuota(env, uid, featQ, rpc.params.name, rpc.params.arguments || {}).catch(() => null));
    if (over) return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: 'Lỗi: ' + over }], isError: true } }, { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } });
  }

  // Gói và credit (khi bật): mọi tools/call cần gói còn hạn; công cụ tốn tiền trừ credit TRƯỚC khi chạy (kể cả gửi sang Composio).
  // initialize / tools/list vẫn cho qua để bước "Kết nối AI" lúc bắt đầu ghi nhận được AI của khách.
  if (rpc && rpc.method === 'tools/call' && rpc.params && uid && billingOn(env) && !(isCrewzyTool(rpc.params.name) && !MCP_TOOL_NAMES.has(rpc.params.name))) {
    const sid = { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } };
    const fail = (text) => Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: 'Lỗi: ' + text }], isError: true } }, sid);
    const blocked = await gate(env, uid).catch((e) => { console.error('gateway gate failed', e && e.message); return null; });
    if (blocked) return fail(`${blocked.error} Mở ${reqUrl.origin}/goi.html để thanh toán. Báo khách điều này, không thử lại công cụ.`);
    const meter = await makeMeter(env, uid).catch(() => null);
    const no = meter ? await meter.tool(rpc.params.name, rpc.params.arguments || {}) : null;
    if (no) return fail(no + ` (${reqUrl.origin}/goi.html)`);
  }

  // Màn Kết quả: ghi việc AI của khách làm qua link nối AI (ghi lúc gọi, không chờ kết quả).
  if (rpc && rpc.method === 'tools/call' && rpc.params && uid) {
    const rec = recordActivity(env, uid, rpc.params.name, rpc.params.arguments || {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(rec); else await rec;
  }

  // Công cụ của Crewzy: tự trả lời, không gửi Composio.
  if (rpc && rpc.method === 'tools/call' && rpc.params && isCrewzyTool(rpc.params.name)) {
    if (!MCP_TOOL_NAMES.has(rpc.params.name)) {
      const msg = APP_ONLY_TOOLS.includes(rpc.params.name)
        ? `Lỗi: ${rpc.params.name} chỉ có trong Trợ lý AI của Crewzy (dùng credit của app), AI nối qua link MCP không gọi được. Làm video bằng app đã nối (HyperFrames, OpenArt…) hoặc nhờ khách mở Trợ lý AI trong Crewzy.`
        : `Lỗi: Không có công cụ ${rpc.params.name}.`;
      return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: msg }], isError: true } }, { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } });
    }
    const social = /^CREWZY_(XEM_NOI_DUNG|NOP_KET_QUA|DUYET_HANG_LOAT)$/.test(rpc.params.name) && (await linkIsSocialCached(env, linkUid, upstream.crewzyLink).catch(() => false));
    const sidH = { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } };
    // Social AI: duyệt từ chat → tách từng Fanpage/kênh, lệch 2 phút, "đăng ngay" thì Social AI đăng Facebook ngay bằng code.
    if (rpc.params.name === 'CREWZY_DUYET_HANG_LOAT' && (social || Array.isArray((rpc.params.arguments || {}).dich))) {
      const out = await socialApprove(env, uid, rpc.params.arguments || {}, await seenAi(env, uid).catch(() => 'AI của bạn')).catch((e) => ({ error: String((e && e.message) || e) }));
      const result = { content: [{ type: 'text', text: out.error ? 'Lỗi: ' + out.error : JSON.stringify(out.data) }], isError: !!out.error };
      if (!out.error) result.structuredContent = out.data;
      return Response.json({ jsonrpc: '2.0', id: rpc.id, result }, sidH);
    }
    const needApps = rpc.params.name === 'CREWZY_BRAIN' || rpc.params.name === 'CREWZY_QUY_TRINH';
    const slugs = needApps ? await connectedApps(env, uid) : [];
    const names = slugs.map((s) => (appBySlug(s) || { name: s }).name);
    const out = await runCrewzyTool(env, { uid, origin: reqUrl.origin, name: rpc.params.name, args: rpc.params.arguments || {}, connectedNames: names, connected: slugs, surface: 'mcp',
      agent: rpc.params.name === 'CREWZY_VIEC_CAN_LAM' ? await seenAi(env, uid) : 'AI của bạn' });
    const text = out.error ? 'Lỗi: ' + out.error : JSON.stringify(out.data);
    const result = { content: [{ type: 'text', text }], isError: !!out.error };
    if (!out.error && rpc.params.name === 'CREWZY_XEM_NOI_DUNG') {
      // Xem lại bài đang có bảng (trong 1 giờ) → không vẽ bảng trùng, bảng ở trên tự cập nhật.
      const seen = await boardSeen(env, uid);
      const ids = ((out.data && out.data.bai) || []).map((b) => b.id);
      if (onBoard(seen, ids, 3600 * 1000)) {
        result.structuredContent = { bai: [], an: true };
        result.content = [{ type: 'text', text: JSON.stringify({ so_bai: ids.length, bang: 'Các bài này ĐANG HIỆN trên bảng duyệt ở trên (bảng tự cập nhật). Không vẽ bảng mới; bảo khách xem bảng ở trên.' }) }];
      } else {
        result.structuredContent = out.data;
        if (ids.length) await markBoard(env, uid, ids, seen);
      }
    }
    // MỘT BẢNG DUYỆT CHO MỖI LẦN NỘP (29/11 tối): CREWZY_NOP_KET_QUA (cả link Crewzy và Social AI) vẽ luôn mọi bài vừa nộp (bài chính + bai_khac).
    // Nộp trạng thái khác cho_duyet (đã đăng, báo cáo xong) → không có bai → bảng tự ẩn (structuredContent {bai: [], an: true}).
    if (!out.error && rpc.params.name === 'CREWZY_NOP_KET_QUA') {
      try {
        const ids = out.data && out.data.trang_thai === 'cho_duyet' ? (out.data.ids || [out.data.id]).filter(Boolean) : [];
        const seen = ids.length ? await boardSeen(env, uid) : {};
        if (onBoard(seen, ids, BOARD_TTL)) {
          // Sửa bài đã có bảng → không xổ bảng mới; bảng cũ tự làm mới trong vài giây.
          result.structuredContent = { bai: [], an: true, nop: out.data };
          result.content = [{ type: 'text', text: JSON.stringify({ ...out.data, bang: 'Đã cập nhật bài trên bảng duyệt ở trên (bảng tự làm mới). Không gọi CREWZY_XEM_NOI_DUNG, không nộp lại.' }) }];
        } else {
          const pv = ids.length ? await publishTool(env, uid, reqUrl.origin, 'CREWZY_XEM_NOI_DUNG', { ids, chi_moi: false }) : null;
          result.structuredContent = pv && pv.data && pv.data.bai && pv.data.bai.length ? { ...pv.data, nop: out.data } : { bai: [], an: true, nop: out.data };
          if (result.structuredContent.bai.length) await markBoard(env, uid, ids, seen);
        }
      } catch (e) { console.error('submit ui data failed', e && e.message); }
    }
    // Bảng Social AI: thêm danh sách Fanpage/kênh để xổ chọn, tên thương hiệu.
    if (!out.error && social && result.structuredContent && result.structuredContent.bai && result.structuredContent.bai.length) {
      try {
        const [dich, brand] = await Promise.all([socialTargets(env, uid).catch(() => []), getBrand(env, uid).catch(() => null)]);
        result.structuredContent = { ...result.structuredContent, social: true, thuong_hieu: (brand && brand.name) || '', dich: dich.map((t) => ({ id: t.id, ten: t.ten, nen: t.nen })) };
      } catch (e) { console.error('social ui data failed', e && e.message); }
    }
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result }, { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } });
  }

  // Công cụ của máy chủ MCP khách đã nối trong Crewzy.
  if (rpc && rpc.method === 'tools/call' && rpc.params && EXTERNAL_TOOL_RE.test(rpc.params.name || '')) {
    const sid = { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } };
    const out = await callExternalTool(env, uid, rpc.params.name, rpc.params.arguments || {});
    if (out.error) return Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: 'Lỗi: ' + out.error }], isError: true } }, sid);
    const raw = out.raw || {};
    const content = Array.isArray(raw.content) ? raw.content.slice() : [{ type: 'text', text: JSON.stringify(raw).slice(0, 12000) }];
    try {
      const media = await collectMedia(env, uid, reqUrl.origin, raw, new Set(), out.tool);
      if (media.length) content.push({ type: 'text', text: JSON.stringify({ media_crewzy: media.map((m) => ({ loai: m.kind, link: m.link })) }) });
    } catch (e) { console.error('gateway media failed', e && e.message); }
    const result = { content, isError: !!raw.isError };
    if (raw.structuredContent) result.structuredContent = raw.structuredContent;
    return Response.json({ jsonrpc: '2.0', id: rpc.id, result }, sid);
  }

  // Đang làm cho thương hiệu khác thương hiệu của link: phiên Composio của link là tài khoản cũ → chạy công cụ bằng tài khoản thương hiệu đã chọn.
  if (otherBrand && rpc && rpc.method === 'tools/call' && rpc.params) {
    const sid = { headers: { 'mcp-session-id': request.headers.get('mcp-session-id') || '' } };
    const reply = (out) => Response.json({ jsonrpc: '2.0', id: rpc.id, result: { content: [{ type: 'text', text: out.error ? 'Lỗi: ' + out.error : JSON.stringify(out.data) }], isError: !!out.error } }, sid);
    if (rpc.params.name === 'COMPOSIO_MULTI_EXECUTE_TOOL') return reply(await multiExecuteAs(env, uid, rpc.params.arguments || {}));
    if (rpc.params.name === 'COMPOSIO_MANAGE_CONNECTIONS') {
      const listed = await listConnectionsAs(env, uid, rpc.params.arguments || {});
      if (listed) return reply(listed);
      return reply({ error: `Đang làm cho thương hiệu khác thương hiệu chính: nối app cho thương hiệu này tại ${reqUrl.origin}/ket-noi.html (chọn đúng thương hiệu ở ô chọn doanh nghiệp trước). Gửi khách link này.` });
    }
  }

  const headers = new Headers();
  for (const name of ['content-type', 'accept', 'mcp-session-id', 'mcp-protocol-version', 'last-event-id']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('x-api-key', apiKey);
  const init = { method: request.method, headers };
  if (bodyBuf) init.body = bodyBuf;

  const res = await fetch(upstream.toString(), init);
  const out = new Headers();
  for (const name of ['content-type', 'mcp-session-id', 'cache-control', 'mcp-protocol-version']) {
    const value = res.headers.get(name);
    if (value) out.set(name, value);
  }

  const wantsPatch = rpc && (rpc.method === 'initialize' || rpc.method === 'tools/list') && res.ok;
  if (!wantsPatch) return new Response(res.body, { status: res.status, headers: out });

  const text = await res.text();
  const ct = res.headers.get('content-type') || '';
  let patched = text;
  if (rpc.method === 'tools/list') {
    const ext = await loadExternalTools(env, uid).catch((e) => { console.error('gateway ext tools failed', e && e.message); return { defs: [] }; });
    const extTools = ext.defs.map((d) => ({ name: d.function.name, description: d.function.description, inputSchema: d.function.parameters }));
    const socialL = await linkIsSocialCached(env, linkUid, upstream.crewzyLink).catch(() => false);
    patched = rewriteRpc(text, ct, rpc.id, (result) => { result.tools = [...(result.tools || []), ...(socialL ? MCP_TOOLS_SOCIAL : MCP_TOOLS), BRAND_TOOL, REFRESH_TOOL, ...extTools]; });
  } else {
    // Ghi lại AI của khách vừa nối (Văn phòng → Bộ não hiện "Claude hoạt động 5 phút trước"). Chỉ ghi lúc initialize để đỡ tốn lượt ghi KV.
    const ci = (rpc.params && rpc.params.clientInfo) || {};
    ctx && ctx.waitUntil && ctx.waitUntil(env.KV.put('aiseen:' + uid, JSON.stringify({ ten: aiName(ci.name), luc: new Date().toISOString() }), { expirationTtl: 60 * 86400 }).catch(() => {}));
    ctx && ctx.waitUntil && ctx.waitUntil(touchLink(env, linkUid, upstream.crewzyLink, aiName(ci.name)).catch(() => {}));
    const isSocial = await linkIsSocial(env, linkUid, upstream.crewzyLink);
    const ins = await buildInstructions(env, uid, isSocial);
    patched = rewriteRpc(text, ct, rpc.id, (result) => {
      result.instructions = [result.instructions, ins.text].filter(Boolean).join('\n\n');
      result.serverInfo = { ...(result.serverInfo || {}), name: isSocial ? 'Social AI' : APP_NAME + ' (Composio)' };
      result.capabilities = { ...(result.capabilities || {}), prompts: { listChanged: false }, resources: { ...((result.capabilities || {}).resources || {}) } };
    });
  }
  out.delete('content-length');
  return new Response(patched, { status: res.status, headers: out });
};
