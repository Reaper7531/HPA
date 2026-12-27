import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const invitation = z.object({ email: z.string().email().max(254) });
const deletion = z.object({ id: z.string().uuid() });
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) : null;
}
export async function POST(request: Request) {
  const parsed = invitation.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  const session = await createClient(); if (!session) return Response.json({ error: "Sign in is not configured." }, { status: 503 });
  const { data } = await session.auth.getClaims(); const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Sign in required." }, { status: 401 });
  const admin = adminClient(); if (!admin) return Response.json({ error: "Server database key is not configured." }, { status: 503 });
  const { count } = await session.from("partners").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if ((count ?? 0) > 0) return Response.json({ error: "You already have a partner invitation or connection. Remove it before inviting someone else." }, { status: 409 });
  const origin = new URL(request.url).origin;
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, { redirectTo: `${origin}/auth/callback?next=/partner/accept` });
  if (inviteError || !invited.user) return Response.json({ error: "The invite could not be sent. The email may already have an account or the Supabase invite email needs setup." }, { status: 400 });
  const { data: row, error } = await admin.from("partners").insert({ user_id: userId, partner_user_id: invited.user.id, partner_email: parsed.data.email.toLowerCase(), accepted: false }).select("id").single();
  if (error || !row) { await admin.auth.admin.deleteUser(invited.user.id); return Response.json({ error: "The partner invitation could not be saved." }, { status: 500 }); }
  return Response.json({ invited: true, id: row.id });
}
export async function DELETE(request: Request) {
  const parsed = deletion.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid connection." }, { status: 400 });
  const session = await createClient(); if (!session) return Response.json({ error: "Sign in is not configured." }, { status: 503 });
  const { error } = await session.from("partners").delete().eq("id", parsed.data.id);
  if (error) return Response.json({ error: "Could not remove the connection." }, { status: 500 });
  return Response.json({ removed: true });
}
