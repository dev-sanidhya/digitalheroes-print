import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { loadOrder, onPaid } from "@/lib/orders";

// Sandbox gateway (used when STRIPE_SECRET_KEY is not configured). Mimics a hosted card form's
// success / decline behaviour with Stripe's published test numbers. Card data is never stored.
const luhn = (n: string) => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const { id } = await params;
  const order = await loadOrder(id);
  if (!order || order.user_id !== a.profile.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.payment_status === "paid") return NextResponse.json({ ok: true, order });
  const { card, exp, cvc } = await req.json().catch(() => ({}));
  const num = String(card ?? "").replace(/\s+/g, "");
  if (!/^\d{13,19}$/.test(num) || !luhn(num)) return NextResponse.json({ error: "That card number is not valid." }, { status: 400 });
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(exp ?? ""));
  if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1], 0, 23, 59) < new Date()) return NextResponse.json({ error: "Card expiry is invalid or in the past." }, { status: 400 });
  if (!/^\d{3,4}$/.test(String(cvc ?? ""))) return NextResponse.json({ error: "Enter the 3 or 4 digit security code." }, { status: 400 });
  if (num === "4000000000000002") return NextResponse.json({ error: "Your card was declined. Try another card." }, { status: 402 });
  if (num === "4000000000009995") return NextResponse.json({ error: "Insufficient funds." }, { status: 402 });
  const updated = await onPaid(id, `sandbox_${crypto.randomUUID().slice(0, 12)}`);
  return NextResponse.json({ ok: true, order: updated });
}
