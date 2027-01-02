export interface MarketSearchRequest {
  query: string;
  category?: "all" | "cars" | "real_estate" | "electronics" | "jobs" | "furniture";
  city?: string;
  includeValuation?: boolean;
  locale?: "ar" | "en";
}

export interface ExternalMarketCard {
  id: string;
  title: string;
  snippet: string;
  url: string;
  domain: string;
  source_name_ar: string;
  source_name_en: string;
  source_color: string;
  category: string;
  extracted_price_sar: number | null;
  city_hint: string;
  published_hint: string;
}

export interface MarketValuation {
  estimated_min_sar: number | null;
  estimated_max_sar: number | null;
  fair_market_sar: number | null;
  confidence: "high" | "medium" | "low";
  summary_ar: string;
  summary_en: string;
  barter_tip_ar: string;
  barter_tip_en: string;
}

export interface MarketSearchResponse {
  ok: true;
  query: string;
  category: string;
  city: string;
  cached: boolean;
  refreshed_at: string;
  total_external: number;
  results: ExternalMarketCard[];
  valuation: MarketValuation | null;
}

const SEARXNG_URL = (process.env.SEARXNG_URL || "http://127.0.0.1:8899").replace(/\/+$/, "");

const CATEGORY_CONFIG: Record<
  string,
  { keywordsAr: string; preferredDomains: string[]; labelAr: string }
> = {
  all: {
    keywordsAr: "السعودية حراج السوق المفتوح",
    preferredDomains: ["haraj.com.sa", "opensooq.com", "aqar.fm", "syarah.com", "motory.com", "bayut.sa", "soum.sa"],
    labelAr: "السوق السعودي",
  },
  cars: {
    keywordsAr: "للبيع السعودية حراج سيارة موتري",
    preferredDomains: ["haraj.com.sa", "syarah.com", "motory.com", "opensooq.com", "ksacar.com", "yallamotor.com"],
    labelAr: "السيارات",
  },
  real_estate: {
    keywordsAr: "عقار السعودية شقة فيلا ارض عقار بيوت حراج",
    preferredDomains: ["aqar.fm", "bayut.sa", "haraj.com.sa", "opensooq.com", "propertyfinder.sa"],
    labelAr: "العقارات",
  },
  electronics: {
    keywordsAr: "مستعمل جديد السعودية حراج سوم السوق المفتوح",
    preferredDomains: ["haraj.com.sa", "soum.sa", "opensooq.com", "extra.com", "jarir.com", "noon.com", "amazon.sa"],
    labelAr: "الأجهزة والإلكترونيات",
  },
  jobs: {
    keywordsAr: "وظائف السعودية الرياض جدة الدمام بيت إنديد وظيفة",
    preferredDomains: ["bayt.com", "indeed.com", "linkedin.com", "ewdifh.com", "wadhefa.com", "tanqeeb.com"],
    labelAr: "الوظائف",
  },
  furniture: {
    keywordsAr: "أثاث مستعمل جديد السعودية حراج السوق المفتوح",
    preferredDomains: ["haraj.com.sa", "opensooq.com"],
    labelAr: "الأثاث والمنوعات",
  },
};

const SOURCE_MAP: Array<{ match: string; ar: string; en: string; color: string }> = [
  { match: "haraj.com.sa", ar: "حراج", en: "Haraj", color: "#15803D" },
  { match: "opensooq.com", ar: "السوق المفتوح", en: "OpenSooq", color: "#0284C7" },
  { match: "aqar.fm", ar: "عقار", en: "Aqar", color: "#059669" },
  { match: "bayut.sa", ar: "بيوت", en: "Bayut", color: "#16A34A" },
  { match: "syarah.com", ar: "سيارة", en: "Syarah", color: "#EA580C" },
  { match: "motory.com", ar: "موتري", en: "Motory", color: "#DC2626" },
  { match: "soum.sa", ar: "سوم", en: "Soum", color: "#7C3AED" },
  { match: "bayt.com", ar: "بيت.كوم", en: "Bayt", color: "#2563EB" },
  { match: "indeed.com", ar: "إنديد", en: "Indeed", color: "#1D4ED8" },
  { match: "linkedin.com", ar: "لينكدإن", en: "LinkedIn", color: "#0A66C2" },
  { match: "ewdifh.com", ar: "أي وظيفة", en: "Ewdifh", color: "#0D9488" },
  { match: "wadhefa.com", ar: "وظيفة", en: "Wadhefa", color: "#0F766E" },
  { match: "jarir.com", ar: "جرير", en: "Jarir", color: "#E11D48" },
  { match: "extra.com", ar: "إكسترا", en: "eXtra", color: "#0369A1" },
  { match: "amazon.sa", ar: "أمازون السعودية", en: "Amazon SA", color: "#D97706" },
  { match: "noon.com", ar: "نون", en: "Noon", color: "#CA8A04" },
];

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 35;
const rateHits = new Map<string, number[]>();

