import { NextResponse } from "next/server";
import { apiAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const b = await req.json().catch(() => null);
  if (!b?.product_id || !b?.design?.elements) return NextResponse.json({ error: "Missing product or design" }, { status: 400 });
  const { data, error } = await supabaseAdmin().from("templates").insert({ product_id: b.product_id, name: String(b.name ?? "New template").slice(0, 60), design: b.design }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ template: data });
}

export async function PATCH(req: Request) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const b = await req.json().catch(() => null);
  const { error } = await supabaseAdmin().from("templates").update({ active: !!b?.active }).eq("id", b?.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id");
  await supabaseAdmin().from("templates").delete().eq("id", id!);
  return NextResponse.json({ ok: true });
}
