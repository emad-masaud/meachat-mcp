import { recordMarketSearchTrend } from "./market-trends.js";

export interface MarketSearchRequest {
  query: string;
  country?: string;
  category?: "all" | "cars" | "real_estate" | "electronics" | "jobs" | "furniture";
  listing_type?: "all" | "buy" | "rent";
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
  favicon: string;
  image: string;
  image_full: string;
  image_is_exact: boolean;
  category: string;
  listing_type: "all" | "buy" | "rent";
  country: string;
  currency: string;
  extracted_price: number | null;
  extracted_price_sar: number | null;
  city_hint: string;
  published_hint: string;
}

export interface MarketValuation {
  currency: string;
  currency_symbol_ar: string;
  currency_symbol_en: string;
  listing_type: "all" | "buy" | "rent";
  price_unit_ar?: string;
  price_unit_en?: string;
  estimated_min: number | null;
  estimated_max: number | null;
  fair_market: number | null;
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
  country: string;
  country_name_ar: string;
  country_name_en: string;
  currency: string;
  currency_symbol_ar: string;
  currency_symbol_en: string;
  currency_symbol_svg?: string;
  category: string;
  listing_type: "all" | "buy" | "rent";
  city: string;
  cached: boolean;
  refreshed_at: string;
  total_external: number;
  results: ExternalMarketCard[];
  valuation: MarketValuation | null;
}

interface CountryProfile {
  code: string;
  nameAr: string;
  nameEn: string;
  currency: string;
  symbolAr: string;
  symbolEn: string;
  cities: string[];
  preferredDomains: Record<string, string[]>;
  queries: Record<string, [string, string]>;
  imageHint: Record<string, string>;
  rejectSubdomains?: RegExp;
}

const SEARXNG_URL = (process.env.SEARXNG_URL || "http://127.0.0.1:8899").replace(/\/+$/, "");

const NOISE_DOMAINS = [
  "pinterest.",
  "shutterstock.",
  "istockphoto.",
  "alamy.",
  "freepik.",
  "dreamstime.",
  "depositphotos.",
  "123rf.",
  "vecteezy.",
  "wikimedia.",
  "wikipedia.",
  "tiktok.com",
  "instagram.com",
  "youtube.com",
  "youtu.be",
  "twitter.com",
  "x.com",
  "reddit.com",
  "quora.com",
  "unsplash.com",
  "pexels.com",
  "pixabay.com",
];

