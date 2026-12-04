import { NextResponse } from "next/server";
import Stripe from "stripe";
import { apiUser } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";

// Creates a Stripe Checkout session (PCI-compliant hosted page). Requires STRIPE_SECRET_KEY.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return NextResponse.json({ error: "Stripe is not configured" }, { status: 400 });
  const { id } = await params;
  const order = await loadOrder(id);
  if (!order || order.user_id !== a.profile.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const origin = new URL(req.url).origin;
  const stripe = new Stripe(key);
  const session = await stripe.checkout.sessions.create({
    mode: "payment", customer_email: a.profile.email ?? undefined, client_reference_id: order.id,
    metadata: { order_id: order.id, ref: order.ref },
    line_items: [{ quantity: 1, price_data: { currency: "gbp", unit_amount: order.total_cents,
      product_data: { name: `${order.products.name} x ${order.quantity}`, description: `Order ${order.ref} (VAT inclusive)` } } }],
    success_url: `${origin}/api/stripe/confirm?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/orders/${order.id}/pay?cancelled=1`,
  });
  return NextResponse.json({ url: session.url });
}
