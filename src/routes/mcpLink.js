// Tạo link MCP riêng cho khách để dán vào Claude hoặc ChatGPT.
// Link trỏ về cổng /mcp/<token> của app; cổng gắn khoá Composio ở máy chủ, khách không thấy khoá.
// GET /api/mcp-link[?uid=<mã trình duyệt, chỉ dùng khi chưa bật đăng nhập Google>]
import { Composio } from '@composio/core';
import { TOOLKITS, MAX_ACCOUNTS_PER_TOOLKIT_CAP, userIdFor, safeDetail, getApiKey, signUpstream, resolveUid, createSession } from '../lib/common.js';
import { addLink, deviceLabel, makeShort, mcpOrigin } from '../lib/mcpLinks.js';
import { getFeatures } from '../lib/billing.js';

export default async (req, env) => {
  const url = new URL(req.url);
  const who = await resolveUid(req, env, url.searchParams.get('uid'));
  if (who.response) return who.response;
  const uid = who.uid;
  if (url.searchParams.get('app') === 'social') {
    const feat = await getFeatures(env, who.owner || uid, who.session && who.session.email).catch(() => null);
    if (feat && feat.mcp_social === false) return Response.json({ error: 'Gói Starter chưa có Kết nối AI (MCP). Nâng lên gói Pro để nối Claude của bạn.', nang_goi: true }, { status: 402 });
  }
  const apiKey = getApiKey(env);
  if (!apiKey) {
    return Response.json({ error: 'Máy chủ chưa có khoá COMPOSIO_API_KEY.' }, { status: 500 });
  }

  try {
    const composio = new Composio({ apiKey });
    const session = await createSession(composio, userIdFor(uid), {
      mcp: true,
      toolkits: TOOLKITS,
      multiAccount: { enable: true, maxAccountsPerToolkit: MAX_ACCOUNTS_PER_TOOLKIT_CAP },
      // Instant (Composio trả bằng ví của Giang) tắt cho link nối AI: cổng MCP không đo được tiền từng lần gọi để trừ credit khách.
      instant: false,
    });
    const upstream = session.mcp && session.mcp.url;
    if (!upstream) {
      return Response.json({ error: 'Composio không trả về link MCP.' }, { status: 502 });
    }
    // Mỗi link có mã riêng (thu hồi được ở Kết nối → AI của bạn), tên theo thiết bị tạo link.
    // ?app=social: link tạo từ chế độ Social → tên "Social AI · <thiết bị>" để cổng MCP giới thiệu đúng tên app với AI của khách.
    const label = deviceLabel(req.headers.get('user-agent'));
    const k = await addLink(env, uid, url.searchParams.get('app') === 'social' ? ('Social AI · ' + label).slice(0, 60) : label);
    const token = await signUpstream(upstream, apiKey, uid, k);
    const social = url.searchParams.get('app') === 'social';
    // Link ngắn (mã 10 ký tự) thay cho token dài; ?dai=1 vẫn trả link đầy đủ (dự phòng khi KV lỗi).
    const code = url.searchParams.get('dai') === '1' ? null : await makeShort(env, token).catch(() => null);
    const base = mcpOrigin(env, url.origin, social);
    return Response.json({ url: `${base}/mcp/${code || token}`, k, ngan: !!code });
  } catch (err) {
    console.error('mcp-link failed', err && err.message);
    return Response.json({ error: 'Không tạo được link nối AI, thử lại sau ít phút.', detail: safeDetail(err) }, { status: 502 });
  }
};

