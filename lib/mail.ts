import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * SMTP mailer (nodemailer). Configure with SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 * (optionally SMTP_SECURE=true for port 465). Works with Gmail, Brevo, Mailgun, SES, any SMTP relay.
 */
export const smtpConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transport: Transporter | null = null;
function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendMail(to: string, subject: string, html: string, text: string) {
  const info = await getTransport().sendMail({
    from: process.env.SMTP_FROM || `Digital Heroes Print <${process.env.SMTP_USER}>`,
    to, subject, html, text,
  });
  return info;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function verificationEmail(name: string, link: string) {
  const first = esc(name.split(" ")[0] || "there");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f0e8;font-family:Arial,Helvetica,sans-serif;color:#0a0b16">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
  <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf9f4;border:1px solid #ddd6c7;border-radius:14px;overflow:hidden">
    <tr><td style="background:#0a0b16;padding:22px 28px;color:#f4f0e8;font-size:20px;font-weight:bold">digital<span style="color:#6ea57f">.</span> <span style="font-size:11px;letter-spacing:3px;color:#6ea57f;font-weight:normal">PRINT</span></td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 12px;font-size:24px">Confirm your email, ${first}</h1>
      <p style="margin:0 0 22px;line-height:1.6;color:#444">Thanks for joining Digital Heroes Print. Verify your email address to activate your account and start designing, proofing and ordering.</p>
      <p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;background:#cf6a2b;color:#fff;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:999px">Verify my email</a></p>
      <p style="margin:0 0 6px;font-size:12px;color:#777">Or paste this link into your browser:</p>
      <p style="margin:0 0 20px;font-size:12px;word-break:break-all"><a href="${link}" style="color:#3f6b50">${link}</a></p>
      <p style="margin:0;font-size:12px;color:#777">This link expires in 24 hours. If you did not create an account, you can ignore this email.</p>
    </td></tr>
  </table></td></tr></table></body></html>`;
  const text = `Hi ${name || "there"},\n\nConfirm your email to activate your Digital Heroes Print account:\n${link}\n\nThis link expires in 24 hours. If you did not sign up, ignore this email.`;
  return { subject: "Verify your email - Digital Heroes Print", html, text };
}
