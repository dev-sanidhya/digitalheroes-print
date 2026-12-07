import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendVerification } from "@/lib/verification";

// Creates an UNCONFIRMED account and emails a verification link (SMTP). Login stays blocked until verified.
export async function POST(req: Request) {
  const { email, password, full_name } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  if (typeof password !== "string" || password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  const mail = email.trim().toLowerCase();
  const name = String(full_name ?? "").slice(0, 80);
  const sb = supabaseAdmin();
  const origin = new URL(req.url).origin;

  const { data, error } = await sb.auth.admin.createUser({ email: mail, password, email_confirm: false, user_metadata: { full_name: name } });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) {
      // an unverified account re-signing up just gets a fresh link (password is NOT changed)
      const { data: prof } = await sb.from("profiles").select("id,full_name").eq("email", mail).maybeSingle();
      if (prof) {
        const { data: u } = await sb.auth.admin.getUserById(prof.id);
        if (u.user && !u.user.email_confirmed_at) {
          try { await sendVerification({ id: prof.id, email: mail, name: prof.full_name ?? name }, origin); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 503 }); }
          return NextResponse.json({ ok: true, pending: true, email: mail });
        }
      }
      return NextResponse.json({ error: "An account with this email already exists - sign in instead." }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  try {
    await sendVerification({ id: data.user.id, email: mail, name }, origin);
  } catch (e) {
    await sb.auth.admin.deleteUser(data.user.id); // do not leave an account nobody can verify
    return NextResponse.json({ error: `We could not send the verification email: ${(e as Error).message}` }, { status: 503 });
  }
  return NextResponse.json({ ok: true, pending: true, email: mail });
}