export const COUNTRY_PROFILES: Record<string, CountryProfile> = {
  SA: {
    code: "SA",
    nameAr: "السعودية",
    nameEn: "Saudi Arabia",
    currency: "SAR",
    symbolAr: "⃁",
    symbolEn: "⃁",
    cities: ["الرياض", "جدة", "الدمام", "الخبر", "مكة", "المدينة", "القصيم", "بريدة", "أبها", "تبوك", "الطائف", "الجبيل", "الأحساء", "حائل"],
    preferredDomains: {
      all: ["haraj.com.sa", "opensooq.com", "aqar.fm", "syarah.com", "motory.com", "bayut.sa", "soum.sa", "dubizzle.sa", "iyelo.com", "telgani.com", "key.sa", "theebonline.com", "invygo.com"],
      cars: ["haraj.com.sa", "syarah.com", "motory.com", "motoryshop.com", "dubizzle.sa", "opensooq.com", "ksacar.com", "yallamotor.com", "iyelo.com", "telgani.com", "key.sa", "theebonline.com", "invygo.com", "ekar.me"],
      real_estate: ["aqar.fm", "bayut.sa", "haraj.com.sa", "propertyfinder.sa", "opensooq.com", "gathern.co"],
      electronics: ["haraj.com.sa", "soum.sa", "opensooq.com", "extra.com", "jarir.com", "noon.com", "amazon.sa"],
      jobs: ["bayt.com", "indeed.com", "linkedin.com", "ewdifh.com", "wadhefa.com", "tanqeeb.com"],
      furniture: ["haraj.com.sa", "opensooq.com", "dubizzle.sa"],
    },
    queries: {
      all: ["{q} حراج", "{q} السوق المفتوح السعودية"],
      cars: ["{q} حراج سيارات", "{q} موقع سيارة موتري"],
      real_estate: ["{q} عقار السعودية", "{q} بيوت السعودية"],
      electronics: ["{q} حراج", "{q} سوم السوق المفتوح السعودية"],
      jobs: ["وظائف {q} السعودية", "{q} وظائف بيت.كوم"],
      furniture: ["{q} حراج أثاث", "{q} السوق المفتوح السعودية"],
    },
    imageHint: {
      all: "{q} حراج",
      cars: "{q} حراج سيارات",
      real_estate: "{q} عقار السعودية",
      electronics: "{q} حراج السعودية",
      jobs: "{q} وظائف السعودية",
      furniture: "{q} حراج أثاث",
    },
    rejectSubdomains: /^(jo|eg|kw|om|ae|bh|iq|lb|ly|ye|ps|sd|sy|tn|ma|dz)\./i,
  },
  AE: {
    code: "AE",
    nameAr: "الإمارات",
    nameEn: "UAE",
    currency: "AED",
    symbolAr: "د.إ",
    symbolEn: "AED",
    cities: ["دبي", "أبوظبي", "الشارقة", "عجمان", "رأس الخيمة", "العين", "Dubai", "Abu Dhabi", "Sharjah"],
    preferredDomains: {
      all: ["dubizzle.com", "bayut.com", "propertyfinder.ae", "yallamotor.com", "opensooq.com", "amazon.ae", "noon.com"],
      cars: ["dubizzle.com", "yallamotor.com", "carswitch.com", "kavak.com", "opensooq.com"],
      real_estate: ["bayut.com", "propertyfinder.ae", "dubizzle.com"],
      electronics: ["dubizzle.com", "amazon.ae", "noon.com", "opensooq.com", "cartlow.com"],
      jobs: ["bayt.com", "indeed.com", "linkedin.com", "gulftalent.com", "naukrigulf.com"],
      furniture: ["dubizzle.com", "opensooq.com"],
    },
    queries: {
      all: ["{q} dubizzle UAE", "{q} دوبيزل الامارات"],
      cars: ["{q} dubizzle cars UAE", "{q} yallamotor UAE"],
      real_estate: ["{q} bayut UAE", "{q} propertyfinder UAE"],
      electronics: ["{q} dubizzle UAE", "{q} amazon.ae noon"],
      jobs: ["{q} jobs UAE dubai indeed", "{q} وظائف الامارات bayt"],
      furniture: ["{q} dubizzle furniture UAE", "{q} دوبيزل اثاث الامارات"],
    },
    imageHint: {
      all: "{q} dubizzle uae",
      cars: "{q} dubizzle cars uae",
      real_estate: "{q} bayut propertyfinder uae",
      electronics: "{q} dubizzle uae",
      jobs: "{q} dubai jobs",
      furniture: "{q} dubizzle furniture uae",
    },
  },
  KW: {
    code: "KW",
    nameAr: "الكويت",
    nameEn: "Kuwait",
    currency: "KWD",
    symbolAr: "د.ك",
    symbolEn: "KWD",
    cities: ["الكويت", "حولي", "السالمية", "الفروانية", "الأحمدي", "الجهراء", "Kuwait City", "Salmiya"],
    preferredDomains: {
      all: ["q84sale.com", "opensooq.com", "q8car.com", "boshamlan.com", "yallamotor.com"],
      cars: ["q84sale.com", "q8car.com", "opensooq.com", "yallamotor.com"],
      real_estate: ["boshamlan.com", "q84sale.com", "opensooq.com"],
      electronics: ["q84sale.com", "opensooq.com", "xcite.com", "blink.com.kw"],
      jobs: ["bayt.com", "indeed.com", "linkedin.com", "gulftalent.com"],
      furniture: ["q84sale.com", "opensooq.com"],
    },
    queries: {
      all: ["{q} 4sale الكويت", "{q} السوق المفتوح الكويت"],
      cars: ["{q} q8car 4sale الكويت", "{q} السوق المفتوح الكويت سيارات"],
      real_estate: ["{q} بوشملان عقار الكويت", "{q} 4sale عقارات الكويت"],
      electronics: ["{q} 4sale الكويت", "{q} السوق المفتوح الكويت"],
      jobs: ["وظائف {q} الكويت bayt", "{q} jobs kuwait indeed"],
      furniture: ["{q} 4sale اثاث الكويت", "{q} السوق المفتوح الكويت"],
    },
    imageHint: {
      all: "{q} 4sale kuwait",
      cars: "{q} q8car kuwait",
      real_estate: "{q} boshamlan kuwait",
      electronics: "{q} 4sale kuwait",
      jobs: "{q} kuwait jobs",
      furniture: "{q} 4sale kuwait furniture",
    },
  },
  QA: {
    code: "QA",
    nameAr: "قطر",
    nameEn: "Qatar",
    currency: "QAR",
    symbolAr: "ر.ق",
    symbolEn: "QAR",
    cities: ["الدوحة", "الوكرة", "لوسيل", "الريان", "الخور", "Doha", "Lusail"],
    preferredDomains: {
      all: ["mzadqatar.com", "qatarliving.com", "propertyfinder.qa", "yallamotor.com", "qatarsale.com"],
      cars: ["qatarsale.com", "mzadqatar.com", "qatarliving.com", "yallamotor.com"],
      real_estate: ["propertyfinder.qa", "qatarliving.com", "mzadqatar.com"],
      electronics: ["mzadqatar.com", "qatarliving.com", "jarir.com"],
      jobs: ["bayt.com", "indeed.com", "linkedin.com", "qatarliving.com"],
      furniture: ["mzadqatar.com", "qatarliving.com"],
    },
    queries: {
      all: ["{q} مزاد قطر", "{q} qatarliving"],
      cars: ["{q} قطر سيل qatarsale", "{q} مزاد قطر سيارات"],
      real_estate: ["{q} propertyfinder qatar", "{q} qatarliving properties"],
      electronics: ["{q} مزاد قطر", "{q} qatarliving"],
      jobs: ["{q} jobs qatar doha", "وظائف {q} قطر"],
      furniture: ["{q} مزاد قطر اثاث", "{q} qatarliving furniture"],
    },
    imageHint: {
      all: "{q} qatarliving mzadqatar",
      cars: "{q} qatarsale",
      real_estate: "{q} propertyfinder qatar",
      electronics: "{q} mzadqatar",
      jobs: "{q} qatar jobs",
      furniture: "{q} qatarliving furniture",
    },
  },
  BH: {
    code: "BH",
    nameAr: "البحرين",
    nameEn: "Bahrain",
    currency: "BHD",
    symbolAr: "د.ب",
    symbolEn: "BHD",
    cities: ["المنامة", "المحرق", "الرفاع", "مدينة عيسى", "Manama", "Riffa"],
    preferredDomains: {
      all: ["opensooq.com", "dubizzle.com.bh", "propertyfinder.bh", "yallamotor.com"],
      cars: ["opensooq.com", "dubizzle.com.bh", "yallamotor.com"],
      real_estate: ["propertyfinder.bh", "opensooq.com", "dubizzle.com.bh"],
      electronics: ["opensooq.com", "dubizzle.com.bh"],
      jobs: ["bayt.com", "indeed.com", "linkedin.com"],
      furniture: ["opensooq.com", "dubizzle.com.bh"],
    },
    queries: {
      all: ["{q} السوق المفتوح البحرين", "{q} dubizzle bahrain"],
      cars: ["{q} سيارات البحرين dubizzle", "{q} yallamotor bahrain"],
      real_estate: ["{q} propertyfinder bahrain", "{q} عقارات البحرين"],
      electronics: ["{q} السوق المفتوح البحرين", "{q} dubizzle bahrain"],
      jobs: ["{q} jobs bahrain", "وظائف {q} البحرين"],
      furniture: ["{q} السوق المفتوح البحرين", "{q} dubizzle bahrain"],
    },
    imageHint: {
      all: "{q} dubizzle bahrain",
      cars: "{q} yallamotor bahrain",
      real_estate: "{q} propertyfinder bahrain",
      electronics: "{q} bahrain for sale",
      jobs: "{q} bahrain jobs",
      furniture: "{q} bahrain furniture",
    },
  },
  OM: {
    code: "OM",
    nameAr: "عُمان",
    nameEn: "Oman",
    currency: "OMR",
    symbolAr: "ر.ع",
    symbolEn: "OMR",
    cities: ["مسقط", "صلالة", "صحار", "نزوى", "Muscat", "Salalah", "Sohar"],
    preferredDomains: {
      all: ["opensooq.com", "dubizzle.com.om", "yallamotor.com"],
      cars: ["opensooq.com", "dubizzle.com.om", "yallamotor.com"],
      real_estate: ["opensooq.com", "dubizzle.com.om"],
      electronics: ["opensooq.com", "dubizzle.com.om"],
      jobs: ["bayt.com", "indeed.com", "linkedin.com"],
      furniture: ["opensooq.com", "dubizzle.com.om"],
    },
    queries: {
      all: ["{q} السوق المفتوح عمان", "{q} dubizzle oman"],
      cars: ["{q} سيارات عمان السوق المفتوح", "{q} dubizzle oman cars"],
      real_estate: ["{q} عقارات عمان السوق المفتوح", "{q} dubizzle oman property"],
      electronics: ["{q} السوق المفتوح عمان", "{q} dubizzle oman"],
      jobs: ["وظائف {q} عمان", "{q} jobs oman muscat"],
      furniture: ["{q} اثاث عمان السوق المفتوح", "{q} dubizzle oman"],
    },
    imageHint: {
      all: "{q} dubizzle oman",
      cars: "{q} dubizzle oman cars",
      real_estate: "{q} dubizzle oman property",
      electronics: "{q} oman for sale",
      jobs: "{q} oman jobs",
      furniture: "{q} oman furniture",
    },
  },
  EG: {
    code: "EG",
    nameAr: "مصر",
    nameEn: "Egypt",
    currency: "EGP",
    symbolAr: "ج.م",
    symbolEn: "EGP",
    cities: ["القاهرة", "الجيزة", "الإسكندرية", "التجمع", "الشيخ زايد", "المنصورة", "Cairo", "Alexandria"],
    preferredDomains: {
      all: ["dubizzle.com.eg", "hatla2ee.com", "aqarmap.com.eg", "propertyfinder.eg", "opensooq.com", "amazon.eg", "noon.com"],
      cars: ["hatla2ee.com", "dubizzle.com.eg", "contactcars.com", "yallamotor.com"],
      real_estate: ["aqarmap.com.eg", "propertyfinder.eg", "dubizzle.com.eg", "nawy.com"],
      electronics: ["dubizzle.com.eg", "amazon.eg", "noon.com", "btech.com"],
      jobs: ["wuzzuf.net", "bayt.com", "forasna.com", "linkedin.com"],
      furniture: ["dubizzle.com.eg", "opensooq.com"],
    },
    queries: {
      all: ["{q} دوبيزل مصر", "{q} اوليكس مصر"],
      cars: ["{q} هتلاقي مصر", "{q} دوبيزل مصر سيارات"],
      real_estate: ["{q} عقارماب مصر", "{q} propertyfinder egypt"],
      electronics: ["{q} دوبيزل مصر", "{q} amazon.eg"],
      jobs: ["وظائف {q} مصر wuzzuf", "{q} jobs egypt cairo"],
      furniture: ["{q} دوبيزل مصر اثاث", "{q} اوليكس مصر اثاث"],
    },
    imageHint: {
      all: "{q} dubizzle egypt",
      cars: "{q} hatla2ee egypt",
      real_estate: "{q} aqarmap propertyfinder egypt",
      electronics: "{q} dubizzle egypt",
      jobs: "{q} wuzzuf egypt",
      furniture: "{q} dubizzle egypt furniture",
    },
  },
  JO: {
    code: "JO",
    nameAr: "الأردن",
    nameEn: "Jordan",
    currency: "JOD",
    symbolAr: "د.أ",
    symbolEn: "JOD",
    cities: ["عمّان", "إربد", "الزرقاء", "العقبة", "Amman", "Irbid"],
    preferredDomains: {
      all: ["opensooq.com", "propertyfinder.jo", "bayt.com"],
      cars: ["opensooq.com", "yallamotor.com"],
      real_estate: ["opensooq.com", "propertyfinder.jo"],
      electronics: ["opensooq.com"],
      jobs: ["bayt.com", "akhtaboot.com", "linkedin.com"],
      furniture: ["opensooq.com"],
    },
    queries: {
      all: ["{q} السوق المفتوح الاردن", "{q} opensooq jordan"],
      cars: ["{q} السوق المفتوح الاردن سيارات", "{q} opensooq jordan cars"],
      real_estate: ["{q} السوق المفتوح الاردن عقارات", "{q} عقار عمان الاردن"],
      electronics: ["{q} السوق المفتوح الاردن", "{q} opensooq jordan"],
      jobs: ["وظائف {q} الاردن", "{q} jobs amman jordan"],
      furniture: ["{q} السوق المفتوح الاردن اثاث", "{q} opensooq jordan"],
    },
    imageHint: {
      all: "{q} opensooq jordan",
      cars: "{q} opensooq jordan cars",
      real_estate: "{q} opensooq jordan real estate",
      electronics: "{q} opensooq jordan",
      jobs: "{q} amman jobs",
      furniture: "{q} opensooq jordan furniture",
    },
  },
  AU: {
    code: "AU",
    nameAr: "أستراليا",
    nameEn: "Australia",
    currency: "AUD",
    symbolAr: "A$",
    symbolEn: "AUD",
    cities: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Gold Coast", "Canberra"],
    preferredDomains: {
      all: ["gumtree.com.au", "carsales.com.au", "realestate.com.au", "domain.com.au", "ebay.com.au", "seek.com.au", "amazon.com.au"],
      cars: ["carsales.com.au", "gumtree.com.au", "drive.com.au", "carsguide.com.au", "autotrader.com.au"],
      real_estate: ["realestate.com.au", "domain.com.au", "flatmates.com.au", "gumtree.com.au"],
      electronics: ["gumtree.com.au", "ebay.com.au", "jbhifi.com.au", "amazon.com.au", "ozbargain.com.au"],
      jobs: ["seek.com.au", "indeed.com", "jora.com", "linkedin.com"],
      furniture: ["gumtree.com.au", "ebay.com.au"],
    },
    queries: {
      all: ["{q} gumtree australia", "{q} ebay.com.au"],
      cars: ["{q} carsales australia", "{q} gumtree cars australia"],
      real_estate: ["{q} realestate.com.au", "{q} domain.com.au"],
      electronics: ["{q} gumtree australia", "{q} ebay.com.au"],
      jobs: ["{q} seek.com.au", "{q} indeed australia jobs"],
      furniture: ["{q} gumtree australia furniture", "{q} ebay.com.au furniture"],
    },
    imageHint: {
      all: "{q} gumtree australia",
      cars: "{q} carsales australia",
      real_estate: "{q} realestate.com.au",
      electronics: "{q} ebay.com.au",
      jobs: "{q} seek australia",
      furniture: "{q} gumtree australia furniture",
    },
  },
  US: {
    code: "US",
    nameAr: "أمريكا",
    nameEn: "United States",
    currency: "USD",
    symbolAr: "$",
    symbolEn: "USD",
    cities: ["New York", "Los Angeles", "Chicago", "Houston", "Miami", "Dallas", "San Francisco", "Austin"],
    preferredDomains: {
      all: ["ebay.com", "craigslist.org", "autotrader.com", "cars.com", "zillow.com", "realtor.com", "amazon.com", "offerup.com"],
      cars: ["autotrader.com", "cars.com", "cargurus.com", "carvana.com", "edmunds.com", "craigslist.org"],
      real_estate: ["zillow.com", "realtor.com", "redfin.com", "apartments.com", "trulia.com"],
      electronics: ["ebay.com", "swappa.com", "backmarket.com", "bestbuy.com", "amazon.com"],
      jobs: ["indeed.com", "linkedin.com", "glassdoor.com", "ziprecruiter.com"],
      furniture: ["craigslist.org", "offerup.com", "ebay.com", "wayfair.com"],
    },
    queries: {
      all: ["{q} for sale USA ebay", "{q} craigslist"],
      cars: ["{q} for sale autotrader", "{q} cars.com cargurus"],
      real_estate: ["{q} zillow", "{q} realtor.com apartments.com"],
      electronics: ["{q} swappa ebay", "{q} backmarket bestbuy"],
      jobs: ["{q} jobs indeed USA", "{q} linkedin jobs USA"],
      furniture: ["{q} craigslist furniture", "{q} offerup furniture"],
    },
    imageHint: {
      all: "{q} for sale ebay",
      cars: "{q} autotrader cars.com",
      real_estate: "{q} zillow home",
      electronics: "{q} swappa ebay",
      jobs: "{q} indeed jobs",
      furniture: "{q} furniture for sale",
    },
  },
  GB: {
    code: "GB",
    nameAr: "بريطانيا",
    nameEn: "United Kingdom",
    currency: "GBP",
    symbolAr: "£",
    symbolEn: "GBP",
    cities: ["London", "Manchester", "Birmingham", "Leeds", "Glasgow", "Liverpool", "Bristol"],
    preferredDomains: {
      all: ["gumtree.com", "autotrader.co.uk", "rightmove.co.uk", "zoopla.co.uk", "ebay.co.uk", "amazon.co.uk"],
      cars: ["autotrader.co.uk", "motors.co.uk", "gumtree.com", "cinch.co.uk", "carwow.co.uk"],
      real_estate: ["rightmove.co.uk", "zoopla.co.uk", "onthemarket.com", "spareroom.co.uk"],
      electronics: ["ebay.co.uk", "gumtree.com", "backmarket.co.uk", "currys.co.uk", "cex.webuy.com"],
      jobs: ["indeed.co.uk", "reed.co.uk", "totaljobs.com", "linkedin.com"],
      furniture: ["gumtree.com", "ebay.co.uk"],
    },
    queries: {
      all: ["{q} gumtree uk", "{q} ebay.co.uk"],
      cars: ["{q} autotrader uk", "{q} motors.co.uk gumtree"],
      real_estate: ["{q} rightmove uk", "{q} zoopla uk"],
      electronics: ["{q} ebay.co.uk", "{q} gumtree uk"],
      jobs: ["{q} reed.co.uk indeed uk", "{q} uk jobs"],
      furniture: ["{q} gumtree uk furniture", "{q} ebay.co.uk furniture"],
    },
    imageHint: {
      all: "{q} gumtree uk",
      cars: "{q} autotrader uk",
      real_estate: "{q} rightmove uk",
      electronics: "{q} ebay uk",
      jobs: "{q} uk jobs",
      furniture: "{q} gumtree uk furniture",
    },
  },
  CA: {
    code: "CA",
    nameAr: "كندا",
    nameEn: "Canada",
    currency: "CAD",
    symbolAr: "C$",
    symbolEn: "CAD",
    cities: ["Toronto", "Vancouver", "Montreal", "Calgary", "Ottawa", "Edmonton"],
    preferredDomains: {
      all: ["kijiji.ca", "autotrader.ca", "realtor.ca", "ebay.ca", "amazon.ca"],
      cars: ["autotrader.ca", "kijiji.ca", "cargurus.ca", "clutch.ca"],
      real_estate: ["realtor.ca", "rentals.ca", "kijiji.ca", "housesigma.com"],
      electronics: ["kijiji.ca", "ebay.ca", "bestbuy.ca", "amazon.ca"],
      jobs: ["indeed.ca", "jobbank.gc.ca", "linkedin.com"],
      furniture: ["kijiji.ca", "ebay.ca"],
    },
    queries: {
      all: ["{q} kijiji canada", "{q} ebay.ca"],
      cars: ["{q} autotrader.ca", "{q} kijiji autos canada"],
      real_estate: ["{q} realtor.ca", "{q} rentals.ca kijiji"],
      electronics: ["{q} kijiji canada", "{q} ebay.ca"],
      jobs: ["{q} indeed.ca jobs", "{q} canada jobs"],
      furniture: ["{q} kijiji canada furniture", "{q} ebay.ca"],
    },
    imageHint: {
      all: "{q} kijiji canada",
      cars: "{q} autotrader.ca",
      real_estate: "{q} realtor.ca",
      electronics: "{q} kijiji canada",
      jobs: "{q} canada jobs",
      furniture: "{q} kijiji furniture",
    },
  },
  DE: {
    code: "DE",
    nameAr: "ألمانيا",
    nameEn: "Germany",
    currency: "EUR",
    symbolAr: "€",
    symbolEn: "EUR",
    cities: ["Berlin", "Munich", "Hamburg", "Frankfurt", "Cologne", "Stuttgart"],
    preferredDomains: {
      all: ["kleinanzeigen.de", "mobile.de", "autoscout24.de", "immobilienscout24.de", "ebay.de", "amazon.de"],
      cars: ["mobile.de", "autoscout24.de", "kleinanzeigen.de"],
      real_estate: ["immobilienscout24.de", "immowelt.de", "wg-gesucht.de", "kleinanzeigen.de"],
      electronics: ["kleinanzeigen.de", "ebay.de", "idealo.de", "amazon.de"],
      jobs: ["stepstone.de", "indeed.com", "xing.com", "linkedin.com"],
      furniture: ["kleinanzeigen.de", "ebay.de"],
    },
    queries: {
      all: ["{q} kleinanzeigen.de", "{q} ebay.de"],
      cars: ["{q} mobile.de", "{q} autoscout24.de"],
      real_estate: ["{q} immobilienscout24.de", "{q} immowelt.de"],
      electronics: ["{q} kleinanzeigen.de", "{q} idealo.de ebay.de"],
      jobs: ["{q} jobs stepstone.de", "{q} stellenangebote deutschland"],
      furniture: ["{q} kleinanzeigen.de möbel", "{q} ebay.de möbel"],
    },
    imageHint: {
      all: "{q} kleinanzeigen.de",
      cars: "{q} mobile.de autoscout24",
      real_estate: "{q} immobilienscout24.de",
      electronics: "{q} kleinanzeigen.de",
      jobs: "{q} jobs germany",
      furniture: "{q} kleinanzeigen möbel",
    },
  },
  TR: {
    code: "TR",
    nameAr: "تركيا",
    nameEn: "Turkey",
    currency: "TRY",
    symbolAr: "₺",
    symbolEn: "TRY",
    cities: ["Istanbul", "Ankara", "Izmir", "Antalya", "Bursa", "إسطنبول", "أنقرة", "أنطاليا"],
    preferredDomains: {
      all: ["sahibinden.com", "arabam.com", "hepsiemlak.com", "letgo.com", "hepsiburada.com", "trendyol.com"],
      cars: ["sahibinden.com", "arabam.com", "otoshops.com"],
      real_estate: ["sahibinden.com", "hepsiemlak.com", "emlakjet.com"],
      electronics: ["sahibinden.com", "letgo.com", "hepsiburada.com", "trendyol.com"],
      jobs: ["kariyer.net", "indeed.com", "linkedin.com", "yenibiris.com"],
      furniture: ["sahibinden.com", "letgo.com"],
    },
    queries: {
      all: ["{q} sahibinden", "{q} letgo trendyol turkey"],
      cars: ["{q} sahibinden satilik", "{q} arabam.com"],
      real_estate: ["{q} sahibinden emlak", "{q} hepsiemlak"],
      electronics: ["{q} sahibinden", "{q} hepsiburada"],
      jobs: ["{q} kariyer.net", "{q} is ilanlari turkey"],
      furniture: ["{q} sahibinden mobilya", "{q} letgo turkey"],
    },
    imageHint: {
      all: "{q} sahibinden",
      cars: "{q} arabam sahibinden",
      real_estate: "{q} hepsiemlak sahibinden",
      electronics: "{q} sahibinden",
      jobs: "{q} turkey jobs",
      furniture: "{q} sahibinden mobilya",
    },
  },
  GLOBAL: {
    code: "GLOBAL",
    nameAr: "عالمي (كل الدول)",
    nameEn: "Global (Worldwide)",
    currency: "USD",
    symbolAr: "$",
    symbolEn: "USD",
    cities: [],
    preferredDomains: {
      all: ["ebay.com", "amazon.com", "dubizzle.com", "haraj.com.sa", "gumtree.com", "autoscout24.com", "opensooq.com", "chrono24.com"],
      cars: ["autoscout24.com", "autotrader.com", "carsales.com.au", "dubizzle.com", "haraj.com.sa", "mobile.de"],
      real_estate: ["zillow.com", "rightmove.co.uk", "bayut.com", "realestate.com.au", "propertyfinder.ae", "aqar.fm"],
      electronics: ["ebay.com", "swappa.com", "backmarket.com", "amazon.com", "haraj.com.sa"],
      jobs: ["linkedin.com", "indeed.com", "remoteok.com", "weworkremotely.com", "bayt.com"],
      furniture: ["ebay.com", "gumtree.com", "craigslist.org", "dubizzle.com"],
    },
    queries: {
      all: ["{q} for sale marketplace", "{q} ebay buy used"],
      cars: ["{q} for sale autoscout24 autotrader", "{q} used car listing"],
      real_estate: ["{q} property for sale rent", "{q} apartment house listing"],
      electronics: ["{q} used for sale ebay swappa", "{q} buy price"],
      jobs: ["{q} remote jobs linkedin indeed", "{q} hiring jobs"],
      furniture: ["{q} furniture for sale", "{q} used furniture listing"],
    },
    imageHint: {
      all: "{q} for sale",
      cars: "{q} car for sale",
      real_estate: "{q} property listing",
      electronics: "{q} ebay",
      jobs: "{q} hiring",
      furniture: "{q} furniture",
    },
  },
};

