import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { scorePillar } from "@/lib/scoring";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await createClient(); if (!session) return Response.json({ error: "Sign in required" }, { status: 401 });
  const { data: claims } = await session.auth.getClaims(); const userId = claims?.claims?.sub;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!userId || !url || !key) return Response.json({ error: "Sign in required" }, { status: 401 });
  const admin = createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: connections } = await admin.from("partners").select("user_id").eq("partner_user_id", userId).eq("accepted", true);
  const charts: Array<{ label: string; scores: Record<PillarKey, number>; targets: Partial<Record<PillarKey, string>> }> = [];
  for (const [index, connection] of (connections ?? []).slice(0, 1).entries()) {
    const [{ data: profile }, { data: tasks }, { data: completions }] = await Promise.all([
      admin.from("profiles").select("assessment_scores,assessment_at,target_grades,timezone").eq("user_id", connection.user_id).maybeSingle(),
      admin.from("tasks").select("id,pillar,created_at,due_date").eq("user_id", connection.user_id).gte("created_at", new Date(new Date().getTime() - 30 * 86400000).toISOString()),
      admin.from("completions").select("pillar,impact,completed_on").eq("user_id", connection.user_id).gte("completed_on", new Date(new Date().getTime() - 30 * 86400000).toISOString().slice(0, 10)),
    ]);
    if (!profile?.assessment_scores) continue;
    const scores = Object.fromEntries(PILLARS.map((pillar) => {
      const activities = (completions ?? []).filter((item) => item.pillar === pillar.key).map((item) => ({ impact: item.impact, completedAt: `${item.completed_on}T12:00:00` }));
      const createdOrDueCount = (tasks ?? []).filter((task) => task.pillar === pillar.key).length;
      return [pillar.key, scorePillar({ pillar: pillar.key, assessment: Number((profile.assessment_scores as Record<string, number>)[pillar.key] ?? 0), assessmentDate: profile.assessment_at ? new Date(profile.assessment_at) : new Date(), now: new Date(), completions: activities, createdOrDueCount })];
    })) as Record<PillarKey, number>;
    charts.push({ label: `Partner ${index + 1}`, scores, targets: (profile.target_grades ?? {}) as Partial<Record<PillarKey, string>> });
  }
  return Response.json({ charts }, { headers: { "Cache-Control": "private, no-store" } });
}
