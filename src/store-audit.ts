export interface StoreAuditRequest {
  business_url?: string;
  business_name?: string;
  business_type?: string;
  monthly_inquiries?: number;
  avg_order_sar?: number;
  ad_spend_sar?: number;
  channels?: string[];
  goal?: string;
  locale?: "ar" | "en";
}

export interface StoreAuditResponse {
  ok: true;
  detected_site: {
    url: string;
    title: string;
    platform: string;
    has_whatsapp_link: boolean;
  } | null;
  score: number;
  monthly_lost_revenue_sar: number;
  projected_lift_percent: number;
  summary_ar: string;
  summary_en: string;
  gaps: Array<{ title: string; impact: string; fix: string }>;
  recommended_flow: {
    name: string;
    trigger: string;
    steps: string[];
  };
  whatsapp_templates: Array<{
    name: string;
    use_case: string;
    body: string;
  }>;
  recommended_plan: {
    name: string;
    reason: string;
  };
  generated_at: string;
  cached: boolean;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 20;
const auditRateHits = new Map<string, number[]>();
const auditCache = new Map<string, { expires: number; data: StoreAuditResponse }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

export function checkStoreAuditRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const list = (auditRateHits.get(ip) || []).filter((t) => t > cutoff);
  if (list.length >= RATE_MAX) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((list[0] + RATE_WINDOW_MS - now) / 1000)) };
  }
  list.push(now);
  auditRateHits.set(ip, list);
  return { allowed: true, retryAfterSec: 0 };
}

