// ============================================================
// SHARED TYPES — the data contract for the audit pipeline
// ============================================================

export type AuditStatus = "queued" | "running" | "complete" | "failed";

export interface AuditRequest {
  businessName: string;
  email: string;
  /** Optional: narrow disambiguation if the name is common */
  cityHint?: string;
}

// ---------- Google Places ----------

export interface PlacesData {
  placeId: string;
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  primaryCategory: string;
  categories: string[];
  rating: number | null;
  userRatingCount: number;
  priceLevel: number | null;
  websiteUri: string | null;
  phoneNumber: string | null;
  googleMapsUri: string;
  /** Number of photos on the listing (proxy for richness) */
  photoCount: number;
  /** Sample of recent reviews (text + rating + time) */
  reviewSample: ReviewSample[];
  /** Open hours snapshot */
  regularHours: string[] | null;
  /** Business attributes (delivery, takeout, reservations, etc.) */
  attributes: Record<string, boolean | string>;
  /** Whether the listing claims a verified status */
  isVerified: boolean | null;
  /** When we pulled this */
  fetchedAt: string;
}

export interface ReviewSample {
  rating: number;
  text: string;
  authorName: string;
  publishTimeIso: string;
  ownerResponseText: string | null;
  ownerResponseTimeIso: string | null;
}

// ---------- PageSpeed ----------

export interface PageSpeedData {
  url: string;
  mobile: PageSpeedScore;
  desktop: PageSpeedScore;
}

export interface PageSpeedScore {
  performance: number | null;
  accessibility: number | null;
  bestPractices: number | null;
  seo: number | null;
  /** Core Web Vitals */
  lcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
  /** True if the page passes Google's CWV thresholds */
  passesCwv: boolean | null;
}

// ---------- Website scrape ----------

export interface ScrapeData {
  url: string;
  finalUrl: string;
  httpStatus: number;
  isHttps: boolean;
  title: string | null;
  metaDescription: string | null;
  h1s: string[];
  /** All JSON-LD blocks detected */
  jsonLd: unknown[];
  /** Did we find a LocalBusiness / Restaurant / etc. schema? */
  hasLocalBusinessSchema: boolean;
  /** Phone numbers and addresses found on the page (for NAP consistency check) */
  detectedPhones: string[];
  detectedAddresses: string[];
  /** Mobile viewport meta present */
  hasViewport: boolean;
  /** Word count on landing page (thin content signal) */
  bodyWordCount: number;
  /** Internal links to GBP / map */
  linksToGoogleMaps: boolean;
  /** Robots / sitemap signals */
  hasSitemap: boolean | null;
  hasRobotsTxt: boolean | null;
  /** Image alt coverage */
  imageCount: number;
  imagesWithAltCount: number;
}

// ---------- Local rank grid (DataForSEO) ----------

export interface RankGridResult {
  keyword: string;
  /** 9x9 grid (or whatever we ran) */
  grid: GridCell[];
  /** Computed metrics */
  averageRank: number | null;
  visibilityPct: number; // % of grid cells where we appear in top 20
  top3Pct: number;       // % of cells in top 3
}

export interface GridCell {
  lat: number;
  lng: number;
  rank: number | null; // null = not in top 100
}

// ---------- Competitors ----------

export interface Competitor {
  placeId: string;
  name: string;
  rating: number | null;
  userRatingCount: number;
  primaryCategory: string;
  distanceMeters: number;
  websiteUri: string | null;
}

// ---------- The combined raw payload we hand to Claude ----------

export interface AuditPayload {
  request: AuditRequest;
  places: PlacesData;
  competitors: Competitor[];
  pageSpeed: PageSpeedData | null;
  scrape: ScrapeData | null;
  rankGrids: RankGridResult[]; // one per keyword we tracked
  errors: { source: string; message: string }[];
}

// ---------- The final report Claude produces ----------

export interface AuditReport {
  verdict: string; // 3-5 sentences, brutally honest
  score: {
    overall: number; // 0-100
    presence: number;
    reputation: number;
    visibility: number;
    website: number;
  };
  strengths: ReportItem[];
  bleeding: ReportItem[]; // "what's costing them money"
  competitiveGap: {
    topCompetitors: { name: string; whyTheyWin: string }[];
    summary: string;
  };
  plan: {
    days30: PlanItem[];
    days60: PlanItem[];
    days90: PlanItem[];
  };
  proDigitalPitch: {
    headline: string;
    services: { name: string; mappedTo: string }[]; // service → which gap it solves
  };
}

export interface ReportItem {
  title: string;
  detail: string;
  /** Quantified where possible: "Photos: 14 vs competitor avg 87" */
  metric?: string;
}

export interface PlanItem {
  action: string;
  why: string;
  effort: "low" | "medium" | "high";
}

// ---------- DB row shape ----------

export interface AuditRow {
  id: string;
  email: string;
  business_name: string;
  city_hint: string | null;
  status: AuditStatus;
  payload: AuditPayload | null;
  report: AuditReport | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
}
