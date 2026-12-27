import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await createClient();
  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  const { data } = await session.auth.getClaims(); const userId = data?.claims?.sub;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!userId || !url || !key) return NextResponse.redirect(new URL("/login", request.url));
  const admin = createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: accepted } = await admin.from("partners").update({ accepted: true }).eq("partner_user_id", userId).eq("accepted", false).select("id");
  return NextResponse.redirect(new URL(accepted?.length ? "/partner" : "/?invite=not-found", request.url));
}
