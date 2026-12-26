// AI Pulse — Serverless News Aggregator & Gemini Summarizer (Zero Dependencies)
// Fetches official blogs, trusted AI tech news, Google News executive/trend feeds, and official YouTube channels.

const FEEDS = [
  // Official Blogs
  { url: "https://openai.com/news/rss.xml", source: "OpenAI Official", defaultCompany: "openai", priority: 3 },
  { url: "https://blog.google/technology/ai/rss/", source: "Google AI Blog", defaultCompany: "google", priority: 3 },
  { url: "https://deepmind.google/blog/rss.xml", source: "Google DeepMind", defaultCompany: "google", priority: 3 },
  { url: "https://huggingface.co/blog/feed.xml", source: "Hugging Face", defaultCompany: null, priority: 2 },

  // Official YouTube Channels (Demos & Statements)
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCXZCJLdBC09xxGZ6gcdrc6A", source: "OpenAI YouTube", defaultCompany: "openai", isVideoFeed: true, priority: 3 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCP7jMXSY2xbc3KCAE0MHQ-A", source: "Google DeepMind YouTube", defaultCompany: "google", isVideoFeed: true, priority: 3 },
  { url: "https://www.youtube.com/feeds/videos.xml?channel_id=UCrDwWp7EBBv4NwvScIpBDOA", source: "Anthropic YouTube", defaultCompany: "anthropic", isVideoFeed: true, priority: 3 },

  // Fast Trusted Tech Press
  { url: "https://techcrunch.com/category/artificial-intelligence/feed/", source: "TechCrunch AI", defaultCompany: null, priority: 2 },
  { url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", source: "The Verge AI", defaultCompany: null, priority: 2 },
  { url: "https://arstechnica.com/ai/feed/", source: "Ars Technica AI", defaultCompany: null, priority: 2 },

  // Real-Time Trend & Executive Statements Radar (Google News RSS)
  { url: "https://news.google.com/rss/search?q=(Anthropic+OR+%22Claude+AI%22+OR+%22Dario+Amodei%22)+when:7d&hl=en-US&gl=US&ceid=US:en", source: "Google News · Anthropic", defaultCompany: "anthropic", priority: 2 },
  { url: "https://news.google.com/rss/search?q=(OpenAI+OR+%22Sam+Altman%22+OR+ChatGPT)+when:7d&hl=en-US&gl=US&ceid=US:en", source: "Google News · OpenAI", defaultCompany: "openai", priority: 2 },
  { url: "https://news.google.com/rss/search?q=(%22Google+DeepMind%22+OR+%22Demis+Hassabis%22+OR+%22Google+Gemini%22)+when:7d&hl=en-US&gl=US&ceid=US:en", source: "Google News · Google AI", defaultCompany: "google", priority: 2 },
  { url: "https://news.google.com/rss/search?q=(xAI+OR+%22Grok+AI%22+OR+(%22Elon+Musk%22+Grok))+when:7d&hl=en-US&gl=US&ceid=US:en", source: "Google News · xAI / Grok", defaultCompany: "xai", priority: 2 },
  { url: "https://news.google.com/rss/search?q=(DeepSeek+OR+%22Liang+Wenfeng%22)+when:7d&hl=en-US&gl=US&ceid=US:en", source: "Google News · DeepSeek", defaultCompany: "deepseek", priority: 2 }
];

const COMPANY_RULES = [
  { id: "openai", patterns: [/\bopenai\b/i, /\bchatgpt\b/i, /\bgpt-[45o]/i, /\bsora\b/i, /\bsam altman\b/i, /\bo1\b|\bo3\b/i] },
  { id: "anthropic", patterns: [/\banthropic\b/i, /\bclaude\b/i, /\bdario amodei\b/i, /\bdaniela amodei\b/i] },
  { id: "google", patterns: [/\bgoogle\b/i, /\bdeepmind\b/i, /\bgemini\b/i, /\bdemis hassabis\b/i, /\bsundar pichai\b/i, /\bveo\b/i, /\bnotebooklm\b/i] },
  { id: "xai", patterns: [/\bxai\b/i, /\bgrok\b/i, /\belon musk\b/i] },
  { id: "deepseek", patterns: [/\bdeepseek\b/i, /\bliang wenfeng\b/i] }
];

const PEOPLE_RULES = [
  { name: "Sam Altman", patterns: [/\bsam altman\b/i, /\baltman\b/i] },
  { name: "Dario Amodei", patterns: [/\bdario amodei\b/i, /\bamodei\b/i] },
  { name: "Demis Hassabis", patterns: [/\bdemis hassabis\b/i, /\bhassabis\b/i] },
  { name: "Sundar Pichai", patterns: [/\bsundar pichai\b/i, /\bpichai\b/i] },
  { name: "Elon Musk", patterns: [/\belon musk\b/i, /\bmusk\b/i] },
  { name: "Liang Wenfeng", patterns: [/\bliang wenfeng\b/i, /\bwenfeng\b/i] }
];