const SOURCE_MAP: Array<{ match: string; ar: string; en: string; color: string }> = [
  { match: "haraj.com.sa", ar: "حراج", en: "Haraj", color: "#15803D" },
  { match: "opensooq.com", ar: "السوق المفتوح", en: "OpenSooq", color: "#0284C7" },
  { match: "aqar.fm", ar: "عقار", en: "Aqar", color: "#059669" },
  { match: "bayut.sa", ar: "بيوت السعودية", en: "Bayut SA", color: "#16A34A" },
  { match: "bayut.com", ar: "بيوت", en: "Bayut", color: "#16A34A" },
  { match: "syarah.com", ar: "سيارة", en: "Syarah", color: "#EA580C" },
  { match: "motory.com", ar: "موتري", en: "Motory", color: "#DC2626" },
  { match: "motoryshop.com", ar: "موتري", en: "Motory", color: "#DC2626" },
  { match: "soum.sa", ar: "سوم", en: "Soum", color: "#7C3AED" },
  { match: "dubizzle.com.eg", ar: "دوبيزل مصر", en: "Dubizzle EG", color: "#E11D48" },
  { match: "dubizzle.sa", ar: "دوبيزل السعودية", en: "Dubizzle SA", color: "#E11D48" },
  { match: "dubizzle.com", ar: "دوبيزل", en: "Dubizzle", color: "#E11D48" },
  { match: "propertyfinder.", ar: "بروبرتي فايندر", en: "Property Finder", color: "#EF4444" },
  { match: "yallamotor.com", ar: "يلا موتور", en: "YallaMotor", color: "#2563EB" },
  { match: "q84sale.com", ar: "فور سيل", en: "4Sale", color: "#2563EB" },
  { match: "q8car.com", ar: "كويت كار", en: "Q8Car", color: "#DC2626" },
  { match: "boshamlan.com", ar: "بوشملان", en: "Boshamlan", color: "#0F766E" },
  { match: "mzadqatar.com", ar: "مزاد قطر", en: "MzadQatar", color: "#9333EA" },
  { match: "qatarliving.com", ar: "قطر ليفنج", en: "Qatar Living", color: "#881337" },
  { match: "qatarsale.com", ar: "قطر سيل", en: "QatarSale", color: "#B91C1C" },
  { match: "hatla2ee.com", ar: "هتلاقي", en: "Hatla2ee", color: "#0284C7" },
  { match: "aqarmap.com.eg", ar: "عقارماب", en: "Aqarmap", color: "#0369A1" },
  { match: "wuzzuf.net", ar: "وظف", en: "Wuzzuf", color: "#1D4ED8" },
  { match: "carsales.com.au", ar: "Carsales AU", en: "Carsales", color: "#0284C7" },
  { match: "gumtree.com.au", ar: "Gumtree AU", en: "Gumtree AU", color: "#16A34A" },
  { match: "gumtree.com", ar: "Gumtree", en: "Gumtree", color: "#16A34A" },
  { match: "realestate.com.au", ar: "Realestate AU", en: "realestate.com.au", color: "#DC2626" },
  { match: "domain.com.au", ar: "Domain AU", en: "Domain", color: "#15803D" },
  { match: "seek.com.au", ar: "SEEK AU", en: "SEEK", color: "#E11D48" },
  { match: "autotrader.co.uk", ar: "AutoTrader UK", en: "AutoTrader UK", color: "#2563EB" },
  { match: "autotrader.com", ar: "AutoTrader", en: "AutoTrader", color: "#1D4ED8" },
  { match: "autotrader.ca", ar: "AutoTrader CA", en: "AutoTrader CA", color: "#DC2626" },
  { match: "cars.com", ar: "Cars.com", en: "Cars.com", color: "#7C3AED" },
  { match: "cargurus.", ar: "CarGurus", en: "CarGurus", color: "#0284C7" },
  { match: "zillow.com", ar: "Zillow", en: "Zillow", color: "#2563EB" },
  { match: "realtor.", ar: "Realtor", en: "Realtor", color: "#DC2626" },
  { match: "rightmove.co.uk", ar: "Rightmove", en: "Rightmove", color: "#0D9488" },
  { match: "zoopla.co.uk", ar: "Zoopla", en: "Zoopla", color: "#7C3AED" },
  { match: "craigslist.org", ar: "Craigslist", en: "Craigslist", color: "#6D28D9" },
  { match: "kijiji.ca", ar: "Kijiji", en: "Kijiji", color: "#4F46E5" },
  { match: "mobile.de", ar: "Mobile.de", en: "Mobile.de", color: "#EA580C" },
  { match: "autoscout24.", ar: "AutoScout24", en: "AutoScout24", color: "#CA8A04" },
  { match: "kleinanzeigen.de", ar: "Kleinanzeigen", en: "Kleinanzeigen", color: "#65A30D" },
  { match: "immobilienscout24.de", ar: "ImmoScout24", en: "ImmoScout24", color: "#0F766E" },
  { match: "sahibinden.com", ar: "Sahibinden", en: "Sahibinden", color: "#CA8A04" },
  { match: "arabam.com", ar: "Arabam", en: "Arabam", color: "#DC2626" },
  { match: "hepsiemlak.com", ar: "Hepsiemlak", en: "Hepsiemlak", color: "#E11D48" },
  { match: "ebay.", ar: "eBay", en: "eBay", color: "#2563EB" },
  { match: "swappa.com", ar: "Swappa", en: "Swappa", color: "#15803D" },
  { match: "amazon.", ar: "أمازون", en: "Amazon", color: "#D97706" },
  { match: "noon.com", ar: "نون", en: "Noon", color: "#CA8A04" },
  { match: "bayt.com", ar: "بيت.كوم", en: "Bayt", color: "#2563EB" },
  { match: "indeed.", ar: "إنديد", en: "Indeed", color: "#1D4ED8" },
  { match: "linkedin.com", ar: "لينكدإن", en: "LinkedIn", color: "#0A66C2" },
  { match: "ewdifh.com", ar: "أي وظيفة", en: "Ewdifh", color: "#0D9488" },
  { match: "wadhefa.com", ar: "وظيفة", en: "Wadhefa", color: "#0F766E" },
  { match: "jarir.com", ar: "جرير", en: "Jarir", color: "#E11D48" },
  { match: "extra.com", ar: "إكسترا", en: "eXtra", color: "#0369A1" },
  { match: "iyelo.com", ar: "يلو للتأجير", en: "Yelo Rent", color: "#CA8A04" },
  { match: "telgani.com", ar: "تلقاني", en: "Telgani", color: "#7C3AED" },
  { match: "key.sa", ar: "المفتاح لتأجير السيارات", en: "Key Car Rental", color: "#EA580C" },
  { match: "theebonline.com", ar: "ذيب لتأجير السيارات", en: "Theeb Rent", color: "#0F766E" },
  { match: "invygo.com", ar: "إنفيجو", en: "Invygo", color: "#4F46E5" },
  { match: "ekar.me", ar: "إيكار", en: "Ekar", color: "#059669" },
  { match: "oneclickdrive.com", ar: "OneClickDrive", en: "OneClickDrive", color: "#DC2626" },
  { match: "gathern.co", ar: "جاذرإن", en: "Gathern", color: "#7C3AED" },
  { match: "turo.com", ar: "Turo", en: "Turo", color: "#4F46E5" },
  { match: "sixt.", ar: "Sixt", en: "Sixt", color: "#EA580C" },
  { match: "hertz.", ar: "Hertz", en: "Hertz", color: "#CA8A04" },
  { match: "rentalcars.com", ar: "Rentalcars", en: "Rentalcars", color: "#2563EB" },
  { match: "enterprise.", ar: "Enterprise", en: "Enterprise", color: "#15803D" },
  { match: "apartments.com", ar: "Apartments.com", en: "Apartments.com", color: "#16A34A" },
  { match: "airbnb.", ar: "Airbnb", en: "Airbnb", color: "#E11D48" },
];

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 45;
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

