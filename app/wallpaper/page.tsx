import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { WallpaperChart } from "@/components/wallpaper-chart";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { scorePillar } from "@/lib/scoring";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const metadata: Metadata = { title: "Human Potential Wallpaper", robots: { index: false, follow: false }, referrer: "no-referrer" };
type ProfileRow = { assessment_scores: Record<string, number>; assessment_at: string | null; target_grades: Partial<Record<PillarKey, string>>; wallpaper_theme?: string };
type TaskRow = { pillar: PillarKey; created_at: string; due_date: string | null };
type CompletionRow = { pillar: PillarKey; impact: number; completed_on: string };

export default function WallpaperPage({ searchParams }: PageProps<"/wallpaper">) {
  return <Suspense fallback={<main className="wallpaper-root"/>}><WallpaperContent searchParams={searchParams}/></Suspense>;
}

async function WallpaperContent({ searchParams }: Pick<PageProps<"/wallpaper">, "searchParams">) {
  const query = await searchParams;
  const key = typeof query.key === "string" ? query.key : "";
  if (key) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !publishableKey) notFound();
    const publicClient = createSupabaseClient(url, publishableKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const keyHash = createHash("sha256").update(key).digest("hex");
    const { data } = await publicClient.rpc("wallpaper_chart", { p_key_hash: keyHash });
    if (!data || typeof data !== "object") notFound();
    const chart = data as { scores?: Record<string, number>; targets?: Partial<Record<PillarKey, string>>; theme?: string };
    if (!chart.scores) notFound();
    return <WallpaperChart scores={chart.scores as Record<PillarKey, number>} targets={chart.targets ?? {}} theme={chart.theme}/>;
  }
  let userId: string | undefined;
  const client = await createClient();
  if (client) {
    const { data } = await client.auth.getClaims();
    userId = data?.claims?.sub;
  }
  if (!userId || !client) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return <WallpaperChart scores={{ health: 54, body: 42, intelligence: 68, focus: 38, relationships: 56, wealth: 47 }} targets={{ health: "B", body: "C", intelligence: "B", focus: "C", relationships: "B", wealth: "C" }}/>;
    notFound();
  }
  const start = new Date(new Date().getTime() - 30 * 86400000).toISOString();
  const cutoff = start.slice(0, 10);
  const [{ data: profileRow }, { data: completionData }, { data: taskData }] = await Promise.all([
    client.from("profiles").select("assessment_scores,assessment_at,target_grades,wallpaper_theme").eq("user_id", userId).maybeSingle(),
    client.from("completions").select("pillar,impact,completed_on").eq("user_id", userId).gte("completed_on", cutoff),
    client.from("tasks").select("pillar,created_at,due_date").eq("user_id", userId),
  ]);
  const profile = profileRow as ProfileRow | null;
  if (!profile?.assessment_scores) notFound();
  const completionRows = (completionData ?? []) as CompletionRow[];
  const taskRows = (taskData ?? []) as TaskRow[];
  const now = new Date();
  const since = now.getTime() - 30 * 86400000;
  const scores = Object.fromEntries(PILLARS.map((pillar) => {
    const completions = completionRows.filter((row) => row.pillar === pillar.key).map((row) => ({ impact: row.impact, completedAt: `${row.completed_on}T12:00:00` }));
    const denominator = taskRows.filter((task) => task.pillar === pillar.key && (new Date(task.created_at).getTime() >= since || Boolean(task.due_date && new Date(task.due_date).getTime() >= since))).length;
    return [pillar.key, scorePillar({ pillar: pillar.key, assessment: Number(profile.assessment_scores[pillar.key] ?? 0), assessmentDate: profile.assessment_at ? new Date(profile.assessment_at) : now, now, completions, createdOrDueCount: denominator })];
  })) as Record<PillarKey, number>;
  return <WallpaperChart scores={scores} targets={profile.target_grades ?? {}} theme={profile.wallpaper_theme}/>;
}
