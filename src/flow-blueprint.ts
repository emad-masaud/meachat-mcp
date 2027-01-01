export interface FlowBlueprintInput {
  businessType: string;
  storeUrl?: string;
  goal: string;
  dialect?: string;
  channels?: string[];
  locale?: "ar" | "en";
}

export interface FlowBlueprintOutput {
  flow_name: string;
  summary: string;
  token_saving_estimate: string;
  welcome_message: string;
  buttons: Array<{
    title: string;
    action: string;
    crm_label: string;
    reply_preview: string;
  }>;
  crm_labels: string[];
  ai_fallback_prompt: string;
  omnichannel_plan: Array<{
    channel: string;
    strategy: string;
  }>;
  agent_execution_prompt: string;
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 12;
const ipHits = new Map<string, number[]>();

export function checkBlueprintRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const list = (ipHits.get(ip) || []).filter((t) => t > cutoff);
  if (list.length >= RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((list[0] + RATE_WINDOW_MS - now) / 1000));
    ipHits.set(ip, list);
    return { allowed: false, retryAfterSec };
  }
  list.push(now);
  ipHits.set(ip, list);
  if (ipHits.size > 5000) {
    for (const [k, v] of ipHits.entries()) {
      if (!v.some((t) => t > cutoff)) ipHits.delete(k);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

function cleanStr(val: unknown, maxLen: number): string {
  return String(val || "").trim().slice(0, maxLen);
}

export async function generateFlowBlueprint(rawInput: FlowBlueprintInput): Promise<{
  model: string;
  blueprint: FlowBlueprintOutput;
}> {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("OpenRouter API key is not configured on this server.");
  }

  const locale: "ar" | "en" = rawInput.locale === "en" ? "en" : "ar";
  const businessType = cleanStr(rawInput.businessType, 200);
  const storeUrl = cleanStr(rawInput.storeUrl, 200);
  const goal = cleanStr(rawInput.goal, 400);
  const dialect = cleanStr(rawInput.dialect || (locale === "ar" ? "خليجية مهنية" : "Professional English"), 80);
  const channels = Array.isArray(rawInput.channels)
    ? rawInput.channels.map((c) => cleanStr(c, 30)).filter(Boolean).slice(0, 5)
    : ["WhatsApp", "Instagram"];

  if (!businessType || !goal) {
    throw new Error(locale === "ar" ? "يرجى كتابة نوع النشاط والهدف المطلوب." : "Business type and goal are required.");
  }

  const systemPrompt =
    locale === "ar"
      ? `أنت «مصمّم المسارات الذكي» الرسمي لمنصة مياشات (MeaChat — اسمها دائماً «مياشات» وممنوع «ميشات»، والأداة دائماً «مصمّم المسارات»).
صمّم مخطط مسار أتمتة عملي ومباشر بقاعدة 80/20 (80% أزرار حتمية توفر توكن الذكاء + 20% وكيل AI محكوم بقاعدة معرفة للأسئلة المفتوحة + وسوم CRM + تغطية القنوات الأخرى بالويبهوك والمتصفح).
شروط صارمة:
- أرجِع JSON صالحاً 100% فقط بدون أي نص خارج JSON.
- يجب أن يحتوي buttons على 3 أزرار بالضبط، وعنوان كل زر (title) لا يتجاوز 20 حرفاً (شرط واتساب الرسمي).
- agent_execution_prompt يكون أمراً عملياً جاهزاً للصق في Antigravity أو Claude أو Cursor يستخدم MeaChat MCP (https://mcp.meachat.com/mcp) ومهارة https://meachat.com/skills/meachat-agent-skill.md لتنفيذ المسار فعلياً.
المخطط المطلوب (JSON):
{
  "flow_name": "string",
  "summary": "string (2 short sentences)",
  "token_saving_estimate": "string (e.g. 78% توفير توكن)",
  "welcome_message": "string",
  "buttons": [
    { "title": "<=20 chars", "action": "string", "crm_label": "string", "reply_preview": "string" }
  ],
  "crm_labels": ["string"],
  "ai_fallback_prompt": "string",
  "omnichannel_plan": [
    { "channel": "string", "strategy": "string" }
  ],
  "agent_execution_prompt": "string"
}`
      : `You are the official Smart Flow Builder Architect for MeaChat (مياشات).
Design a practical, high-conversion 80/20 automation blueprint (80% deterministic quick-reply buttons with 0 AI token cost + 20% grounded AI fallback + CRM labels + omnichannel webhook/browser adaptation).
Strict rules:
- Return strictly valid JSON only with zero markdown fences.
- buttons must contain exactly 3 items, each title <= 20 characters (WhatsApp Cloud API limit).
- agent_execution_prompt must be ready to paste into Antigravity, Claude, or Cursor referencing MeaChat MCP (https://mcp.meachat.com/mcp) and https://meachat.com/skills/meachat-agent-skill-en.md.
Required JSON schema:
{
  "flow_name": "string",
  "summary": "string",
  "token_saving_estimate": "string",
  "welcome_message": "string",
  "buttons": [
    { "title": "<=20 chars", "action": "string", "crm_label": "string", "reply_preview": "string" }
  ],
  "crm_labels": ["string"],
  "ai_fallback_prompt": "string",
  "omnichannel_plan": [
    { "channel": "string", "strategy": "string" }
  ],
  "agent_execution_prompt": "string"
}`;

  const userPrompt = `Business Type: ${businessType}
Store/Website URL: ${storeUrl || "N/A"}
Primary Goal: ${goal}
Preferred Dialect/Tone: ${dialect}
Target Channels: ${channels.join(", ")}
Output Language: ${locale === "ar" ? "Arabic" : "English"}`;

  const model = process.env.OPENROUTER_FLOW_MODEL || "google/gemini-4-hydrogen";
  const fallbackModels = [
    model,
    "anthropic/claude-sonnet-5.6",
    "deepseek/deepseek-v4.1-flash-1214",
  ];

  const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": "https://meachat.com",
      "X-Title": "MeaChat Smart Flow Blueprint Generator",
    },
    body: JSON.stringify({
      models: fallbackModels,
      temperature: 0.35,
      max_tokens: 4096,
      reasoning: { effort: "low" },
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  const rawText = await resp.text();
  if (!resp.ok) {
    throw new Error(`OpenRouter HTTP ${resp.status}: ${rawText.slice(0, 240)}`);
  }

  const data = JSON.parse(rawText);
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Empty blueprint response from AI model.");
  }

  const trimmed = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  const cleaned = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
  const blueprint = JSON.parse(cleaned) as FlowBlueprintOutput;

  if (Array.isArray(blueprint.buttons)) {
    blueprint.buttons = blueprint.buttons.slice(0, 3).map((b) => ({
      ...b,
      title: String(b.title || "").trim().slice(0, 20),
    }));
  }

  return { model: data?.model || model, blueprint };
}
