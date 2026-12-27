import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  if (!supabase) return Response.json({ error: "Sign in is not configured" }, { status: 503 });
  const { data } = await supabase.auth.getClaims(); const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Sign in required" }, { status: 401 });
  const tables = ["profiles", "tasks", "completions", "goals", "metrics", "seasons", "reviews", "partners", "share_keys"] as const;
  const records: Record<string, unknown> = {};
  for (const table of tables) {
    const query = table === "profiles" ? supabase.from(table).select("*").eq("user_id", userId) : supabase.from(table).select("*").eq("user_id", userId);
    const { data: rows, error } = await query;
    if (error) return Response.json({ error: "Could not export your data" }, { status: 500 });
    records[table] = rows;
  }
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), data: records }, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="human-potential-export.json"', "Cache-Control": "private, no-store" } });
}
