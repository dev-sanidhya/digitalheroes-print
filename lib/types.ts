// Shared types - used by the browser (configurator, designer) and the server (pricing, print files).

export type FontKey = "inter" | "inter-bold" | "grotesk" | "serif" | "bebas" | "mono";

export interface FontDef {
  key: FontKey;
  label: string;
  family: string; // CSS family name
  file: string; // file in /public/fonts
}

export type FitMode = "none" | "shrink" | "fill";

export interface TextFit {
  mode: FitMode; // shrink: only reduce to fit. fill: grow or shrink to fill the box
  min: number; // pt
  max: number; // pt
  minTracking?: number; // thousandths of an em - tracking may tighten this far once min size is hit
}

export interface DesignElement {
  id: string;
  type: "text" | "image" | "rect";
  // box in mm, origin = trim top-left (bleed is negative space). rotation about box centre.
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number; // degrees, clockwise
  // text
  text?: string; // may contain {{tokens}} for CSV variable data
  font?: FontKey;
  size?: number; // pt (requested size)
  color?: string;
  align?: "left" | "center" | "right";
  tracking?: number; // thousandths of an em
  fit?: TextFit;
  // image
  path?: string; // storage path in the "uploads" bucket
  ratio?: number; // w / h
  // rect
  fill?: string;
  stroke?: string;
  strokeW?: number;
  radius?: number;
  locked?: boolean;
}

export interface Design {
  v: 1;
  w: number; // trim width mm
  h: number; // trim height mm
  bg: string;
  elements: DesignElement[];
}

export interface SizePreset {
  label: string;
  w: number;
  h: number;
}

export interface OptionChoice {
  id: string;
  label: string;
  add: number; // pence per unit (VAT incl.)
  shape?: PrintShape; // choosing this changes the cut / print shape
}

export interface OptionGroup {
  id: string;
  label: string;
  choices: OptionChoice[];
}

export interface Material {
  id: string;
  label: string;
  mult: number;
  note?: string;
}

export type PrintShape = "rect" | "rounded" | "circle";

export interface ProductConfig {
  sizes: {
    presets: SizePreset[];
    min: { w: number; h: number };
    max: { w: number; h: number };
    default: { w: number; h: number };
  };
  materials: Material[];
  options: OptionGroup[];
  pricing: {
    base_unit: number; // pence per unit flat part
    per_m2: number; // pence per square metre
    min_unit: number; // minimum price per unit before material multiplier
    setup: number; // one-off setup, pence
  };
  tiers: { min: number; discount: number }[]; // volume discounts
  quantity: { min: number; max: number; default: number; presets: number[] };
  print: {
    bleed: number; // mm
    safe: number; // mm - print area inset from trim
    dpi: number; // PNG output resolution
    shape: PrintShape;
    radius: number; // mm, for rounded
    cutline?: boolean; // draw a vector cut contour in the print PDF
  };
  variable_data: boolean;
  bg_default?: string;
  ink_note?: string;
}

export interface Selection {
  w: number;
  h: number;
  material: string;
  options: Record<string, string>;
  qty: number;
}

export interface PriceBreakdown {
  unit_cents: number; // per unit after material + options, before discount
  discount: number; // 0..1
  discount_label: string | null;
  line_cents: number; // qty * unit after discount
  setup_cents: number;
  subtotal_cents: number; // VAT-inclusive goods total
  shipping_cents: number;
  total_cents: number; // VAT-inclusive grand total
  vat_cents: number; // VAT contained in total
  vat_rate: number;
  next_tier: { min: number; discount: number; saving_cents: number } | null;
  area_m2: number;
}

export const ORDER_STATUSES = ["quote", "order", "artwork", "proof", "production", "completed"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Product {
  id: string;
  division_id: string;
  slug: string;
  name: string;
  description: string | null;
  config: ProductConfig;
  active: boolean;
  sort: number;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  accent: string | null;
  sort: number;
}

export interface Template {
  id: string;
  product_id: string;
  name: string;
  design: Design;
}
