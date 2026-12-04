import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "./supabase/server";

export interface Profile {
  id: string; email: string | null; full_name: string | null; company: string | null;
  phone: string | null; role: "customer" | "admin"; default_address: Record<string, string> | null; created_at: string;
}

export async function getProfile(): Promise<Profile | null> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await sb.from("profiles").select("*").eq("id", data.user.id).single();
  return (p as Profile) ?? null;
}

/** Server components: redirect to /login unless signed in. */
export async function requireUser(next = "/account") {
  const p = await getProfile();
  if (!p) redirect(`/login?next=${encodeURIComponent(next)}`);
  return p;
}

/** Server components: admin only. Customers are bounced to their own dashboard. */
export async function requireAdmin() {
  const p = await requireUser("/admin");
  if (p.role !== "admin") redirect("/account");
  return p;
}

/** Route handlers: returns profile or a ready-made error response. */
export async function apiUser(): Promise<{ profile: Profile } | { error: NextResponse }> {
  const p = await getProfile();
  if (!p) return { error: NextResponse.json({ error: "Please sign in" }, { status: 401 }) };
  return { profile: p };
}
export async function apiAdmin(): Promise<{ profile: Profile } | { error: NextResponse }> {
  const r = await apiUser();
  if ("error" in r) return r;
  if (r.profile.role !== "admin") return { error: NextResponse.json({ error: "Admins only" }, { status: 403 }) };
  return r;
}

export async function logEvent(e: {
  order_id: string; kind: string; actor?: Profile | null; from?: string | null; to?: string | null; proof_version?: number | null; note?: string | null;
}) {
  await supabaseAdmin().from("order_events").insert({
    order_id: e.order_id, kind: e.kind, actor_id: e.actor?.id ?? null, actor_role: e.actor?.role ?? "system",
    from_status: e.from ?? null, to_status: e.to ?? null, proof_version: e.proof_version ?? null, note: e.note ?? null,
  });
}
