import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

// Sign-up goes through the service role so accounts are usable immediately (no email-confirm dependency).
export async function POST(req: Request) {
  const { email, password, full_name } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  if (typeof password !== "string" || password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  const sb = supabaseAdmin();
  const { error } = await sb.auth.admin.createUser({
    email: email.trim().toLowerCase(), password, email_confirm: true,
    user_metadata: { full_name: String(full_name ?? "").slice(0, 80) },
  });
  if (error) {
    const dup = /already|registered|exists/i.test(error.message);
    return NextResponse.json({ error: dup ? "An account with this email already exists - sign in instead." : error.message }, { status: dup ? 409 : 400 });
  }
  return NextResponse.json({ ok: true });
}
