import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createOrder } from "@/lib/orders";
import { clampDesign, printArea } from "@/lib/geometry";
import { effectiveShape } from "@/lib/pricing";
import type { Design, ProductConfig, Selection } from "@/lib/types";

// Create a quote (status "quote") from a configuration + design. Price is computed server-side.
export async function POST(req: Request) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const b = await req.json().catch(() => null);
  if (!b?.product_id || !b?.selection) return NextResponse.json({ error: "Missing product or configuration" }, { status: 400 });
  const sb = supabaseAdmin();
  const { data: product } = await sb.from("products").select("*").eq("id", b.product_id).eq("active", true).single();
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  const cfg = product.config as ProductConfig;
  const sel = b.selection as Selection;

  let design: Design | null = null;
  let source: "designer" | "upload" = b.source === "upload" ? "upload" : "designer";
  if (source === "designer") {
    design = b.design as Design;
    if (!design?.elements) return NextResponse.json({ error: "Add some artwork before ordering" }, { status: 400 });
    // enforce print-area constraints server-side too
    const shape = effectiveShape(cfg, sel);
    design = clampDesign(design, printArea(cfg, design.w, design.h, shape));
  } else if (!b.artwork_path) {
    return NextResponse.json({ error: "Upload your artwork first" }, { status: 400 });
  }
  const ship = b.shipping ?? {};
  if (!ship.name || !ship.line1 || !ship.city || !ship.postcode) return NextResponse.json({ error: "Please complete the delivery address" }, { status: 400 });

  try {
    const order = await createOrder({
      user: a.profile, product, selection: sel, designId: b.design_id ?? null, source, designSnapshot: design,
      artworkPath: b.artwork_path ?? null, artworkName: b.artwork_name ?? null, csvPath: b.csv_path ?? null, csvRows: b.csv_rows ?? null,
      shipping: ship, contact: { email: a.profile.email ?? "", phone: b.phone ?? "" }, sample: b.sample ?? null,
    });
    // remember the address for one-click reorders
    await sb.from("profiles").update({ default_address: ship }).eq("id", a.profile.id);
    return NextResponse.json({ order });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
