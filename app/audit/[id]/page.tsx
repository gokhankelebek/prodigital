"use client";

import { useEffect, useState } from "react";
import type { AuditReport } from "@/lib/types";

type Status = "queued" | "running" | "complete" | "failed";

interface AuditStatusResponse {
  id: string;
  status: Status;
  businessName: string;
  report: AuditReport | null;
  error: string | null;
}

export default function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState<string | null>(null);
  const [data, setData] = useState<AuditStatusResponse | null>(null);

  useEffect(() => {
    params.then((p) => setId(p.id));
  }, [params]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function poll() {
      while (!cancelled) {
        try {
          const res = await fetch(`/api/audit/${id}`);
          const json = (await res.json()) as AuditStatusResponse;
          if (cancelled) return;
          setData(json);
          if (json.status === "complete" || json.status === "failed") break;
        } catch {
          /* keep trying */
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    poll();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!data) return <Loading message="Connecting…" />;
  if (data.status === "queued" || data.status === "running")
    return <Loading message={data.status === "queued" ? "Queued…" : `Auditing ${data.businessName}…`} />;
  if (data.status === "failed")
    return <ErrorView message={data.error ?? "The audit failed. Try again."} />;
  if (!data.report) return <ErrorView message="No report available." />;

  return <Report report={data.report} businessName={data.businessName} />;
}

// ============================================================
// Loading
// ============================================================

function Loading({ message }: { message: string }) {
  const steps = [
    "Resolving Google Business Profile",
    "Pulling reviews + attributes",
    "Scraping website + schema",
    "Running Core Web Vitals",
    "Mapping nearby competitors",
    "Running 49-point rank grid",
    "Synthesizing the report",
  ];
  return (
    <main className="min-h-screen px-6 py-16">
      <div className="mx-auto max-w-2xl">
        <div className="mono mb-12 text-xs uppercase tracking-[0.3em] text-amber">
          <span className="inline-block h-px w-12 bg-amber align-middle" /> {message}
        </div>
        <ul className="mono space-y-3 text-sm">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-paper-dim">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{
                  background: "var(--amber)",
                  animation: `pulse 1.4s ease-in-out ${i * 0.15}s infinite`,
                }}
              />
              {s}
            </li>
          ))}
        </ul>
        <style>{`@keyframes pulse { 0%,100%{opacity:.25} 50%{opacity:1} }`}</style>
      </div>
    </main>
  );
}

function ErrorView({ message }: { message: string }) {
  return (
    <main className="min-h-screen px-6 py-16">
      <div className="mx-auto max-w-2xl">
        <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-rust">⚠ Audit failed</div>
        <p className="display text-3xl">{message}</p>
        <a href="/" className="mono mt-12 inline-block border border-amber px-6 py-3 text-amber hover:bg-amber hover:text-ink">
          ← Try another business
        </a>
      </div>
    </main>
  );
}

// ============================================================
// Report
// ============================================================

