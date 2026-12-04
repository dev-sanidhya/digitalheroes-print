import "server-only";
import JSZip from "jszip";
import Papa from "papaparse";
import { supabaseAdmin } from "./supabase/server";
import { logEvent, type Profile } from "./auth";
import { notify } from "./notify";
import { renderPdf, renderPdfMany, renderPng, type RenderCtx } from "./render";
import { effectiveShape, computePrice, clampSelection } from "./pricing";
import { slugify } from "./format";
import type { Design, ProductConfig, Selection } from "./types";

type Row = Record<string, any>;
const MAX_CSV_ROWS = 500; // per run, keeps one serverless invocation inside its time budget

export async function loadOrder(id: string) {
  const sb = supabaseAdmin();
  const { data: order } = await sb.from("orders").select("*, products(*, divisions(*))").eq("id", id).single();
  return order as Row | null;
}

export function selectionFromOrder(order: Row): Selection {
  const c = order.config as Selection;
  return { w: c.w, h: c.h, material: c.material, options: c.options ?? {}, qty: order.quantity };
}

async function downloadImages(design: Design | null | undefined) {
  const images = new Map<string, Buffer>();
  if (!design) return images;
  const sb = supabaseAdmin();
  for (const el of design.elements) {
    if (el.type === "image" && el.path && !images.has(el.path)) {
      const { data } = await sb.storage.from("uploads").download(el.path);
      if (data) images.set(el.path, Buffer.from(await data.arrayBuffer()));
    }
  }
  return images;
}

export async function buildCtx(order: Row, design: Design | null, values?: Record<string, string>): Promise<RenderCtx> {
  const cfg = order.products.config as ProductConfig;
  const shape = effectiveShape(cfg, selectionFromOrder(order));
  return {
    bleed: cfg.print.bleed, shape, radius: cfg.print.radius,
    cutline: cfg.print.cutline ?? shape !== "rect", values, images: await downloadImages(design),
  };
}

/** Artwork for the order as a Design (designer orders) - null for upload orders. */
export function designOf(order: Row): Design | null {
  return (order.design_snapshot as Design) ?? null;
}

export function folderName(order: Row) {
  const date = new Date(order.paid_at ?? order.created_at).toISOString().slice(0, 10).replace(/-/g, "");
  return `${order.ref}_${slugify(order.products.name)}_${date}_Output`;
}

// ---------------------------------------------------------------- proofs
/** Create the next proof version (v1, v2 ...) and render its preview image. */
export async function createProof(order: Row, actor: Profile | null, opts?: { artworkPath?: string; note?: string; autoApprove?: boolean }) {
  const sb = supabaseAdmin();
  const { data: last } = await sb.from("proofs").select("version").eq("order_id", order.id).order("version", { ascending: false }).limit(1);
  const version = (last?.[0]?.version ?? 0) + 1;
  await sb.from("proofs").update({ status: "superseded" }).eq("order_id", order.id).in("status", ["pending", "changes_requested"]);

  const design = designOf(order);
  let preview: Buffer | null = null;
  let previewPath: string | null = null;
  if (design) {
    const ctx = await buildCtx(order, design, sampleValues(order));
    preview = await renderPng(design, ctx, { dpi: 150, proof: true, maxPx: 1800 });
    previewPath = `${order.id}/proof-v${version}.png`;
  } else {
    const art = opts?.artworkPath ?? order.artwork_path;
    if (art) {
      // raster / svg uploads get a real preview; PDF and AI are kept as the production file
      try {
        const { loadImage, createCanvas } = await import("@napi-rs/canvas");
        const { data } = await sb.storage.from("uploads").download(art);
        if (data) {
          const img = await loadImage(Buffer.from(await data.arrayBuffer()));
          const s = Math.min(1, 1600 / Math.max(img.width, img.height));
          const c = createCanvas(Math.round(img.width * s), Math.round(img.height * s));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          preview = c.toBuffer("image/png");
          previewPath = `${order.id}/proof-v${version}.png`;
        }
      } catch { /* not previewable (pdf / ai) - admin attaches a proof image instead */ }
    }
  }
  if (preview && previewPath) await sb.storage.from("proofs").upload(previewPath, preview, { contentType: "image/png", upsert: true });

  const { data: proof, error } = await sb.from("proofs").insert({
    order_id: order.id, version, preview_path: previewPath, design_snapshot: design ?? null,
    artwork_path: opts?.artworkPath ?? order.artwork_path ?? null,
    status: opts?.autoApprove ? "approved" : "pending", created_by: actor?.id ?? null,
    approved_by: opts?.autoApprove ? order.user_id : null, approved_at: opts?.autoApprove ? new Date().toISOString() : null,
    change_note: opts?.note ?? null,
  }).select().single();
  if (error) throw new Error(error.message);
  await logEvent({ order_id: order.id, kind: "proof_issued", actor, proof_version: version, note: opts?.note });
  return proof as Row;
}

