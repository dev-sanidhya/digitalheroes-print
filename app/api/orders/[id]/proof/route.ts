import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { approveProof, loadOrder, requestChanges } from "@/lib/orders";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const { id } = await params;
  const order = await loadOrder(id);
  if (!order || order.user_id !== a.profile.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const { action, version, note } = await req.json().catch(() => ({}));
  if (order.status !== "proof") return NextResponse.json({ error: "This order has no proof awaiting approval." }, { status: 409 });
  try {
    if (action === "approve") await approveProof(order, Number(version), a.profile);
    else if (action === "changes") {
      if (!String(note ?? "").trim()) return NextResponse.json({ error: "Tell us what to change." }, { status: 400 });
      await requestChanges(order, Number(version), String(note).slice(0, 1000), a.profile);
    } else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  return NextResponse.json({ ok: true });
}
