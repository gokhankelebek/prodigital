// ============================================================
// POST /api/audit
// Creates an audit row, kicks off the orchestrator in the background,
// returns the audit id immediately. The page then polls GET /api/audit/[id].
//
// For production, consider Inngest / QStash / a real job queue.
// On Vercel, fire-and-forget works only with waitUntil() + a long-running runtime.
// We use the Node runtime + waitUntil for now.
// ============================================================

import { NextResponse } from "next/server";
import { runAudit } from "@/lib/orchestrator";
import {
  createAuditRow,
  saveAuditResult,
  updateAuditStatus,
} from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes; adjust per Vercel plan

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.businessName !== "string" || typeof body.email !== "string") {
    return NextResponse.json({ error: "businessName and email required" }, { status: 400 });
  }

  // Cheap email sanity check
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) {
    return NextResponse.json({ error: "invalid email" }, { status: 400 });
  }

  const id = await createAuditRow({
    email: body.email,
    businessName: body.businessName,
    cityHint: body.cityHint,
  });

  // Fire and forget. Vercel's `waitUntil` would be cleaner; for now we just
  // start the promise and don't await it.
  void (async () => {
    try {
      await updateAuditStatus(id, "running");
      const { payload, report } = await runAudit({
        businessName: body.businessName,
        email: body.email,
        cityHint: body.cityHint,
      });
      await saveAuditResult(id, payload, report);
    } catch (e) {
      console.error("Audit failed", id, e);
      await updateAuditStatus(id, "failed", (e as Error).message ?? String(e));
    }
  })();

  return NextResponse.json({ id });
}