function sampleValues(order: Row): Record<string, string> {
  return (order.config?.sample as Record<string, string>) ?? { number: "101", name: "Sample Name", class: "OPEN", year: "2026" };
}

// ---------------------------------------------------------------- status
const ORDER_ADVANCE: Record<string, string | null> = {
  quote: "order", order: "artwork", artwork: "proof", proof: "production", production: "completed", completed: null,
};
export const nextStatus = (s: string) => ORDER_ADVANCE[s] ?? null;

export async function setStatus(order: Row, to: string, actor: Profile | null, note?: string) {
  const sb = supabaseAdmin();
  await sb.from("orders").update({ status: to, updated_at: new Date().toISOString() }).eq("id", order.id);
  await logEvent({ order_id: order.id, kind: "status", actor, from: order.status, to, note });
  const labels: Record<string, [string, string]> = {
    proof: ["Your proof is ready", "Your proof is ready to review. Open the order, check the artwork and approve it or request changes."],
    production: ["Your order is in production", "Your proof was approved and your order has moved into production."],
    completed: ["Your order is complete", "Your order is complete. Thank you - you can reorder it in one click from your dashboard."],
    artwork: ["We are checking your artwork", "Your payment is confirmed and our team is preparing your artwork and proof."],
  };
  if (labels[to]) await notify({ userId: order.user_id, orderId: order.id, kind: `status_${to}`, subject: `${order.ref}: ${labels[to][0]}`, body: labels[to][1] });
}

/** Payment confirmed: order -> artwork -> proof (designer orders get proof v1 immediately). */
export async function onPaid(orderId: string, paymentRef: string) {
  const sb = supabaseAdmin();
  let order = await loadOrder(orderId);
  if (!order || order.payment_status === "paid") return order;
  await sb.from("orders").update({ payment_status: "paid", payment_ref: paymentRef, paid_at: new Date().toISOString() }).eq("id", orderId);
  order = (await loadOrder(orderId))!;
  const from = order.status;
  await sb.from("orders").update({ status: "order" }).eq("id", orderId);
  await logEvent({ order_id: orderId, kind: "paid", from, to: "order", note: `Payment ${paymentRef}` });
  await notify({ userId: order.user_id, orderId, kind: "order_placed", subject: `${order.ref}: Order confirmed`, body: `Thanks for your order ${order.ref}. We have received your payment of ${(order.total_cents / 100).toFixed(2)} GBP and will send your proof shortly.` });
  order = (await loadOrder(orderId))!;

  if (order.reorder_of) {
    // reorder from approved artwork - proof is pre-approved, straight to production
    await createProof(order, null, { autoApprove: true, note: "Reorder of previously approved artwork" });
    await logEvent({ order_id: orderId, kind: "approved", note: `Auto-approved: reorder of ${order.reorder_of}` });
    await sb.from("orders").update({ status: "production" }).eq("id", orderId);
    await logEvent({ order_id: orderId, kind: "status", from: "order", to: "production", note: "Reorder - approved artwork reused" });
    await generatePrintFiles(orderId, null);
  } else if (order.source === "designer") {
    await setStatus(order, "artwork", null);
    await createProof(order, null);
    await setStatus({ ...order, status: "artwork" }, "proof", null);
  } else {
    await setStatus(order, "artwork", null);
  }
  const { data: admins } = await sb.from("profiles").select("id,email").eq("role", "admin");
  for (const a of admins ?? []) await notify({ userId: a.id, orderId, kind: "admin_new_order", subject: `New order ${order.ref}`, body: `${order.ref} was paid and is waiting at stage "${order.source === "designer" ? "proof" : "artwork"}".` });
  return loadOrder(orderId);
}

