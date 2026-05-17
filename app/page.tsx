"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [cityHint, setCityHint] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessName, email, cityHint: cityHint || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      router.push(`/audit/${data.id}`);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Background gradient — burnt-orange wash from corner */}
      <div
        className="pointer-events-none absolute -top-40 -right-40 h-[700px] w-[700px] rounded-full opacity-30 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--amber) 0%, transparent 70%)" }}
      />

      {/* Top nav */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="mono text-xs uppercase tracking-[0.2em] text-paper-dim">
          Pro Digital Strategy <span className="text-amber">/</span> Local Audit
        </div>
        <a
          href="https://prodigitalstrategy.com"
          className="mono text-xs uppercase tracking-[0.2em] text-paper-dim hover:text-amber"
        >
          prodigitalstrategy.com →
        </a>
      </header>

      <div className="relative z-10 mx-auto max-w-6xl px-6 pt-16 pb-32">
        {/* Editorial slug */}
        <div className="mono mb-6 flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-amber">
          <span className="inline-block h-px w-12 bg-amber" />
          File №001 — Local Audit
        </div>

        {/* Headline */}
        <h1 className="display text-[clamp(3rem,8vw,7rem)] leading-[0.95] tracking-tight">
          We&rsquo;ll tell you{" "}
          <em className="italic" style={{ fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>
            exactly
          </em>
          <br />
          why you&rsquo;re losing
          <br />
          <span className="text-amber amber-glow">the map pack.</span>
        </h1>

        <p className="display mt-10 max-w-2xl text-2xl leading-snug text-paper-dim">
          No fluff. No vanity scores. We pull every signal Google measures — your listing, reviews, website, and a
          geo-grid of where you rank vs. the businesses next door — then we hand you a report a senior strategist
          would write.
        </p>

        {/* Form card */}
        <form
          onSubmit={submit}
          className="mt-14 grid max-w-3xl gap-4 border border-rule bg-bone/40 p-8 backdrop-blur"
        >
          <div className="mono mb-2 text-[10px] uppercase tracking-[0.3em] text-paper-dim">
            <span className="text-amber">▸</span> Run the audit
          </div>

          <label className="grid gap-2">
            <span className="mono text-xs uppercase tracking-wider text-paper-dim">Business name</span>
            <input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Istanbul Mediterranean"
              className="display border-b border-rule bg-transparent pb-2 text-2xl outline-none focus:border-amber"
            />
          </label>

          <label className="grid gap-2">
            <span className="mono text-xs uppercase tracking-wider text-paper-dim">
              City (optional, helps disambiguate)
            </span>
            <input
              value={cityHint}
              onChange={(e) => setCityHint(e.target.value)}
              placeholder="Las Vegas"
              className="display border-b border-rule bg-transparent pb-2 text-xl outline-none focus:border-amber"
            />
          </label>

          <label className="grid gap-2">
            <span className="mono text-xs uppercase tracking-wider text-paper-dim">
              Your email (we send you the report)
            </span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourdomain.com"
              className="display border-b border-rule bg-transparent pb-2 text-xl outline-none focus:border-amber"
            />
          </label>

          {error && <p className="mono text-sm text-rust">⚠ {error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-4 inline-flex items-center justify-between border border-amber bg-amber px-6 py-4 text-ink transition-all hover:bg-amber-deep disabled:opacity-50"
          >
            <span className="mono text-sm font-bold uppercase tracking-[0.2em]">
              {loading ? "Running audit…" : "Run my audit"}
            </span>
            <span className="mono text-sm">{loading ? "" : "↗"}</span>
          </button>

          <p className="mono mt-2 text-[10px] uppercase tracking-wider text-paper-dim">
            ~60 seconds. We&rsquo;ll pull from Google Places, PageSpeed, your website, and a 49-point local rank grid.
          </p>
        </form>

        {/* What we measure — editorial sidebar style */}
        <section className="mt-32 grid grid-cols-1 gap-12 border-t border-rule pt-12 md:grid-cols-4">
          <div className="mono text-xs uppercase tracking-[0.2em] text-amber">What we measure</div>
          <Measurement n="01" title="Map-pack rank">
            A 49-point grid scans your category around your address. We chart where you appear, where you don&rsquo;t,
            and who&rsquo;s in the top 3 instead.
          </Measurement>
          <Measurement n="02" title="Reputation signal">
            Review velocity, response rate, sentiment, recurring themes. Then we compare to your top 3 competitors
            by name.
          </Measurement>
          <Measurement n="03" title="Website health">
            Core Web Vitals, schema markup, NAP consistency, on-page basics. Mobile first — that&rsquo;s where 70% of
            local search lives.
          </Measurement>
        </section>

        {/* The verdict promise */}
        <section className="mt-32 border-t border-rule pt-12">
          <div className="mono mb-6 text-xs uppercase tracking-[0.2em] text-paper-dim">The output</div>
          <h2 className="display max-w-3xl text-5xl leading-tight">
            A report that reads like{" "}
            <em className="italic text-amber" style={{ fontVariationSettings: '"SOFT" 100, "WONK" 1' }}>
              a senior consultant
            </em>{" "}
            spent an hour on your business.
          </h2>
          <ul className="mono mt-10 grid max-w-2xl gap-3 text-sm text-paper-dim">
            <li><span className="text-amber">▸</span> The verdict — 4 sentences, no hedging.</li>
            <li><span className="text-amber">▸</span> What&rsquo;s bleeding money — quantified.</li>
            <li><span className="text-amber">▸</span> Competitive gap — named names.</li>
            <li><span className="text-amber">▸</span> 30 / 60 / 90 plan — three actions per bucket, ordered.</li>
            <li><span className="text-amber">▸</span> How Pro Digital Strategy fixes it — each item mapped to a service.</li>
          </ul>
        </section>
      </div>

      <footer className="relative z-10 mx-auto max-w-6xl border-t border-rule px-6 py-8">
        <div className="mono flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.2em] text-paper-dim">
          <span>© Pro Digital Strategy · Cary, NC</span>
          <span className="blink">prodigitalstrategy.com</span>
        </div>
      </footer>
    </main>
  );
}

function Measurement({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mono mb-3 text-xs text-amber">{n}</div>
      <h3 className="display mb-2 text-2xl">{title}</h3>
      <p className="text-sm leading-relaxed text-paper-dim">{children}</p>
    </div>
  );
}
