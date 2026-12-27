import { notFound, redirect } from "next/navigation";
import { PillarPage } from "@/components/pillar-page";
import { PILLARS, type PillarKey, type Task } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/server";
import { level, scorePillar } from "@/lib/scoring";

export default function PillarRoute({ params }: PageProps<"/pillar/[key]">) {
  return <Suspense fallback={<main className="subpage"/>}><PillarContent params={params}/></Suspense>;
}

async function PillarContent({ params }: Pick<PageProps<"/pillar/[key]">, "params">) {
  const { key } = await params;
  const pillar = PILLARS.find((item) => item.key === key)?.key;
  if (!pillar) notFound();
  const supabase = await createClient();
  if (!supabase) return <PillarPage pillar={pillar} score={0} level={1} tasks={[]} goals={[]} metrics={[]} persistence="local"/>;
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { data: rows }, { data: goals }, { data: metrics }, { data: history }, { data: lifetimePoints }] = await Promise.all([
    supabase.from("profiles").select("assessment_scores,assessment_at").eq("user_id", userId).maybeSingle(),
    supabase.from("tasks").select("id,title,pillar,first_step,energy,impact,created_at,due_date,archived,goal_id").eq("user_id", userId).eq("pillar", pillar),
    supabase.from("goals").select("id,title,pillar,archived").eq("user_id", userId).eq("pillar", pillar),
    supabase.from("metrics").select("id,name,value,unit,measured_on").eq("user_id", userId).eq("pillar", pillar).order("measured_on", { ascending: false }).limit(20),
    supabase.from("completions").select("task_id,completed_on,impact").eq("user_id", userId).eq("pillar", pillar).gte("completed_on", new Date(new Date().getTime() - 30 * 86400000).toISOString().slice(0, 10)),
    supabase.rpc("lifetime_points", { p_pillar: pillar }),
  ]);
  if (!profile?.assessment_scores) redirect("/assess");
  const assessment = (profile.assessment_scores as Record<PillarKey, number>)[pillar] ?? 0;
  const now = new Date();
  const tasks = (rows ?? []).map((row) => {
    const dates = (history ?? []).filter((entry) => entry.task_id === row.id).map((entry) => entry.completed_on);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" }).format(now);
    return { id: row.id, title: row.title, pillar: row.pillar, firstStep: row.first_step ?? undefined, energy: row.energy, impact: row.impact, createdAt: row.created_at, dueDate: row.due_date ?? undefined, archived: row.archived, goalId: row.goal_id ?? undefined, completionDates: dates, completedAt: dates.includes(today) ? `${today}T12:00:00` : undefined } as Task;
  });
  const score = scorePillar({ pillar, assessment, assessmentDate: profile.assessment_at ? new Date(profile.assessment_at) : now, now, createdOrDueCount: tasks.filter((task) => new Date(task.createdAt).getTime() >= now.getTime() - 30 * 86400000 || Boolean(task.dueDate && new Date(task.dueDate).getTime() >= now.getTime() - 30 * 86400000)).length, completions: (history ?? []).map((entry) => ({ impact: entry.impact, completedAt: `${entry.completed_on}T12:00:00` })) });
  return <PillarPage pillar={pillar} score={score} level={level(Number(lifetimePoints ?? 0))} tasks={tasks} goals={goals ?? []} metrics={metrics ?? []} persistence="supabase"/>;
}
import { Suspense } from "react";
