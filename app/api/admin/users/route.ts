import { NextResponse } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const { id, role } = await req.json().catch(() => ({}));
  if (!id || !["customer", "admin"].includes(role)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (id === a.profile.id && role !== "admin") return NextResponse.json({ error: "You cannot remove your own admin access." }, { status: 400 });
  const { error } = await supabaseAdmin().from("profiles").update({ role }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
