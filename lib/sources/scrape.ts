// ============================================================
// WEBSITE SCRAPE — on-page SEO signals
// Lightweight: fetch + cheerio. No Playwright needed for V1
// (most local-biz sites are server-rendered enough).
// If a target site is heavily client-rendered, swap in Playwright later.
// ============================================================

import * as cheerio from "cheerio";
import type { ScrapeData } from "../types";

// Simple US phone regex — catches "(919) 555-0100", "919-555-0100", "+1 919 555 0100", etc.
const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
// Very rough US address regex — street number + street name + state abbrev
const ADDR_RE = /\b\d{1,6}\s+[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,3}(?:\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Drive|Ln|Lane|Way|Pkwy|Pl|Place|Hwy|Highway))\.?\b[\s,]*[A-Z]{2}[\s,]+\d{5}/g;

export async function scrapeWebsite(rawUrl: string): Promise<ScrapeData> {
  let url = rawUrl.trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; ProDigitalAuditBot/1.0; +https://prodigitalstrategy.com)",
    },
    // Don't wait forever on slow sites
    signal: AbortSignal.timeout(20_000),
  });

  const finalUrl = res.url;
  const isHttps = finalUrl.startsWith("https://");
  const html = await res.text();
  const $ = cheerio.load(html);

  const title = $("title").first().text().trim() || null;
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() || null;
  const h1s = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean);
  const hasViewport = $('meta[name="viewport"]').length > 0;

  // JSON-LD blocks
  const jsonLd: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).contents().text());
      jsonLd.push(parsed);
    } catch {
      /* skip malformed */
    }
  });
  const ldFlat = JSON.stringify(jsonLd).toLowerCase();
  const hasLocalBusinessSchema =
    /\"@type\"\s*:\s*\"(localbusiness|restaurant|store|cafe|bar|hotel|professionalservice)/.test(ldFlat);

  // NAP discovery on the page itself
  const visibleText = $("body").text().replace(/\s+/g, " ");
  const detectedPhones = Array.from(new Set(visibleText.match(PHONE_RE) ?? [])).slice(0, 10);
  const detectedAddresses = Array.from(new Set(visibleText.match(ADDR_RE) ?? [])).slice(0, 5);

  const bodyWordCount = visibleText.split(/\s+/).filter(Boolean).length;

  const linksToGoogleMaps = $('a[href*="google.com/maps"], a[href*="goo.gl/maps"], a[href*="maps.app.goo.gl"]').length > 0;

  const imgs = $("img");
  const imageCount = imgs.length;
  let imagesWithAltCount = 0;
  imgs.each((_, el) => {
    const alt = $(el).attr("alt");
    if (alt && alt.trim().length > 0) imagesWithAltCount++;
  });

  // Probe sitemap + robots (cheap)
  const origin = new URL(finalUrl).origin;
  const [hasSitemap, hasRobotsTxt] = await Promise.all([
    head(`${origin}/sitemap.xml`),
    head(`${origin}/robots.txt`),
  ]);

  return {
    url: rawUrl,
    finalUrl,
    httpStatus: res.status,
    isHttps,
    title,
    metaDescription,
    h1s,
    jsonLd,
    hasLocalBusinessSchema,
    detectedPhones,
    detectedAddresses,
    hasViewport,
    bodyWordCount,
    linksToGoogleMaps,
    hasSitemap,
    hasRobotsTxt,
    imageCount,
    imagesWithAltCount,
  };
}

async function head(url: string): Promise<boolean | null> {
  try {
    const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5_000) });
    return r.ok;
  } catch {
    return null;
  }
}
