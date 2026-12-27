import { redirect } from "next/navigation";
import { TaskManager } from "@/components/task-manager";
import type { Task } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/server";

const demoTasks: Task[] = [
  { id: "walk", title: "Take the long way home", pillar: "health", firstStep: "Put shoes by the door", energy: "low", impact: 2, createdAt: new Date().toISOString() },
  { id: "read", title: "Read 12 pages of The Creative Act", pillar: "intelligence", firstStep: "Leave the book on the table", energy: "low", impact: 3, createdAt: new Date().toISOString() },
  { id: "call", title: "Call Mum", pillar: "relationships", energy: "medium", impact: 3, createdAt: new Date().toISOString() },
  { id: "stretch", title: "Ten minute mobility reset", pillar: "body", energy: "low", impact: 2, createdAt: new Date().toISOString() },
];
function localDate(timeZone: string) { return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date()); }

export default function TasksPage() {
  return <Suspense fallback={<main className="subpage"/>}><TasksContent/></Suspense>;
}

async function TasksContent() {
  const supabase = await createClient();
  if (!supabase) return <TaskManager initialTasks={demoTasks} initialGoals={[]} persistence="local"/>;
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("assessment_scores,timezone").eq("user_id", userId).maybeSingle();
  if (!profile?.assessment_scores) redirect("/assess");
  const [{ data: rows }, { data: goals }, { data: season }] = await Promise.all([
    supabase.from("tasks").select("id,title,pillar,first_step,energy,impact,created_at,due_date,archived,repeat_rule,goal_id").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("goals").select("id,title,pillar").eq("user_id", userId).eq("archived", false),
    supabase.from("seasons").select("pillars").eq("user_id", userId).lte("starts_on", new Date().toISOString().slice(0, 10)).gte("ends_on", new Date().toISOString().slice(0, 10)).order("starts_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const { data: history } = await supabase.from("completions").select("task_id,completed_on").eq("user_id", userId).gte("completed_on", new Date(new Date().getTime() - 8 * 86400000).toISOString().slice(0, 10));
  const today = localDate(profile.timezone || "UTC");
  const tasks = (rows ?? []).map((row) => {
    const completionDates = (history ?? []).filter((entry) => entry.task_id === row.id).map((entry) => entry.completed_on);
    return { id: row.id, title: row.title, pillar: row.pillar, firstStep: row.first_step ?? undefined, energy: row.energy, impact: row.impact, createdAt: row.created_at, dueDate: row.due_date ?? undefined, archived: row.archived, repeatRule: row.repeat_rule ?? undefined, goalId: row.goal_id ?? undefined, completionDates, completedAt: completionDates.includes(today) ? `${today}T12:00:00` : undefined } as Task;
  });
  return <TaskManager initialTasks={tasks} initialGoals={goals ?? []} focusPillars={season?.pillars ?? []} timezone={profile.timezone || "UTC"} asOf={new Date().toISOString()} persistence="supabase"/>;
}
import { Suspense } from "react";
