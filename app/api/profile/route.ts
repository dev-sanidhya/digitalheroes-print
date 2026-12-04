import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const b = await req.json().catch(() => ({}));
  const { error } = await supabaseAdmin().from("profiles").update({
    full_name: String(b.full_name ?? "").slice(0, 80), company: String(b.company ?? "").slice(0, 80), phone: String(b.phone ?? "").slice(0, 30),
  }).eq("id", a.profile.id); // role is never writable from here
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
