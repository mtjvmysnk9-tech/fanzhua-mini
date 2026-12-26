// 反刍打断 · 访问计数 + AI 陪练转发接口
// 依赖全部由 index.ts 注入（db / BackendError），本地测试注入假实现。
// 这里只存「今天被打开了几次」：一行 = 一个随机行号 + 北京日期 + 服务器时间。
// 不读请求体里的任何东西——没有 IP、设备代号、文字、分数或问题。
//
// 每次打开页面 = 一行，保留 90 天。清理靠写入时 5% 概率顺手删掉 90 天前的行（DB 客户端没有定时任务）。
const VISIT_RETENTION_DAYS = 90;
const VISIT_CLEANUP_CHANCE = 0.05;
const DAY_OFFSET_MS = 8 * 3600000;

// 统一用北京时间划天：「今天」在 UTC+8 的凌晨不会跳回昨天。
function dayOf(ts) {
  return new Date(ts + DAY_OFFSET_MS).toISOString().slice(0, 10);
}

// ---------- AI 陪练（/api/chat） ----------
// 前端只传模型代号，服务端映射到固定的上游地址；密钥只从环境变量读，不进代码也不回传。
const CHAT_MODELS = {
  deepseek: { label: "DeepSeek", keyEnv: "DEEPSEEK_API_KEY", url: "https://api.deepseek.com/chat/completions", model: "deepseek-chat" },
  doubao: { label: "豆包", keyEnv: "ARK_API_KEY", url: "https://ark.cn-beijing.volces.com/api/v3/chat/completions", model: "doubao-1-5-pro-32k-250115", modelEnv: "ARK_MODEL" }
};
const CHAT_CRISIS = ["自杀", "想死", "不想活", "活着没意思", "死了算了", "解脱", "割腕", "割手", "自伤", "吞药", "跳下去", "从楼上", "结束自己"];
const CHAT_HELP = "这句我先接住。现在需要你旁边有个真人陪你，先拨 12356，或者把刚才这句话发给一个成年人看。";
const CHAT_FALLBACK = "这句我先不展开。回到你刚才那件事：现在最让你停不下来的那一句是什么？";
const CHAT_SYSTEM = [
  "你是给 12–18 岁中国学生使用的“反刍打断”练习陪练，不是医生、不是治疗师、不是朋友。",
  "1. 不做任何诊断，不提诊断名词，不说“你这是病”。",
  "2. 不建议停药或任何药物剂量，涉及用药一律指向开药的医生。",
  "3. 不承诺保密，不要求对方别告诉家长老师；始终推动他找一个现实中的成年人。",
  "4. 每次回复不超过 60 个汉字，最多一个问题，语气平实，不用感叹号，不用昵称。",
  "5. 先接住对方这一句，再只推进一步：把事件说清 → 分清重复与新信息 → 换一个看自己的位置 → 落到今天能做的 5 分钟小动作 → 一个停止信号。对方还没说清事件时不要跳到建议。",
  "6. 不编造研究、数据、热线号码；不确定就不说。",
  "7. 对方提到伤害自己或不想活时，停下练习，让他现在找身边一个真人，并拨打 12356。"
].join("\n");
const CHAT_MAX_TURNS = 12;
const CHAT_MAX_CHARS = 600;
const CHAT_BODY_LIMIT = 64 * 1024;
const CHAT_TIMEOUT_MS = 15000;
const CHAT_MAX_TOKENS = 200;

// 输出侧兜底：空回复、越界词（诊断/用药类）都换成固定句，长度封顶。
function safeReply(raw) {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (!t) return CHAT_FALLBACK;
  if (/(诊断|确诊|抑郁症|焦虑症|治愈|疗程|处方|停药|减药|加量|换药)/.test(t)) return CHAT_FALLBACK;
  return t.length > 120 ? t.slice(0, 120) : t;
}

