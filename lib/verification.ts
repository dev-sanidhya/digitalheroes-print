import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "./supabase/server";
import { sendMail, smtpConfigured, verificationEmail } from "./mail";

const TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** Creates a single-use token (previous ones are invalidated) and emails the verification link over SMTP. */
export async function sendVerification(user: { id: string; email: string; name: string }, origin: string) {
  if (!smtpConfigured()) throw new Error("Email service is not configured. Please contact support.");
  const sb = supabaseAdmin();
  const { data: last } = await sb.from("email_verifications").select("created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1);
  if (last?.[0] && Date.now() - new Date(last[0].created_at).getTime() < RESEND_COOLDOWN_MS) return { throttled: true };
  await sb.from("email_verifications").delete().eq("user_id", user.id).is("used_at", null);
  const token = randomBytes(32).toString("base64url");
  const { error } = await sb.from("email_verifications").insert({ user_id: user.id, email: user.email, token_hash: hash(token), expires_at: new Date(Date.now() + TTL_MS).toISOString() });
  if (error) throw new Error(error.message);
  const base = process.env.APP_URL || origin;
  const mail = verificationEmail(user.name, `${base}/api/auth/verify?token=${token}`);
  await sendMail(user.email, mail.subject, mail.html, mail.text);
  return { throttled: false };
}

/** Consumes a token: marks the Supabase user's email as confirmed so login is allowed. */
export async function consumeToken(token: string): Promise<"ok" | "invalid" | "expired" | "used"> {
  const sb = supabaseAdmin();
  const { data: row } = await sb.from("email_verifications").select("*").eq("token_hash", hash(token)).maybeSingle();
  if (!row) return "invalid";
  if (row.used_at) return "used";
  if (new Date(row.expires_at) < new Date()) return "expired";
  const { error } = await sb.auth.admin.updateUserById(row.user_id, { email_confirm: true });
  if (error) return "invalid";
  await sb.from("email_verifications").update({ used_at: new Date().toISOString() }).eq("id", row.id);
  return "ok";
}
