import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { QUEST_TEMPLATES } from "@/lib/templates";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ id: z.string() });
export async function POST(request: Request) {
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid template" }, { status: 400 });
  const template = QUEST_TEMPLATES.find((item) => item.id === body.data.id);
  if (!template) return Response.json({ error: "Template not found" }, { status: 404 });
  const sessionClient = await createClient();
  if (!sessionClient) return Response.json({ error: "Sign in is not configured" }, { status: 503 });
  const { data } = await sessionClient.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: "Sign in required" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return Response.json({ error: "Server database key is not configured" }, { status: 503 });
  const admin = createSupabaseClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: task, error } = await admin.from("tasks").insert({ user_id: userId, title: template.title, pillar: template.pillar, first_step: template.firstStep, impact: template.impact, energy: "medium" }).select("id,title,pillar,first_step,energy,impact,created_at").single();
  if (error) return Response.json({ error: "Template could not be added" }, { status: 500 });
  return Response.json({ task });
}