/** Customer approves a proof: logged, order unlocks and moves to production. */
export async function approveProof(order: Row, version: number, actor: Profile) {
  const sb = supabaseAdmin();
  const { data: proof } = await sb.from("proofs").select("*").eq("order_id", order.id).eq("version", version).single();
  if (!proof) throw new Error("Proof not found");
  if (proof.status === "superseded") throw new Error("That proof version has been superseded - review the latest one.");
  await sb.from("proofs").update({ status: "approved", approved_by: actor.id, approved_at: new Date().toISOString() }).eq("id", proof.id);
  await logEvent({ order_id: order.id, kind: "approved", actor, proof_version: version, note: `${actor.full_name ?? actor.email} approved v${version}` });
  await setStatus(order, "production", actor, `Proof v${version} approved`);
  await generatePrintFiles(order.id, actor);
  const { data: admins } = await sb.from("profiles").select("id").eq("role", "admin");
  for (const a of admins ?? []) await notify({ userId: a.id, orderId: order.id, kind: "admin_proof_approved", subject: `${order.ref}: proof v${version} approved`, body: `Print files are unlocked and the job is ready for production.` });
}

export async function requestChanges(order: Row, version: number, note: string, actor: Profile) {
  const sb = supabaseAdmin();
  await sb.from("proofs").update({ status: "changes_requested", change_note: note }).eq("order_id", order.id).eq("version", version);
  await logEvent({ order_id: order.id, kind: "changes_requested", actor, proof_version: version, note });
  const { data: admins } = await sb.from("profiles").select("id").eq("role", "admin");
  for (const a of admins ?? []) await notify({ userId: a.id, orderId: order.id, kind: "admin_changes", subject: `${order.ref}: changes requested on v${version}`, body: note });
}

// ---------------------------------------------------------------- print files
/**
 * Generates the production output for an order (gate: only called once a proof is approved).
 * Structure: OrderID_ProductType_Date_Output/ - print-ready PDF + PNG, plus a CSV merge zip when
 * variable data is attached. Heavy work stays on the server.
 */
