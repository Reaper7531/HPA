"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RadarChart } from "@/components/radar-chart";
import { PILLARS, PILLAR_BY_KEY, type Energy, type PillarKey, type Task } from "@/lib/pillars";
import { balance, scorePillar } from "@/lib/scoring";
import { createClient } from "@/lib/supabase/client";

const initialTasksSeed: Task[] = [
  { id: "walk", title: "Take the long way home", pillar: "health", firstStep: "Put shoes by the door", energy: "low", impact: 2, createdAt: "2026-12-27" },
  { id: "read", title: "Read 12 pages of The Creative Act", pillar: "intelligence", firstStep: "Leave the book on the table", energy: "low", impact: 3, createdAt: "2026-12-27" },
  { id: "call", title: "Call Mum", pillar: "relationships", energy: "medium", impact: 3, createdAt: "2026-12-27" },
  { id: "stretch", title: "Ten minute mobility reset", pillar: "body", energy: "low", impact: 2, createdAt: "2026-12-27" },
];
const today = new Date();
const baseline: Record<PillarKey, number> = { health: 54, body: 42, intelligence: 68, focus: 38, relationships: 56, wealth: 47 };
const todayLabel = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(today).toUpperCase();
const todayLabelYear = `${todayLabel}, ${today.getFullYear()}`;
const defaultTargets: Record<PillarKey, number> = { health: 70, body: 60, intelligence: 70, focus: 60, relationships: 70, wealth: 60 };

