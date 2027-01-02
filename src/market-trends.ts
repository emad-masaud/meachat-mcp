import fs from "node:fs";
import path from "node:path";

export interface SearchTrendEvent {
  query: string;
  normalized: string;
  country: string;
  city: string;
  category: string;
  listing_type: "all" | "buy" | "rent";
  currency: string;
  fair_price: number | null;
  price_unit_ar?: string;
  price_unit_en?: string;
  ts: string;
  hour_utc: number;
}

export interface ProductTrendRow {
  query: string;
  category: string;
  listing_type: "all" | "buy" | "rent";
  count: number;
  top_country: string;
  top_city: string;
  currency: string;
  avg_fair_price: number | null;
  price_unit_ar: string;
  price_unit_en: string;
  last_searched_at: string;
  peak_hour_utc: number;
  momentum: "hot" | "rising" | "steady";
}

export interface LocationTrendRow {
  country: string;
  city: string;
  count: number;
  top_query: string;
  share_percent: number;
}

export interface MarketTrendsResponse {
  ok: true;
  generated_at: string;
  filter_country: string;
  total_searches: number;
  buy_share_percent: number;
  rent_share_percent: number;
  peak_hour_utc: number;
  peak_hour_label_ar: string;
  peak_hour_label_en: string;
  top_products: ProductTrendRow[];
  top_locations: LocationTrendRow[];
  top_categories: Array<{ category: string; count: number; share_percent: number }>;
  hourly_activity: Array<{ hour_utc: number; count: number }>;
  recent_searches: Array<{
    query: string;
    country: string;
    city: string;
    category: string;
    listing_type: string;
    currency: string;
    fair_price: number | null;
    ts: string;
  }>;
}

const TRENDS_FILE =
  process.env.MEAMART_TRENDS_FILE || "/srv/agents-data/state/meamart-search-trends.json";
const MAX_EVENTS = 2500;

function normalizeQuery(q: string): string {
  return q
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه");
}

function formatHourAr(hUtc: number): string {
  const ksa = (hUtc + 3) % 24;
  const period = ksa >= 12 ? "م" : "ص";
  const h12 = ksa % 12 === 0 ? 12 : ksa % 12;
  return `${h12}:00 ${period} (بتوقيت السعودية)`;
}

function formatHourEn(hUtc: number): string {
  const h12 = hUtc % 12 === 0 ? 12 : hUtc % 12;
  const period = hUtc >= 12 ? "PM" : "AM";
  return `${h12}:00 ${period} UTC`;
}

function buildBaselineEvents(): SearchTrendEvent[] {
  const now = Date.now();
  const seeds: Array<{
    query: string;
    country: string;
    city: string;
    category: string;
    listing_type: "all" | "buy" | "rent";
    currency: string;
    fair_price: number | null;
    price_unit_ar?: string;
    price_unit_en?: string;
    count: number;
    hourOffset: number;
  }> = [
    { query: "كامري 2024", country: "SA", city: "الرياض", category: "cars", listing_type: "buy", currency: "SAR", fair_price: 112000, count: 14, hourOffset: 1 },
    { query: "ايفون 15 برو ماكس 256", country: "SA", city: "جدة", category: "electronics", listing_type: "buy", currency: "SAR", fair_price: 3800, count: 11, hourOffset: 2 },
    { query: "شقة غرفتين للايجار", country: "SA", city: "الرياض", category: "real_estate", listing_type: "rent", currency: "SAR", fair_price: 3800, price_unit_ar: "شهرياً", price_unit_en: "/month", count: 10, hourOffset: 1 },
    { query: "كامري", country: "SA", city: "الخبر", category: "cars", listing_type: "rent", currency: "SAR", fair_price: 220, price_unit_ar: "يومياً", price_unit_en: "/day", count: 8, hourOffset: 3 },
    { query: "iPhone 15 Pro", country: "AE", city: "Dubai", category: "electronics", listing_type: "buy", currency: "AED", fair_price: 3450, count: 9, hourOffset: 2 },
    { query: "Toyota Hilux 2023", country: "AU", city: "Sydney", category: "cars", listing_type: "buy", currency: "AUD", fair_price: 55000, count: 7, hourOffset: 4 },
    { query: "Tesla Model 3 2023", country: "US", city: "Los Angeles", category: "cars", listing_type: "buy", currency: "USD", fair_price: 28500, count: 6, hourOffset: 5 },
    { query: "نيسان باترول 2023", country: "AE", city: "Dubai", category: "cars", listing_type: "rent", currency: "AED", fair_price: 490, price_unit_ar: "يومياً", price_unit_en: "/day", count: 6, hourOffset: 3 },
    { query: "شقة التجمع الخامس", country: "EG", city: "القاهرة", category: "real_estate", listing_type: "rent", currency: "EGP", fair_price: 18500, price_unit_ar: "شهرياً", price_unit_en: "/month", count: 5, hourOffset: 4 },
    { query: "لاندكروزر 2024", country: "QA", city: "الدوحة", category: "cars", listing_type: "buy", currency: "QAR", fair_price: 275000, count: 5, hourOffset: 6 },
    { query: "BMW 3 Series 2022", country: "GB", city: "London", category: "cars", listing_type: "buy", currency: "GBP", fair_price: 24500, count: 4, hourOffset: 7 },
    { query: "وظائف محاسب", country: "SA", city: "الرياض", category: "jobs", listing_type: "all", currency: "SAR", fair_price: null, count: 6, hourOffset: 2 },
  ];

  const out: SearchTrendEvent[] = [];
  for (const s of seeds) {
    for (let i = 0; i < s.count; i++) {
      const tsMs = now - (s.hourOffset * 3600 + i * 19 * 60) * 1000;
      const d = new Date(tsMs);
      out.push({
        query: s.query,
        normalized: normalizeQuery(s.query),
        country: s.country,
        city: s.city,
        category: s.category,
        listing_type: s.listing_type,
        currency: s.currency,
        fair_price: s.fair_price,
        price_unit_ar: s.price_unit_ar || "",
        price_unit_en: s.price_unit_en || "",
        ts: d.toISOString(),
        hour_utc: d.getUTCHours(),
      });
    }
  }
  return out;
}

