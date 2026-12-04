import { NextResponse } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Update a flexible product: config JSON (sizes, materials, options, pricing, tiers) and visibility.
export async function POST(req: Request) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const b = await req.json().catch(() => null);
  if (!b?.id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const patch: Record<string, unknown> = {};
  if (typeof b.name === "string") patch.name = b.name.slice(0, 80);
  if (typeof b.description === "string") patch.description = b.description.slice(0, 400);
  if (typeof b.active === "boolean") patch.active = b.active;
  if (b.config) {
    const c = b.config;
    if (!c.sizes || !c.materials?.length || !c.pricing || !c.quantity || !c.print) return NextResponse.json({ error: "Config is missing required sections (sizes, materials, pricing, quantity, print)." }, { status: 400 });
    patch.config = c;
  }
  const { error } = await supabaseAdmin().from("products").update(patch).eq("id", b.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