function resolveCountry(raw?: string): CountryProfile {
  const code = String(raw || "SA").trim().toUpperCase();
  if (code in COUNTRY_PROFILES) return COUNTRY_PROFILES[code];
  return COUNTRY_PROFILES.GLOBAL;
}

function isNoiseHost(host: string): boolean {
  const h = host.toLowerCase();
  return NOISE_DOMAINS.some((n) => h.includes(n));
}

function detectSource(urlStr: string): { domain: string; ar: string; en: string; color: string; favicon: string } {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
    for (const s of SOURCE_MAP) {
      if (host === s.match || host.endsWith("." + s.match) || (s.match.endsWith(".") && host.includes(s.match))) {
        return { domain: host, ar: s.ar, en: s.en, color: s.color, favicon };
      }
    }
    return { domain: host, ar: host, en: host, color: "#475569", favicon };
  } catch {
    return { domain: "web", ar: "السوق", en: "Market", color: "#475569", favicon: "" };
  }
}

function toWesternDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function extractPrice(text: string): number | null {
  const normalized = toWesternDigits(text);
  const patterns = [
    /(?:[$£€₺]|A\$|C\$|USD|AUD|GBP|EUR|CAD|SAR|AED|KWD|QAR|EGP|BHD|OMR|JOD|TRY)\s*(\d{1,3}(?:,\d{3})+|\d{2,7})/i,
    /(\d{1,3}(?:,\d{3})+|\d{2,7})\s*(?:ريال|ر\.س|درهم|د\.إ|دينار|د\.ك|جنيه|ج\.م|ليرة|SAR|AED|KWD|QAR|EGP|AUD|USD|GBP|EUR|CAD|TRY|رس)/i,
    /(?:السعر|بسعر|Price|Asking)\s*[:：]?\s*(\d{1,3}(?:,\d{3})+|\d{2,7})/i,
  ];
  for (const re of patterns) {
    const m = normalized.match(re);
    if (m && m[1]) {
      const n = Number(m[1].replace(/,/g, ""));
      if (Number.isFinite(n) && n >= 20 && n <= 50_000_000) return n;
    }
  }
  return null;
}

