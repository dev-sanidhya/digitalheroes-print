import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

// Save / update a design against the customer's account (RLS-scoped client).
export async function POST(req: Request) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const b = await req.json().catch(() => null);
  if (!b?.product_id) return NextResponse.json({ error: "Missing product" }, { status: 400 });
  if (b.design && JSON.stringify(b.design).length > 400_000) return NextResponse.json({ error: "Design too large" }, { status: 413 });
  const sb = await supabaseServer();
  const row = {
    user_id: a.profile.id, product_id: b.product_id, name: String(b.name ?? "Untitled design").slice(0, 80),
    source: b.source === "upload" ? "upload" : "designer", design: b.design ?? null, config: b.config ?? null,
    artwork_path: b.artwork_path ?? null, artwork_name: b.artwork_name ?? null, csv_path: b.csv_path ?? null, csv_rows: b.csv_rows ?? null,
    updated_at: new Date().toISOString(),
  };
  const q = b.id ? sb.from("designs").update(row).eq("id", b.id).select().single() : sb.from("designs").insert(row).select().single();
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ design: data });
}

export async function DELETE(req: Request) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const id = new URL(req.url).searchParams.get("id");
  const sb = await supabaseServer();
  await sb.from("designs").delete().eq("id", id!);
  return NextResponse.json({ ok: true });
}
