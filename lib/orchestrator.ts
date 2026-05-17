// ============================================================
// ORCHESTRATOR — runs the full audit end-to-end
// ============================================================

import type { AuditPayload, AuditReport, AuditRequest } from "./types";
import {
  searchPlace,
  getPlaceDetails,
  getNearbyCompetitors,
} from "./sources/places";
import { runPageSpeed } from "./sources/pagespeed";
import { scrapeWebsite } from "./sources/scrape";
import { runRankGrid } from "./sources/dataforseo-rank";
import { synthesize } from "./synthesize";

export interface AuditResult {
  payload: AuditPayload;
  report: AuditReport;
}

/**
 * Heuristic: derive 2-3 money keywords from the primary category.
 * E.g. primaryType="restaurant" + name="Istanbul Mediterranean" + city="Las Vegas"
 *      → ["mediterranean restaurant las vegas", "turkish restaurant las vegas", "restaurant las vegas strip"]
 *
 * For V1 we keep this simple. Later: let Claude propose keywords from the review text.
 */
function deriveKeywords(name: string, primaryCategory: string, address: string): string[] {
  // Pull city/state from "..., Las Vegas, NV 89109, USA"
  const cityMatch = address.match(/,\s*([A-Za-z\s]+),\s*[A-Z]{2}\s+\d{5}/);
  const city = cityMatch?.[1]?.trim() ?? "";

  const category = primaryCategory.replace(/_/g, " ").toLowerCase();
  const keywords = new Set<string>();
  if (category && city) {
    keywords.add(`${category} ${city}`.toLowerCase());
    keywords.add(`${category} near me`.toLowerCase());
  }
  // Add a brand variant
  keywords.add(`${name}`.toLowerCase());
  return Array.from(keywords).slice(0, 3);
}

export async function runAudit(req: AuditRequest): Promise<AuditResult> {
  const errors: { source: string; message: string }[] = [];

  // 1) Resolve place
  const placeId = await searchPlace(req.businessName, req.cityHint);
  const places = await getPlaceDetails(placeId);

  // 2) Fire data sources in parallel (everything that doesn't depend on each other)
  const [competitorsRes, pageSpeedRes, scrapeRes] = await Promise.allSettled([
    getNearbyCompetitors(places.lat, places.lng, places.primaryCategory, places.placeId),
    places.websiteUri ? runPageSpeed(places.websiteUri) : Promise.resolve(null),
    places.websiteUri ? scrapeWebsite(places.websiteUri) : Promise.resolve(null),
  ]);

  const competitors = competitorsRes.status === "fulfilled" ? competitorsRes.value : [];
  if (competitorsRes.status === "rejected") errors.push({ source: "competitors", message: String(competitorsRes.reason) });

  const pageSpeed = pageSpeedRes.status === "fulfilled" ? pageSpeedRes.value : null;
  if (pageSpeedRes.status === "rejected") errors.push({ source: "pagespeed", message: String(pageSpeedRes.reason) });

  const scrape = scrapeRes.status === "fulfilled" ? scrapeRes.value : null;
  if (scrapeRes.status === "rejected") errors.push({ source: "scrape", message: String(scrapeRes.reason) });

  // 3) Rank grid (sequential after we have the lat/lng + category)
  let rankGrids: AuditPayload["rankGrids"] = [];
  if (process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD) {
    const keywords = deriveKeywords(places.name, places.primaryCategory, places.formattedAddress);
    try {
      // Run keywords in parallel; each one internally pools across grid points
      const results = await Promise.all(
        keywords.map((kw) =>
          runRankGrid(kw, places.lat, places.lng, places.placeId, {
            gridSize: 7,
            stepMeters: 500,
            concurrency: 5,
          })
        )
      );
      rankGrids = results;
    } catch (e) {
      errors.push({ source: "rank-grid", message: String(e) });
    }
  } else {
    errors.push({ source: "rank-grid", message: "DataForSEO credentials not set; skipping rank grid" });
  }

  const payload: AuditPayload = {
    request: req,
    places,
    competitors,
    pageSpeed,
    scrape,
    rankGrids,
    errors,
  };

  // 4) Synthesize
  const report = await synthesize(payload);

  return { payload, report };
}
