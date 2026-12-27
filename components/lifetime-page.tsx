"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { level } from "@/lib/scoring";

const ranges = [{ value: 7, label: "7 days" }, { value: 14, label: "14 days" }, { value: 30, label: "1 month" }, { value: 90, label: "Quarter" }, { value: 180, label: "6 months" }, { value: 365, label: "1 year" }];
type Completion = { pillar: PillarKey; impact: number; completed_on: string };

export function LifetimePage({ points, history, initialRange = "30d", local = false, asOf = "2026-12-27T12:00:00.000Z" }: { points: Record<PillarKey, number>; history: Completion[]; initialRange?: string; local?: boolean; asOf?: string }) {
  const [days, setDays] = useState(Number.parseInt(initialRange, 10) || 30);
  const total = Object.values(points).reduce((sum, item) => sum + item, 0);
  const series = useMemo(() => {
    const start = new Date(asOf); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - days + 1);
    const rows = Array.from({ length: days }, (_, offset) => {
      const date = new Date(start); date.setDate(start.getDate() + offset);
      const key = new Intl.DateTimeFormat("en-CA").format(date);
      return { date: key, label: days > 90 ? `${date.getMonth() + 1}/${date.getDate()}` : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date), ...Object.fromEntries(PILLARS.map((pillar) => [pillar.key, 0])) } as Record<string, string | number>;
    });
    const byDate = new Map(rows.map((row) => [row.date as string, row]));
    history.forEach((entry) => { const row = byDate.get(entry.completed_on); if (row) row[entry.pillar] = Number(row[entry.pillar]) + entry.impact; });
    return rows;
  }, [asOf, days, history]);
  return <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><nav className="page-links"><Link className="text-action" href="/review">Weekly review ↗</Link><Link className="text-action" href="/settings">Settings ↗</Link><Link className="text-action" href="/">Today ↗</Link></nav></header><section className="subpage-content lifetime-content"><div className="eyebrow"><span className="eyebrow-line"/>THE LONG VIEW</div><div className="subpage-title-row"><div><h1>Lifetime potential.</h1><p className="welcome-copy">Every completed step, gathered across your practice.</p></div></div><div className="lifetime-total"><div><span>LIFETIME IMPACT POINTS</span><strong>{total.toLocaleString()}</strong></div><p>These points keep growing over time. Your daily pillar scores use a separate rolling 30 day window.</p></div><div className="lifetime-levels">{PILLARS.map((pillar) => <article key={pillar.key}><span className="lifetime-marker" style={{ background: pillar.color }}/><div><small>{pillar.name}</small><strong>{points[pillar.key].toLocaleString()} <em>points</em></strong></div><span className="level-badge">LEVEL {level(points[pillar.key])}</span></article>)}</div><section className="lifetime-graph"><div className="section-heading"><div><div className="eyebrow">PRACTICE OVER TIME</div><h2>Impact points by pillar</h2></div><label className="range-picker">SHOW<select aria-label="History time range" value={days} onChange={(event) => setDays(Number(event.target.value))}>{ranges.map((range) => <option key={range.value} value={range.value}>{range.label}</option>)}</select></label></div><p className="graph-note">Daily points earned from completed tasks. Change the saved default in Settings.</p><div className="lifetime-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}><CartesianGrid stroke="#34312b" strokeDasharray="2 5" vertical={false}/><XAxis dataKey="label" tick={{ fill: "#9a9284", fontSize: 9 }} axisLine={{ stroke: "#34312b" }} tickLine={false} minTickGap={26}/><YAxis allowDecimals={false} tick={{ fill: "#9a9284", fontSize: 9 }} axisLine={false} tickLine={false} width={40}/><Tooltip contentStyle={{ background: "#1b1a17", border: "1px solid #34312b", color: "#ede6d8", fontSize: 10 }} labelStyle={{ color: "#9a9284" }}/>{PILLARS.map((pillar) => <Line key={pillar.key} type="monotone" dataKey={pillar.key} name={pillar.name} stroke={pillar.color} strokeWidth={2} dot={false} activeDot={{ r: 3 }}/>)}</LineChart></ResponsiveContainer></div><div className="lifetime-legend">{PILLARS.map((pillar) => <span key={pillar.key}><i style={{ background: pillar.color }}/>{pillar.name}</span>)}</div>{local && <p className="graph-note">Sign in to keep lifetime points and history between devices.</p>}</section></section></main>;
}
