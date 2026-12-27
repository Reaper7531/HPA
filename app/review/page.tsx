import { redirect } from "next/navigation";
import { ReviewPage } from "@/components/review-page";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/server";

export default function ReviewRoute() {
  return <Suspense fallback={<main className="subpage"/>}><ReviewContent/></Suspense>;
}

async function ReviewContent() {
  const supabase = await createClient();
  if (!supabase) return <ReviewPage baseline={{ health: 50, body: 50, intelligence: 50, focus: 50, relationships: 50, wealth: 50 }} assessmentDate="2026-12-27T00:00:00.000Z" now="2026-12-27T00:00:00.000Z" history={[]} persistence="local"/>;
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { data: history }, { data: taskRows }] = await Promise.all([
    supabase.from("profiles").select("assessment_scores,assessment_at").eq("user_id", userId).maybeSingle(),
    supabase.from("completions").select("pillar,impact,completed_on").eq("user_id", userId).gte("completed_on", new Date(new Date().getTime() - 31 * 86400000).toISOString().slice(0, 10)),
    supabase.from("tasks").select("pillar,created_at,due_date").eq("user_id", userId),
  ]);
  if (!profile?.assessment_scores) redirect("/assess");
  const baseline = Object.fromEntries(PILLARS.map((pillar) => [pillar.key, Number((profile.assessment_scores as Record<string, number>)[pillar.key] ?? 0)])) as Record<PillarKey, number>;
  const now = new Date().toISOString();
  const start = new Date(new Date(now).getTime() - 30 * 86400000).getTime();
  const taskCounts = Object.fromEntries(PILLARS.map((pillar) => [pillar.key, (taskRows ?? []).filter((task) => task.pillar === pillar.key && (new Date(task.created_at).getTime() >= start || Boolean(task.due_date && new Date(task.due_date).getTime() >= start))).length])) as Record<PillarKey, number>;
  return <ReviewPage baseline={baseline} assessmentDate={profile.assessment_at ?? now} now={now} taskCounts={taskCounts} history={(history ?? []) as Array<{ pillar: PillarKey; impact: number; completed_on: string }>} persistence="supabase" userId={userId}/>;
}
import { Suspense } from "react";
