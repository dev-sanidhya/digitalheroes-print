// Catalogue seed: 6 divisions, one flexible parameter-driven product each, plus starter templates.
// Prices are VAT-inclusive pence. Sizes in mm.

const el = (id, type, x, y, w, h, extra = {}) => ({ id, type, x, y, w, h, rotation: 0, ...extra });
const text = (id, t, x, y, w, h, o = {}) =>
  el(id, "text", x, y, w, h, {
    text: t, font: "inter-bold", size: 14, color: "#111111", align: "center", tracking: 0,
    fit: { mode: "shrink", min: 5, max: 200 }, ...o,
  });
const rect = (id, x, y, w, h, fill, o = {}) => el(id, "rect", x, y, w, h, { fill, ...o });
const design = (w, h, bg, elements) => ({ v: 1, w, h, bg, elements });

export const divisions = [
  { slug: "labels-stickers", name: "Labels & Stickers", tagline: "Die-cut, roll and sheet labels in any size.", accent: "#6ea57f", sort: 1 },
  { slug: "race-numbers", name: "Race & Event Numbers", tagline: "Bibs with variable data, one file per runner.", accent: "#b87a45", sort: 2 },
  { slug: "mtb-boards", name: "MTB Boards", tagline: "Tough number boards for bikes and events.", accent: "#d9a441", sort: 3 },
  { slug: "stamps", name: "Stamps", tagline: "Self-inking and pre-inked, made to measure.", accent: "#5f8fb4", sort: 4 },
  { slug: "trophies", name: "Trophies", tagline: "Engraved plates, tags and awards.", accent: "#c0a062", sort: 5 },
  { slug: "laser-cut", name: "Laser-cut Work", tagline: "Signs, shapes and plaques cut to your file.", accent: "#a56e8c", sort: 6 },
];

const tiers = (a) => a.map(([min, d]) => ({ min, discount: d }));