const CATEGORY_RULES = [
  { id: "controversy", patterns: [/lawsuit|sue|sued|ban|banned|outage|down|bug|leak|privacy|copyright|safety|fired|resign|critic|backlash|probe|antitrust|ftc|doj|warning|risk|problem|controvers|fail|hack|breach/i] },
  { id: "statement", patterns: [/says|said|warns|warned|predicts|interview|podcast|keynote|claims|argues|believes|told|speaks|statement|ceo|founder/i] },
  { id: "rumor", patterns: [/rumor|rumour|leaked|upcoming|reportedly|could launch|plans to|expected to|next-gen|teases|hints|insider|soon/i] },
  { id: "release", patterns: [/launch|launches|released|release|introduc|announc|unveil|rollout|update|new model|version|upgrade|available now|open source|open-source|benchmark/i] }
];

function decodeEntities(str = "") {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(str = "") {
  return decodeEntities(str)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(regex);
  return match ? match[1].trim() : "";
}

function extractLink(block) {
  // Atom style <link rel="alternate" href="..."/>
  const atomAlt = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atomAlt) return decodeEntities(atomAlt[1]);
  const atomHref = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (atomHref) return decodeEntities(atomHref[1]);
  // RSS style <link>...</link>
  const rssLink = extractTag(block, "link");
  return decodeEntities(rssLink).trim();
}

