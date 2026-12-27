import { redirect } from "next/navigation";
import { PartnerPage } from "@/components/partner-page";
import { createClient } from "@/lib/supabase/server";

export default function PartnerRoute() {
  return <Suspense fallback={<main className="subpage"/>}><PartnerContent/></Suspense>;
}

async function PartnerContent() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");
  return <PartnerPage/>;
}
import { Suspense } from "react";
