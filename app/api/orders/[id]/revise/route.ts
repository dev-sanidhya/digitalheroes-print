import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { createProof, loadOrder } from "@/lib/orders";
import { supabaseAdmin } from "@/lib/supabase/server";
import { clampDesign, printArea } from "@/lib/geometry";
import { effectiveShape } from "@/lib/pricing";
import type { Design } from "@/lib/types";

// Customer submits a revision after requesting changes -> next proof version (v2, v3 ...).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const { id } = await params;
  const order = await loadOrder(id);
  if (!order || order.user_id !== a.profile.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.status !== "proof") return NextResponse.json({ error: "Revisions can only be made while a proof is open." }, { status: 409 });
  const b = await req.json().catch(() => ({}));
  const sb = supabaseAdmin();
  if (b.design) {
    const cfg = order.products.config;
    let d = b.design as Design;
    d = clampDesign(d, printArea(cfg, d.w, d.h, effectiveShape(cfg, { options: order.config.options ?? {} })));
    await sb.from("orders").update({ design_snapshot: d, csv_path: b.csv_path ?? order.csv_path, csv_rows: b.csv_rows ?? order.csv_rows }).eq("id", id);
  } else if (b.artwork_path) {
    await sb.from("orders").update({ artwork_path: b.artwork_path, artwork_name: b.artwork_name ?? null }).eq("id", id);
  } else return NextResponse.json({ error: "Nothing to revise" }, { status: 400 });
  const fresh = (await loadOrder(id))!;
  const proof = await createProof(fresh, a.profile, { artworkPath: b.artwork_path, note: "Customer revision" });
  return NextResponse.json({ ok: true, version: proof.version });
}
