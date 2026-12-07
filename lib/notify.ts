import { supabaseAdmin } from "./supabase/server";
import { sendMail, smtpConfigured } from "./mail";

/**
 * Email notifications: every message is written to the `notifications` outbox
 * (so it is visible in the admin/customer UI), and delivered through Resend when
 * RESEND_API_KEY is configured.
 */
export async function notify(opts: {
  userId?: string | null; orderId?: string | null; toEmail?: string | null; kind: string; subject: string; body: string;
}) {
  const sb = supabaseAdmin();
  let to = opts.toEmail ?? null;
  if (!to && opts.userId) {
    const { data } = await sb.from("profiles").select("email").eq("id", opts.userId).single();
    to = data?.email ?? null;
  }
  let sent = false, error: string | null = null;
  const key = process.env.RESEND_API_KEY;
  if (smtpConfigured() && to) {
    try {
      const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111"><h2 style="margin:0 0 12px">${opts.subject}</h2><p style="line-height:1.6;white-space:pre-line">${opts.body}</p><p style="color:#777;font-size:12px;margin-top:24px">Digital Heroes Print</p></div>`;
      await sendMail(to, opts.subject, html, opts.body);
      sent = true;
    } catch (e) { error = String(e).slice(0, 300); }
  } else if (key && to) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "Digital Heroes Print <onboarding@resend.dev>",
          to, subject: opts.subject,
          html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;padding:24px;color:#111">
            <h2 style="margin:0 0 12px">${opts.subject}</h2><p style="line-height:1.6;white-space:pre-line">${opts.body}</p>
            <p style="color:#777;font-size:12px;margin-top:24px">Digital Heroes Print</p></div>`,
        }),
      });
      sent = res.ok;
      if (!res.ok) error = (await res.text()).slice(0, 300);
    } catch (e) { error = String(e).slice(0, 300); }
  }
  await sb.from("notifications").insert({
    user_id: opts.userId ?? null, order_id: opts.orderId ?? null, to_email: to, kind: opts.kind,
    subject: opts.subject, body: opts.body, sent, error,
  });
}
