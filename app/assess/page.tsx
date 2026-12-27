import { redirect } from "next/navigation";
import { AssessmentForm } from "@/components/assessment-form";
import { createClient } from "@/lib/supabase/server";

export default function AssessPage() {
  return <Suspense fallback={<main className="assessment-page"/>}><AssessContent/></Suspense>;
}

async function AssessContent() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("assessment_scores").eq("user_id", userId).maybeSingle();
  if (profile?.assessment_scores) redirect("/");
  return <AssessmentForm userId={userId}/>;
}
import { Suspense } from "react";
