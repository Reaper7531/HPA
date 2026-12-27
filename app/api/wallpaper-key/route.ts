import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const session = await createClient();
  if (!session) return Response.json({ error: "Sign in is not configured" }, { status: 503 });
  const { data } = await session.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Sign in required" }, { status: 401 });
  const raw = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(raw).digest("hex");
  const { error: revokeError } = await session.from("share_keys").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId).is("revoked_at", null);
  if (revokeError) return Response.json({ error: "Could not reset wallpaper access" }, { status: 500 });
  const { error } = await session.from("share_keys").insert({ user_id: userId, key_hash: hash });
  if (error) return Response.json({ error: "Could not create wallpaper key" }, { status: 500 });
  return Response.json({ key: raw });
}

export async function DELETE() {
  const session = await createClient();
  if (!session) return Response.json({ error: "Sign in is not configured" }, { status: 503 });
  const { data } = await session.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Sign in required" }, { status: 401 });
  const { error } = await session.from("share_keys").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId).is("revoked_at", null);
  if (error) return Response.json({ error: "Could not revoke wallpaper key" }, { status: 500 });
  return Response.json({ revoked: true });
}