function isPublicHttpUrl(raw: string): URL | null {
  try {
    const cleaned = raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`;
    const u = new URL(cleaned);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      /^(\d+\.){3}\d+$/.test(h) ||
      h.includes(":")
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

async function inspectPublicSite(
  rawUrl?: string
): Promise<{ url: string; title: string; description: string; platform: string; has_whatsapp_link: boolean } | null> {
  if (!rawUrl || rawUrl.trim().length < 4) return null;
  const parsed = isPublicHttpUrl(rawUrl);
  if (!parsed) return null;

  try {
    const resp = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "MeaChatAuditBot/1.0 (+https://meachat.com/ar/audit/)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!resp.ok) {
      return { url: parsed.toString(), title: parsed.hostname, description: "", platform: "Web", has_whatsapp_link: false };
    }
    const html = (await resp.text()).slice(0, 60_000);
    const titleMatch = html.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
    const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,260})["']/i);
    const lower = html.toLowerCase();

    let platform = "Custom Website";
    if (lower.includes("salla.sa") || lower.includes("cdn.salla.sa") || lower.includes("salla-theme")) platform = "Salla (سلة)";
    else if (lower.includes("zid.store") || lower.includes("zid.sa") || lower.includes("media.zid.store")) platform = "Zid (زد)";
    else if (lower.includes("cdn.shopify.com") || lower.includes("shopify")) platform = "Shopify";
    else if (lower.includes("woocommerce") || lower.includes("wp-content")) platform = "WooCommerce / WordPress";

    const hasWa = lower.includes("wa.me/") || lower.includes("api.whatsapp.com") || lower.includes("whatsapp");
    return {
      url: parsed.toString(),
      title: (titleMatch?.[1] || parsed.hostname).replace(/\s+/g, " ").trim(),
      description: (descMatch?.[1] || "").replace(/\s+/g, " ").trim(),
      platform,
      has_whatsapp_link: hasWa,
    };
  } catch {
    return { url: parsed.toString(), title: parsed.hostname, description: "", platform: "Web", has_whatsapp_link: false };
  }
}

export async function runMeaChatStoreAudit(req: StoreAuditRequest): Promise<StoreAuditResponse> {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("OpenRouter API key is not configured.");
  }

  const businessType = String(req.business_type || "متجر إلكتروني (سلة / زد)").trim().slice(0, 80);
  const businessName = String(req.business_name || "").trim().slice(0, 80);
  const businessUrl = String(req.business_url || "").trim().slice(0, 180);
  const monthlyInquiries = Math.min(Math.max(Number(req.monthly_inquiries) || 600, 10), 1_000_000);
  const avgOrderSar = Math.min(Math.max(Number(req.avg_order_sar) || 250, 10), 500_000);
  const adSpendSar = Math.min(Math.max(Number(req.ad_spend_sar) || 3000, 0), 5_000_000);
  const channels = Array.isArray(req.channels) && req.channels.length
    ? req.channels.map((c) => String(c).slice(0, 30)).slice(0, 6)
    : ["WhatsApp", "Instagram"];
  const goal = String(req.goal || "رفع معدل التحويل واسترداد السلات المتروكة").trim().slice(0, 140);
  const locale: "ar" | "en" = req.locale === "en" ? "en" : "ar";

  const cacheKey = `${locale}|${businessUrl.toLowerCase()}|${businessType.toLowerCase()}|${monthlyInquiries}|${avgOrderSar}|${adSpendSar}|${channels.join(",")}`;
  const hit = auditCache.get(cacheKey);
  if (hit && hit.expires > Date.now()) {
    return { ...hit.data, cached: true };
  }

  const site = await inspectPublicSite(businessUrl);

  const systemPrompt = `You are MeaChat's (مياشات) Senior WhatsApp Commerce & Conversion Rate Auditor.
Analyze the merchant's store/business metrics and return a high-impact, realistic, evidence-based audit showing:
- Current WhatsApp/Omnichannel conversion leakage (in SAR)
- Realistic projected conversion lift % with MeaChat Cloud API + «مصمّم المسارات» (Flow Builder) + AI Agent (80% deterministic / 20% AI architecture)
- 3 specific conversion gaps & fixes
- 1 custom ready-to-build flow for «مصمّم المسارات»
- 3 ready-to-copy WhatsApp message templates (natural Saudi/Gulf Arabic if locale is "ar", crisp English if "en")
- Best MeaChat plan fit (Starter, Growth, Pro, or Agency)

CRITICAL BRAND RULES:
- Always write «مياشات» in Arabic (NEVER «ميشات»).
- Always write «مصمّم المسارات» for Flow Builder.
- Return STRICT valid JSON only with this exact schema:
{
  "score": number (35 to 82),
  "monthly_lost_revenue_sar": number,
  "projected_lift_percent": number (22 to 65),
  "summary_ar": "2-3 concise punchy Arabic sentences summarizing the audit finding and immediate revenue opportunity",
  "summary_en": "2-3 concise English sentences summarizing the audit finding and opportunity",
  "gaps": [
    { "title": "string", "impact": "string", "fix": "string" },
    { "title": "string", "impact": "string", "fix": "string" },
    { "title": "string", "impact": "string", "fix": "string" }
  ],
  "recommended_flow": {
    "name": "string",
    "trigger": "string",
    "steps": ["step 1", "step 2", "step 3", "step 4"]
  },
  "whatsapp_templates": [
    { "name": "string", "use_case": "string", "body": "ready-to-send WhatsApp message with {{name}} / {{order_url}} placeholders" },
    { "name": "string", "use_case": "string", "body": "ready-to-send message" },
    { "name": "string", "use_case": "string", "body": "ready-to-send message" }
  ],
  "recommended_plan": {
    "name": "Starter | Growth | Pro",
    "reason": "1 concise sentence explaining why"
  }
}`;

  const userPrompt = `Output language for gaps/flow/templates/plan: ${locale === "ar" ? "Arabic (natural Gulf/Saudi business Arabic)" : "English"}
Business Name: ${businessName || site?.title || "Unspecified"}
Business Type / Vertical: ${businessType}
Public Site Inspection: ${site ? JSON.stringify(site) : "None provided"}
Monthly Inquiries / Chats: ${monthlyInquiries}
Average Order Value (SAR): ${avgOrderSar}
Monthly Paid Ad Spend (SAR): ${adSpendSar}
Active Channels: ${channels.join(", ")}
Primary Goal: ${goal}`;

  const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": "https://meachat.com",
      "X-Title": "MeaChat AI Conversion & WhatsApp Auditor",
    },
    body: JSON.stringify({
      models: ["google/gemini-4-hydrogen", "deepseek/deepseek-v4.1-flash-1214"],
      temperature: 0.35,
      max_tokens: 4096,
      reasoning: { effort: "low" },
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!resp.ok) {
    throw new Error(`AI audit upstream error (${resp.status})`);
  }
  const raw = (await resp.json()) as any;
  const content = String(raw?.choices?.[0]?.message?.content || "").trim();
  const s = content.indexOf("{");
  const e = content.lastIndexOf("}");
  if (s < 0 || e <= s) {
    throw new Error("Invalid AI audit response format");
  }
  const parsed = JSON.parse(content.slice(s, e + 1)) as any;

  const result: StoreAuditResponse = {
    ok: true,
    detected_site: site
      ? {
          url: site.url,
          title: site.title,
          platform: site.platform,
          has_whatsapp_link: site.has_whatsapp_link,
        }
      : null,
    score: Math.min(Math.max(Number(parsed.score) || 58, 15), 95),
    monthly_lost_revenue_sar: Math.max(Math.round(Number(parsed.monthly_lost_revenue_sar) || avgOrderSar * monthlyInquiries * 0.08), 500),
    projected_lift_percent: Math.min(Math.max(Number(parsed.projected_lift_percent) || 38, 10), 85),
    summary_ar: String(parsed.summary_ar || ""),
    summary_en: String(parsed.summary_en || ""),
    gaps: Array.isArray(parsed.gaps) ? parsed.gaps.slice(0, 4) : [],
    recommended_flow: parsed.recommended_flow || { name: "مسار التحويل الذكي", trigger: "رسالة واتساب أو سلة متروكة", steps: [] },
    whatsapp_templates: Array.isArray(parsed.whatsapp_templates) ? parsed.whatsapp_templates.slice(0, 4) : [],
    recommended_plan: parsed.recommended_plan || { name: "Growth", reason: "الأفضل لربط سلة وأتمتة الواتساب." },
    generated_at: new Date().toISOString(),
    cached: false,
  };

  auditCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, data: result });
  if (auditCache.size > 300) {
    const firstKey = auditCache.keys().next().value;
    if (firstKey) auditCache.delete(firstKey);
  }
  return result;
}
