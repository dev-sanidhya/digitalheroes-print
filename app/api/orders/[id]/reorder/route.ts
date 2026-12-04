import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { createOrder, loadOrder, selectionFromOrder } from "@/lib/orders";
import { supabaseAdmin } from "@/lib/supabase/server";

// One-click reorder: clones configuration + approved artwork into a fresh quote, then goes to pay.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const { id } = await params;
  const old = await loadOrder(id);
  if (!old || old.user_id !== a.profile.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const { data: approved } = await supabaseAdmin().from("proofs").select("id").eq("order_id", id).eq("status", "approved").limit(1);
  if (!approved?.length) return NextResponse.json({ error: "Only orders with an approved proof can be reordered." }, { status: 409 });
  const body = await req.json().catch(() => ({}));
  const sel = selectionFromOrder(old);
  if (body.qty) sel.qty = Number(body.qty);
  const order = await createOrder({
    user: a.profile, product: old.products, selection: sel, designId: old.design_id, source: old.source,
    designSnapshot: old.design_snapshot, artworkPath: old.artwork_path, artworkName: old.artwork_name,
    csvPath: old.csv_path, csvRows: old.csv_rows, shipping: old.shipping_address, contact: old.contact, reorderOf: old.id, sample: old.config?.sample,
  });
  return NextResponse.json({ order });
}