let eventsCache: SearchTrendEvent[] | null = null;

function loadEvents(): SearchTrendEvent[] {
  if (eventsCache) return eventsCache;
  try {
    if (fs.existsSync(TRENDS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TRENDS_FILE, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0) {
        eventsCache = parsed;
        return eventsCache;
      }
    }
  } catch {}
  eventsCache = buildBaselineEvents();
  persistEvents(eventsCache);
  return eventsCache;
}

function persistEvents(list: SearchTrendEvent[]): void {
  try {
    fs.mkdirSync(path.dirname(TRENDS_FILE), { recursive: true });
    const tmp = `${TRENDS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(list.slice(-MAX_EVENTS)));
    fs.renameSync(tmp, TRENDS_FILE);
  } catch {}
}

export function recordMarketSearchTrend(input: {
  query: string;
  country: string;
  city: string;
  category: string;
  listing_type: "all" | "buy" | "rent";
  currency: string;
  fair_price?: number | null;
  price_unit_ar?: string;
  price_unit_en?: string;
}): void {
  const cleanQ = String(input.query || "").trim().slice(0, 120);
  if (cleanQ.length < 2) return;
  const now = new Date();
  const list = loadEvents();
  list.push({
    query: cleanQ,
    normalized: normalizeQuery(cleanQ),
    country: String(input.country || "SA").toUpperCase(),
    city: String(input.city || "").trim().slice(0, 40),
    category: String(input.category || "all"),
    listing_type: input.listing_type || "all",
    currency: String(input.currency || "USD").toUpperCase(),
    fair_price: Number.isFinite(Number(input.fair_price)) && Number(input.fair_price) > 0 ? Number(input.fair_price) : null,
    price_unit_ar: input.price_unit_ar || "",
    price_unit_en: input.price_unit_en || "",
    ts: now.toISOString(),
    hour_utc: now.getUTCHours(),
  });
  if (list.length > MAX_EVENTS) {
    eventsCache = list.slice(-MAX_EVENTS);
  }
  persistEvents(eventsCache!);
}

export function getMarketTrends(opts: { country?: string; category?: string; limit?: number } = {}): MarketTrendsResponse {
  const filterCountry = String(opts.country || "ALL").trim().toUpperCase();
  const filterCategory = String(opts.category || "all").trim().toLowerCase();
  const limit = Math.min(Math.max(Number(opts.limit) || 12, 3), 30);

  let list = loadEvents();
  if (filterCountry !== "ALL" && filterCountry !== "") {
    list = list.filter((e) => e.country === filterCountry);
  }
  if (filterCategory !== "all" && filterCategory !== "") {
    list = list.filter((e) => e.category === filterCategory);
  }

  const total = list.length;
  let buyCount = 0;
  let rentCount = 0;

  const hourlyCounts = new Array<number>(24).fill(0);
  const catCounts = new Map<string, number>();
  const locMap = new Map<string, { country: string; city: string; count: number; queryCounts: Map<string, number> }>();
  const prodMap = new Map<
    string,
    {
      displayQuery: string;
      category: string;
      listing_type: "all" | "buy" | "rent";
      count: number;
      countries: Map<string, number>;
      cities: Map<string, number>;
      hours: Map<number, number>;
      prices: number[];
      currency: string;
      unitAr: string;
      unitEn: string;
      lastTs: string;
    }
  >();

  for (const e of list) {
    if (e.listing_type === "rent") rentCount++;
    else buyCount++;

    hourlyCounts[e.hour_utc % 24]++;
    catCounts.set(e.category, (catCounts.get(e.category) || 0) + 1);

    const locKey = `${e.country}|${e.city || e.country}`;
    let loc = locMap.get(locKey);
    if (!loc) {
      loc = { country: e.country, city: e.city || e.country, count: 0, queryCounts: new Map() };
      locMap.set(locKey, loc);
    }
    loc.count++;
    loc.queryCounts.set(e.query, (loc.queryCounts.get(e.query) || 0) + 1);

    const prodKey = `${e.normalized}|${e.listing_type}`;
    let p = prodMap.get(prodKey);
    if (!p) {
      p = {
        displayQuery: e.query,
        category: e.category,
        listing_type: e.listing_type,
        count: 0,
        countries: new Map(),
        cities: new Map(),
        hours: new Map(),
        prices: [],
        currency: e.currency,
        unitAr: e.price_unit_ar || "",
        unitEn: e.price_unit_en || "",
        lastTs: e.ts,
      };
      prodMap.set(prodKey, p);
    }
    p.count++;
    p.countries.set(e.country, (p.countries.get(e.country) || 0) + 1);
    if (e.city) p.cities.set(e.city, (p.cities.get(e.city) || 0) + 1);
    p.hours.set(e.hour_utc, (p.hours.get(e.hour_utc) || 0) + 1);
    if (e.fair_price) {
      p.prices.push(e.fair_price);
      p.currency = e.currency;
    }
    if (e.price_unit_ar) p.unitAr = e.price_unit_ar;
    if (e.price_unit_en) p.unitEn = e.price_unit_en;
    if (e.ts > p.lastTs) {
      p.lastTs = e.ts;
      p.displayQuery = e.query;
    }
  }

  let peakHour = 18;
  let peakVal = -1;
  for (let h = 0; h < 24; h++) {
    if (hourlyCounts[h] > peakVal) {
      peakVal = hourlyCounts[h];
      peakHour = h;
    }
  }

  const pickTopKey = <K,>(m: Map<K, number>, fallback: K): K => {
    let bestK = fallback;
    let bestV = -1;
    for (const [k, v] of m.entries()) {
      if (v > bestV) {
        bestV = v;
        bestK = k;
      }
    }
    return bestK;
  };

  const topProducts: ProductTrendRow[] = Array.from(prodMap.values())
    .sort((a, b) => b.count - a.count || b.lastTs.localeCompare(a.lastTs))
    .slice(0, limit)
    .map((p, idx) => {
      const topCountry = pickTopKey(p.countries, "SA");
      const topCity = pickTopKey(p.cities, topCountry);
      const pHour = pickTopKey(p.hours, peakHour);
      const avgPrice =
        p.prices.length > 0
          ? Math.round(p.prices.reduce((a, b) => a + b, 0) / p.prices.length)
          : null;
      return {
        query: p.displayQuery,
        category: p.category,
        listing_type: p.listing_type,
        count: p.count,
        top_country: topCountry,
        top_city: topCity,
        currency: p.currency,
        avg_fair_price: avgPrice,
        price_unit_ar: p.unitAr,
        price_unit_en: p.unitEn,
        last_searched_at: p.lastTs,
        peak_hour_utc: pHour,
        momentum: idx < 3 ? "hot" : idx < 7 ? "rising" : "steady",
      };
    });

  const topLocations: LocationTrendRow[] = Array.from(locMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((l) => ({
      country: l.country,
      city: l.city,
      count: l.count,
      top_query: pickTopKey(l.queryCounts, ""),
      share_percent: total > 0 ? Math.round((l.count / total) * 100) : 0,
    }));

  const topCategories = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      count,
      share_percent: total > 0 ? Math.round((count / total) * 100) : 0,
    }));

  const recentSearches = [...list]
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, 12)
    .map((e) => ({
      query: e.query,
      country: e.country,
      city: e.city || e.country,
      category: e.category,
      listing_type: e.listing_type,
      currency: e.currency,
      fair_price: e.fair_price,
      ts: e.ts,
    }));

  return {
    ok: true,
    generated_at: new Date().toISOString(),
    filter_country: filterCountry || "ALL",
    total_searches: total,
    buy_share_percent: total > 0 ? Math.round((buyCount / total) * 100) : 0,
    rent_share_percent: total > 0 ? Math.round((rentCount / total) * 100) : 0,
    peak_hour_utc: peakHour,
    peak_hour_label_ar: formatHourAr(peakHour),
    peak_hour_label_en: formatHourEn(peakHour),
    top_products: topProducts,
    top_locations: topLocations,
    top_categories: topCategories,
    hourly_activity: hourlyCounts.map((count, hour_utc) => ({ hour_utc, count })),
    recent_searches: recentSearches,
  };
}
