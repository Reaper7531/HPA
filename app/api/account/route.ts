import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function DELETE() {
  const session = await createClient();
  if (!session) return Response.json({ error: "Sign in is not configured" }, { status: 503 });
  const { data } = await session.auth.getClaims(); const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Sign in required" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "Server database key is not configured" }, { status: 503 });
  const admin = createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return Response.json({ error: "Account could not be deleted" }, { status: 500 });
  await session.auth.signOut();
  return Response.json({ deleted: true });
}
