import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, PDFPage, rgb, degrees } from "pdf-lib";
import { createCanvas, GlobalFonts, loadImage, type Image } from "@napi-rs/canvas";
import { FONTS, PT_TO_MM, fontByKey } from "./fonts";
import { FONT_METRICS } from "./font-metrics";
import { fitText, fillTokens, type Advance } from "./fit";
import { shapePath } from "./geometry";
import type { Design, DesignElement, PrintShape } from "./types";

/**
 * Server-side print engine. One layout pass (shared with the browser's fitting rules)
 * is drawn twice: as a vector PDF (production) and as a high-resolution PNG.
 */

const MM_PT = 72 / 25.4;
const fontBytes = new Map<string, Buffer>();
const fkCache = new Map<string, any>();
const advCache = new Map<string, number>();
let registered = false;

function bytes(file: string) {
  let b = fontBytes.get(file);
  if (!b) { b = readFileSync(path.join(process.cwd(), "public", "fonts", file)); fontBytes.set(file, b); }
  return b;
}
function fk(key: string) {
  let f = fkCache.get(key);
  if (!f) { f = (fontkit as any).create(bytes(fontByKey(key).file)); fkCache.set(key, f); }
  return f;
}
function registerCanvasFonts() {
  if (registered) return;
  for (const f of FONTS) GlobalFonts.registerFromPath(path.join(process.cwd(), "public", "fonts", f.file), f.family);
  registered = true;
}

export function advanceFor(key: string): Advance {
  return (ch, sizeMm) => {
    const k = `${key}|${ch}`;
    let a = advCache.get(k);
    if (a === undefined) {
      const f = fk(key);
      a = f.layout(ch).glyphs.reduce((s: number, g: any) => s + g.advanceWidth, 0) / f.unitsPerEm;
      advCache.set(k, a);
    }
    return a * sizeMm;
  };
}

const hex = (c?: string) => {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec((c ?? "").trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 };
};
const pdfColor = (c?: string) => { const h = hex(c); return h ? rgb(h.r, h.g, h.b) : undefined; };

export interface RenderCtx {
  bleed: number;
  shape: PrintShape;
  radius: number;
  cutline: boolean;
  values?: Record<string, string>;
  images: Map<string, Buffer>; // storage path -> bytes
}

interface TextItem {
  kind: "text"; el: DesignElement; fontKey: string; sizeMm: number; tracking: number; color: string;
  lines: { text: string; x: number; baseline: number }[]; overflow: boolean;
}
type Item = TextItem | { kind: "rect"; el: DesignElement } | { kind: "image"; el: DesignElement };

export function layout(design: Design, ctx: RenderCtx): Item[] {
  const items: Item[] = [];
  for (const el of design.elements) {
    if (el.type === "rect") items.push({ kind: "rect", el });
    else if (el.type === "image") { if (el.path && ctx.images.has(el.path)) items.push({ kind: "image", el }); }
    else {
      const raw = fillTokens(el.text ?? "", ctx.values ?? {});
      if (!raw.trim()) continue;
      const fontKey = el.font ?? "inter";
      const cap = FONT_METRICS[fontKey]?.cap ?? 0.72;
      const adv = advanceFor(fontKey);
      const f = fitText(el, raw, adv, cap);
      const sizeMm = f.sizePt * PT_TO_MM;
      const blockH = (f.lines.length - 1) * f.lineHeight + f.capMm;
      const top = el.y + (el.h - blockH) / 2;
      const lines = f.lines.map((t, i) => {
        const w = f.widths[i];
        const x = el.align === "left" ? el.x : el.align === "right" ? el.x + el.w - w : el.x + (el.w - w) / 2;
        return { text: t, x, baseline: top + f.capMm + i * f.lineHeight };
      });
      items.push({ kind: "text", el, fontKey, sizeMm, tracking: f.tracking, color: el.color ?? "#000000", lines, overflow: f.overflow });
    }
  }
  return items;
}

export function overflowing(design: Design, ctx: RenderCtx) {
  return layout(design, ctx).filter((i) => i.kind === "text" && (i as TextItem).overflow).length;
}

/** rotate (x,y) about the element centre; returns design-space (trim origin) mm */
const rot = (el: DesignElement, x: number, y: number) => {
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2, r = (el.rotation * Math.PI) / 180;
  const dx = x - cx, dy = y - cy;
  return { x: cx + dx * Math.cos(r) - dy * Math.sin(r), y: cy + dx * Math.sin(r) + dy * Math.cos(r) };
};

function rectPathT(el: DesignElement, off: number, k: number) {
  const r = Math.min(el.radius ?? 0, el.w / 2, el.h / 2);
  const P = (x: number, y: number) => { const p = rot(el, x, y); return `${((p.x + off) * k).toFixed(3)} ${((p.y + off) * k).toFixed(3)}`; };
  const { x, y, w, h } = el;
  if (!r) return `M ${P(x, y)} L ${P(x + w, y)} L ${P(x + w, y + h)} L ${P(x, y + h)} Z`;
  const R = (r * k).toFixed(3);
  return `M ${P(x + r, y)} L ${P(x + w - r, y)} A ${R} ${R} 0 0 1 ${P(x + w, y + r)} L ${P(x + w, y + h - r)} A ${R} ${R} 0 0 1 ${P(x + w - r, y + h)} L ${P(x + r, y + h)} A ${R} ${R} 0 0 1 ${P(x, y + h - r)} L ${P(x, y + r)} A ${R} ${R} 0 0 1 ${P(x + r, y)} Z`;
}