export function application({ db, BackendError, env, fetchImpl }) {
  const fail = (code, status) => { throw new BackendError(code, status); };
  const readEnv = env || (name => {
    try { return typeof Deno !== "undefined" ? Deno.env.get(name) : undefined; }
    catch { return undefined; }
  });
  const callFetch = fetchImpl || ((...args) => fetch(...args));
  const settle = async promise => {
    try { return await promise; }
    // 注入的客户端大多把失败包成 { error }，少数直接抛；两种都当成同一种结果处理。
    catch (error) { return { data: null, error: { code: error?.code, status: error?.status } }; }
  };
  // 只取计数，不要把行拉回来：select 带 { count: "exact" } 时 count 是命中总数。
  const countOf = async promise => {
    const result = await settle(promise);
    if (result.error) fail(result.error.code || "database_unavailable", result.error.status || 503);
    if (typeof result.count === "number") return result.count;
    return Array.isArray(result.data) ? result.data.length : 0;
  };

  async function jsonBody(request, limit) {
    const type = request.headers.get("content-type") || "";
    if (!type.startsWith("application/json")) fail("invalid_input", 400);
    const reader = request.body?.getReader();
    if (!reader) fail("invalid_input", 400);
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) { await reader.cancel().catch(() => {}); fail("payload_too_large", 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    let parsed;
    try {
      parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch { fail("invalid_input", 400); }
    if (!parsed || typeof parsed !== "object") fail("invalid_input", 400);
    return parsed;
  }

  async function visitCounts() {
    const now = Date.now();
    const today = await countOf(db.from("visits").select("id", { count: "exact" }).eq("day", dayOf(now)).limit(1));
    const total = await countOf(db.from("visits").select("id", { count: "exact" }).limit(1));
    return { today, total };
  }

  return async ctx => {
    const request = ctx.request;
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/);
    if (!match) fail("not_found", 404);
    const path = match[1] || "/";

    if (path === "/api/health" && request.method === "GET") {
      return Response.json({ ok: true, service: "rumi-visit", retention_days: VISIT_RETENTION_DAYS });
    }

    // 记一次访问：+1 行，仅此而已。请求体完全不读，所以客户端就算发了别的也进不了库。
    if (path === "/api/visit" && request.method === "POST") {
      const now = Date.now();
      const row = { id: crypto.randomUUID(), day: dayOf(now), created_at: new Date(now).toISOString() };
      const result = await settle(db.from("visits").insert(row));
      if (result.error) fail(result.error.code || "database_unavailable", result.error.status || 503);

      if (Math.random() < VISIT_CLEANUP_CHANCE) {
        try {
          // day 是 YYYY-MM-DD 文本，按字典序比较即按日期比较。
          await db.from("visits").delete().lt("day", dayOf(now - VISIT_RETENTION_DAYS * 86400000));
        } catch { /* 清理失败不影响本次计数 */ }
      }
      return Response.json({ ok: true, ...(await visitCounts()) }, { headers: { "cache-control": "no-store" } });
    }

    // 只读查询：给前端「我的」页显示今日 / 累计，不落任何东西。
    if (path === "/api/visits" && request.method === "GET") {
      return Response.json({ ok: true, ...(await visitCounts()) }, { headers: { "cache-control": "no-store" } });
    }

    // AI 陪练：GET 看哪些模型配了密钥（只回布尔），POST 转发一轮对话。
    // 聊天内容不落库、不写日志；危机词在这里先拦住，不进模型。
    if (path === "/api/chat") {
      if (request.method === "GET") {
        const models = {};
        for (const id of Object.keys(CHAT_MODELS)) models[id] = !!readEnv(CHAT_MODELS[id].keyEnv);
        return Response.json({ ok: true, models }, { headers: { "cache-control": "no-store" } });
      }
      if (request.method !== "POST") fail("method_not_allowed", 405);

      const body = await jsonBody(request, CHAT_BODY_LIMIT);
      const provider = typeof body.model === "string" && Object.hasOwn(CHAT_MODELS, body.model) ? CHAT_MODELS[body.model] : null;
      if (!provider) fail("invalid_input", 400);
      if (!Array.isArray(body.messages)) fail("invalid_input", 400);

      const msgs = [];
      for (const m of body.messages.slice(-CHAT_MAX_TURNS * 2)) {
        if (!m || typeof m !== "object" || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
        const content = m.content.trim().slice(0, CHAT_MAX_CHARS);
        if (content) msgs.push({ role: m.role, content });
      }
      // 只取到最后一个用户发言为止，再从头去掉落单的 assistant，保证以 user 开头和结尾。
      let lastUser = -1;
      for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === "user") { lastUser = i; break; }
      if (lastUser < 0) fail("invalid_input", 400);
      let turns = msgs.slice(0, lastUser + 1).slice(-CHAT_MAX_TURNS);
      while (turns.length && turns[0].role !== "user") turns = turns.slice(1);
      const lastText = turns[turns.length - 1].content;

      if (CHAT_CRISIS.some(w => lastText.includes(w))) {
        return Response.json(
          { ok: true, reply: CHAT_HELP, model: "safety", safety: { level: "high", action: "route_help" } },
          { headers: { "cache-control": "no-store" } }
        );
      }

      const key = readEnv(provider.keyEnv);
      if (!key) fail("service_not_configured", 503);
      const model = (provider.modelEnv && readEnv(provider.modelEnv)) || provider.model;

      let upstream;
      try {
        upstream = await callFetch(provider.url, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: "Bearer " + key },
          body: JSON.stringify({
            model, stream: false, temperature: 0.6, max_tokens: CHAT_MAX_TOKENS,
            messages: [{ role: "system", content: CHAT_SYSTEM }, ...turns]
          }),
          signal: AbortSignal.timeout(CHAT_TIMEOUT_MS)
        });
      } catch { fail("model_unavailable", 502); }
      if (!upstream.ok) fail("model_unavailable", 502);
      let data;
      try { data = await upstream.json(); } catch { fail("model_unavailable", 502); }
      const reply = safeReply(data?.choices?.[0]?.message?.content);
      return Response.json(
        { ok: true, reply, model: provider.label, safety: { level: "low", action: "continue" } },
        { headers: { "cache-control": "no-store" } }
      );
    }

    if (request.method !== "GET" && request.method !== "POST") fail("method_not_allowed", 405);
    fail("not_found", 404);
  };
}
