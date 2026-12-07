import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendVerification } from "@/lib/verification";

// Resend the verification email. Always answers generically so it cannot be used to discover accounts.
export async function POST(req: Request) {
  const { email } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  const mail = email.trim().toLowerCase();
  const sb = supabaseAdmin();
  const { data: prof } = await sb.from("profiles").select("id,full_name").eq("email", mail).maybeSingle();
  if (prof) {
    const { data: u } = await sb.auth.admin.getUserById(prof.id);
    if (u.user && !u.user.email_confirmed_at) {
      try {
        const r = await sendVerification({ id: prof.id, email: mail, name: prof.full_name ?? "" }, new URL(req.url).origin);
        if (r.throttled) return NextResponse.json({ error: "Please wait a minute before requesting another email." }, { status: 429 });
      } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 503 }); }
    }
  }
  return NextResponse.json({ ok: true });
}
