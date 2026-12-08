// Coach-only account management. Runs with the service role key, so it first
// verifies that the caller is a signed-in coach.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const PROFILE_FIELDS = [
  "full_name", "sport", "position", "team", "grad_year", "date_of_birth",
  "height_in", "weight_lb", "bats", "throws", "coach_notes",
] as const;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: caller, error: callerErr } = await admin.auth.getUser(token);
  if (callerErr || !caller?.user) return json({ error: "Not signed in" }, 401);
  const { data: me } = await admin.from("profiles").select("role").eq("id", caller.user.id).maybeSingle();
  if (me?.role !== "coach") return json({ error: "Coaches only" }, 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body" }, 400);
  }
  const action = body.action;

  if (action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = body.role === "coach" ? "coach" : "athlete";
    const profile = (body.profile ?? {}) as Record<string, unknown>;
    if (!email || !email.includes("@")) return json({ error: "A valid email is required" }, 400);
    if (password.length < 8) return json({ error: "Password must be at least 8 characters" }, 400);
    if (!String(profile.full_name ?? "").trim()) return json({ error: "Name is required" }, 400);

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { fuel_role: role },
      user_metadata: { full_name: profile.full_name },
    });
    if (error || !created?.user) return json({ error: error?.message ?? "Could not create account" }, 400);

    const patch: Record<string, unknown> = {};
    for (const f of PROFILE_FIELDS) if (profile[f] !== undefined && profile[f] !== "") patch[f] = profile[f];
    const { error: upErr } = await admin.from("profiles").update(patch).eq("id", created.user.id);
    if (upErr) return json({ error: upErr.message, id: created.user.id }, 400);
    return json({ id: created.user.id });
  }

  if (action === "set_password") {
    const id = String(body.id ?? "");
    const password = String(body.password ?? "");
    if (password.length < 8) return json({ error: "Password must be at least 8 characters" }, 400);
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === "delete") {
    const id = String(body.id ?? "");
    if (id === caller.user.id) return json({ error: "You cannot delete your own account" }, 400);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  return json({ error: "Unknown action" }, 400);
});