export function Dashboard({ initialTasks = initialTasksSeed, assessment = baseline, assessmentDate = new Date("2026-12-20"), targets = defaultTargets, timezone = Intl.DateTimeFormat().resolvedOptions().timeZone, seasonPillars = [], persistence = "local" }: { initialTasks?: Task[]; assessment?: Record<PillarKey, number>; assessmentDate?: Date; targets?: Record<PillarKey, number>; timezone?: string; seasonPillars?: PillarKey[]; persistence?: "local" | "supabase" }) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [draft, setDraft] = useState("");
  const [addError, setAddError] = useState("");
  const [selectedPillar, setSelectedPillar] = useState<PillarKey | "">("");
  const [energy, setEnergy] = useState<Energy>("medium");
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const scores = useMemo(() => Object.fromEntries(PILLARS.map((pillar) => [pillar.key, scorePillar({ pillar: pillar.key, assessment: assessment[pillar.key], assessmentDate, now: today, createdOrDueCount: tasks.filter((task) => task.pillar === pillar.key && (new Date(task.createdAt).getTime() >= today.getTime() - 30 * 86400000 || Boolean(task.dueDate && new Date(task.dueDate).getTime() >= today.getTime() - 30 * 86400000))).length, completions: tasks.filter((task) => task.pillar === pillar.key).flatMap((task) => task.completionDates?.length ? task.completionDates.map((date) => ({ impact: task.impact, completedAt: `${date}T12:00:00` })) : task.completedAt ? [{ impact: task.impact, completedAt: task.completedAt }] : []) })])) as Record<PillarKey, number>, [assessment, assessmentDate, tasks]);
  const balanceScore = balance(Object.values(scores));
  const activeTasks = tasks.filter((task) => !task.completedAt && !task.archived).sort((left, right) => Number(seasonPillars.includes(right.pillar)) - Number(seasonPillars.includes(left.pillar)));
  const visibleTasks = activeTasks.slice(0, 3);
  const latestPillarActivity = PILLARS.map((pillar) => ({ pillar, date: tasks.filter((task) => task.pillar === pillar.key).flatMap((task) => task.completionDates ?? []).sort().at(-1) })).sort((left, right) => (left.date ?? "0000-00-00").localeCompare(right.date ?? "0000-00-00"))[0];

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    if (!selectedPillar) { setAddError("Choose one pillar before saving."); document.getElementById("pillar-select")?.focus(); return; }
    const title = draft.trim().replace(/\s+#\w+$/, "");
    if (!title) return;
    const task: Task = { id: crypto.randomUUID(), title, pillar: selectedPillar, energy, impact: 2, createdAt: new Date().toISOString() };
    if (persistence === "supabase") {
      const supabase = createClient();
      if (!supabase) { setAddError("Task saving is unavailable right now."); return; }
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) { router.push("/login"); return; }
      const { data, error } = await supabase.from("tasks").insert({ user_id: authData.user.id, title, pillar: selectedPillar, energy }).select("id,title,pillar,first_step,energy,impact,created_at,due_date").single();
      if (error || !data) { setAddError(error?.message ?? "Task could not be saved."); return; }
      task.id = data.id; task.impact = data.impact; task.createdAt = data.created_at;
      const estimate = await fetch("/api/impact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId: data.id, title, pillar: selectedPillar }) }).then((response) => response.ok ? response.json() as Promise<{ impact?: number }> : null).catch(() => null);
      if (estimate?.impact) task.impact = estimate.impact;
    }
    setTasks((current) => [task, ...current]);
    setDraft(""); setSelectedPillar(""); setAddError("");
  }

  async function toggleTask(task: Task) {
    const completedAt = task.completedAt ? undefined : new Date().toISOString();
    if (persistence === "supabase") {
      const supabase = createClient();
      if (!supabase) return;
      const on = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
      const result = task.completedAt
        ? await supabase.from("completions").delete().eq("task_id", task.id).eq("completed_on", on)
        : await supabase.from("completions").insert({ user_id: (await supabase.auth.getUser()).data.user?.id ?? "", task_id: task.id, completed_on: on });
      if (result.error) return;
    }
    const todayString = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completedAt, completionDates: task.completedAt ? (item.completionDates ?? []).filter((date) => date !== todayString) : [...(item.completionDates ?? []), todayString] } : item));
  }

  return <main className="app-shell">
    <aside className="sidebar">
      <Link className="brand" href="/" aria-label="Human Potential home"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link>
      <div className="side-section-label">YOUR PRACTICE</div>
      <nav className="main-nav" aria-label="Main navigation">
        <Link className="nav-link active" href="/"><span className="nav-icon">◉</span>Today<span className="nav-count">03</span></Link>
        <Link className="nav-link" href="/tasks"><span className="nav-icon">☷</span>All tasks</Link>
        <Link className="nav-link" href="/lifetime"><span className="nav-icon">∞</span>Lifetime potential</Link><Link className="nav-link" href="/review"><span className="nav-icon">↗</span>Weekly review</Link>
      </nav>
      <div className="side-rule"/><div className="side-section-label">YOUR PILLARS</div>
      <nav className="pillar-nav" aria-label="Pillars">{PILLARS.map((pillar) => <Link key={pillar.key} href={`/pillar/${pillar.key}`} className="pillar-link"><i style={{ background: pillar.color }}/>{pillar.name}<span>{scores[pillar.key]}</span></Link>)}</nav>
      <div className="sidebar-bottom"><Link className="nav-link" href="/settings"><span className="nav-icon">⚙</span>Settings</Link><div className="profile"><div className="avatar">T</div><div><strong>Take it steady</strong><small>Personal practice</small></div><span className="profile-more">···</span></div></div>
    </aside>
    <section className="workspace">
      <header className="topbar"><div className="breadcrumb">YOUR PRACTICE <span>/</span> <b>TODAY</b></div><div className="topbar-right"><span className="today-date">{todayLabel}</span><button className="icon-button" aria-label="Open settings" onClick={() => router.push("/settings")}>⚙</button></div></header>
      <div className="dashboard-content">
        <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/>{todayLabelYear}</div><h1>A little progress<br/><em>adds up.</em></h1><p className="welcome-copy">You don’t have to do it all today. Just begin somewhere.</p></div><div className="streak"><span className="streak-glyph">✳</span><div><strong>{String(new Set(tasks.flatMap((task) => task.completionDates ?? [])).size || 0).padStart(2, "0")}</strong><small>DAY RHYTHM</small></div></div></div>
        <div className="overview-grid">
          <section className="potential-panel"><div className="section-heading"><div><div className="eyebrow">THE BIG PICTURE</div><h2>Your potential</h2></div><button className="text-action" onClick={() => router.push("/lifetime")}>View lifetime <span>↗</span></button></div>
            <div className="chart-wrap"><RadarChart scores={scores} targets={targets}/></div><div className="balance-row"><div className="balance-label"><span>OVERALL BALANCE</span><span className="info-dot" title="A more even profile scores higher">i</span></div><div className="balance-value">{balanceScore}<small> / 100</small></div><div className="balance-track"><span style={{ width: `${balanceScore}%` }}/></div><p>Fairly even. <span>Focus has room to grow.</span></p></div>
          </section>
          <section className="tasks-panel"><div className="section-heading task-heading"><div><div className="eyebrow">{todayLabel}</div><h2>Today’s three</h2></div><Link className="text-action" href="/tasks">See all <span>↗</span></Link></div>
            <div className="task-list">{visibleTasks.map((task, index) => <article key={task.id} className="task-row"><button className="check-button" aria-label={`Complete ${task.title}`} onClick={() => toggleTask(task)}><span/></button><div className="task-main"><div className="task-title">{task.title}</div>{task.firstStep && <div className="task-first">↳ {task.firstStep}</div>}<span className="task-tag"><i style={{ background: PILLAR_BY_KEY[task.pillar].color }}/>{PILLAR_BY_KEY[task.pillar].name}</span></div><span className="task-number">0{index + 1}</span></article>)}</div>
            {tasks.some((task) => task.completedAt) && <div className="completed-list"><div className="completed-label">DONE TODAY</div>{tasks.filter((task) => task.completedAt).map((task) => <article key={task.id} className="task-row completed-task"><button className="check-button checked" aria-label={`Undo completion of ${task.title}`} onClick={() => toggleTask(task)}><span>✓</span></button><div className="task-main"><div className="task-title">{task.title}</div><span className="task-tag"><i style={{ background: PILLAR_BY_KEY[task.pillar].color }}/>{PILLAR_BY_KEY[task.pillar].name}</span></div></article>)}</div>}
            {tasks.filter((task) => !task.completedAt).length > 3 && <Link className="more-tasks" href="/tasks">+ {tasks.filter((task) => !task.completedAt).length - 3} more waiting</Link>}
            {visibleTasks.length === 0 && <div className="empty-today">A clear space. Take a breath, then add one small thing.</div>}
            <form className="quick-add" onSubmit={addTask}><div className="add-title"><span>＋</span><input aria-label="New task" placeholder="Add a task… try “walk outside #health”" value={draft} onChange={(event) => { setDraft(event.target.value); setAddError(""); const match = event.target.value.match(/#(health|body|intelligence|focus|relationships|wealth)\b/i); if (match) setSelectedPillar(match[1].toLowerCase() as PillarKey); }}/></div><div className="add-controls"><label className="select-wrap"><span className="sr-only">Pillar</span><select id="pillar-select" aria-label="Choose a pillar" value={selectedPillar} onChange={(event) => { setSelectedPillar(event.target.value as PillarKey | ""); setAddError(""); }}><option value="">Choose pillar</option>{PILLARS.map((pillar) => <option key={pillar.key} value={pillar.key}>{pillar.name}</option>)}</select></label><label className="select-wrap energy-wrap"><span className="sr-only">Energy</span><select aria-label="Choose energy level" value={energy} onChange={(event) => setEnergy(event.target.value as Energy)}><option value="low">Low energy</option><option value="medium">Medium energy</option><option value="high">High energy</option></select></label><button type="submit" className="add-button">Add task <span>↗</span></button></div></form>{addError && <p className="task-error" role="alert">{addError}</p>}
            {!nudgeDismissed && <div className="nudge"><div className="nudge-symbol">◷</div><p><strong>A gentle nudge</strong><span>{latestPillarActivity.date ? `It’s been a little while since you made room for ${latestPillarActivity.pillar.name}.` : "There’s room to make a first small move in any pillar."}</span></p><button aria-label="Dismiss nudge" onClick={() => setNudgeDismissed(true)}>×</button></div>}
          </section>
        </div>
        <footer className="dashboard-footer"><span>SMALL STEPS. REAL CHANGE.</span><span>YOUR PRACTICE, YOUR PACE <i>✳</i></span></footer>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation"><Link className="active" href="/"><span>◉</span>Today</Link><Link href="/tasks"><span>☷</span>Tasks</Link><Link href="/review"><span>↗</span>Review</Link><Link href="/settings"><span>⚙</span>Settings</Link></nav>
    </section>
  </main>;
}