export function checkMarketSearchRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const list = (rateHits.get(ip) || []).filter((t) => t > cutoff);
  if (list.length >= RATE_MAX) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((list[0] + RATE_WINDOW_MS - now) / 1000)) };
  }
  list.push(now);
  rateHits.set(ip, list);
  return { allowed: true, retryAfterSec: 0 };
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const searchCache = new Map<string, { expires: number; data: MarketSearchResponse }>();

function detectSource(urlStr: string): { domain: string; ar: string; en: string; color: string } {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    for (const s of SOURCE_MAP) {
      if (host === s.match || host.endsWith("." + s.match)) {
        return { domain: host, ar: s.ar, en: s.en, color: s.color };
      }
    }
    return { domain: host, ar: host, en: host, color: "#475569" };
  } catch {
    return { domain: "web", ar: "السوق", en: "Market", color: "#475569" };
  }
}

function toWesternDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function extractPriceSar(text: string): number | null {
  const normalized = toWesternDigits(text);
  const patterns = [
    /(\d{1,3}(?:,\d{3})+|\d{3,7})\s*(?:ريال|ر\.س|SAR|رس)/i,
    /(?:السعر|بسعر|من|بـ)\s*[:：]?\s*(\d{1,3}(?:,\d{3})+|\d{3,7})/,
  ];
  for (const re of patterns) {
    const m = normalized.match(re);
    if (m && m[1]) {
      const n = Number(m[1].replace(/,/g, ""));
      if (Number.isFinite(n) && n >= 50 && n <= 20_000_000) return n;
    }
  }
  return null;
}

function detectCityHint(text: string, fallbackCity: string): string {
  const cities = ["الرياض", "جدة", "الدمام", "الخبر", "مكة", "المدينة", "القصيم", "بريدة", "أبها", "تبوك", "الطائف", "الجبيل", "الأحساء", "حائل"];
  for (const c of cities) {
    if (text.includes(c)) return c;
  }
  return fallbackCity || "السعودية";
}

async function querySearxng(q: string): Promise<Array<{ title: string; url: string; content: string; publishedDate?: string }>> {
  const params = new URLSearchParams({
    q,
    format: "json",
    engines: "startpage,duckduckgo",
  });
  const resp = await fetch(`${SEARXNG_URL}/search?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as any;
  if (!Array.isArray(data?.results)) return [];
  return data.results
    .filter((r: any) => typeof r?.url === "string" && /^https:\/\/[^/]+/.test(r.url))
    .map((r: any) => ({
      title: String(r.title || "").trim(),
      url: String(r.url).trim(),
      content: String(r.content || "").trim(),
      publishedDate: r.publishedDate ? String(r.publishedDate) : "",
    }));
}

async function estimateMarketValuation(
  query: string,
  category: string,
  city: string,
  cards: ExternalMarketCard[]
): Promise<MarketValuation | null> {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey || category === "jobs") return null;

  const snippetDigest = cards
    .slice(0, 8)
    .map((c, idx) => `${idx + 1}. [${c.source_name_ar}] ${c.title} | price=${c.extracted_price_sar ?? "n/a"} | ${c.snippet.slice(0, 140)}`)
    .join("\n");

  const systemPrompt = `أنت خبير تسعير وتقييم سوقي ذكي في منصة ميامارت (MeaMart) للسوق السعودي.
بناءً على استعلام المستخدم والنتائج الحية من الأسواق السعودية، قدّر نطاق السعر السوقي العادل بالريال السعودي (SAR) ونصيحة تبادل/بدل عملية.
أرجع JSON صالحاً فقط:
{
  "estimated_min_sar": number or null,
  "estimated_max_sar": number or null,
  "fair_market_sar": number or null,
  "confidence": "high" | "medium" | "low",
  "summary_ar": "جملتان مختصرتان بلهجة سعودية مهنية عن متوسط السعر في السوق",
  "summary_en": "2 concise English sentences on Saudi market pricing",
  "barter_tip_ar": "نصيحة عملية عن البدل أو الفرق النقدي المناسب",
  "barter_tip_en": "Practical trade-in / swap tip"
}`;

  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://meamart.com",
        "X-Title": "MeaMart AI Market Valuation",
      },
      body: JSON.stringify({
        models: ["google/gemini-4-hydrogen", "deepseek/deepseek-v4.1-flash-1214"],
        temperature: 0.25,
        max_tokens: 1800,
        reasoning: { effort: "low" },
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `الاستعلام: ${query}\nالقسم: ${category}\nالمدينة: ${city || "السعودية"}\nنتائج السوق الحية:\n${snippetDigest || "لا توجد نتائج مباشرة"}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(18000),
    });

    if (!resp.ok) return null;
    const raw = (await resp.json()) as any;
    const content = String(raw?.choices?.[0]?.message?.content || "").trim();
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const parsed = JSON.parse(content.slice(start, end + 1)) as MarketValuation;
    return parsed;
  } catch {
    return null;
  }
}

