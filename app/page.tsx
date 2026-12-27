import { redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { PILLARS, type PillarKey, type Task } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/server";

export default function HomePage() {
  return <Suspense fallback={<main className="app-shell"/>}><HomeContent/></Suspense>;
}

async function HomeContent() {
  const supabase = await createClient();
  if (!supabase) return <Dashboard />;
  const { data: claimData } = await supabase.auth.getClaims();
  const userId = claimData?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { data: rows }, { data: completionRows }, { data: season }] = await Promise.all([
    supabase.from("profiles").select("assessment_scores, assessment_at,target_grades,timezone").eq("user_id", userId).maybeSingle(),
    supabase.from("tasks").select("id,title,pillar,first_step,energy,impact,created_at,due_date,archived").eq("user_id", userId).eq("archived", false).order("created_at", { ascending: false }),
    supabase.from("completions").select("task_id,completed_on,impact,pillar").eq("user_id", userId).gte("completed_on", new Date(new Date().getTime() - 30 * 86400000).toISOString().slice(0, 10)),
    supabase.from("seasons").select("pillars").eq("user_id", userId).lte("starts_on", new Date().toISOString().slice(0, 10)).gte("ends_on", new Date().toISOString().slice(0, 10)).order("starts_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!profile?.assessment_scores) redirect("/assess");
  const completions = completionRows ?? [];
  const todayLocal = new Intl.DateTimeFormat("en-CA", { timeZone: profile.timezone || "UTC" }).format(new Date());
  const tasks = (rows ?? []).map((row) => {
    const dates = completions.filter((item) => item.task_id === row.id).map((item) => item.completed_on);
    return { id: row.id, title: row.title, pillar: row.pillar, firstStep: row.first_step ?? undefined, energy: row.energy, impact: row.impact, createdAt: row.created_at, dueDate: row.due_date ?? undefined, completionDates: dates, completedAt: dates.includes(todayLocal) ? `${todayLocal}T12:00:00` : undefined } as Task;
  });
  const scores = Object.fromEntries(PILLARS.map((pillar) => [pillar.key, Number((profile.assessment_scores as Record<string, number>)[pillar.key] ?? 0)])) as Record<PillarKey, number>;
  const targetGrades = (profile.target_grades ?? {}) as Record<string, string>;
  const targetScores = Object.fromEntries(PILLARS.map((pillar) => [pillar.key, ({ E: 10, D: 30, C: 50, B: 70, A: 90 } as Record<string, number>)[targetGrades[pillar.key] ?? "C"]])) as Record<PillarKey, number>;
  return <Dashboard initialTasks={tasks} assessment={scores} assessmentDate={profile.assessment_at ? new Date(profile.assessment_at) : new Date()} targets={targetScores} timezone={profile.timezone ?? "UTC"} seasonPillars={season?.pillars ?? []} persistence="supabase" />;
}
import { Suspense } from "react";
