import { NextResponse } from "next/server";
import { consumeToken } from "@/lib/verification";

// GET /api/auth/verify?token=...  (link in the email) -> confirm, then bounce to the login page.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const result = token ? await consumeToken(token) : "invalid";
  const dest = new URL("/login", process.env.APP_URL || url.origin);
  dest.searchParams.set(result === "ok" || result === "used" ? "verified" : "verify_error", result === "ok" || result === "used" ? "1" : result);
  if (result === "used") dest.searchParams.set("already", "1");
  return NextResponse.redirect(dest);
}
