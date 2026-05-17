// ============================================================
// GET /api/audit/[id]
// Returns status + report (when complete).
// ============================================================

import { NextResponse } from "next/server";
import { getAudit } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await getAudit(id);
  if (!row) return NextResponse.json({ error: "not found" }, { status: 404 });

  return NextResponse.json({
    id: row.id,
    status: row.status,
    businessName: row.business_name,
    error: row.error,
    report: row.report,
    // We intentionally don't expose `payload` publicly — that's the raw data,
    // and contains review text etc. Surface only what the report needs.
  });
}
