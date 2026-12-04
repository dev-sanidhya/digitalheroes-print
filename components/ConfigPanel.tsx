"use client";
import { clampSelection, computePrice, money } from "@/lib/pricing";
import type { ProductConfig, Selection } from "@/lib/types";

export function ConfigPanel({ cfg, value, onChange, lockQty }: { cfg: ProductConfig; value: Selection; onChange: (s: Selection) => void; lockQty?: boolean }) {
  const set = (patch: Partial<Selection>) => onChange({ ...value, ...patch });
  const landscape = value.w >= value.h;
  const tiers = [...cfg.tiers].sort((a, b) => a.min - b.min);
  const activePreset = cfg.sizes.presets.find((p) => p.w === value.w && p.h === value.h);

  return (
    <div className="space-y-5">
      <div>
        <div className="label">Size (mm) - dynamic, any dimension</div>
        <div className="mb-2 flex flex-wrap gap-2">
          {cfg.sizes.presets.map((p) => (
            <button key={p.label} type="button" onClick={() => set({ w: landscape ? Math.max(p.w, p.h) : Math.min(p.w, p.h), h: landscape ? Math.min(p.w, p.h) : Math.max(p.w, p.h) })}
              className={`badge cursor-pointer ${activePreset?.label === p.label ? "badge-dark" : ""}`}>{p.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input aria-label="Width mm" type="number" className="input" value={value.w} min={cfg.sizes.min.w} onChange={(e) => set({ w: +e.target.value })} onBlur={() => onChange(clampSelection(cfg, value))} />
          <span className="text-[#888]">x</span>
          <input aria-label="Height mm" type="number" className="input" value={value.h} min={cfg.sizes.min.h} onChange={(e) => set({ h: +e.target.value })} onBlur={() => onChange(clampSelection(cfg, value))} />
          <button type="button" className="btn btn-ghost btn-sm" title="Rotate orientation" onClick={() => set({ w: value.h, h: value.w })}>⟳ {landscape ? "Landscape" : "Portrait"}</button>
        </div>
        <p className="mt-1 text-xs text-[#777]">Min {cfg.sizes.min.w}x{cfg.sizes.min.h} - max {cfg.sizes.max.w}x{cfg.sizes.max.h} mm</p>
      </div>

      <div>
        <label className="label" htmlFor="mat">Material</label>
        <select id="mat" className="input" value={value.material} onChange={(e) => set({ material: e.target.value })}>
          {cfg.materials.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>

      {cfg.options.map((g) => (
        <div key={g.id}>
          <div className="label">{g.label}</div>
          <div className="flex flex-wrap gap-2">
            {g.choices.map((c) => (
              <button key={c.id} type="button" onClick={() => set({ options: { ...value.options, [g.id]: c.id } })}
                className={`badge cursor-pointer !normal-case !tracking-normal ${value.options[g.id] === c.id ? "badge-dark" : ""}`}>
                {c.label}{c.add ? ` +${money(c.add)}` : ""}
              </button>
            ))}
          </div>
        </div>
      ))}

      <div>
        <label className="label" htmlFor="qty">Quantity</label>
        <div className="mb-2 flex flex-wrap gap-2">
          {cfg.quantity.presets.map((q) => (
            <button key={q} type="button" disabled={lockQty} onClick={() => set({ qty: q })} className={`badge cursor-pointer ${value.qty === q ? "badge-dark" : ""}`}>{q}</button>
          ))}
        </div>
        <input id="qty" type="number" className="input" disabled={lockQty} value={value.qty} min={cfg.quantity.min} max={cfg.quantity.max}
          onChange={(e) => set({ qty: +e.target.value })} onBlur={() => onChange(clampSelection(cfg, value))} />
        {lockQty && <p className="mt-1 text-xs text-[#777]">Quantity follows the rows in your CSV.</p>}
        {tiers.length > 0 && (
          <p className="mt-2 text-xs text-[#666b61]">Volume discounts: {tiers.map((t) => `${t.min}+ save ${Math.round(t.discount * 100)}%`).join(" - ")}</p>
        )}
      </div>
    </div>
  );
}

export function PriceCard({ cfg, value, dark }: { cfg: ProductConfig; value: Selection; dark?: boolean }) {
  const p = computePrice(cfg, clampSelection(cfg, value));
  return (
    <div className={`rounded-2xl p-5 ${dark ? "bg-ink text-cream" : "bg-forest text-cream"}`} aria-live="polite">
      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-sage">Instant price - VAT inclusive</div>
      <div className="mt-1 flex items-end gap-3">
        <div className="font-display text-4xl font-bold tabular-nums">{money(p.total_cents)}</div>
        <div className="pb-1 text-sm text-cream/70">{money(Math.round(p.line_cents / value.qty))} per unit</div>
      </div>
      <dl className="mt-3 space-y-1 border-t border-white/10 pt-3 text-sm text-cream/80">
        <div className="flex justify-between"><dt>{value.qty} x {money(p.unit_cents)}</dt><dd>{money(Math.round(p.unit_cents * value.qty))}</dd></div>
        {p.discount > 0 && <div className="flex justify-between text-sage"><dt>{p.discount_label}</dt><dd>-{money(Math.round(p.unit_cents * value.qty) - p.line_cents)}</dd></div>}
        {p.setup_cents > 0 && <div className="flex justify-between"><dt>Set-up</dt><dd>{money(p.setup_cents)}</dd></div>}
        <div className="flex justify-between"><dt>Delivery</dt><dd>{p.shipping_cents ? money(p.shipping_cents) : "Free"}</dd></div>
        <div className="flex justify-between text-cream/50"><dt>Includes VAT ({Math.round(p.vat_rate * 100)}%)</dt><dd>{money(p.vat_cents)}</dd></div>
      </dl>
      {p.next_tier && p.next_tier.saving_cents > 0 && (
        <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs text-cream/90">Order {p.next_tier.min}+ to save {Math.round(p.next_tier.discount * 100)}% - about {money(p.next_tier.saving_cents)} off at that quantity.</p>
      )}
    </div>
  );
}