export const products = [
  {
    division: "labels-stickers", slug: "custom-labels", name: "Custom Labels & Stickers",
    description: "One flexible product for every label: choose any size, material and finish. Volume pricing from 100 units.",
    config: {
      sizes: { presets: [{ label: "Small 50x30", w: 50, h: 30 }, { label: "Standard 80x50", w: 80, h: 50 }, { label: "Large 120x80", w: 120, h: 80 }, { label: "Square 60x60", w: 60, h: 60 }], min: { w: 10, h: 10 }, max: { w: 400, h: 400 }, default: { w: 80, h: 50 } },
      materials: [
        { id: "gloss", label: "Gloss vinyl", mult: 1 }, { id: "matt", label: "Matt vinyl", mult: 1.05 },
        { id: "clear", label: "Clear polyester", mult: 1.35 }, { id: "kraft", label: "Kraft paper", mult: 0.9 },
        { id: "holo", label: "Holographic", mult: 1.8 },
      ],
      options: [{ id: "lam", label: "Lamination", choices: [{ id: "none", label: "None", add: 0 }, { id: "gloss", label: "Gloss laminate", add: 2 }, { id: "matt", label: "Matt laminate", add: 2 }] }],
      pricing: { base_unit: 4, per_m2: 4200, min_unit: 9, setup: 450 },
      tiers: tiers([[100, 0.08], [250, 0.15], [500, 0.22], [1000, 0.3]]),
      quantity: { min: 10, max: 20000, default: 100, presets: [50, 100, 250, 500, 1000] },
      print: { bleed: 3, safe: 2, dpi: 300, shape: "rounded", radius: 3, cutline: true },
      variable_data: false,
    },
    templates: [
      { name: "Brand label", design: design(80, 50, "#f4f0e8", [
        rect("r1", 0, 0, 16, 50, "#1b2a2a", { locked: true }),
        text("t1", "YOUR BRAND", 20, 8, 56, 18, { font: "grotesk", size: 26, align: "left", color: "#1b2a2a" }),
        text("t2", "Handmade in small batches", 20, 28, 56, 8, { font: "serif", size: 11, align: "left", color: "#6ea57f", fit: { mode: "shrink", min: 5, max: 14 } }),
        text("t3", "yourbrand.co.uk", 20, 38, 56, 6, { font: "mono", size: 8, align: "left", color: "#444444", fit: { mode: "shrink", min: 4, max: 8 } }),
      ]) },
      { name: "Product label", design: design(80, 50, "#ffffff", [
        text("t1", "SMALL BATCH", 4, 4, 72, 8, { font: "mono", size: 8, color: "#b87a45", fit: { mode: "shrink", min: 4, max: 9 } }),
        text("t2", "Hot Sauce No.7", 4, 14, 72, 18, { font: "bebas", size: 40, color: "#111111", fit: { mode: "fill", min: 8, max: 60 } }),
        text("t3", "Net 150ml - Best before 12/2027", 4, 36, 72, 8, { font: "inter", size: 8, color: "#555555", fit: { mode: "shrink", min: 4, max: 9 } }),
      ]) },
    ],
  },
  {
    division: "race-numbers", slug: "race-numbers", name: "Race & Event Numbers",
    description: "Tear-resistant bibs with CSV variable data - upload a spreadsheet and get one print file per runner.",
    config: {
      sizes: { presets: [{ label: "A5 landscape 210x148", w: 210, h: 148 }, { label: "A4 landscape 297x210", w: 297, h: 210 }, { label: "Compact 150x100", w: 150, h: 100 }], min: { w: 100, h: 70 }, max: { w: 300, h: 250 }, default: { w: 210, h: 148 } },
      materials: [{ id: "tyvek", label: "Tyvek", mult: 1 }, { id: "synth", label: "Synthetic paper", mult: 1.3 }, { id: "poly", label: "Waterproof polyester", mult: 1.6 }],
      options: [{ id: "fix", label: "Fixings", choices: [{ id: "none", label: "None", add: 0 }, { id: "pins", label: "4 pin holes", add: 3 }, { id: "tear", label: "Perforated tear-off", add: 6 }] }],
      pricing: { base_unit: 18, per_m2: 900, min_unit: 22, setup: 600 },
      tiers: tiers([[100, 0.1], [250, 0.18], [500, 0.25], [1000, 0.32]]),
      quantity: { min: 10, max: 10000, default: 100, presets: [50, 100, 250, 500, 1000] },
      print: { bleed: 3, safe: 5, dpi: 300, shape: "rect", radius: 0, cutline: false },
      variable_data: true,
    },
    templates: [
      { name: "Classic bib", design: design(210, 148, "#ffffff", [
        text("name", "{{name}}", 10, 8, 190, 20, { font: "grotesk", size: 36, color: "#111111", fit: { mode: "shrink", min: 10, max: 48 } }),
        text("num", "{{number}}", 10, 30, 190, 82, { font: "bebas", size: 300, color: "#111111", fit: { mode: "fill", min: 40, max: 420 } }),
        rect("bar", 0, 118, 210, 30, "#1b2a2a", { locked: true }),
        text("ev", "CITY 10K - 2026", 10, 122, 190, 20, { font: "grotesk", size: 28, color: "#ffffff", fit: { mode: "shrink", min: 8, max: 34 } }),
      ]) },
      { name: "Night run", design: design(210, 148, "#0a0b16", [
        text("num", "{{number}}", 10, 12, 190, 90, { font: "bebas", size: 320, color: "#6ea57f", fit: { mode: "fill", min: 40, max: 420 } }),
        text("name", "{{name}}", 10, 106, 190, 18, { font: "mono", size: 28, color: "#f4f0e8", fit: { mode: "shrink", min: 8, max: 30 } }),
        text("ev", "MOONLIGHT 5K", 10, 126, 190, 12, { font: "inter-bold", size: 16, color: "#b87a45", tracking: 120, fit: { mode: "shrink", min: 6, max: 20, minTracking: 0 } }),
      ]) },
    ],
  },
  {
    division: "mtb-boards", slug: "mtb-number-boards", name: "MTB Number Boards",
    description: "UV-stable boards for handlebars and plates. Variable data supported for whole fields.",
    config: {
      sizes: { presets: [{ label: "Landscape 230x190", w: 230, h: 190 }, { label: "Portrait 190x230", w: 190, h: 230 }, { label: "Mini 160x130", w: 160, h: 130 }], min: { w: 120, h: 100 }, max: { w: 300, h: 300 }, default: { w: 230, h: 190 } },
      materials: [{ id: "cor", label: "Corrugated plastic 4mm", mult: 1 }, { id: "uv", label: "UV-stable board 5mm", mult: 1.25 }, { id: "acm", label: "Aluminium composite 3mm", mult: 2.2 }],
      options: [{ id: "mount", label: "Mounting", choices: [{ id: "none", label: "None", add: 0 }, { id: "ties", label: "Cable-tie holes", add: 8 }, { id: "velcro", label: "Velcro tabs", add: 25 }] }],
      pricing: { base_unit: 95, per_m2: 5200, min_unit: 140, setup: 800 },
      tiers: tiers([[25, 0.06], [50, 0.1], [100, 0.18], [250, 0.26]]),
      quantity: { min: 5, max: 5000, default: 50, presets: [25, 50, 100, 250] },
      print: { bleed: 3, safe: 6, dpi: 300, shape: "rounded", radius: 14, cutline: true },
      variable_data: true,
    },
    templates: [
      { name: "Yellow number board", design: design(230, 190, "#f2c230", [
        text("num", "{{number}}", 14, 14, 202, 120, { font: "bebas", size: 400, color: "#111111", fit: { mode: "fill", min: 60, max: 600 } }),
        text("cls", "{{class}}", 14, 140, 202, 34, { font: "grotesk", size: 40, color: "#111111", fit: { mode: "shrink", min: 10, max: 50 } }),
      ]) },
      { name: "Enduro white", design: design(230, 190, "#ffffff", [
        rect("band", 0, 0, 230, 38, "#111111", { locked: true }),
        text("ev", "ENDURO SERIES R3", 14, 8, 202, 24, { font: "grotesk", size: 28, color: "#f2c230", fit: { mode: "shrink", min: 8, max: 34 } }),
        text("num", "{{number}}", 14, 44, 202, 130, { font: "bebas", size: 400, color: "#111111", fit: { mode: "fill", min: 60, max: 600 } }),
      ]) },
    ],
  },
  {
    division: "stamps", slug: "custom-stamps", name: "Custom Stamps",
    description: "Self-inking, pre-inked and traditional stamps in rectangle or round, made to your exact size.",
    config: {
      sizes: { presets: [{ label: "38 x 14", w: 38, h: 14 }, { label: "47 x 18", w: 47, h: 18 }, { label: "58 x 22", w: 58, h: 22 }, { label: "70 x 25", w: 70, h: 25 }, { label: "Round 40", w: 40, h: 40 }], min: { w: 15, h: 10 }, max: { w: 100, h: 100 }, default: { w: 47, h: 18 } },
      materials: [{ id: "self", label: "Self-inking", mult: 1 }, { id: "pre", label: "Pre-inked", mult: 1.6 }, { id: "rubber", label: "Traditional rubber", mult: 0.75 }],
      options: [
        { id: "shape", label: "Shape", choices: [{ id: "rect", label: "Rectangle", add: 0, shape: "rect" }, { id: "round", label: "Round", add: 0, shape: "circle" }] },
        { id: "ink", label: "Ink colour", choices: [{ id: "black", label: "Black", add: 0 }, { id: "blue", label: "Blue", add: 0 }, { id: "red", label: "Red", add: 0 }, { id: "green", label: "Green", add: 0 }] },
      ],
      pricing: { base_unit: 600, per_m2: 250000, min_unit: 700, setup: 0 },
      tiers: tiers([[10, 0.05], [25, 0.1], [50, 0.15]]),
      quantity: { min: 1, max: 500, default: 1, presets: [1, 5, 10, 25] },
      print: { bleed: 1, safe: 1.5, dpi: 600, shape: "rect", radius: 0, cutline: true },
      variable_data: false,
    },
    templates: [
      { name: "Address stamp", design: design(47, 18, "#ffffff", [
        text("l1", "Smith & Co Ltd", 2, 1.8, 43, 5.4, { font: "grotesk", size: 9, align: "left", color: "#000000", fit: { mode: "shrink", min: 4, max: 10 } }),
        text("l2", "12 High Street, Leeds", 2, 7.4, 43, 4.2, { font: "inter", size: 7, align: "left", color: "#000000", fit: { mode: "shrink", min: 3, max: 8 } }),
        text("l3", "LS1 4AB - 0113 000 0000", 2, 12, 43, 4, { font: "inter", size: 6, align: "left", color: "#000000", fit: { mode: "shrink", min: 3, max: 7 } }),
      ]) },
      { name: "Approved stamp", design: design(47, 18, "#ffffff", [
        rect("frame", 1.8, 1.8, 43.4, 14.4, "transparent", { stroke: "#000000", strokeW: 0.5, radius: 1.5 }),
        text("l1", "APPROVED", 4, 3.5, 39, 11, { font: "bebas", size: 30, color: "#000000", tracking: 60, fit: { mode: "fill", min: 6, max: 40, minTracking: 0 } }),
      ]) },
    ],
  },
  {
    division: "trophies", slug: "engraved-plates", name: "Trophy Plates & Tags",
    description: "Engraved plates for trophies, awards and plaques in metal, acrylic or wood.",
    config: {
      sizes: { presets: [{ label: "Tag 60x25", w: 60, h: 25 }, { label: "Plate 100x40", w: 100, h: 40 }, { label: "Plate 150x60", w: 150, h: 60 }, { label: "Plaque 200x80", w: 200, h: 80 }], min: { w: 30, h: 15 }, max: { w: 300, h: 200 }, default: { w: 100, h: 40 } },
      materials: [{ id: "brass", label: "Brass", mult: 1 }, { id: "alu", label: "Anodised aluminium", mult: 0.8 }, { id: "acrylic", label: "Black acrylic", mult: 0.7 }, { id: "walnut", label: "Walnut wood", mult: 1.4 }, { id: "slate", label: "Slate", mult: 1.6 }],
      options: [{ id: "mount", label: "Mounting", choices: [{ id: "adhesive", label: "Adhesive back", add: 0 }, { id: "screws", label: "Screw holes", add: 15 }] }],
      pricing: { base_unit: 450, per_m2: 400000, min_unit: 500, setup: 500 },
      tiers: tiers([[5, 0.05], [10, 0.1], [25, 0.18], [50, 0.25]]),
      quantity: { min: 1, max: 1000, default: 1, presets: [1, 5, 10, 25] },
      print: { bleed: 1, safe: 2.5, dpi: 600, shape: "rounded", radius: 2, cutline: true },
      variable_data: true,
    },
    templates: [
      { name: "Winner plate", design: design(100, 40, "#d9b76a", [
        text("t1", "CHAMPION", 5, 4, 90, 16, { font: "serif", size: 40, color: "#2a1d08", fit: { mode: "shrink", min: 8, max: 48 } }),
        text("t2", "{{name}}", 5, 21, 90, 9, { font: "grotesk", size: 18, color: "#2a1d08", fit: { mode: "shrink", min: 6, max: 22 } }),
        text("t3", "Summer League 2026", 5, 31, 90, 5, { font: "inter", size: 9, color: "#2a1d08", fit: { mode: "shrink", min: 4, max: 10 } }),
      ]) },
      { name: "Black acrylic tag", design: design(100, 40, "#111111", [
        text("t1", "BEST IN CLASS", 5, 6, 90, 18, { font: "bebas", size: 60, color: "#f4f0e8", tracking: 80, fit: { mode: "fill", min: 8, max: 70, minTracking: 0 } }),
        text("t2", "{{name}} - {{year}}", 5, 27, 90, 8, { font: "mono", size: 12, color: "#6ea57f", fit: { mode: "shrink", min: 5, max: 14 } }),
      ]) },
    ],
  },
  {
    division: "laser-cut", slug: "laser-cut-shapes", name: "Laser-cut Signs & Shapes",
    description: "Engrave and cut wood or acrylic to any outline. Pick your shape, material and size.",
    config: {
      sizes: { presets: [{ label: "100 x 100", w: 100, h: 100 }, { label: "150 x 150", w: 150, h: 150 }, { label: "200 x 300", w: 200, h: 300 }], min: { w: 20, h: 20 }, max: { w: 600, h: 600 }, default: { w: 150, h: 150 } },
      materials: [{ id: "birch", label: "Birch ply 3mm", mult: 1 }, { id: "mdf", label: "MDF 3mm", mult: 0.8 }, { id: "acr-black", label: "Black acrylic 3mm", mult: 1.5 }, { id: "acr-clear", label: "Clear acrylic 3mm", mult: 1.4 }, { id: "mirror", label: "Mirror acrylic 3mm", mult: 1.9 }],
      options: [
        { id: "shape", label: "Cut shape", choices: [{ id: "rect", label: "Rectangle", add: 0, shape: "rect" }, { id: "rounded", label: "Rounded", add: 0, shape: "rounded" }, { id: "circle", label: "Circle", add: 0, shape: "circle" }] },
        { id: "finish", label: "Finish", choices: [{ id: "engrave", label: "Engraved", add: 0 }, { id: "paint", label: "Engrave + colour fill", add: 18 }] },
      ],
      pricing: { base_unit: 120, per_m2: 18000, min_unit: 250, setup: 700 },
      tiers: tiers([[10, 0.06], [50, 0.14], [100, 0.22], [250, 0.3]]),
      quantity: { min: 1, max: 2000, default: 1, presets: [1, 10, 50, 100] },
      print: { bleed: 2, safe: 4, dpi: 300, shape: "rounded", radius: 8, cutline: true },
      variable_data: false,
    },
    templates: [
      { name: "House sign", design: design(150, 150, "#d8b98a", [
        text("t1", "THE", 10, 20, 130, 14, { font: "inter-bold", size: 18, color: "#3a2613", tracking: 300, fit: { mode: "shrink", min: 6, max: 24, minTracking: 0 } }),
        text("t2", "WILLOWS", 10, 38, 130, 50, { font: "serif", size: 80, color: "#3a2613", fit: { mode: "fill", min: 10, max: 120 } }),
        text("t3", "EST. 1998", 10, 98, 130, 14, { font: "mono", size: 14, color: "#3a2613", fit: { mode: "shrink", min: 6, max: 18 } }),
      ]) },
      { name: "Name plaque", design: design(150, 150, "#111111", [
        text("t1", "Maya", 12, 40, 126, 60, { font: "serif", size: 100, color: "#f4f0e8", fit: { mode: "fill", min: 12, max: 140 } }),
        text("t2", "Maker of things", 12, 104, 126, 14, { font: "inter", size: 14, color: "#6ea57f", fit: { mode: "shrink", min: 5, max: 16 } }),
      ]) },
    ],
  },
];
