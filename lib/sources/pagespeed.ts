// ============================================================
// GOOGLE PAGESPEED INSIGHTS — Core Web Vitals + Lighthouse
// Docs: https://developers.google.com/speed/docs/insights/v5/get-started
// Free, but rate-limited. Key recommended.
// ============================================================

import type { PageSpeedData, PageSpeedScore } from "../types";

const PSI = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

async function runOne(url: string, strategy: "mobile" | "desktop"): Promise<PageSpeedScore> {
  const params = new URLSearchParams({
    url,
    strategy,
    category: "performance",
  });
  // Categories must repeat as multiple params
  ["accessibility", "best-practices", "seo"].forEach((c) => params.append("category", c));
  if (process.env.GOOGLE_PAGESPEED_API_KEY) {
    params.set("key", process.env.GOOGLE_PAGESPEED_API_KEY);
  }

  const res = await fetch(`${PSI}?${params.toString()}`);
  if (!res.ok) throw new Error(`PageSpeed failed (${strategy}): ${res.status}`);
  const data = await res.json();

  const cats = data.lighthouseResult?.categories ?? {};
  const audits = data.lighthouseResult?.audits ?? {};

  // CrUX field data (real-world) preferred over Lighthouse lab data
  const lo = data.loadingExperience?.metrics ?? {};
  const lcpMs = lo.LARGEST_CONTENTFUL_PAINT_MS?.percentile ?? audits["largest-contentful-paint"]?.numericValue ?? null;
  const inpMs = lo.INTERACTION_TO_NEXT_PAINT?.percentile ?? null;
  const cls =
    typeof lo.CUMULATIVE_LAYOUT_SHIFT_SCORE?.percentile === "number"
      ? lo.CUMULATIVE_LAYOUT_SHIFT_SCORE.percentile / 100
      : audits["cumulative-layout-shift"]?.numericValue ?? null;

  const passesCwv =
    typeof lcpMs === "number" && typeof cls === "number"
      ? lcpMs <= 2500 && cls <= 0.1 && (inpMs === null || inpMs <= 200)
      : null;

  return {
    performance: cats.performance?.score != null ? Math.round(cats.performance.score * 100) : null,
    accessibility: cats.accessibility?.score != null ? Math.round(cats.accessibility.score * 100) : null,
    bestPractices: cats["best-practices"]?.score != null ? Math.round(cats["best-practices"].score * 100) : null,
    seo: cats.seo?.score != null ? Math.round(cats.seo.score * 100) : null,
    lcpMs: typeof lcpMs === "number" ? Math.round(lcpMs) : null,
    inpMs: typeof inpMs === "number" ? Math.round(inpMs) : null,
    cls: typeof cls === "number" ? Number(cls.toFixed(3)) : null,
    passesCwv,
  };
}

export async function runPageSpeed(url: string): Promise<PageSpeedData> {
  // Run both in parallel
  const [mobile, desktop] = await Promise.all([runOne(url, "mobile"), runOne(url, "desktop")]);
  return { url, mobile, desktop };
}
