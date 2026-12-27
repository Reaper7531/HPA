"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RadarChart } from "@/components/radar-chart";
import type { PillarKey } from "@/lib/pillars";

type Chart = { label: string; scores: Record<PillarKey, number>; targets: Partial<Record<PillarKey, string>> };
export function PartnerPage() {
  const [charts, setCharts] = useState<Chart[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { void fetch("/api/partner/charts", { cache: "no-store" }).then((response) => response.ok ? response.json() as Promise<{ charts: Chart[] }> : { charts: [] }).then((result) => { setCharts(result.charts); setReady(true); }).catch(() => setReady(true)); }, []);
  return <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><Link className="text-action" href="/">← Back to today</Link></header><section className="subpage-content partner-content"><div className="eyebrow"><span className="eyebrow-line"/>SHARED WITH YOU</div><h1>A little perspective.</h1><p className="welcome-copy">A partner’s chart, with the private details left private.</p>{charts.map((chart) => <section className="partner-chart" key={chart.label}><div className="section-heading"><div><div className="eyebrow">{chart.label.toUpperCase()}</div><h2>Potential shape</h2></div></div><RadarChart scores={chart.scores} targets={Object.fromEntries(Object.entries(chart.targets).map(([key, grade]) => [key, ({ E: 10, D: 30, C: 50, B: 70, A: 90 } as Record<string, number>)[grade ?? "C"]])) as Record<PillarKey, number>}/></section>)}{ready && !charts.length && <div className="manager-empty">No accepted chart has been shared with this account yet.</div>}</section></main>;
}
