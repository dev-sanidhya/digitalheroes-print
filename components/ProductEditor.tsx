"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/types";

export default function ProductEditor({ product, division, templates }: { product: Product; division: string; templates: { id: string; name: string; active: boolean }[] }) {
  const router = useRouter();
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description ?? "");
  const [active, setActive] = useState(product.active);
  const [pricing, setPricing] = useState(product.config.pricing);
  const [tiers, setTiers] = useState(product.config.tiers.map((t) => `${t.min}:${Math.round(t.discount * 100)}`).join(", "));
  const [json, setJson] = useState(JSON.stringify(product.config, null, 2));
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; s: string } | null>(null);

  async function save(useJson: boolean) {
    setMsg(null);
    let config = product.config;
    try {
      if (useJson) config = JSON.parse(json);
      else config = { ...product.config, pricing, tiers: tiers.split(",").map((s) => s.trim()).filter(Boolean).map((s) => { const [m, d] = s.split(":").map(Number); if (!m || isNaN(d)) throw new Error(`Bad tier "${s}" - use min:percent, e.g. 100:8`); return { min: m, discount: d / 100 }; }) };
    } catch (e) { return setMsg({ ok: false, s: (e as Error).message }); }
    const r = await fetch("/api/admin/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: product.id, name, description, active, config }) });
    const j = await r.json();
    setMsg({ ok: r.ok, s: r.ok ? "Saved - live on the storefront immediately." : j.error });
    if (r.ok) { setJson(JSON.stringify(config, null, 2)); router.refresh(); }
  }

  const num = (k: keyof typeof pricing) => (
    <div key={k}><label className="label">{k.replace("_", " ")} (pence)</label><input type="number" className="input" value={pricing[k]} onChange={(e) => setPricing({ ...pricing, [k]: +e.target.value })} /></div>
  );

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="badge">{division}</span><h3 className="text-lg font-bold">{product.name}</h3>
        <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Visible</label>
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)}>{open ? "Close" : "Edit"}</button>
      </div>
      {open && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 md:grid-cols-2"><div><label className="label">Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div><div><label className="label">Description</label><input className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></div></div>
          <div className="grid gap-3 sm:grid-cols-4">{(["base_unit", "per_m2", "min_unit", "setup"] as const).map(num)}</div>
          <div><label className="label">Volume discounts (min qty : % off, comma separated)</label><input className="input" value={tiers} onChange={(e) => setTiers(e.target.value)} /></div>
          <button className="btn btn-dark btn-sm" onClick={() => save(false)}>Save pricing &amp; details</button>
          <details className="rounded-lg bg-sage-soft p-3"><summary className="cursor-pointer text-sm font-semibold">Advanced: full configuration JSON (sizes, materials, options, print rules)</summary>
            <textarea className="input mt-3 h-64 font-mono !text-xs" value={json} onChange={(e) => setJson(e.target.value)} spellCheck={false} />
            <button className="btn btn-dark btn-sm mt-2" onClick={() => save(true)}>Save JSON</button></details>
          <div>
            <div className="label">Templates (add new ones from the designer: open the product, edit, press &quot;Save as template&quot;)</div>
            <ul className="divide-y divide-line text-sm">{templates.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2"><span>{t.name} {!t.active && <span className="badge badge-warn">hidden</span>}</span>
                <span className="flex gap-2"><button className="btn btn-ghost btn-sm" onClick={async () => { await fetch("/api/admin/templates", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, active: !t.active }) }); router.refresh(); }}>{t.active ? "Hide" : "Show"}</button>
                  <button className="btn btn-ghost btn-sm !text-[#b3261e]" onClick={async () => { if (confirm("Delete template?")) { await fetch(`/api/admin/templates?id=${t.id}`, { method: "DELETE" }); router.refresh(); } }}>Delete</button></span></li>))}</ul>
          </div>
        </div>
      )}
      {msg && <p role="status" className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-sage-soft text-sage-dark" : "bg-[#fdecea] text-[#b3261e]"}`}>{msg.s}</p>}
    </section>
  );
}
