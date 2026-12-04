import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { money } from "./pricing";

/** Simple VAT invoice / receipt PDF (also the data shape exported for Xero). */
export async function invoicePdf(order: Record<string, any>, customer: { name: string; email: string }) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const green = rgb(0.27, 0.42, 0.33), ink = rgb(0.07, 0.08, 0.1), grey = rgb(0.45, 0.45, 0.45);
  let y = 790;
  const text = (t: string, x: number, size = 10, f = font, color = ink) => page.drawText(t, { x, y, size, font: f, color });
  page.drawRectangle({ x: 0, y: 770, width: 595, height: 72, color: rgb(0.04, 0.045, 0.09) });
  page.drawText("Digital Heroes Print", { x: 40, y: 800, size: 20, font: bold, color: rgb(0.96, 0.94, 0.9) });
  page.drawText(order.payment_status === "paid" ? "TAX INVOICE / RECEIPT" : "QUOTE", { x: 40, y: 782, size: 9, font, color: rgb(0.43, 0.65, 0.5) });
  y = 735;
  text(`Invoice no: INV-${order.ref}`, 40, 11, bold); y -= 15;
  text(`Date: ${new Date(order.paid_at ?? order.created_at).toLocaleDateString("en-GB")}`, 40); y -= 15;
  text(`Order: ${order.ref}`, 40); y -= 15;
  text(`Bill to: ${customer.name} (${customer.email})`, 40); y -= 15;
  const a = order.shipping_address;
  if (a) { text(`Deliver to: ${[a.name, a.line1, a.line2, a.city, a.postcode].filter(Boolean).join(", ")}`, 40); y -= 15; }
  y -= 20;
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, thickness: 1, color: green }); y -= 18;
  text("Description", 40, 9, bold, grey); text("Qty", 360, 9, bold, grey); text("Total (inc. VAT)", 450, 9, bold, grey); y -= 18;
  const c = order.config;
  text(`${order.products?.name ?? "Print order"}`, 40, 10, bold); y -= 13;
  text(`${c.w} x ${c.h} mm - ${c.material}${Object.values(c.options ?? {}).length ? " - " + Object.values(c.options).join(", ") : ""}`, 40, 9, font, grey);
  const p = order.pricing;
  page.drawText(String(order.quantity), { x: 360, y: y + 13, size: 10, font });
  page.drawText(money(p.line_cents), { x: 450, y: y + 13, size: 10, font });
  y -= 14;
  if (p.discount > 0) { text(`${p.discount_label} applied`, 40, 9, font, green); y -= 14; }
  if (p.setup_cents) { text("Artwork set-up", 40); page.drawText(money(p.setup_cents), { x: 450, y, size: 10, font }); y -= 14; }
  text("Delivery", 40); page.drawText(order.shipping_cents ? money(order.shipping_cents) : "Free", { x: 450, y, size: 10, font }); y -= 24;
  page.drawLine({ start: { x: 350, y }, end: { x: 555, y }, thickness: 0.5, color: grey }); y -= 16;
  const net = order.total_cents - order.vat_cents;
  text("Net", 360); page.drawText(money(net), { x: 450, y, size: 10, font }); y -= 14;
  text("VAT @ 20%", 360); page.drawText(money(order.vat_cents), { x: 450, y, size: 10, font }); y -= 16;
  text("TOTAL", 360, 12, bold); page.drawText(money(order.total_cents), { x: 450, y, size: 12, font: bold }); y -= 30;
  text(order.payment_status === "paid" ? `Paid ${new Date(order.paid_at).toLocaleDateString("en-GB")} - ref ${order.payment_ref ?? ""}` : "Awaiting payment", 40, 9, font, grey);
  return doc.save();
}
