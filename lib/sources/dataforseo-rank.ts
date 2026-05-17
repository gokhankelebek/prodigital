// ============================================================
// DATAFORSEO — Local rank grid + SERP
// Docs: https://docs.dataforseo.com/v3/serp/google/local_finder/
// This is the "Local Falcon" equivalent.
//
// Cost model (approximate, May 2026 — verify in dashboard):
//   - SERP Google Maps task: ~$0.002 per location
//   - 7x7 grid = 49 locations = ~$0.10 per keyword
//   - 3 keywords = ~$0.30 per audit
// Fits inside $1/audit ceiling.
// ============================================================

import type { GridCell, RankGridResult } from "../types";

const DFS_BASE = "https://api.dataforseo.com/v3";

function authHeader() {
  const login = process.env.DATAFORSEO_LOGIN;
  const password = process.env.DATAFORSEO_PASSWORD;
  if (!login || !password) throw new Error("DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD not set");
  return "Basic " + Buffer.from(`${login}:${password}`).toString("base64");
}

/**
 * Build a square grid of lat/lng points centered on (lat, lng).
 * stepMeters controls density; gridSize is points per side (odd is best so there's a center).
 */
export function buildGrid(lat: number, lng: number, gridSize = 7, stepMeters = 500): { lat: number; lng: number }[] {
  // 1 deg latitude ~= 111,111 m. Longitude varies by cos(lat).
  const dLat = stepMeters / 111_111;
  const dLng = stepMeters / (111_111 * Math.cos((lat * Math.PI) / 180));
  const half = Math.floor(gridSize / 2);
  const pts: { lat: number; lng: number }[] = [];
  for (let r = -half; r <= half; r++) {
    for (let c = -half; c <= half; c++) {
      pts.push({ lat: lat + r * dLat, lng: lng + c * dLng });
    }
  }
  return pts;
}

/**
 * Run a single local SERP at a given lat/lng for a keyword.
 * Returns the rank of `targetPlaceId` (or null if not in top 100).
 */
async function rankAtPoint(
  keyword: string,
  lat: number,
  lng: number,
  targetPlaceId: string,
  languageCode = "en"
): Promise<number | null> {
  // We use the "live" endpoint so we don't have to poll. Costs slightly more but simpler.
  const body = [
    {
      keyword,
      language_code: languageCode,
      location_coordinate: `${lat},${lng}`,
      device: "mobile",
      depth: 100,
    },
  ];

  const res = await fetch(`${DFS_BASE}/serp/google/maps/live/advanced`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`DataForSEO maps failed: ${res.status} ${await res.text()}`);
  const data = await res.json();

  const items = data?.tasks?.[0]?.result?.[0]?.items ?? [];
  for (const item of items) {
    // DataForSEO returns place_id under different fields depending on endpoint version
    const pid = item.place_id ?? item.cid ?? item.feature_id ?? null;
    if (pid && String(pid) === String(targetPlaceId)) {
      return item.rank_absolute ?? item.rank_group ?? null;
    }
  }
  return null;
}

/**
 * Run the full grid for one keyword. Concurrency-controlled to be polite.
 */
export async function runRankGrid(
  keyword: string,
  centerLat: number,
  centerLng: number,
  targetPlaceId: string,
  opts: { gridSize?: number; stepMeters?: number; concurrency?: number } = {}
): Promise<RankGridResult> {
  const { gridSize = 7, stepMeters = 500, concurrency = 5 } = opts;
  const points = buildGrid(centerLat, centerLng, gridSize, stepMeters);

  const cells: GridCell[] = [];
  // Simple concurrency pool
  let i = 0;
  async function worker() {
    while (i < points.length) {
      const idx = i++;
      const p = points[idx];
      try {
        const rank = await rankAtPoint(keyword, p.lat, p.lng, targetPlaceId);
        cells[idx] = { lat: p.lat, lng: p.lng, rank };
      } catch {
        cells[idx] = { lat: p.lat, lng: p.lng, rank: null };
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const ranked = cells.filter((c) => c.rank !== null) as { rank: number }[];
  const averageRank = ranked.length ? ranked.reduce((s, c) => s + c.rank, 0) / ranked.length : null;
  const visibilityPct = (ranked.length / cells.length) * 100;
  const top3Pct = (cells.filter((c) => c.rank !== null && c.rank <= 3).length / cells.length) * 100;

  return {
    keyword,
    grid: cells,
    averageRank: averageRank !== null ? Number(averageRank.toFixed(1)) : null,
    visibilityPct: Number(visibilityPct.toFixed(1)),
    top3Pct: Number(top3Pct.toFixed(1)),
  };
}
