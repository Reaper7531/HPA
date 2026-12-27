"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { RadarChart } from "@/components/radar-chart";
import { balance, scorePillar } from "@/lib/scoring";
import { createClient } from "@/lib/supabase/client";

type Completion = { pillar: PillarKey; impact: number; completed_on: string };
export function ReviewPage({ baseline, assessmentDate, now, history, taskCounts = {}, persistence, userId }: { baseline: Record<PillarKey, number>; assessmentDate: string; now: string; history: Completion[]; taskCounts?: Partial<Record<PillarKey, number>>; persistence: "local" | "supabase"; userId?: string }) {
  const [days, setDays] = useState(7);
  const [grew, setGrew] = useState("");
  const [slipped, setSlipped] = useState("");
  const [focus, setFocus] = useState<PillarKey | "">("");
  const [message, setMessage] = useState("");
  const cutoff = new Date(new Date(now).getTime() - days * 86400000).toISOString().slice(0, 10);
  const scores = useMemo(() => Object.fromEntries(PILLARS.map((pillar) => [pillar.key, scorePillar({ pillar: pillar.key, assessment: baseline[pillar.key], assessmentDate: new Date(assessmentDate), now: new Date(now), createdOrDueCount: taskCounts[pillar.key], completions: history.filter((entry) => entry.pillar === pillar.key && entry.completed_on >= cutoff).map((entry) => ({ impact: entry.impact, completedAt: `${entry.completed_on}T12:00:00` })) })])) as Record<PillarKey, number>, [assessmentDate, baseline, cutoff, history, now, taskCounts]);
  async function save() {
    if (persistence !== "supabase" || !userId) { setMessage("Sign in to keep a weekly review."); return; }
    const supabase = createClient(); if (!supabase) return;
    const now = new Date(); const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const weekStart = new Intl.DateTimeFormat("en-CA").format(monday);
    const { error } = await supabase.from("reviews").upsert({ user_id: userId, week_start: weekStart, grew, slipped, next_focus: focus || null }, { onConflict: "user_id,week_start" });
    setMessage(error ? error.message : "Review saved for this week.");
  }
  const sorted = [...PILLARS].sort((a, b) => scores[b.key] - scores[a.key]);
  return <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><Link className="text-action" href="/">← Back to today</Link></header><section className="subpage-content"><div className="eyebrow"><span className="eyebrow-line"/>A MOMENT TO NOTICE</div><div className="subpage-title-row"><div><h1>Weekly review.</h1><p className="welcome-copy">A look back without keeping score of your worth.</p></div></div><div className="review-layout"><div><section className="review-block"><div className="eyebrow">WHAT GREW</div><textarea value={grew} onChange={(event) => setGrew(event.target.value)} placeholder="What felt a little easier, stronger, or more alive?"/></section><section className="review-block"><div className="eyebrow">WHAT SLIPPED</div><textarea value={slipped} onChange={(event) => setSlipped(event.target.value)} placeholder="What could use a softer plan next time?"/></section><section className="review-block"><div className="eyebrow">ONE FOCUS FOR NEXT WEEK</div><div className="review-pillars">{PILLARS.map((pillar) => <button key={pillar.key} className={focus === pillar.key ? "chosen" : ""} onClick={() => setFocus(focus === pillar.key ? "" : pillar.key)}><i style={{ background: pillar.color }}/>{pillar.name}</button>)}</div></section><button className="add-button review-save" onClick={() => void save()}>Save this review ↗</button>{message && <p className="task-notice" role="status">{message}</p>}</div><aside className="review-chart"><div className="section-heading"><div><div className="eyebrow">YOUR SHAPE</div><h2>Balance {balance(Object.values(scores))}</h2></div></div><RadarChart scores={scores}/><label className="history-slider">REPLAY THE LAST {days} DAYS<input type="range" min="1" max="30" value={days} onChange={(event) => setDays(Number(event.target.value))}/></label><div className="weekly-signals"><div><span>GREATEST MOMENTUM</span><strong>{sorted[0].name}</strong></div><div><span>COULD USE A MOMENT</span><strong>{sorted[sorted.length - 1].name}</strong></div></div></aside></div></section></main>;
}