function detectCityHint(text: string, fallbackCity: string, country: CountryProfile, locale: "ar" | "en"): string {
  const lower = text.toLowerCase();
  for (const c of country.cities) {
    if (lower.includes(c.toLowerCase())) return c;
  }
  if (fallbackCity) return fallbackCity;
  return locale === "en" ? country.nameEn : country.nameAr;
}

function sanitizeImageUrl(raw: unknown): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("//")) return `https:${s}`;
  if (!/^https?:\/\//i.test(s)) return "";
  if (s.includes("lookaside.instagram.com") || s.includes("gstatic.com/images?q=tbn:ANd9Gc") && s.length < 30) {
    return "";
  }
  return s;
}

async function querySearxngWeb(
  q: string
): Promise<Array<{ title: string; url: string; content: string; publishedDate?: string; img?: string }>> {
  const params = new URLSearchParams({
    q,
    format: "json",
    engines: "startpage,duckduckgo",
  });
  try {
    const resp = await fetch(`${SEARXNG_URL}/search?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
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
        img: sanitizeImageUrl(r.thumbnail || r.img_src),
      }));
  } catch {
    return [];
  }
}

interface ImageHit {
  title: string;
  url: string;
  thumbnail: string;
  imgFull: string;
  domain: string;
}

async function querySearxngImages(q: string): Promise<ImageHit[]> {
  const params = new URLSearchParams({
    q,
    categories: "images",
    format: "json",
  });
  try {
    const resp = await fetch(`${SEARXNG_URL}/search?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as any;
    if (!Array.isArray(data?.results)) return [];
    const out: ImageHit[] = [];
    const seen = new Set<string>();
    for (const r of data.results) {
      const pageUrl = String(r?.url || "").trim();
      const thumb = sanitizeImageUrl(r?.thumbnail_src);
      const full = sanitizeImageUrl(r?.img_src);
      const best = thumb || full;
      if (!pageUrl || !/^https?:\/\//i.test(pageUrl) || !best) continue;
      let host = "";
      try {
        host = new URL(pageUrl).hostname.replace(/^www\./, "").toLowerCase();
      } catch {
        continue;
      }
      if (isNoiseHost(host)) continue;
      if (seen.has(pageUrl)) continue;
      seen.add(pageUrl);
      out.push({
        title: String(r.title || "").trim(),
        url: pageUrl,
        thumbnail: thumb || full,
        imgFull: full || thumb,
        domain: host,
      });
      if (out.length >= 60) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function estimateMarketValuation(
  query: string,
  country: CountryProfile,
  category: string,
  listingType: "all" | "buy" | "rent",
  city: string,
  cards: ExternalMarketCard[]
): Promise<MarketValuation | null> {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey || category === "jobs") return null;

  const snippetDigest = cards
    .slice(0, 8)
    .map(
      (c, idx) =>
        `${idx + 1}. [${c.source_name_en}] ${c.title} | price=${c.extracted_price ?? "n/a"} ${country.currency} | ${c.snippet.slice(0, 130)}`
    )
    .join("\n");

  const isRent = listingType === "rent";
  const modeGuidance = isRent
    ? category === "cars"
      ? "MODE: CAR RENTAL. Estimate the fair DAILY rental rate (per day) in local currency, and mention monthly rate context in the summary."
      : category === "real_estate"
        ? "MODE: PROPERTY RENTAL. Estimate the fair MONTHLY (or standard local yearly/monthly) rental price in local currency and set price_unit_ar/price_unit_en clearly (e.g. 'شهرياً' / '/month' or 'سنوياً' / '/year')."
        : "MODE: ITEM RENTAL. Estimate the fair DAILY rental rate in local currency and set price_unit_ar/price_unit_en."
    : "MODE: BUY / SALE. Estimate the fair purchase price range in local currency.";

  const systemPrompt = `You are a global marketplace pricing and valuation engine for MeaMart (ميامارت).
Target market: ${country.nameEn} (${country.nameAr}), local currency: ${country.currency} (${country.symbolEn} / ${country.symbolAr}).
${modeGuidance}
Based on the user's query and live local marketplace listings, estimate the fair market price range in ${country.currency}.
Return STRICT valid JSON only:
{
  "estimated_min": number or null,
  "estimated_max": number or null,
  "fair_market": number or null,
  "price_unit_ar": "${isRent ? "يومياً أو شهرياً أو سنوياً" : ""}",
  "price_unit_en": "${isRent ? "/day or /month or /year" : ""}",
  "confidence": "high" | "medium" | "low",
  "summary_ar": "جملتان مختصرتان بالعربية عن متوسط السعر (${isRent ? "الإيجار" : "الشراء"}) في سوق ${country.nameAr} بعملة ${country.currency}",
  "summary_en": "2 concise English sentences on fair ${isRent ? "rental" : "market"} pricing in ${country.nameEn} in ${country.currency}",
  "barter_tip_ar": "نصيحة عملية مختصرة",
  "barter_tip_en": "Short practical tip"
}`;

  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://meamart.com",
        "X-Title": "MeaMart Global AI Market Valuation",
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
            content: `Query: ${query}\nListing Type: ${listingType}\nCountry: ${country.nameEn} (${country.code})\nCurrency: ${country.currency}\nCategory: ${category}\nCity: ${city || country.nameEn}\nLive Market Signals:\n${snippetDigest || "No direct listings"}`,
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
    const parsed = JSON.parse(content.slice(start, end + 1)) as any;

    const minVal = Number.isFinite(Number(parsed.estimated_min)) ? Number(parsed.estimated_min) : null;
    const maxVal = Number.isFinite(Number(parsed.estimated_max)) ? Number(parsed.estimated_max) : null;
    const fairVal = Number.isFinite(Number(parsed.fair_market)) ? Number(parsed.fair_market) : null;

    return {
      currency: country.currency,
      currency_symbol_ar: country.symbolAr,
      currency_symbol_en: country.symbolEn,
      listing_type: listingType,
      price_unit_ar: isRent ? String(parsed.price_unit_ar || (category === "cars" ? "يومياً" : "شهرياً")) : "",
      price_unit_en: isRent ? String(parsed.price_unit_en || (category === "cars" ? "/day" : "/month")) : "",
      estimated_min: minVal,
      estimated_max: maxVal,
      fair_market: fairVal,
      estimated_min_sar: country.currency === "SAR" ? minVal : null,
      estimated_max_sar: country.currency === "SAR" ? maxVal : null,
      fair_market_sar: country.currency === "SAR" ? fairVal : null,
      confidence: ["high", "medium", "low"].includes(parsed.confidence) ? parsed.confidence : "medium",
      summary_ar: String(parsed.summary_ar || ""),
      summary_en: String(parsed.summary_en || ""),
      barter_tip_ar: String(parsed.barter_tip_ar || ""),
      barter_tip_en: String(parsed.barter_tip_en || ""),
    };
  } catch {
    return null;
  }
}

function buildRentalQueries(
  country: CountryProfile,
  category: string,
  baseQ: string
): { q1: string; q2: string; qImg: string } {
  const arabicCountries = new Set(["SA", "AE", "KW", "QA", "BH", "OM", "EG", "JO"]);
  const isArabicMarket = arabicCountries.has(country.code);

  if (category === "cars") {
    if (country.code === "SA") {
      return {
        q1: `تأجير سيارات ${baseQ} السعودية يلو تلقاني ذيب`,
        q2: `${baseQ} للايجار حراج السعودية`,
        qImg: `تأجير ${baseQ} السعودية سيارات`,
      };
    }
    if (country.code === "AE") {
      return {
        q1: `rent ${baseQ} UAE dubizzle oneclickdrive`,
        q2: `تأجير ${baseQ} دبي الامارات`,
        qImg: `rent ${baseQ} dubai uae`,
      };
    }
    if (country.code === "AU") {
      return {
        q1: `rent ${baseQ} car hire Australia turo sixt`,
        q2: `${baseQ} rental Australia`,
        qImg: `hire ${baseQ} australia`,
      };
    }
    if (country.code === "US") {
      return {
        q1: `rent ${baseQ} turo enterprise USA`,
        q2: `${baseQ} car rental USA`,
        qImg: `turo rent ${baseQ}`,
      };
    }
    if (country.code === "GB") {
      return {
        q1: `rent ${baseQ} car hire UK turo sixt`,
        q2: `${baseQ} car rental UK`,
        qImg: `hire ${baseQ} uk`,
      };
    }
    if (country.code === "TR") {
      return {
        q1: `kiralık ${baseQ} sahibinden turkey`,
        q2: `rent ${baseQ} turkey`,
        qImg: `kiralik ${baseQ} turkey`,
      };
    }
    if (country.code === "DE") {
      return {
        q1: `${baseQ} mieten sixt germany`,
        q2: `rent ${baseQ} germany`,
        qImg: `${baseQ} mieten germany`,
      };
    }
    return {
      q1: isArabicMarket ? `تأجير سيارات ${baseQ} ${country.nameAr}` : `rent ${baseQ} car rental ${country.nameEn}`,
      q2: `rent ${baseQ} ${country.nameEn} turo sixt`,
      qImg: `rent ${baseQ} ${country.nameEn}`,
    };
  }

  if (category === "real_estate") {
    if (country.code === "SA") {
      return {
        q1: `${baseQ} للايجار عقار السعودية`,
        q2: `${baseQ} للايجار بيوت حراج السعودية`,
        qImg: `${baseQ} للايجار عقار السعودية`,
      };
    }
    if (country.code === "AE") {
      return {
        q1: `${baseQ} for rent bayut propertyfinder UAE`,
        q2: `${baseQ} للايجار دوبيزل الامارات`,
        qImg: `${baseQ} for rent dubai uae`,
      };
    }
    if (country.code === "AU") {
      return {
        q1: `${baseQ} for rent realestate.com.au`,
        q2: `${baseQ} rent domain.com.au`,
        qImg: `${baseQ} rent australia property`,
      };
    }
    if (country.code === "US") {
      return {
        q1: `${baseQ} for rent zillow apartments.com`,
        q2: `${baseQ} rental realtor.com`,
        qImg: `${baseQ} apartment for rent usa`,
      };
    }
    if (country.code === "GB") {
      return {
        q1: `${baseQ} to rent rightmove uk`,
        q2: `${baseQ} to rent zoopla uk`,
        qImg: `${baseQ} to rent uk rightmove`,
      };
    }
    if (country.code === "DE") {
      return {
        q1: `${baseQ} mieten immobilienscout24.de`,
        q2: `${baseQ} mietwohnung germany`,
        qImg: `${baseQ} mieten immobilienscout24`,
      };
    }
    if (country.code === "TR") {
      return {
        q1: `kiralık ${baseQ} sahibinden hepsiemlak`,
        q2: `${baseQ} for rent turkey`,
        qImg: `kiralik ${baseQ} sahibinden`,
      };
    }
    return {
      q1: isArabicMarket ? `${baseQ} للايجار ${country.nameAr}` : `${baseQ} for rent ${country.nameEn}`,
      q2: `${baseQ} rent property ${country.nameEn}`,
      qImg: `${baseQ} for rent ${country.nameEn}`,
    };
  }

  return {
    q1: isArabicMarket ? `${baseQ} للايجار ${country.nameAr}` : `${baseQ} for rent ${country.nameEn}`,
    q2: isArabicMarket ? `تأجير ${baseQ} ${country.nameAr}` : `rent ${baseQ} ${country.nameEn}`,
    qImg: isArabicMarket ? `${baseQ} للايجار ${country.nameAr}` : `rent ${baseQ} ${country.nameEn}`,
  };
}

export async function runMeaMartMarketSearch(req: MarketSearchRequest): Promise<MarketSearchResponse> {
  const query = String(req.query || "").trim().slice(0, 140);
  if (query.length < 2) {
    throw new Error("Please enter a clear search query (at least 2 characters).");
  }

  const country = resolveCountry(req.country);
  const validCategories = ["all", "cars", "real_estate", "electronics", "jobs", "furniture"];
  const category = req.category && validCategories.includes(req.category) ? req.category : "all";
  const listingType: "all" | "buy" | "rent" =
    req.listing_type === "rent" || req.listing_type === "buy" ? req.listing_type : "all";
  const city = String(req.city || "").trim().slice(0, 40);
  const locale: "ar" | "en" = req.locale === "en" ? "en" : "ar";
  const includeValuation = req.includeValuation !== false;

  const cacheKey = `v3|${country.code}|${listingType}|${category}|${city.toLowerCase()}|${query.toLowerCase()}|${includeValuation ? 1 : 0}`;
  const hit = searchCache.get(cacheKey);
  if (hit && hit.expires > Date.now()) {
    recordMarketSearchTrend({
      query,
      country: country.code,
      city: city || country.nameAr,
      category,
      listing_type: listingType,
      currency: country.currency,
      fair_price: hit.data.valuation?.fair_market ?? null,
      price_unit_ar: hit.data.valuation?.price_unit_ar,
      price_unit_en: hit.data.valuation?.price_unit_en,
    });
    return { ...hit.data, cached: true };
  }

  const baseQ = [query, city].filter(Boolean).join(" ");
  let q1: string;
  let q2: string;
  let qImg: string;

  if (listingType === "rent" && category !== "jobs") {
    const rq = buildRentalQueries(country, category, baseQ);
    q1 = rq.q1;
    q2 = rq.q2;
    qImg = rq.qImg;
  } else {
    const [tpl1, tpl2] = country.queries[category] || country.queries.all;
    const imgTpl = country.imageHint[category] || country.imageHint.all;
    q1 = tpl1.replace("{q}", baseQ);
    q2 = tpl2.replace("{q}", baseQ);
    qImg = imgTpl.replace("{q}", baseQ);
  }

  // Run web text search + real listing image search in parallel!
  const [webBatch1, webBatch2, imageHits] = await Promise.all([
    querySearxngWeb(q1),
    querySearxngWeb(q2),
    querySearxngImages(qImg),
  ]);

  const preferred = country.preferredDomains[category] || country.preferredDomains.all || [];
  const isPreferredDomain = (domain: string) =>
    preferred.some((d) => domain === d || domain.endsWith("." + d) || (d.endsWith(".") && domain.includes(d)));

  const allowedUrl = (urlStr: string): boolean => {
    try {
      const host = new URL(urlStr).hostname.replace(/^www\./, "").toLowerCase();
      if (isNoiseHost(host)) return false;
      if (country.rejectSubdomains && country.rejectSubdomains.test(host)) return false;
      return true;
    } catch {
      return false;
    }
  };

  // Build image lookup maps (by exact URL + by domain + general pool)
  const imgByUrl = new Map<string, ImageHit>();
  const imgByDomain = new Map<string, ImageHit[]>();
  const cleanImageHits = imageHits.filter((im) => allowedUrl(im.url));

  for (const im of cleanImageHits) {
    imgByUrl.set(im.url, im);
    const list = imgByDomain.get(im.domain) || [];
    list.push(im);
    imgByDomain.set(im.domain, list);
  }

  const seenUrls = new Set<string>();
  const rankedCards: Array<{ rank: number; card: ExternalMarketCard }> = [];

  // 1) Promote real photo-backed listings from preferred country marketplaces FIRST!
  for (const im of cleanImageHits) {
    if (seenUrls.has(im.url)) continue;
    const pref = isPreferredDomain(im.domain);
    // Only promote direct image hits when they are on preferred local marketplaces or have a meaningful title
    if (!pref && im.title.length < 10) continue;
    seenUrls.add(im.url);
    const src = detectSource(im.url);
    const price = extractPrice(im.title);
    rankedCards.push({
      rank: pref ? 0 : 2,
      card: {
        id: `img_${rankedCards.length}_${Buffer.from(im.url).toString("base64url").slice(0, 12)}`,
        title: (im.title || query).slice(0, 160),
        snippet: "",
        url: im.url,
        domain: src.domain,
        source_name_ar: src.ar,
        source_name_en: src.en,
        source_color: src.color,
        favicon: src.favicon,
        image: im.thumbnail,
        image_full: im.imgFull,
        image_is_exact: true,
        category,
        listing_type: listingType,
        country: country.code,
        currency: country.currency,
        extracted_price: price,
        extracted_price_sar: country.currency === "SAR" ? price : null,
        city_hint: detectCityHint(im.title, city, country, locale),
        published_hint: "",
      },
    });
    if (rankedCards.length >= 16) break;
  }

  // 2) Merge web text results (richer snippets & prices), pairing exact or domain-matched photos!
  const domainCursor = new Map<string, number>();
  let fallbackCursor = 0;

  for (const item of [...webBatch1, ...webBatch2]) {
    if (!item.url || !allowedUrl(item.url)) continue;
    const src = detectSource(item.url);

    // If URL already promoted from image hits, enrich its snippet & price!
    if (seenUrls.has(item.url)) {
      const existing = rankedCards.find((x) => x.card.url === item.url);
      if (existing) {
        if (!existing.card.snippet && item.content) existing.card.snippet = item.content.slice(0, 260);
        if (!existing.card.extracted_price) {
          const p = extractPrice(`${item.title} ${item.content}`);
          existing.card.extracted_price = p;
          if (country.currency === "SAR") existing.card.extracted_price_sar = p;
        }
      }
      continue;
    }

    seenUrls.add(item.url);
    const exactImg = imgByUrl.get(item.url);
    let image = item.img || exactImg?.thumbnail || "";
    let imageFull = item.img || exactImg?.imgFull || "";
    let imageIsExact = Boolean(item.img || exactImg);

    if (!image) {
      const domList = imgByDomain.get(src.domain);
      if (domList && domList.length > 0) {
        const c = domainCursor.get(src.domain) || 0;
        const pick = domList[c % domList.length];
        domainCursor.set(src.domain, c + 1);
        image = pick.thumbnail;
        imageFull = pick.imgFull;
      } else if (category !== "jobs" && cleanImageHits.length > 0) {
        const pick = cleanImageHits[fallbackCursor % cleanImageHits.length];
        fallbackCursor += 1;
        image = pick.thumbnail;
        imageFull = pick.imgFull;
      }
    }

    const combinedText = `${item.title} ${item.content}`;
    const price = extractPrice(combinedText);
    const pref = isPreferredDomain(src.domain);

    rankedCards.push({
      rank: pref ? (imageIsExact ? 0 : 1) : image ? 2 : 3,
      card: {
        id: `web_${rankedCards.length}_${Buffer.from(item.url).toString("base64url").slice(0, 12)}`,
        title: item.title.slice(0, 160),
        snippet: item.content.slice(0, 260),
        url: item.url,
        domain: src.domain,
        source_name_ar: src.ar,
        source_name_en: src.en,
        source_color: src.color,
        favicon: src.favicon,
        image,
        image_full: imageFull,
        image_is_exact: imageIsExact,
        category,
        listing_type: listingType,
        country: country.code,
        currency: country.currency,
        extracted_price: price,
        extracted_price_sar: country.currency === "SAR" ? price : null,
        city_hint: detectCityHint(combinedText, city, country, locale),
        published_hint: item.publishedDate || "",
      },
    });
  }

  const cards = rankedCards
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 24)
    .map((x) => x.card);

  const valuation = includeValuation
    ? await estimateMarketValuation(query, country, category, listingType, city, cards)
    : null;

  const result: MarketSearchResponse = {
    ok: true,
    query,
    country: country.code,
    country_name_ar: country.nameAr,
    country_name_en: country.nameEn,
    currency: country.currency,
    currency_symbol_ar: country.symbolAr,
    currency_symbol_en: country.symbolEn,
    currency_symbol_svg: country.currency === "SAR" ? "https://meamart.com/saudi-riyal-symbol.svg" : undefined,
    category,
    listing_type: listingType,
    city: city || (locale === "en" ? country.nameEn : country.nameAr),
    cached: false,
    refreshed_at: new Date().toISOString(),
    total_external: cards.length,
    results: cards,
    valuation,
  };

  recordMarketSearchTrend({
    query,
    country: country.code,
    city: city || country.nameAr,
    category,
    listing_type: listingType,
    currency: country.currency,
    fair_price: valuation?.fair_market ?? null,
    price_unit_ar: valuation?.price_unit_ar,
    price_unit_en: valuation?.price_unit_en,
  });

  searchCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, data: result });
  if (searchCache.size > 500) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) searchCache.delete(firstKey);
  }
  return result;
}