async function toPng(buf: Buffer): Promise<Buffer> {
  const img = await loadImage(buf);
  const max = 2400;
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = createCanvas(Math.max(1, Math.round(img.width * s)), Math.max(1, Math.round(img.height * s)));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toBuffer("image/png");
}

// ------------------------------------------------------------------ PDF
export async function drawPdfPage(doc: PDFDocument, fonts: Map<string, PDFFont>, pngs: Map<string, any>, design: Design, ctx: RenderCtx) {
  const b = ctx.bleed;
  const Wmm = design.w + 2 * b, Hmm = design.h + 2 * b;
  const page = doc.addPage([Wmm * MM_PT, Hmm * MM_PT]);
  const H = Hmm * MM_PT;
  const pdfY = (yMm: number) => H - (yMm + b) * MM_PT;

  page.drawRectangle({ x: 0, y: 0, width: Wmm * MM_PT, height: Hmm * MM_PT, color: pdfColor(design.bg) ?? rgb(1, 1, 1) });

  for (const it of layout(design, ctx)) {
    const el = it.el;
    if (it.kind === "rect") {
      page.drawSvgPath(rectPathT(el, b, MM_PT), {
        x: 0, y: H, color: el.fill && el.fill !== "transparent" ? pdfColor(el.fill) : undefined,
        borderColor: el.stroke ? pdfColor(el.stroke) : undefined, borderWidth: el.stroke ? (el.strokeW ?? 0.3) * MM_PT : 0,
      });
    } else if (it.kind === "image") {
      let img = pngs.get(el.path!);
      if (!img) { img = await doc.embedPng(await toPng(ctx.images.get(el.path!)!)); pngs.set(el.path!, img); }
      const bl = rot(el, el.x, el.y + el.h);
      page.drawImage(img, { x: (bl.x + b) * MM_PT, y: pdfY(bl.y), width: el.w * MM_PT, height: el.h * MM_PT, rotate: degrees(-el.rotation) });
    } else {
      let font = fonts.get(it.fontKey);
      if (!font) { font = await doc.embedFont(bytes(fontByKey(it.fontKey).file), { subset: true }); fonts.set(it.fontKey, font); }
      const adv = advanceFor(it.fontKey);
      const c = pdfColor(it.color) ?? rgb(0, 0, 0);
      for (const ln of it.lines) {
        let cx = ln.x;
        for (const ch of Array.from(ln.text)) {
          if (ch.trim()) {
            const p = rot(el, cx, ln.baseline);
            page.drawText(ch, { x: (p.x + b) * MM_PT, y: pdfY(p.y), size: it.sizeMm * MM_PT, font, color: c, rotate: degrees(-el.rotation) });
          }
          cx += adv(ch, it.sizeMm) + (it.tracking / 1000) * it.sizeMm;
        }
      }
    }
  }

  if (ctx.cutline) {
    page.drawSvgPath(shapePathOffset(ctx.shape, design.w, design.h, ctx.radius, b, MM_PT), {
      x: 0, y: H, borderColor: rgb(1, 0, 1), borderWidth: 0.25,
    });
  }
  return page;
}

function shapePathOffset(shape: PrintShape, w: number, h: number, r: number, off: number, k: number) {
  // build the shape path then translate+scale by re-parsing numbers pairwise is fragile, so rebuild directly
  const P = (x: number, y: number) => `${((x + off) * k).toFixed(3)} ${((y + off) * k).toFixed(3)}`;
  if (shape === "circle") {
    const rad = Math.min(w, h) / 2, cx = w / 2, cy = h / 2, R = (rad * k).toFixed(3);
    return `M ${P(cx - rad, cy)} A ${R} ${R} 0 1 0 ${P(cx + rad, cy)} A ${R} ${R} 0 1 0 ${P(cx - rad, cy)} Z`;
  }
  const rr = shape === "rounded" ? Math.min(r, w / 2, h / 2) : 0;
  if (!rr) return `M ${P(0, 0)} L ${P(w, 0)} L ${P(w, h)} L ${P(0, h)} Z`;
  const R = (rr * k).toFixed(3);
  return `M ${P(rr, 0)} L ${P(w - rr, 0)} A ${R} ${R} 0 0 1 ${P(w, rr)} L ${P(w, h - rr)} A ${R} ${R} 0 0 1 ${P(w - rr, h)} L ${P(rr, h)} A ${R} ${R} 0 0 1 ${P(0, h - rr)} L ${P(0, rr)} A ${R} ${R} 0 0 1 ${P(rr, 0)} Z`;
}

export async function newPdf() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit as any);
  return { doc, fonts: new Map<string, PDFFont>(), pngs: new Map<string, any>() };
}

