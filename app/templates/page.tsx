import { redirect } from "next/navigation";
import { TemplatesPage } from "@/components/templates-page";
import { createClient } from "@/lib/supabase/server";

export default function TemplatesRoute() {
  return <Suspense fallback={<main className="subpage"/>}><TemplatesContent/></Suspense>;
}

async function TemplatesContent() {
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims?.sub) redirect("/login");
  }
  return <TemplatesPage local={!supabase}/>;
}
import { Suspense } from "react";
