import { writeFileSync, mkdirSync } from "node:fs";
import { products } from "./seed-data.mjs";
import { renderPdf, renderPng, renderPdfMany } from "../lib/render.ts";

mkdirSync("/private/tmp/claude-501/s/689440293091/scratchpad/out", { recursive: true });
for (const p of products) {
  const t = (p.templates[0] as any).design;
  const cfg: any = p.config;
  const ctx = { bleed: cfg.print.bleed, shape: cfg.print.shape, radius: cfg.print.radius, cutline: !!cfg.print.cutline, values: { number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" }, images: new Map() };
  const pdf = await renderPdf(t, ctx);
  writeFileSync(`/private/tmp/claude-501/s/689440293091/scratchpad/out/${p.slug}.pdf`, pdf);
  const png = await renderPng(t, ctx, { dpi: 150, proof: true, maxPx: 1400 });
  writeFileSync(`/private/tmp/claude-501/s/689440293091/scratchpad/out/${p.slug}.png`, png);
  console.log(p.slug, pdf.length, png.length);
}
const many = await renderPdfMany((products[1].templates[0] as any).design, { bleed: 3, shape: "rect", radius: 0, cutline: false, images: new Map() }, [{ number: "1", name: "A" }, { number: "22", name: "Bb" }, { number: "333", name: "A very long runner name here ok" }], "t");
writeFileSync("/private/tmp/claude-501/s/689440293091/scratchpad/out/many.pdf", many);
