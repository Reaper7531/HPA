"use client";

import { useMemo, useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PILLARS, PILLAR_BY_KEY, type Energy, type PillarKey, type Task } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/client";

type ManagerGoal = { id: string; title: string; pillar: PillarKey };

export function TaskManager({ initialTasks, initialGoals = [], focusPillars = [], timezone = "UTC", asOf = "2026-12-27T00:00:00.000Z", persistence }: { initialTasks: Task[]; initialGoals?: ManagerGoal[]; focusPillars?: PillarKey[]; timezone?: string; asOf?: string; persistence: "local" | "supabase" }) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [query, setQuery] = useState("");
  const [pillarFilter, setPillarFilter] = useState<PillarKey | "all">("all");
  const [energyFilter, setEnergyFilter] = useState<Energy | "all">("all");
  const [draft, setDraft] = useState("");
  const [pillar, setPillar] = useState<PillarKey | "">("");
  const [energy, setEnergy] = useState<Energy>("medium");
  const [firstStep, setFirstStep] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [goalId, setGoalId] = useState("");
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [editTarget, setEditTarget] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPillar, setEditPillar] = useState<PillarKey | "">("");
  const [editStep, setEditStep] = useState("");
  const [editEnergy, setEditEnergy] = useState<Energy>("medium");
  const [editDueDate, setEditDueDate] = useState("");
  const [editGoalId, setEditGoalId] = useState("");
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const openTasks = tasks.filter((task) => !task.completedAt && !task.archived);
  const filtered = useMemo(() => openTasks.filter((task) => (pillarFilter === "all" || task.pillar === pillarFilter) && (energyFilter === "all" || task.energy === energyFilter) && task.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [energyFilter, openTasks, pillarFilter, query]);

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    if (!pillar) { setNotice("Choose one pillar before saving."); document.querySelector<HTMLSelectElement>("select[aria-label='Task pillar']")?.focus(); return; }
    const supabase = persistence === "supabase" ? createClient() : null;
    const task: Task = { id: crypto.randomUUID(), title: draft.trim(), pillar, energy, impact: 2, createdAt: new Date().toISOString(), firstStep: firstStep.trim() || undefined, dueDate: dueDate || undefined, goalId: goalId || undefined };
    if (persistence === "supabase") {
      if (!supabase) return;
      const auth = await supabase.auth.getUser();
      if (!auth.data.user) { router.push("/login"); return; }
      const { data, error } = await supabase.from("tasks").insert({ user_id: auth.data.user.id, title: task.title, pillar, energy, first_step: task.firstStep ?? null, due_date: dueDate || null, goal_id: goalId || null }).select("id,impact,created_at").single();
      if (error || !data) { setNotice(error?.message ?? "Task could not be saved."); return; }
      task.id = data.id; task.impact = data.impact; task.createdAt = data.created_at;
    }
    setTasks((current) => [task, ...current]); setDraft(""); setPillar(""); setFirstStep(""); setDueDate(""); setGoalId(""); setNotice("Added to your list.");
    if (persistence === "supabase") void fetch("/api/impact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId: task.id, title: task.title, pillar }) }).catch(() => undefined);
  }
  async function complete(task: Task) {
    const supabase = persistence === "supabase" ? createClient() : null;
    const on = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
    if (persistence === "supabase") {
      if (!supabase) return;
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return;
      const result = task.completedAt ? await supabase.from("completions").delete().eq("task_id", task.id).eq("completed_on", on) : await supabase.from("completions").insert({ user_id: user.id, task_id: task.id, completed_on: on });
      if (result.error) { setNotice(result.error.message); return; }
    }
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completedAt: task.completedAt ? undefined : new Date().toISOString(), completionDates: task.completedAt ? (item.completionDates ?? []).filter((date) => date !== on) : [...(item.completionDates ?? []), on] } : item));
  }
  function beginEdit(task: Task) {
    setEditTarget(task); setEditTitle(task.title); setEditPillar(task.pillar); setEditStep(task.firstStep ?? ""); setEditEnergy(task.energy); setEditDueDate(task.dueDate ?? ""); setEditGoalId(task.goalId ?? "");
  }
  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget || !editPillar || !editTitle.trim()) return;
    const changedInput = editTarget.title !== editTitle.trim() || editTarget.pillar !== editPillar;
    const updated: Task = { ...editTarget, title: editTitle.trim(), pillar: editPillar, firstStep: editStep.trim() || undefined, energy: editEnergy, dueDate: editDueDate || undefined, goalId: editGoalId || undefined };
    if (persistence === "supabase") {
      const supabase = createClient(); if (!supabase) return;
      const { error } = await supabase.from("tasks").update({ title: updated.title, pillar: updated.pillar, first_step: updated.firstStep ?? null, energy: updated.energy, due_date: updated.dueDate ?? null, goal_id: updated.goalId ?? null }).eq("id", updated.id);
      if (error) { setNotice(error.message); return; }
      if (changedInput) {
        const estimate = await fetch("/api/impact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taskId: updated.id, title: updated.title, pillar: updated.pillar }) }).then((response) => response.ok ? response.json() as Promise<{ impact?: number }> : null).catch(() => null);
        if (estimate?.impact) updated.impact = estimate.impact;
      }
    }
    setTasks((current) => current.map((task) => task.id === updated.id ? updated : task));
    setEditTarget(null); setNotice("Task updated.");
  }

  async function deleteTask(task: Task) {
    if (!window.confirm(`Delete “${task.title}”? This also removes its completion history.`)) return;
    if (persistence === "supabase") {
      const supabase = createClient();
      if (!supabase) return;
      const { error } = await supabase.from("tasks").delete().eq("id", task.id);
      if (error) { setNotice("Task could not be deleted."); return; }
    }
    setTasks((current) => current.filter((item) => item.id !== task.id));
    setNotice("Task deleted.");
  }
  async function archiveBacklog() {
    if (persistence === "supabase") {
      const supabase = createClient();
      if (!supabase) return;
      const { error } = await supabase.from("tasks").update({ archived: true }).in("id", openTasks.map((task) => task.id));
      if (error) { setNotice(error.message); return; }
    }
    setTasks((current) => current.map((task) => ({ ...task, archived: task.completedAt ? task.archived : true })));
    setNotice("Backlog archived. It’s still here if you need it.");
  }
  async function toggleHabit(task: Task) {
    const repeatRule = task.repeatRule ? undefined : { cadence: "daily" as const };
    if (persistence === "supabase") {
      const supabase = createClient(); if (!supabase) return;
      const { error } = await supabase.from("tasks").update({ repeat_rule: repeatRule ?? null }).eq("id", task.id);
      if (error) { setNotice(error.message); return; }
    }
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, repeatRule } : item));
  }
  function pick() {
    const filteredOptions = openTasks.filter((task) => energyFilter === "all" || task.energy === energyFilter);
    const preferredOptions = filteredOptions.filter((task) => focusPillars.includes(task.pillar));
    const options = preferredOptions.length ? preferredOptions : filteredOptions;
    if (!options.length) { setNotice("No tasks match that energy level."); return; }
    setNotice("");
    const selected = options[Math.floor(Math.random() * options.length)];
    setFocusTask(selected); setSeconds(25 * 60); setRunning(false);
  }
  function habitProgress(task: Task) {
    const dates = new Set(task.completionDates ?? []);
    let count = 0;
    for (let day = 0; day < 7; day++) { const date = new Date(asOf); date.setDate(date.getDate() - day); if (dates.has(new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(date))) count++; }
    return count;
  }
  const habits = tasks.filter((task) => !task.archived && task.repeatRule);
  return <>
    {editTarget && <div className="focus-overlay" role="dialog" aria-modal="true" aria-labelledby="edit-title"><form className="focus-sheet edit-sheet" onSubmit={saveEdit}><button type="button" className="focus-close" onClick={() => setEditTarget(null)}>×</button><div className="eyebrow"><span className="eyebrow-line"/>TASK DETAILS</div><h2 id="edit-title">Edit this step.</h2><label>Task title<input required maxLength={240} value={editTitle} onChange={(event) => setEditTitle(event.target.value)}/></label><label>Pillar<select required value={editPillar} onChange={(event) => { setEditPillar(event.target.value as PillarKey); setEditGoalId(""); }}>{PILLARS.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select></label><label>First step<input value={editStep} onChange={(event) => setEditStep(event.target.value)}/></label><div className="edit-fields"><label>Energy<select value={editEnergy} onChange={(event) => setEditEnergy(event.target.value as Energy)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label>Due date<input type="date" value={editDueDate} onChange={(event) => setEditDueDate(event.target.value)}/></label></div><label>Goal<select value={editGoalId} onChange={(event) => setEditGoalId(event.target.value)}><option value="">No goal</option>{initialGoals.filter((goal) => goal.pillar === editPillar).map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></label><button className="add-button edit-save">Save task ↗</button></form></div>}
    {focusTask && <div className="focus-overlay" role="dialog" aria-modal="true" aria-labelledby="focus-title"><div className="focus-sheet"><button className="focus-close" onClick={() => { setFocusTask(null); setRunning(false); }}>×</button><div className="eyebrow"><span className="eyebrow-line"/>ONE THING, FOR NOW</div><h2 id="focus-title">{focusTask.title}</h2>{focusTask.firstStep && <p className="focus-step">↳ {focusTask.firstStep}</p>}<div className="focus-clock">{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</div><div className="focus-actions"><button className="back-action" onClick={() => setRunning((value) => !value)}>{running ? "Pause" : "Begin"}</button><button className="add-button" onClick={() => { void complete(focusTask); setFocusTask(null); setRunning(false); }}>Complete task ↗</button></div></div></div>}
    <main className="subpage"><header className="subpage-top"><Link className="brand" href="/"><span className="brand-mark">H</span><span>HUMAN<br/>POTENTIAL</span></Link><Link className="text-action" href="/">← Back to today</Link></header><section className="subpage-content"><div className="eyebrow"><span className="eyebrow-line"/>YOUR PRACTICE</div><div className="subpage-title-row"><div><h1>Your task list.</h1><p className="welcome-copy">Everything you want to make a little room for.</p></div><button className="text-action" onClick={archiveBacklog}>Fresh start ↗</button></div>
      <form className="quick-add manager-add" onSubmit={createTask}><div className="add-title"><span>＋</span><input aria-label="New task" placeholder="Add something small…" value={draft} onChange={(event) => setDraft(event.target.value)}/></div><div className="add-controls"><select aria-label="Task pillar" value={pillar} onChange={(event) => setPillar(event.target.value as PillarKey | "")}><option value="">Choose pillar</option>{PILLARS.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select><select aria-label="Task energy" value={energy} onChange={(event) => setEnergy(event.target.value as Energy)}><option value="low">Low energy</option><option value="medium">Medium energy</option><option value="high">High energy</option></select><button className="add-button">Add task ↗</button></div><div className="task-options"><input aria-label="Tiny first step" placeholder="Tiny first step (optional)" value={firstStep} onChange={(event) => setFirstStep(event.target.value)}/><input aria-label="Due date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)}/><select aria-label="Link to goal" value={goalId} onChange={(event) => setGoalId(event.target.value)}><option value="">No goal</option>{initialGoals.filter((goal) => goal.pillar === pillar).map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></div></form>
      <div className="task-tools"><label className="search-field"><span>⌕</span><input aria-label="Search tasks" placeholder="Find a task" value={query} onChange={(event) => setQuery(event.target.value)}/></label><select aria-label="Filter by pillar" value={pillarFilter} onChange={(event) => setPillarFilter(event.target.value as PillarKey | "all")}><option value="all">All pillars</option>{PILLARS.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select><select aria-label="Filter by energy" value={energyFilter} onChange={(event) => setEnergyFilter(event.target.value as Energy | "all")}><option value="all">Any energy</option><option value="low">Low energy</option><option value="medium">Medium energy</option><option value="high">High energy</option></select><button className="text-action" onClick={pick}>Pick for me ✳</button></div>
      {notice && <p className="task-notice" role="status">{notice}</p>}
      <div className="manager-list">{filtered.map((task) => <article className="manager-row" key={task.id}><button className="check-button" aria-label={`Complete ${task.title}`} onClick={() => void complete(task)}><span/></button><div className="manager-task-main"><strong>{task.title}</strong>{task.firstStep && <small>↳ {task.firstStep}</small>}{task.dueDate && <small>Due {task.dueDate}</small>}<span className="task-tag"><i style={{ background: PILLAR_BY_KEY[task.pillar].color }}/>{PILLAR_BY_KEY[task.pillar].name}</span></div><span className={`energy-label energy-${task.energy}`}>{task.energy}</span><div className="manager-actions"><button className="focus-start" onClick={() => beginEdit(task)}>Edit</button><button className="focus-start delete-task" aria-label={`Delete ${task.title}`} onClick={() => void deleteTask(task)}>Delete</button><button className="focus-start" onClick={() => void toggleHabit(task)}>{task.repeatRule ? "Habit ✓" : "Repeat +"}</button><button className="focus-start" onClick={() => { setFocusTask(task); setSeconds(25 * 60); }}>Focus</button></div></article>)}{filtered.length === 0 && <div className="manager-empty">No tasks in this part of the list. Add one small thing when you’re ready.</div>}</div>
      {tasks.some((task) => task.completedAt && !task.archived) && <section className="completed-section"><div className="section-heading"><div><div className="eyebrow">DONE TODAY</div><h2>Completed tasks</h2></div></div>{tasks.filter((task) => task.completedAt && !task.archived).map((task) => <article className="manager-row" key={task.id}><div className="manager-task-main"><strong>{task.title}</strong><span className="task-tag"><i style={{ background: PILLAR_BY_KEY[task.pillar].color }}/>{PILLAR_BY_KEY[task.pillar].name}</span></div><div className="manager-actions"><button className="focus-start" onClick={() => beginEdit(task)}>Edit</button><button className="focus-start delete-task" onClick={() => void deleteTask(task)}>Delete</button></div></article>)}</section>}
      <section className="habit-section"><div className="section-heading"><div><div className="eyebrow">REPEATABLE, NOT PERFECT</div><h2>Habits</h2></div><span className="text-action">{habits.length} in practice</span></div>{habits.length ? habits.map((task) => <div className="habit-row" key={task.id}><div><strong>{task.title}</strong><small>{PILLAR_BY_KEY[task.pillar].name}</small></div><span>{habitProgress(task)} of last 7 days</span></div>) : <p className="habit-empty">A habit is just a task you choose to repeat. Mark one as Repeat above when it’s ready to become a rhythm.</p>}</section>
      <section className="archived-section"><div className="section-heading"><div><div className="eyebrow">KEPT FOR LATER</div><h2>Archived</h2></div><span className="text-action">{tasks.filter((task) => task.archived).length}</span></div>{tasks.filter((task) => task.archived).map((task) => <article className="manager-row" key={task.id}><div className="manager-task-main"><strong>{task.title}</strong><span className="task-tag"><i style={{ background: PILLAR_BY_KEY[task.pillar].color }}/>{PILLAR_BY_KEY[task.pillar].name}</span></div><div className="manager-actions"><button className="focus-start" onClick={() => beginEdit(task)}>Edit</button><button className="focus-start delete-task" onClick={() => void deleteTask(task)}>Delete</button></div></article>)}</section>
    </section></main>
  </>;
}