function extractThumbnail(block) {
  const mediaThumb = block.match(/<media:thumbnail[^>]*url=["']([^"']+)["']/i);
  if (mediaThumb) return decodeEntities(mediaThumb[1]);
  const mediaContent = block.match(/<media:content[^>]*url=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
  if (mediaContent) return decodeEntities(mediaContent[1]);
  const enclosure = block.match(/<enclosure[^>]*url=["']([^"']+)["'][^>]*type=["']image/i);
  if (enclosure) return decodeEntities(enclosure[1]);
  const imgSrc = block.match(/<img[^>]*src=["'](https?:\/\/[^"']+)["']/i);
  if (imgSrc) return decodeEntities(imgSrc[1]);
  return null;
}

function parseFeedXml(xml, feedMeta) {
  const items = [];
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const entryMatches = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  const blocks = itemMatches.length > 0 ? itemMatches : entryMatches;

  for (const block of blocks.slice(0, 12)) {
    const rawTitle = stripHtml(extractTag(block, "title"));
    const link = extractLink(block);
    if (!rawTitle || !link) continue;

    const rawDesc =
      extractTag(block, "media:description") ||
      extractTag(block, "description") ||
      extractTag(block, "summary") ||
      extractTag(block, "content:encoded") ||
      "";
    let cleanDesc = stripHtml(rawDesc);
    if (cleanDesc.length > 420) {
      cleanDesc = cleanDesc.slice(0, 417).trim() + "...";
    }

    const rawDate =
      extractTag(block, "pubDate") ||
      extractTag(block, "published") ||
      extractTag(block, "updated") ||
      extractTag(block, "dc:date") ||
      "";
    const parsedTime = rawDate ? Date.parse(rawDate) : Date.now();
    const publishedAt = Number.isNaN(parsedTime) ? new Date().toISOString() : new Date(parsedTime).toISOString();

    const gNewsSource = stripHtml(extractTag(block, "source"));
    const sourceName = gNewsSource || feedMeta.source;

    // Clean trailing " - Source Name" from Google News titles
    const cleanTitle = rawTitle.replace(/\s+-\s+[^-]+$/, "").trim() || rawTitle;

    const fullText = `${cleanTitle} ${cleanDesc}`;
    let company = feedMeta.defaultCompany;
    for (const rule of COMPANY_RULES) {
      if (rule.patterns.some((p) => p.test(fullText))) {
        company = rule.id;
        break;
      }
    }
    if (!company) continue; // Keep focused strictly on the 5 target companies

    let person = null;
    for (const pRule of PEOPLE_RULES) {
      if (pRule.patterns.some((p) => p.test(fullText))) {
        person = pRule.name;
        break;
      }
    }

    const isVideoLink = feedMeta.isVideoFeed || /youtube\.com|youtu\.be|vimeo\.com/i.test(link);
    let category = isVideoLink ? "video" : "release";
    if (!isVideoLink) {
      for (const cRule of CATEGORY_RULES) {
        if (cRule.patterns.some((p) => p.test(fullText))) {
          category = cRule.id;
          break;
        }
      }
    }

    const thumbnail = extractThumbnail(block);

    items.push({
      id: Buffer.from(link).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 20),
      title_en: cleanTitle,
      summary_en: cleanDesc || cleanTitle,
      title_ar: null,
      summary_ar: null,
      url: link,
      videoUrl: isVideoLink ? link : null,
      source: sourceName,
      company,
      person,
      category,
      publishedAt,
      thumbnail,
      priority: feedMeta.priority || 1
    });
  }
  return items;
}

function normalizeTokens(text) {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function deduplicateItems(items) {
  // Sort newest first, tie-break by source priority
  items.sort((a, b) => {
    const diff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    if (Math.abs(diff) > 3600000) return diff;
    return (b.priority || 1) - (a.priority || 1);
  });

  const kept = [];
  const seenUrls = new Set();
  const keptTokens = [];

  for (const item of items) {
    if (seenUrls.has(item.url)) continue;
    const tokens = normalizeTokens(item.title_en);
    let isDup = false;
    for (const prevTokens of keptTokens) {
      let overlap = 0;
      for (const t of tokens) {
        if (prevTokens.has(t)) overlap++;
      }
      const union = tokens.size + prevTokens.size - overlap;
      if (union > 0 && overlap / union >= 0.55) {
        isDup = true;
        break;
      }
    }
    if (!isDup) {
      seenUrls.add(item.url);
      kept.push(item);
      keptTokens.push(tokens);
    }
  }
  return kept;
}

async function fetchSingleFeed(feed) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "AI-Pulse-NewsBot/1.0 (+https://vercel.app)",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml"
      }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseFeedXml(xml, feed);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function summarizeWithGemini(items, apiKey) {
  const payloadItems = items.map((it, idx) => ({
    i: idx,
    t: it.title_en,
    d: (it.summary_en || "").slice(0, 260),
    c: it.company,
    p: it.person,
    cat: it.category,
    vid: Boolean(it.videoUrl)
  }));

  const systemPrompt = `أنت محرر أخبار ذكاء اصطناعي محترف لتطبيق أخبار بأسلوب بطاقات ريلز سريعة.
لكل خبر في المصفوفة، أرجع كائناً يحتوي على:
- i: نفس رقم الفهرس
- title_ar: عنوان عربي جذاب وواضح ومختصر (أقل من 14 كلمة)
- summary_ar: ملخص عربي مركز بـ 2 إلى 3 جمل قصيرة يشرح شو صار وليش مهم بلغة عربية طبيعية واضحة (بدون مبالغة)
- company: واحدة فقط من ["openai","anthropic","google","xai","deepseek"]
- person: اسم الشخصية الرئيسية إن ذكرت بوضوح مثل "Sam Altman" أو "Dario Amodei" أو "Demis Hassabis" أو "Sundar Pichai" أو "Elon Musk" أو "Liang Wenfeng"، وإلا null
- category: واحدة فقط من ["release","controversy","statement","video","rumor"] (استخدم "video" إذا كان vid=true)

أرجع JSON array صالحة فقط بدون أي نص إضافي.`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${systemPrompt}\n\nالأخبار:\n${JSON.stringify(payloadItems)}` }]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json"
        }
      })
    });

    if (!resp.ok) {
      throw new Error(`Gemini HTTP ${resp.status}`);
    }

    const data = await resp.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed)) return { items, aiMode: "fallback" };

    const byIndex = new Map(parsed.map((entry) => [entry.i, entry]));
    const enriched = items.map((item, idx) => {
      const ai = byIndex.get(idx);
      if (!ai) return item;
      const validCompanies = new Set(["openai", "anthropic", "google", "xai", "deepseek"]);
      const validCats = new Set(["release", "controversy", "statement", "video", "rumor"]);
      return {
        ...item,
        title_ar: typeof ai.title_ar === "string" && ai.title_ar.trim() ? ai.title_ar.trim() : item.title_ar,
        summary_ar: typeof ai.summary_ar === "string" && ai.summary_ar.trim() ? ai.summary_ar.trim() : item.summary_ar,
        company: validCompanies.has(ai.company) ? ai.company : item.company,
        person: typeof ai.person === "string" && ai.person.trim() && ai.person !== "null" ? ai.person.trim() : item.person,
        category: item.videoUrl ? "video" : (validCats.has(ai.category) ? ai.category : item.category)
      };
    });

    return { items: enriched, aiMode: "gemini" };
  } catch (err) {
    console.error("Gemini summarization failed, using direct RSS fallback:", err.message);
    return { items, aiMode: "fallback" };
  } finally {
    clearTimeout(timeout);
  }
}

// In-memory warm cache for serverless reuse
const CACHE_TTL_MS = 15 * 60 * 1000;

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const forceRefresh = req.query?.refresh === "1";
  const now = Date.now();

  if (!forceRefresh && globalThis.__aiPulseCache && now - globalThis.__aiPulseCache.ts < CACHE_TTL_MS) {
    res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
    return res.status(200).json(globalThis.__aiPulseCache.payload);
  }

  try {
    const feedResults = await Promise.allSettled(FEEDS.map(fetchSingleFeed));
    const allItems = feedResults
      .filter((r) => r.status === "fulfilled")
      .flatMap((r) => r.value);

    // Deduplicate and take top 28 newest items
    let curated = deduplicateItems(allItems).slice(0, 28);

    const apiKey = process.env.GEMINI_API_KEY;
    let aiMode = "direct";

    if (apiKey && curated.length > 0) {
      const result = await summarizeWithGemini(curated, apiKey);
      curated = result.items;
      aiMode = result.aiMode;
    }

    const payload = {
      updatedAt: new Date().toISOString(),
      aiMode,
      total: curated.length,
      items: curated
    };

    globalThis.__aiPulseCache = { ts: now, payload };
    res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
    return res.status(200).json(payload);
  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({
      error: "تعذر جلب الأخبار حالياً، حاول مرة أخرى بعد لحظات.",
      items: []
    });
  }
}
