import { NextResponse } from "next/server";
import Papa from "papaparse";
import { apiAdmin, logEvent } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createProof, generatePrintFiles, loadOrder, nextStatus, setStatus } from "@/lib/orders";

export const maxDuration = 60; // CSV merge can take a while

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const { id } = await params;
  const order = await loadOrder(id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const sb = supabaseAdmin();
  const b = await req.json().catch(() => ({}));

  try {
    switch (b.action) {
      case "advance": {
        const to = nextStatus(order.status);
        if (!to) return NextResponse.json({ error: "Already completed" }, { status: 409 });
        if (order.payment_status !== "paid" && order.status === "quote") return NextResponse.json({ error: "Order is unpaid - the customer must pay first." }, { status: 409 });
        // approval gate: nothing reaches production without an approved proof
        if (to === "production") {
          const { data: ok } = await sb.from("proofs").select("id").eq("order_id", id).eq("status", "approved").limit(1);
          if (!ok?.length) return NextResponse.json({ error: "Blocked: the customer has not approved a proof yet." }, { status: 409 });
        }
        if (to === "proof") {
          const { data: pr } = await sb.from("proofs").select("id").eq("order_id", id).in("status", ["pending", "changes_requested"]).limit(1);
          if (!pr?.length) await createProof(order, a.profile);
        }
        await setStatus(order, to, a.profile);
        if (to === "production") await generatePrintFiles(id, a.profile);
        break;
      }
      case "issue_proof": {
        // admin prepared / replaced artwork -> issue a new proof version
        if (b.artwork_path) await sb.from("orders").update({ artwork_path: b.artwork_path, artwork_name: b.artwork_name ?? null }).eq("id", id);
        const fresh = (await loadOrder(id))!;
        await createProof(fresh, a.profile, { artworkPath: b.artwork_path, note: b.note });
        if (["order", "artwork"].includes(fresh.status)) await setStatus(fresh, "proof", a.profile);
        break;
      }
      case "attach_csv": {
        if (!order.products.config.variable_data) return NextResponse.json({ error: "This product does not use variable data." }, { status: 400 });
        const { data: file } = await sb.storage.from("uploads").download(b.csv_path);
        if (!file) return NextResponse.json({ error: "CSV not found" }, { status: 400 });
        const parsed = Papa.parse(await file.text(), { header: true, skipEmptyLines: true });
        await sb.from("orders").update({ csv_path: b.csv_path, csv_rows: parsed.data.length }).eq("id", id);
        await logEvent({ order_id: id, kind: "csv_attached", actor: a.profile, note: `${parsed.data.length} rows` });
        break;
      }
      case "generate": {
        const created = await generatePrintFiles(id, a.profile);
        return NextResponse.json({ ok: true, created });
      }
      case "archive":
        if (order.status !== "completed") return NextResponse.json({ error: "Only completed jobs can be archived." }, { status: 409 });
        await sb.from("orders").update({ archived_at: new Date().toISOString() }).eq("id", id);
        await logEvent({ order_id: id, kind: "archived", actor: a.profile });
        break;
      case "unarchive":
        await sb.from("orders").update({ archived_at: null }).eq("id", id);
        break;
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
