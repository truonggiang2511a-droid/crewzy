// AI chữ dùng chung cho Social (29/11): Claude (khoá Anthropic của Giang) → lỗi/thiếu khoá thì DỰ PHÒNG Workers AI của Cloudflare (binding AI, trả theo tài khoản Cloudflare).
// AI_PROVIDER=cloudflare → chỉ dùng Workers AI (Giang thử vận hành tạm, không tốn khoá Anthropic). CF_TEXT_MODEL đổi model (mặc định Llama 3.3 70B fp8 fast,
// đa ngôn ngữ, đang hoạt động trên Workers AI 11/2026; dự phòng thứ hai GLM 4.7 Flash).
import { appAnthropic } from './ai.js';

export const CF_MODELS = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/zai-org/glm-4.7-flash'];
export const aiReady = (env) => !!(env.AI || env.ANTHROPIC_API_KEY || env.SOCIAL_HELP_KEY);
const useClaude = (env, key, provider) => !!key && String(provider || env.AI_PROVIDER || '').toLowerCase() !== 'cloudflare';
// Social AI tạm chạy Workers AI (29/11 chiều, Giang thử vận hành): SOCIAL_AI=claude để chuyển sang Claude (vẫn dự phòng Workers AI khi lỗi).
export const socialProvider = (env) => (String(env.SOCIAL_AI || '').toLowerCase() === 'claude' ? 'claude' : env.AI ? 'cloudflare' : 'claude');

function cfText(out) {
  if (!out) return '';
  if (typeof out === 'string') return out;
  if (typeof out.response === 'string') return out.response;
  if (out.response && typeof out.response === 'object') return JSON.stringify(out.response);
  const c = out.choices && out.choices[0];
  return (c && c.message && c.message.content) || (c && c.text) || '';
}

// schema: JSON Schema → JSON Mode của Workers AI (llama-3.3-70b hỗ trợ, docs developers.cloudflare.com/workers-ai/features/json-mode 29/11). Model không đáp được
// thì thử lại không schema (lỗi "JSON Mode couldn't be met").
async function viaCloudflare(env, { system, messages, max_tokens, schema }) {
  if (!env.AI) throw new Error('Máy chủ chưa có Workers AI.');
  const list = env.CF_TEXT_MODEL ? [env.CF_TEXT_MODEL, ...CF_MODELS] : CF_MODELS;
  const tries = schema ? [[list[0], true], ...list.map((m) => [m, false])] : list.map((m) => [m, false]);
  let last;
  for (const [model, json] of tries) {
    try {
      const out = await env.AI.run(model, { messages: [{ role: 'system', content: system }, ...messages], max_tokens, ...(json ? { response_format: { type: 'json_schema', json_schema: schema } } : {}) });
      const text = cfText(out).trim();
      if (text) return { text, via: 'cloudflare', model };
    } catch (e) { last = e; console.error('workers ai failed', model, e && e.message); }
  }
  throw last || new Error('Workers AI không trả lời.');
}

// messages: [{role:'user'|'assistant', content:string}] · trả {text, via, model, usage?}
export async function aiText(env, { system, messages, max_tokens = 800, model = 'claude-haiku-5-5', key, provider, schema }) {
  const k = key || env.ANTHROPIC_API_KEY;
  if (useClaude(env, k, provider)) {
    try {
      const res = await appAnthropic({ ...env, ANTHROPIC_API_KEY: k }).messages.create({ model, max_tokens, system, messages });
      const text = ((res.content || []).find((b) => b.type === 'text') || {}).text || '';
      if (text.trim()) return { text: text.trim(), via: 'claude', model, usage: res.usage };
    } catch (e) {
      console.error('claude failed, thử Workers AI', e && e.message);
      if (!env.AI) throw e;
    }
  }
  return viaCloudflare(env, { system, messages, max_tokens, schema });
}
