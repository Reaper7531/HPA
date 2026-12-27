import { redirect } from "next/navigation";
import { SettingsPage } from "@/components/settings-page";
import { PILLARS, type PillarKey } from "@/lib/pillars";
import { createClient } from "@/lib/supabase/server";

export default function SettingsRoute() {
  return <Suspense fallback={<main className="subpage"/>}><SettingsContent/></Suspense>;
}

async function SettingsContent() {
  const supabase = await createClient();
  if (!supabase) return <SettingsPage initialTargets={{}} initialTimezone={Intl.DateTimeFormat().resolvedOptions().timeZone} hasWallpaperKey={false} local/>;
  const { data: claims } = await supabase.auth.getClaims(); const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");
  const [{ data: profile }, { count }, { data: partnerRows }] = await Promise.all([
    supabase.from("profiles").select("target_grades,timezone,history_range,wallpaper_theme").eq("user_id", userId).maybeSingle(),
    supabase.from("share_keys").select("id", { count: "exact", head: true }).eq("user_id", userId).is("revoked_at", null),
    supabase.from("partners").select("id,partner_email,accepted").eq("user_id", userId).order("created_at", { ascending: false }).limit(1),
  ]);
  const target = (profile?.target_grades ?? {}) as Partial<Record<PillarKey, string>>;
  const partner = partnerRows?.[0];
  return <SettingsPage userId={userId} initialTargets={Object.fromEntries(PILLARS.map((pillar) => [pillar.key, target[pillar.key] ?? "C"])) as Record<PillarKey, string>} initialTimezone={profile?.timezone ?? "UTC"} initialHistoryRange={profile?.history_range ?? "30d"} initialWallpaperTheme={profile?.wallpaper_theme ?? "instrument"} hasWallpaperKey={(count ?? 0) > 0} existingPartner={partner ? { id: partner.id, email: partner.partner_email, accepted: partner.accepted } : undefined} local={false}/>;
}
import { Suspense } from "react";
