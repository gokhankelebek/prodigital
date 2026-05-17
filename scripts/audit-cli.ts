// ============================================================
// CLI audit runner — for testing without the web layer.
// Usage:  npx tsx scripts/audit-cli.ts "Istanbul Mediterranean" "Las Vegas"
// ============================================================

import { runAudit } from "../lib/orchestrator";

async function main() {
  const [, , businessName, cityHint] = process.argv;
  if (!businessName) {
    console.error('Usage: tsx scripts/audit-cli.ts "<Business Name>" "<City optional>"');
    process.exit(1);
  }

  console.log(`\n→ Running audit for "${businessName}"${cityHint ? ` (${cityHint})` : ""}\n`);
  const start = Date.now();
  const { payload, report } = await runAudit({
    businessName,
    email: "cli@local",
    cityHint,
  });
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  console.log("===== PAYLOAD SUMMARY =====");
  console.log("Place:", payload.places.name);
  console.log("Rating:", payload.places.rating, `(${payload.places.userRatingCount} reviews)`);
  console.log("Category:", payload.places.primaryCategory);
  console.log("Website:", payload.places.websiteUri ?? "(none)");
  console.log("Photos:", payload.places.photoCount);
  console.log("Competitors:", payload.competitors.length);
  if (payload.pageSpeed) {
    console.log("Mobile perf:", payload.pageSpeed.mobile.performance, "LCP:", payload.pageSpeed.mobile.lcpMs, "ms");
  }
  if (payload.scrape) {
    console.log("Schema:", payload.scrape.hasLocalBusinessSchema, "HTTPS:", payload.scrape.isHttps);
  }
  console.log("Rank grids:", payload.rankGrids.map((g) => `${g.keyword}: top3 ${g.top3Pct}%`).join(" | "));
  console.log("Errors:", payload.errors);

  console.log("\n===== REPORT =====");
  console.log("VERDICT:", report.verdict);
  console.log("\nSCORE:", report.score);
  console.log("\nBLEEDING:");
  for (const b of report.bleeding) console.log(` - ${b.title} (${b.metric ?? "?"}): ${b.detail}`);
  console.log("\nSTRENGTHS:");
  for (const s of report.strengths) console.log(` - ${s.title}: ${s.detail}`);
  console.log("\nPLAN — 30:");
  for (const p of report.plan.days30) console.log(` - [${p.effort}] ${p.action} — ${p.why}`);
  console.log("\nPLAN — 60:");
  for (const p of report.plan.days60) console.log(` - [${p.effort}] ${p.action} — ${p.why}`);
  console.log("\nPLAN — 90:");
  for (const p of report.plan.days90) console.log(` - [${p.effort}] ${p.action} — ${p.why}`);

  console.log(`\n✓ Done in ${elapsed}s`);
}

main().catch((e) => {
  console.error("CLI failed:", e);
  process.exit(1);
});
