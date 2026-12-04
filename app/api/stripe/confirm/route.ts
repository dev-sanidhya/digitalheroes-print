import { NextResponse } from "next/server";
import Stripe from "stripe";
import { onPaid } from "@/lib/orders";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sid = url.searchParams.get("session_id");
  const key = process.env.STRIPE_SECRET_KEY;
  if (!sid || !key) return NextResponse.redirect(new URL("/account", url));
  const s = await new Stripe(key).checkout.sessions.retrieve(sid);
  const orderId = s.metadata?.order_id;
  if (s.payment_status === "paid" && orderId) {
    await onPaid(orderId, String(s.payment_intent ?? s.id));
    return NextResponse.redirect(new URL(`/orders/${orderId}?paid=1`, url));
  }
  return NextResponse.redirect(new URL(orderId ? `/orders/${orderId}/pay?failed=1` : "/account", url));
}
