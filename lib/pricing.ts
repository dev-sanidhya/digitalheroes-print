import type { PriceBreakdown, ProductConfig, Selection } from "./types";

export const VAT_RATE = 0.2;
export const SHIPPING = { flat: 495, free_over: 7500 }; // pence, VAT-inclusive

/**
 * Single pricing function shared by the browser (live calculator) and the server
 * (authoritative total at checkout). Prices are VAT-inclusive pence.
 */
export function clampSelection(cfg: ProductConfig, s: Selection): Selection {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));
  const swap = s.w < s.h && cfg.sizes.max.w > cfg.sizes.max.h; // orientation handled by caller; keep dims within either orientation
  void swap;
  const maxLong = Math.max(cfg.sizes.max.w, cfg.sizes.max.h);
  const maxShort = Math.min(cfg.sizes.max.w, cfg.sizes.max.h);
  const minLong = Math.max(cfg.sizes.min.w, cfg.sizes.min.h);
  const minShort = Math.min(cfg.sizes.min.w, cfg.sizes.min.h);
  const long = Math.max(s.w, s.h);
  const short = Math.min(s.w, s.h);
  const landscape = s.w >= s.h;
  const L = clamp(long, minLong, maxLong);
  const S = clamp(short, minShort, maxShort);
  return {
    ...s,
    w: Math.round((landscape ? L : S) * 10) / 10,
    h: Math.round((landscape ? S : L) * 10) / 10,
    qty: Math.round(clamp(s.qty, cfg.quantity.min, cfg.quantity.max)),
  };
}

export function discountFor(cfg: ProductConfig, qty: number) {
  let d = 0;
  for (const t of cfg.tiers) if (qty >= t.min && t.discount > d) d = t.discount;
  return d;
}

export function computePrice(cfg: ProductConfig, input: Selection): PriceBreakdown {
  const s = clampSelection(cfg, input);
  const area_m2 = (s.w * s.h) / 1_000_000;
  const material = cfg.materials.find((m) => m.id === s.material) ?? cfg.materials[0];
  const optAdd = cfg.options.reduce((sum, g) => {
    const c = g.choices.find((c) => c.id === s.options[g.id]) ?? g.choices[0];
    return sum + (c?.add ?? 0);
  }, 0);

  const raw = Math.max(cfg.pricing.min_unit, cfg.pricing.base_unit + area_m2 * cfg.pricing.per_m2);
  const unit = raw * (material?.mult ?? 1) + optAdd;
  const discount = discountFor(cfg, s.qty);
  const line = Math.round(unit * s.qty * (1 - discount));
  const setup = cfg.pricing.setup;
  const subtotal = line + setup;
  const shipping = subtotal >= SHIPPING.free_over ? 0 : SHIPPING.flat;
  const total = subtotal + shipping;
  const vat = Math.round(total - total / (1 + VAT_RATE));

  const upcoming = [...cfg.tiers].sort((a, b) => a.min - b.min).find((t) => t.min > s.qty);
  let next_tier: PriceBreakdown["next_tier"] = null;
  if (upcoming) {
    const nextLine = Math.round(unit * upcoming.min * (1 - upcoming.discount));
    const nowLine = Math.round(unit * upcoming.min * (1 - discount));
    next_tier = { min: upcoming.min, discount: upcoming.discount, saving_cents: Math.max(0, nowLine - nextLine) };
  }

  return {
    unit_cents: Math.round(unit),
    discount,
    discount_label: discount > 0 ? `${Math.round(discount * 100)}% volume discount` : null,
    line_cents: line,
    setup_cents: setup,
    subtotal_cents: subtotal,
    shipping_cents: shipping,
    total_cents: total,
    vat_cents: vat,
    vat_rate: VAT_RATE,
    next_tier,
    area_m2,
  };
}

export function money(cents: number, currency = "GBP") {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}

/** Effective print shape for a selection - an option choice may override the product default. */
export function effectiveShape(cfg: ProductConfig, s: Pick<Selection, "options">) {
  for (const g of cfg.options) {
    const c = g.choices.find((c) => c.id === s.options[g.id]);
    if (c?.shape) return c.shape;
  }
  return cfg.print.shape;
}

export function defaultSelection(cfg: ProductConfig): Selection {
  return {
    w: cfg.sizes.default.w,
    h: cfg.sizes.default.h,
    material: cfg.materials[0].id,
    options: Object.fromEntries(cfg.options.map((g) => [g.id, g.choices[0].id])),
    qty: cfg.quantity.default,
  };
}
