import { NextResponse } from "next/server";
import Stripe from "stripe";
import { onPaid } from "@/lib/orders";

export async function POST(req: Request) {
  const key = process.env.STRIPE_SECRET_KEY, secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) return NextResponse.json({ error: "Not configured" }, { status: 400 });
  const body = await req.text();
  let event: Stripe.Event;
  try { event = new Stripe(key).webhooks.constructEvent(body, req.headers.get("stripe-signature") ?? "", secret); }
  catch { return NextResponse.json({ error: "Bad signature" }, { status: 400 }); }
  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.metadata?.order_id && s.payment_status === "paid") await onPaid(s.metadata.order_id, String(s.payment_intent ?? s.id));
  }
  return NextResponse.json({ received: true });
}