export async function renderPdf(design: Design, ctx: RenderCtx, meta?: { title?: string }) {
  const { doc, fonts, pngs } = await newPdf();
  if (meta?.title) doc.setTitle(meta.title);
  doc.setProducer("Digital Heroes Print engine");
  await drawPdfPage(doc, fonts, pngs, design, ctx);
  return doc.save();
}

export async function renderPdfMany(design: Design, ctx: RenderCtx, rows: Record<string, string>[], title: string) {
  const { doc, fonts, pngs } = await newPdf();
  doc.setTitle(title);
  for (const values of rows) await drawPdfPage(doc, fonts, pngs, design, { ...ctx, values });
  return doc.save();
}

// ------------------------------------------------------------------ PNG
function pathTo(c: any, d: { kind: string }, el: DesignElement) {
  const r = Math.min(el.radius ?? 0, el.w / 2, el.h / 2);
  c.beginPath();
  if (!r) c.rect(el.x, el.y, el.w, el.h);
  else {
    c.moveTo(el.x + r, el.y);
    c.arcTo(el.x + el.w, el.y, el.x + el.w, el.y + el.h, r);
    c.arcTo(el.x + el.w, el.y + el.h, el.x, el.y + el.h, r);
    c.arcTo(el.x, el.y + el.h, el.x, el.y, r);
    c.arcTo(el.x, el.y, el.x + el.w, el.y, r);
    c.closePath();
  }
  void d;
}

function tracePath(c: any, shape: PrintShape, w: number, h: number, r: number, begin = true) {
  if (begin) c.beginPath();
  if (shape === "circle") c.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
  else {
    const rr = shape === "rounded" ? Math.min(r, w / 2, h / 2) : 0;
    if (!rr) c.rect(0, 0, w, h);
    else { c.moveTo(rr, 0); c.arcTo(w, 0, w, h, rr); c.arcTo(w, h, 0, h, rr); c.arcTo(0, h, 0, 0, rr); c.arcTo(0, 0, w, 0, rr); c.closePath(); }
  }
}

export async function renderPng(design: Design, ctx: RenderCtx, opts: { dpi: number; proof?: boolean; maxPx?: number }) {
  registerCanvasFonts();
  const b = ctx.bleed;
  const Wmm = design.w + 2 * b, Hmm = design.h + 2 * b;
  let ppm = opts.dpi / 25.4;
  const maxPx = opts.maxPx ?? 12000;
  if (Math.max(Wmm, Hmm) * ppm > maxPx) ppm = maxPx / Math.max(Wmm, Hmm);
  const canvas = createCanvas(Math.round(Wmm * ppm), Math.round(Hmm * ppm));
  const c = canvas.getContext("2d");
  c.scale(ppm, ppm);
  c.fillStyle = design.bg || "#ffffff";
  c.fillRect(0, 0, Wmm, Hmm);
  c.translate(b, b); // design space = trim origin

  const imgs = new Map<string, Image>();
  for (const it of layout(design, ctx)) {
    const el = it.el;
    c.save();
    c.translate(el.x + el.w / 2, el.y + el.h / 2);
    c.rotate((el.rotation * Math.PI) / 180);
    c.translate(-(el.x + el.w / 2), -(el.y + el.h / 2));
    if (it.kind === "rect") {
      pathTo(c, it, el);
      if (el.fill && el.fill !== "transparent") { c.fillStyle = el.fill; c.fill(); }
      if (el.stroke) { c.strokeStyle = el.stroke; c.lineWidth = el.strokeW ?? 0.3; c.stroke(); }
    } else if (it.kind === "image") {
      let img = imgs.get(el.path!);
      if (!img) { img = await loadImage(ctx.images.get(el.path!)!); imgs.set(el.path!, img); }
      c.drawImage(img, el.x, el.y, el.w, el.h);
    } else {
      const f = fontByKey(it.fontKey);
      c.font = `${it.sizeMm}px "${f.family}"`;
      c.fillStyle = it.color;
      c.textBaseline = "alphabetic";
      const adv = advanceFor(it.fontKey);
      for (const ln of it.lines) {
        let cx = ln.x;
        for (const ch of Array.from(ln.text)) {
          if (ch.trim()) c.fillText(ch, cx, ln.baseline);
          cx += adv(ch, it.sizeMm) + (it.tracking / 1000) * it.sizeMm;
        }
      }
    }
    c.restore();
  }

  if (opts.proof) {
    // proof view: dim everything outside the cut shape, show trim + safe guides
    c.save();
    c.fillStyle = "rgba(10,11,22,0.55)";
    c.beginPath();
    c.rect(-b, -b, Wmm, Hmm);
    tracePath(c, ctx.shape, design.w, design.h, ctx.radius, false);
    c.fill("evenodd");
    c.restore();
    c.save();
    c.strokeStyle = "#ff00ff";
    c.lineWidth = 0.3;
    tracePath(c, ctx.shape, design.w, design.h, ctx.radius);
    c.stroke();
    c.restore();
  }
  return canvas.toBuffer("image/png");
}