function Report({ report, businessName }: { report: AuditReport; businessName: string }) {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="relative z-10 mx-auto max-w-5xl px-6 py-12">
        {/* Masthead */}
        <header className="border-b border-rule pb-6">
          <div className="mono flex items-center justify-between text-[10px] uppercase tracking-[0.3em] text-paper-dim">
            <span>Pro Digital Strategy / Local Audit Report</span>
            <span>{new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</span>
          </div>
          <h1 className="display mt-4 text-6xl leading-none tracking-tight">{businessName}</h1>
        </header>

        {/* Verdict */}
        <section className="border-b border-rule py-12">
          <div className="mono mb-4 text-xs uppercase tracking-[0.3em] text-amber">The verdict</div>
          <p className="display text-3xl leading-snug">{report.verdict}</p>
        </section>

        {/* Scores */}
        <section className="border-b border-rule py-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-amber">Scorecard</div>
          <div className="grid gap-8 md:grid-cols-5">
            <ScoreBlock label="Overall" value={report.score.overall} big />
            <ScoreBlock label="Presence" value={report.score.presence} />
            <ScoreBlock label="Reputation" value={report.score.reputation} />
            <ScoreBlock label="Visibility" value={report.score.visibility} />
            <ScoreBlock label="Website" value={report.score.website} />
          </div>
        </section>

        {/* Bleeding */}
        <section className="border-b border-rule py-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-rust">▼ What&rsquo;s bleeding money</div>
          <ol className="space-y-8">
            {report.bleeding.map((b, i) => (
              <li key={i} className="grid gap-2 md:grid-cols-[3rem_1fr]">
                <span className="mono text-sm text-rust">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="display text-2xl">{b.title}</h3>
                  {b.metric && (
                    <p className="mono mt-1 text-xs uppercase tracking-wider text-amber">{b.metric}</p>
                  )}
                  <p className="mt-2 text-paper-dim">{b.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Strengths */}
        <section className="border-b border-rule py-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-paper-dim">▲ What&rsquo;s working</div>
          <ul className="grid gap-6 md:grid-cols-3">
            {report.strengths.map((s, i) => (
              <li key={i} className="border-l-2 border-amber pl-4">
                <h3 className="display text-xl">{s.title}</h3>
                {s.metric && <p className="mono mt-1 text-xs text-amber">{s.metric}</p>}
                <p className="mt-2 text-sm text-paper-dim">{s.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Competitive gap */}
        <section className="border-b border-rule py-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-amber">The competition</div>
          <p className="display mb-8 text-2xl leading-snug">{report.competitiveGap.summary}</p>
          <div className="grid gap-4 md:grid-cols-3">
            {report.competitiveGap.topCompetitors.map((c, i) => (
              <div key={i} className="border border-rule p-5">
                <div className="mono text-xs text-amber">Rank №{i + 1}</div>
                <div className="display mt-1 text-xl">{c.name}</div>
                <p className="mt-2 text-sm text-paper-dim">{c.whyTheyWin}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Plan */}
        <section className="border-b border-rule py-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-amber">The 30 / 60 / 90 plan</div>
          <div className="grid gap-10 md:grid-cols-3">
            <PlanBucket title="Days 1–30" items={report.plan.days30} />
            <PlanBucket title="Days 31–60" items={report.plan.days60} />
            <PlanBucket title="Days 61–90" items={report.plan.days90} />
          </div>
        </section>

        {/* Pitch */}
        <section className="py-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.3em] text-amber">How we fix this</div>
          <h2 className="display text-4xl leading-snug">{report.proDigitalPitch.headline}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {report.proDigitalPitch.services.map((s, i) => (
              <div key={i} className="flex items-start gap-4 border-t border-rule pt-4">
                <span className="mono text-xs text-amber">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <div className="display text-lg">{s.name}</div>
                  <div className="mono mt-1 text-xs text-paper-dim">→ {s.mappedTo}</div>
                </div>
              </div>
            ))}
          </div>
          <a
            href="mailto:hello@prodigitalstrategy.com?subject=Local audit follow-up"
            className="mt-12 inline-flex items-center gap-4 border border-amber bg-amber px-8 py-5 text-ink hover:bg-amber-deep"
          >
            <span className="mono text-sm font-bold uppercase tracking-[0.2em]">Book a call with Pro Digital</span>
            <span>↗</span>
          </a>
        </section>
      </div>
    </main>
  );
}

function ScoreBlock({ label, value, big = false }: { label: string; value: number; big?: boolean }) {
  const color = value >= 75 ? "var(--amber)" : value >= 50 ? "var(--paper-dim)" : "var(--rust)";
  return (
    <div>
      <div className="mono mb-2 text-[10px] uppercase tracking-[0.2em] text-paper-dim">{label}</div>
      <div className={`display ${big ? "text-7xl" : "text-4xl"} leading-none`} style={{ color }}>
        {value}
      </div>
      <div className="mt-3 h-1 w-full bg-bone">
        <div
          className="score-bar h-full"
          style={{ background: color, "--target": `${value}%` } as React.CSSProperties}
        />
      </div>
    </div>
  );
}

function PlanBucket({ title, items }: { title: string; items: { action: string; why: string; effort: string }[] }) {
  return (
    <div>
      <h3 className="display mb-4 text-2xl text-amber">{title}</h3>
      <ol className="space-y-5">
        {items.map((it, i) => (
          <li key={i}>
            <div className="display text-lg leading-tight">{it.action}</div>
            <div className="mt-1 text-sm text-paper-dim">{it.why}</div>
            <div className="mono mt-1 text-[10px] uppercase tracking-wider text-amber">effort: {it.effort}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
