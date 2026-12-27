import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LifetimePage } from "@/components/lifetime-page";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/server";

const demoPoints: Record<PillarKey, number> = { health: 126, body: 83, intelligence: 214, focus: 104, relationships: 172, wealth: 91 };

export default function LifetimeRoute() {
  return <Suspense fallback={<main className="subpage"/>}><LifetimeContent/></Suspense>;
}

async function LifetimeContent() {
  const supabase = await createClient();
  if (!supabase) return <LifetimePage points={demoPoints} history={[]} local/>;
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { data: completionRows }, pointRows] = await Promise.all([
    supabase.from("profiles").select("history_range").eq("user_id", userId).maybeSingle(),
    supabase.from("completions").select("pillar,impact,completed_on").eq("user_id", userId).gte("completed_on", new Date(new Date().getTime() - 366 * 86400000).toISOString().slice(0, 10)),
    Promise.all(PILLARS.map((pillar) => supabase.rpc("lifetime_points", { p_pillar: pillar.key }))),
  ]);
  const points = Object.fromEntries(PILLARS.map((pillar, index) => [pillar.key, Number(pointRows[index].data ?? 0)])) as Record<PillarKey, number>;
  return <LifetimePage points={points} history={(completionRows ?? []) as Array<{ pillar: PillarKey; impact: number; completed_on: string }>} initialRange={profile?.history_range ?? "30d"} asOf={new Date().toISOString()}/>;
}
