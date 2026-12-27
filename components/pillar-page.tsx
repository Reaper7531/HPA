"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { PILLARS, PILLAR_BY_KEY, type PillarKey, type Task } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/client";
import { MetricChart } from "@/components/metric-chart";

type Goal = { id: string; title: string; pillar: PillarKey; archived?: boolean };
type Metric = { id: string; name: string; value: number; unit: string; measured_on: string };
export function PillarPage({ pillar, score, level, tasks, goals, metrics, persistence }: { pillar: PillarKey; score: number; level: number; tasks: Task[]; goals: Goal[]; metrics: Metric[]; persistence: "local" | "supabase" }) {
  const definition = PILLAR_BY_KEY[pillar];
  const [goalTitle, setGoalTitle] = useState("");
  const [metricName, setMetricName] = useState("");
  const [metricValue, setMetricValue] = useState("");
  const [metricUnit, setMetricUnit] = useState("");
  const [message, setMessage] = useState("");
  const [localGoals, setLocalGoals] = useState(goals);
  const [localMetrics, setLocalMetrics] = useState(metrics);
  async function addGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!goalTitle.trim()) return;
    if (persistence === "supabase") {
      const supabase = createClient(); if (!supabase) return;
      const user = (await supabase.auth.getUser()).data.user; if (!user) return;
      const { data, error } = await supabase.from("goals").insert({ user_id: user.id, title: goalTitle.trim(), pillar }).select("id,title,pillar").single();
      if (error || !data) { setMessage(error?.message ?? "Could not save goal."); return; }
      setLocalGoals((current) => [...current, data as Goal]);
    } else setLocalGoals((current) => [...current, { id: crypto.randomUUID(), title: goalTitle.trim(), pillar }]);
    setGoalTitle(""); setMessage("Goal added.");
  }
  async function addMetric(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const value = Number(metricValue); if (!metricName.trim() || !Number.isFinite(value)) return;
    const measured_on = new Date().toISOString().slice(0, 10);
    if (persistence === "supabase") {
      const supabase = createClient(); if (!supabase) return;
      const user = (await supabase.auth.getUser()).data.user; if (!user) return;
      const { data, error } = await supabase.from("metrics").insert({ user_id: user.id, pillar, name: metricName.trim(), value, unit: metricUnit.trim(), measured_on }).select("id,name,value,unit,measured_on").single();
      if (error || !data) { setMessage(error?.message ?? "Could not log metric."); return; }
      setLocalMetrics((current) => [data as Metric, ...current]);
    } else setLocalMetrics((current) => [{ id: crypto.randomUUID(), name: metricName.trim(), value, unit: metricUnit.trim(), measured_on }, ...current]);
    setMetricName(""); setMetricValue(""); setMetricUnit(""); setMessage("Metric logged.");
  }
  const pillarTasks = tasks.filter((task) => task.pillar === pillar && !task.archived);
  const pillarGoals = localGoals.filter((goal) => goal.pillar === pillar && !goal.archived);
  const countDone = (goal: Goal) => pillarTasks.filter((task) => (task.completionDates?.length || task.completedAt) && task.goalId === goal.id).length;
  const recentHistory = pillarTasks.flatMap((task) => (task.completionDates ?? []).map((date) => ({ date, title: task.title }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  return <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><Link className="text-action" href="/">← Back to today</Link></header><section className="subpage-content"><div className="eyebrow"><span className="eyebrow-line"/>PILLAR · {definition.name.toUpperCase()}</div><div className="pillar-hero"><div><h1>{definition.name}.</h1><p>{pillarTasks.length} tasks in your practice · Level {level}</p></div><div className="pillar-score" style={{ borderColor: definition.color }}><strong>{score}</strong><span>/ 100</span></div></div><div className="pillar-layout"><div><section className="pillar-section"><div className="section-heading"><div><div className="eyebrow">AREAS TO NOTICE</div><h2>Sub-areas</h2></div></div><div className="area-list">{definition.areas.map((area, index) => <div key={area}><span>0{index + 1}</span>{area}</div>)}</div></section><section className="pillar-section"><div className="section-heading"><div><div className="eyebrow">DIRECTION</div><h2>Goals</h2></div><span className="text-action">{pillarGoals.length}</span></div>{pillarGoals.map((goal) => <div className="pillar-goal" key={goal.id}><strong>{goal.title}</strong><small>{countDone(goal)} tasks completed</small><div><span style={{ width: `${Math.min(100, countDone(goal) * 15)}%`, background: definition.color }}/></div></div>)}<form className="inline-form" onSubmit={addGoal}><input placeholder="Name a goal…" aria-label="Goal title" value={goalTitle} onChange={(event) => setGoalTitle(event.target.value)}/><button className="add-button">Add goal ↗</button></form></section><section className="pillar-section"><div className="section-heading"><div><div className="eyebrow">RECENT ACTIVITY</div><h2>History</h2></div></div>{recentHistory.map((entry) => <div className="history-row" key={`${entry.date}-${entry.title}`}><span>{entry.date}</span><strong>{entry.title}</strong></div>)}{!recentHistory.length && <p className="habit-empty">A little history will appear as tasks are completed.</p>}</section></div><div><section className="pillar-section"><div className="section-heading"><div><div className="eyebrow">NEXT STEPS</div><h2>Tasks</h2></div><Link className="text-action" href="/tasks">Full list ↗</Link></div>{pillarTasks.slice(0, 8).map((task) => <div className="pillar-task" key={task.id}><span className="task-dot" style={{ background: definition.color }}/><span>{task.title}</span><small>{task.completedAt ? "Done today" : task.energy}</small></div>)}{!pillarTasks.length && <p className="habit-empty">There’s nothing here yet. Your next small step can start this list.</p>}</section><section className="pillar-section"><div className="section-heading"><div><div className="eyebrow">A SIGNAL, BESIDE THE SCORE</div><h2>Metrics</h2></div></div><MetricChart metrics={localMetrics}/>{localMetrics.map((metric) => <div className="metric-row" key={metric.id}><span>{metric.name}</span><strong>{metric.value} {metric.unit}</strong><small>{metric.measured_on}</small></div>)}<form className="inline-form metric-form" onSubmit={addMetric}><input placeholder="Metric name" aria-label="Metric name" value={metricName} onChange={(event) => setMetricName(event.target.value)}/><input type="number" step="any" placeholder="Value" aria-label="Metric value" value={metricValue} onChange={(event) => setMetricValue(event.target.value)}/><input placeholder="Unit" aria-label="Metric unit" value={metricUnit} onChange={(event) => setMetricUnit(event.target.value)}/><button className="add-button">Log ↗</button></form><p className="metric-note">Metrics are shown alongside your activity. They never change your score.</p></section></div></div>{message && <p className="task-notice" role="status">{message}</p>}<nav className="pillar-switch" aria-label="Other pillars">{PILLARS.map((item) => <Link key={item.key} href={`/pillar/${item.key}`} className={item.key === pillar ? "selected" : ""}><i style={{ background: item.color }}/>{item.short}</Link>)}</nav></section></main>;
}