export async function generatePrintFiles(orderId: string, actor: Profile | null) {
  const sb = supabaseAdmin();
  const order = await loadOrder(orderId);
  if (!order) throw new Error("Order not found");
  const { data: approved } = await sb.from("proofs").select("version").eq("order_id", orderId).eq("status", "approved").limit(1);
  if (!approved?.length) throw new Error("Print files are locked until a proof is approved.");
  const version = approved[0].version;
  const folder = folderName(order);
  const cfg = order.products.config as ProductConfig;
  const design = designOf(order);
  const created: string[] = [];

  await sb.from("print_files").delete().eq("order_id", orderId);
  const put = async (name: string, kind: string, data: Buffer | Uint8Array, contentType: string) => {
    const p = `${folder}/${name}`;
    await sb.storage.from("production").upload(p, data, { contentType, upsert: true });
    await sb.from("print_files").insert({ order_id: orderId, kind, name, path: p, bytes: data.byteLength, proof_version: version });
    created.push(name);
  };

  if (design) {
    const ctx = await buildCtx(order, design, sampleValues(order));
    const base = `${folder}`;
    await put(`${base}.pdf`, "pdf", await renderPdf(design, ctx, { title: base }), "application/pdf");
    await put(`${base}.png`, "png", await renderPng(design, ctx, { dpi: cfg.print.dpi }), "image/png");

    if (order.csv_path) {
      const { data: csv } = await sb.storage.from("uploads").download(order.csv_path);
      if (csv) {
        const parsed = Papa.parse<Record<string, string>>(await csv.text(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
        const rows = parsed.data.slice(0, MAX_CSV_ROWS);
        if (rows.length) {
          const zip = new JSZip();
          const dir = zip.folder(`${folder}/csv_merge`)!;
          const keyCol = Object.keys(rows[0])[0];
          for (const [i, r] of rows.entries()) {
            const id = slugify(r[keyCol] ?? String(i + 1));
            dir.file(`${folder}_row${String(i + 1).padStart(3, "0")}_${id}.pdf`, await renderPdf(design, { ...ctx, values: lowerKeys(r) }, { title: `${folder} row ${i + 1}` }));
          }
          await put(`${folder}_csv_merge.zip`, "csv_zip", await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }), "application/zip");
          await put(`${folder}_all_rows.pdf`, "csv_pdf", await renderPdfMany(design, ctx, rows.map(lowerKeys), `${folder} all rows`), "application/pdf");
        }
      }
    }
  } else if (order.artwork_path) {
    const { data } = await sb.storage.from("uploads").download(order.artwork_path);
    if (data) await put(order.artwork_name ?? "artwork", "artwork", Buffer.from(await data.arrayBuffer()), data.type || "application/octet-stream");
  }
  await logEvent({ order_id: orderId, kind: "files_generated", actor, proof_version: version, note: created.join(", ") });
  return created;
}

const lowerKeys = (r: Record<string, string>) => {
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(r)) { o[k] = v; o[k.toLowerCase()] = v; }
  return o;
};

// ---------------------------------------------------------------- creating orders
export interface NewOrderInput {
  user: Profile; product: Row; selection: Selection; designId?: string | null; source: "designer" | "upload";
  designSnapshot?: Design | null; artworkPath?: string | null; artworkName?: string | null; csvPath?: string | null; csvRows?: number | null;
  shipping?: Record<string, string> | null; contact?: Record<string, string> | null; reorderOf?: string | null; sample?: Record<string, string> | null;
}

/** Server-authoritative: price is recomputed here, never trusted from the browser. */
export async function createOrder(i: NewOrderInput) {
  const cfg = i.product.config as ProductConfig;
  let sel = clampSelection(cfg, i.selection);
  if (i.csvRows && cfg.variable_data) sel = { ...sel, qty: Math.min(cfg.quantity.max, Math.max(sel.qty, i.csvRows)) };
  const price = computePrice(cfg, sel);
  const { data, error } = await supabaseAdmin().from("orders").insert({
    user_id: i.user.id, product_id: i.product.id, design_id: i.designId ?? null, status: "quote",
    config: { w: sel.w, h: sel.h, material: sel.material, options: sel.options, ...(i.sample ? { sample: i.sample } : {}) },
    quantity: sel.qty, pricing: price, subtotal_cents: price.subtotal_cents, shipping_cents: price.shipping_cents,
    vat_cents: price.vat_cents, total_cents: price.total_cents, shipping_address: i.shipping ?? null, contact: i.contact ?? null,
    source: i.source, design_snapshot: i.designSnapshot ?? null, artwork_path: i.artworkPath ?? null, artwork_name: i.artworkName ?? null,
    csv_path: i.csvPath ?? null, csv_rows: i.csvRows ?? null, reorder_of: i.reorderOf ?? null,
  }).select().single();
  if (error) throw new Error(error.message);
  await logEvent({ order_id: data.id, kind: "quote_created", actor: i.user, to: "quote" });
  return data as Row;
}
