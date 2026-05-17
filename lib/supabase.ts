// ============================================================
// SUPABASE CLIENT
// We use the service-role key on the server only.
// ============================================================

import { createClient } from "@supabase/supabase-js";
import type { AuditPayload, AuditReport, AuditRow, AuditStatus } from "./types";

function getEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} not set`);
  return v;
}

export function getServiceClient() {
  return createClient(
    getEnv("NEXT_PUBLIC_SUPABASE_URL"),
    getEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false } }
  );
}

export async function createAuditRow(input: {
  email: string;
  businessName: string;
  cityHint?: string;
}): Promise<string> {
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("audits")
    .insert({
      email: input.email,
      business_name: input.businessName,
      city_hint: input.cityHint ?? null,
      status: "queued" satisfies AuditStatus,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateAuditStatus(id: string, status: AuditStatus, error?: string) {
  const supabase = getServiceClient();
  await supabase
    .from("audits")
    .update({
      status,
      error: error ?? null,
      ...(status === "complete" ? { completed_at: new Date().toISOString() } : {}),
    })
    .eq("id", id);
}

export async function saveAuditResult(id: string, payload: AuditPayload, report: AuditReport) {
  const supabase = getServiceClient();
  await supabase
    .from("audits")
    .update({
      status: "complete",
      payload,
      report,
      completed_at: new Date().toISOString(),
    })
    .eq("id", id);
}

export async function getAudit(id: string): Promise<AuditRow | null> {
  const supabase = getServiceClient();
  const { data, error } = await supabase.from("audits").select("*").eq("id", id).single();
  if (error) return null;
  return data as AuditRow;
}