export async function runMeaMartMarketSearch(req: MarketSearchRequest): Promise<MarketSearchResponse> {
  const query = String(req.query || "").trim().slice(0, 140);
  if (query.length < 2) {
    throw new Error("يرجى إدخال كلمة بحث واضحة (حرفان على الأقل).");
  }

  const category = req.category && req.category in CATEGORY_CONFIG ? req.category : "all";
  const city = String(req.city || "").trim().slice(0, 40);
  const includeValuation = req.includeValuation !== false;

  const cacheKey = `${category}|${city.toLowerCase()}|${query.toLowerCase()}|${includeValuation ? 1 : 0}`;
  const hit = searchCache.get(cacheKey);
  if (hit && hit.expires > Date.now()) {
    return { ...hit.data, cached: true };
  }

  const cfg = CATEGORY_CONFIG[category];
  const baseQ = [query, city].filter(Boolean).join(" ");
  const queriesByCategory: Record<string, string[]> = {
    all: [`${baseQ} حراج`, `${baseQ} السوق المفتوح السعودية`],
    cars: [`${baseQ} حراج سيارات`, `${baseQ} موقع سيارة موتري`],
    real_estate: [`${baseQ} عقار السعودية`, `${baseQ} بيوت السعودية`],
    electronics: [`${baseQ} حراج`, `${baseQ} السوق المفتوح السعودية`],
    jobs: [`وظائف ${baseQ} السعودية`, `${baseQ} وظائف بيت.كوم`],
    furniture: [`${baseQ} حراج`, `${baseQ} السوق المفتوح السعودية`],
  };
  const pair = queriesByCategory[category] || queriesByCategory.all;

  const [batch1, batch2] = await Promise.all([
    querySearxng(pair[0]),
    querySearxng(pair[1]),
  ]);

  const NON_SA_PREFIX = /^(jo|eg|kw|om|ae|bh|iq|lb|ly|ye|ps|sd|sy|tn|ma|dz)\./i;
  const seenUrls = new Set<string>();
  const merged = [...batch1, ...batch2].filter((item) => {
    if (!item.url || seenUrls.has(item.url)) return false;
    try {
      const host = new URL(item.url).hostname.replace(/^www\./, "");
      if (NON_SA_PREFIX.test(host)) return false;
    } catch {
      return false;
    }
    seenUrls.add(item.url);
    return true;
  });

  // Prioritize known Saudi vertical marketplaces first
  const cards: ExternalMarketCard[] = merged
    .map((item, idx) => {
      const src = detectSource(item.url);
      const combinedText = `${item.title} ${item.content}`;
      const isPreferred = cfg.preferredDomains.some(
        (d) => src.domain === d || src.domain.endsWith("." + d)
      );
      return {
        rank: isPreferred ? 0 : 1,
        card: {
          id: `ext_${idx}_${Buffer.from(item.url).toString("base64url").slice(0, 12)}`,
          title: item.title.slice(0, 160),
          snippet: item.content.slice(0, 260),
          url: item.url,
          domain: src.domain,
          source_name_ar: src.ar,
          source_name_en: src.en,
          source_color: src.color,
          category,
          extracted_price_sar: extractPriceSar(combinedText),
          city_hint: detectCityHint(combinedText, city),
          published_hint: item.publishedDate || "",
        },
      };
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 24)
    .map((x) => x.card);

  const valuation = includeValuation
    ? await estimateMarketValuation(query, category, city, cards)
    : null;

  const result: MarketSearchResponse = {
    ok: true,
    query,
    category,
    city: city || "السعودية",
    cached: false,
    refreshed_at: new Date().toISOString(),
    total_external: cards.length,
    results: cards,
    valuation,
  };

  searchCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, data: result });
  if (searchCache.size > 400) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }

  return result;
}
