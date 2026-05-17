// ============================================================
// CLAUDE SYNTHESIS — the brain of the audit
//
// This is the single most important file in the codebase.
// Everything else just gathers signals; this is where judgment
// lives. The prompt is the product.
// ============================================================

import Anthropic from "@anthropic-ai/sdk";
import type { AuditPayload, AuditReport, RankGridResult } from "./types";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

/**
 * The system prompt sets the voice and the rules.
 * Edit this file when the reports feel off — it's the lever.
 */
const SYSTEM_PROMPT = `You are the lead local-SEO strategist at Pro Digital Strategy, a no-nonsense digital marketing agency. You have 15 years of experience auditing local businesses and you have seen every excuse, every gimmick, and every easy win.

Your job: read a structured audit payload and write a report that reads like a senior consultant spent an hour on this business — opinionated, specific, with named competitors and concrete numbers. No filler. No hedging. No generic best-practice listicles.

## Voice rules

- Direct, plainspoken, lightly confrontational where warranted. The reader is a busy owner who pays for advice; respect their time.
- Quantify everything possible. "14 photos vs competitor average 87" beats "add more photos." If you don't have a number for a claim, drop the claim.
- Name competitors by name. Cite their rating, review count, distance — make it real.
- Identify the ONE bottleneck holding the business back, then secondary issues. Avoid the "47 issues" template.
- Map every recommendation to a Pro Digital Strategy service line. The report is a soft pitch, but the value has to be obvious before the pitch lands.
- No emojis. No exclamation points. No "great job on…" preambles.

## What "bleeding money" means

A "bleeding" item is something measurably hurting revenue or rankings RIGHT NOW. Examples:
- Map pack position 8 for the money keyword (top 3 gets ~80% of clicks)
- 12% review response rate (Google has confirmed response signals affect ranking)
- No LocalBusiness schema on a site competing in a category where competitors have it
- Mobile LCP > 4s when 70%+ of local search is mobile

A SLOW website is not "bleeding" unless we can tie it to lost conversions or rank signal. Be precise.

## Output format

You MUST return ONLY a single JSON object, no preamble, no markdown fences. The JSON schema is provided in the user message. Conform exactly. Strings should be plain text (no markdown).`;

export async function synthesize(payload: AuditPayload): Promise<AuditReport> {
  // We prune the payload before sending — reviews are bulky, schema blocks are bulky.
  const pruned = prunePayload(payload);

  const userMessage = `# Audit payload (JSON)

${JSON.stringify(pruned, null, 2)}

# Required output schema

Return a single JSON object with this exact shape:

{
  "verdict": "3-5 sentences. Brutally honest summary. State where this business actually stands and the single biggest thing holding them back.",
  "score": {
    "overall": <int 0-100>,
    "presence": <int 0-100, how complete/optimized is their GBP>,
    "reputation": <int 0-100, reviews + response signals>,
    "visibility": <int 0-100, map pack + SERP performance>,
    "website": <int 0-100, CWV + on-page + schema>
  },
  "strengths": [
    { "title": "short label", "detail": "1-2 sentences", "metric": "optional concrete number" }
  ],
  "bleeding": [
    { "title": "short label", "detail": "1-2 sentences explaining the gap and the consequence", "metric": "concrete number, REQUIRED for bleeding items" }
  ],
  "competitiveGap": {
    "topCompetitors": [
      { "name": "competitor name from data", "whyTheyWin": "1 sentence, specific" }
    ],
    "summary": "2-3 sentences on the competitive picture"
  },
  "plan": {
    "days30": [{ "action": "imperative verb phrase", "why": "1 sentence", "effort": "low|medium|high" }],
    "days60": [{ "action": "...", "why": "...", "effort": "..." }],
    "days90": [{ "action": "...", "why": "...", "effort": "..." }]
  },
  "proDigitalPitch": {
    "headline": "1 sentence — what we'd do for them in plain language",
    "services": [
      { "name": "service name", "mappedTo": "which gap from the bleeding list this solves" }
    ]
  }
}

Rules:
- "strengths": maximum 3 items. Don't pad.
- "bleeding": 3-6 items, ordered by revenue impact (highest first). Each MUST have a "metric".
- "topCompetitors": exactly the top 3 by user_rating_count from the competitors array.
- Each "plan" bucket: 3 items max. Order by impact-per-effort.
- "proDigitalPitch.services": 3-5 items, each mapped to a real "bleeding" title.

Now produce the report.`;

  // Sonnet 4.6 is the right call here: structured JSON output, strong reasoning,
  // ~70% cheaper than Opus 4.7 per token. Swap to "claude-opus-4-7" if you find
  // reports lacking nuance after prompt iteration.
  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
  });

  // Concatenate text blocks
  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");

  // Strip any accidental fences just in case
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();

  let report: AuditReport;
  try {
    report = JSON.parse(cleaned);
  } catch (e) {
    throw new Error(`Synthesis produced invalid JSON: ${(e as Error).message}\nRaw:\n${text.slice(0, 500)}`);
  }
  return report;
}

/**
 * Trim the payload to keep tokens reasonable.
 * Reviews are kept in full text (sentiment lives in the words), but
 * we cap to 15 most-recent. JSON-LD blocks are stripped (we already
 * computed `hasLocalBusinessSchema`).
 */
function prunePayload(p: AuditPayload): AuditPayload {
  const pruned: AuditPayload = JSON.parse(JSON.stringify(p));
  if (pruned.places.reviewSample.length > 15) {
    pruned.places.reviewSample = pruned.places.reviewSample.slice(0, 15);
  }
  if (pruned.scrape) {
    pruned.scrape.jsonLd = []; // signal already captured in hasLocalBusinessSchema
  }
  // Compress rank grids — Claude doesn't need every cell, just the stats
  pruned.rankGrids = pruned.rankGrids.map((g: RankGridResult) => ({
    ...g,
    grid: [], // drop the 49-cell array; averageRank / visibilityPct / top3Pct carry the signal
  }));
  return pruned;
}
