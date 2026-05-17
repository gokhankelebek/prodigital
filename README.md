# Pro Digital Strategy — Local Audit

A no-nonsense local-SEO audit tool that pulls real signals from Google Places, PageSpeed Insights, a 49-point local rank grid (DataForSEO), and the business's own website, then synthesizes them into a senior-consultant-quality report via Claude.

Built as a lead-generation engine for **Pro Digital Strategy**.

## What it does

1. User enters a business name + email on the landing page.
2. Backend resolves the Google Business Profile, pulls full place details, finds nearby competitors, runs PageSpeed Insights on the website, scrapes the site for on-page SEO + schema, and runs a 7×7 local rank grid for 2–3 derived keywords.
3. The raw payload is handed to Claude, which produces a structured report: verdict, scorecard, "what's bleeding money," competitive gap analysis, 30/60/90 plan, and a soft pitch mapped to Pro Digital's services.
4. Report is rendered at `/audit/[id]` — shareable URL.

Per-audit cost ceiling: **~$1** (Google Places + PageSpeed are free / cents; the rank grid is the main cost at ~$0.30–$0.50 for 3 keywords × 49 grid points; Claude synthesis is ~$0.10).

## Stack

- Next.js 15 (App Router) + React 19 — UI + API routes
- TypeScript, Tailwind CSS v4
- Supabase — auth + audit persistence
- Anthropic Claude API — report synthesis (`claude-opus-4-7`)
- Google Places API (New) — business + competitor data
- Google PageSpeed Insights API — Core Web Vitals
- DataForSEO Google Maps Live — local rank grid
- Cheerio — lightweight site scrape

## Setup

```bash
# 1. Install deps
npm install

# 2. Env vars
cp .env.example .env.local
# fill in all the keys

# 3. Supabase schema
# Paste supabase/migrations/0001_init.sql into the Supabase SQL editor,
# or run `supabase db push` if you have the CLI configured.

# 4. Dev
npm run dev
```

## Test via CLI (no web UI needed)

```bash
npx tsx scripts/audit-cli.ts "Istanbul Mediterranean" "Las Vegas"
```

Prints the full payload summary + the synthesized report to stdout. Use this for prompt iteration.

## File map

```
app/
  page.tsx                      # Landing page + form
  audit/[id]/page.tsx           # Report view (polls API)
  api/audit/route.ts            # POST creates audit, kicks off pipeline
  api/audit/[id]/route.ts       # GET status + report
  layout.tsx, globals.css       # Theme

lib/
  types.ts                      # All shared TypeScript types — start here
  orchestrator.ts               # Main pipeline (runs everything in parallel where possible)
  synthesize.ts                 # ⭐ Claude prompt. The product lives here.
  supabase.ts                   # DB helpers
  sources/
    places.ts                   # Google Places (New): search, details, nearby
    pagespeed.ts                # PageSpeed Insights
    scrape.ts                   # Website on-page scrape
    dataforseo-rank.ts          # 49-point local rank grid

supabase/
  migrations/0001_init.sql      # audits table

scripts/
  audit-cli.ts                  # CLI runner for testing
```

## What ships in V1 vs later

**V1 (this scaffold)**
- Google Places + PageSpeed + website scrape + rank grid + Claude synthesis
- Email-gated lead capture
- Shareable report page

**V2 — next iterations**
- Citation audit (Yelp, Apple, Bing presence + NAP consistency across them)
- Review theme extraction (Claude analyzes review text for recurring complaints / praise)
- Backlinks via DataForSEO Backlinks API
- PDF download (react-pdf or Puppeteer)
- Branded niche landing pages (`/restaurants`, `/dentists`, `/law-firms`)
- Email automation (Resend) — send the report link + follow-up sequence
- Rate limiting per IP / email
- Map heatmap visualization of the rank grid

## Notes

- **Cost guardrails**: the rank grid is the biggest expense. If a placeId can't be resolved, we skip the grid (no point ranking a phantom listing). Consider adding a per-day per-email cap.
- **Job runtime**: a full audit takes ~30–90 seconds. We fire-and-forget after creating the row. On Vercel, set `maxDuration` appropriately or move to Inngest / QStash.
- **The prompt is the product**. When reports feel generic, iterate `lib/synthesize.ts`. Run the CLI to A/B prompt changes against real businesses.
- **Compliance**: scraping competitor sites is fine; storing scraped content is fine for internal analysis but not for republishing.
