# Pro Digital Strategy — Local Audit

> This file is read automatically by Claude Code at the start of every session.
> Keep it short, opinionated, and current. Update it when conventions change.

## What this is

A no-nonsense local-SEO audit tool that pulls real signals from Google Places, PageSpeed Insights, a 49-point local rank grid (DataForSEO), and the business's own website, then synthesizes them into a senior-consultant-quality report via Claude. Lead-gen engine for Pro Digital Strategy.

The tool was scaffolded in a single planning session. The synthesis prompt is the product — when reports feel generic, iterate `lib/synthesize.ts`, not the data layer.

## Commands

- `npm run dev` — Next.js dev server on http://localhost:3000
- `npm run build` — production build
- `npm run audit:cli "Business Name" "City"` — run the full audit pipeline from the terminal, prints payload + report to stdout. **This is the fastest loop for iterating the synthesis prompt.** Use it constantly.

## Stack

- Next.js 15 App Router, React 19, TypeScript strict
- Tailwind CSS v4 (CSS variables in `app/globals.css`; theme tokens in `--ink`, `--paper`, `--amber`, etc.)
- Supabase (auth + persistence; schema in `supabase/migrations/0001_init.sql`)
- Anthropic SDK (`claude-sonnet-4-6` for synthesis — DO NOT swap to Opus without checking per-audit cost)
- Cheerio for site scraping (Playwright deferred unless we hit JS-rendered sites)

## Architecture

```
User submits form
  → POST /api/audit creates DB row + fires orchestrator (fire-and-forget)
  → Orchestrator runs in parallel:
      • Google Places: search → details → nearby competitors
      • PageSpeed Insights (mobile + desktop in parallel)
      • Website scrape (cheerio, NAP + schema + on-page)
      • DataForSEO rank grid (7×7 × 2–3 keywords)
  → Claude synthesizes structured JSON report
  → Saved to audits.report column
Front end polls GET /api/audit/[id] every 3s, renders when status=complete
```

Per-audit cost target: **under $1**. Rank grid is the biggest line item (~$0.30–$0.50). Synthesis on Sonnet is ~$0.05–$0.10.

## Conventions

- Server components by default; `"use client"` only when interactivity is required (the landing form and the report polling page).
- TypeScript strict, no `any`. Shared types live in `lib/types.ts` — start there to understand the data contract.
- New data sources go in `lib/sources/<name>.ts` and return a typed object. The orchestrator wires them in with `Promise.allSettled` so one failure doesn't kill the audit.
- Errors during data collection get pushed onto `payload.errors` and surfaced to Claude so the report can note coverage gaps — never silently dropped.
- No emojis in user-facing copy. No "great job" filler. Voice is direct and slightly confrontational; this is the brand.

## The synthesis prompt

`lib/synthesize.ts` contains the entire prompt. Voice rules and JSON schema are inline. Changes to this file change the product. When iterating:
1. Pick 3–5 real businesses (start with Istanbul Mediterranean, then add competitors and a couple cold ones).
2. Run `npm run audit:cli` against each.
3. Read the verdicts side by side. The bar is "would a senior consultant write this?"

## Roadmap (in priority order)

1. **Resend email automation** — capture is wired, sending isn't. When the report completes, fire a templated email with the shareable URL + a 3-touch follow-up sequence.
2. **Rank grid heatmap visualization** — the data is in `payload.rankGrids[].grid` (lat/lng/rank per cell). Render with Leaflet or Mapbox on the report page. This is the most visceral slide in the deck.
3. **Review owner-response rate** — Google Places API doesn't expose this. Either OAuth into Business Profile API (only works for businesses we control) or scrape the public listing.
4. **Citation audit** — Yelp Fusion (free), Apple Business Connect, Bing Places. Adds presence + NAP consistency across them.
5. **Review theme extraction** — second Claude pass over review text to extract recurring complaints / praise. Feeds the report's "voice of customer" section (not yet in the schema; add it).
6. **PDF download** — react-pdf wrapper over the existing report component. Owners forward PDFs to spouses/partners; that's how leads multiply.
7. **Per-IP / per-email rate limiting** — Supabase row count + middleware. Stops accidental cost blowouts.
8. **Branded niche landing pages** — `/restaurants`, `/dentists`, `/law-firms`. Same audit, different copy.

## Things NOT to do

- Don't switch the synthesis model to Opus without measuring cost impact first. Sonnet output on this prompt is good.
- Don't add Playwright unless we hit a site whose content doesn't render server-side. Cheerio is faster and cheaper.
- Don't expose `payload` (raw data with review text) through the public API. Only `report` is safe to share.
- Don't grow the rank grid past 9×9 without checking DataForSEO billing. 7×7 = 49 cells × 3 keywords = 147 SERPs/audit is already aggressive.

## Env vars

See `.env.example`. All keys go in `.env.local` (gitignored). The `ANTHROPIC_API_KEY` here is for the audit synthesis — it's separate from your Claude Code authentication.
