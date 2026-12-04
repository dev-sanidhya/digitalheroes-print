import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { invoicePdf } from "@/lib/invoice";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getProfile();
  if (!me) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await params;
  const order = await loadOrder(id);
  if (!order || (order.user_id !== me.id && me.role !== "admin")) return new NextResponse("Not found", { status: 404 });
  const { data: cust } = await supabaseAdmin().from("profiles").select("full_name,email").eq("id", order.user_id).single();
  const pdf = await invoicePdf(order, { name: cust?.full_name ?? "Customer", email: cust?.email ?? "" });
  return new NextResponse(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="INV-${order.ref}.pdf"` } });
}
