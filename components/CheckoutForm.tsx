"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DesignSvg from "./DesignSvg";
import { PriceCard } from "./ConfigPanel";
import { effectiveShape } from "@/lib/pricing";
import type { Design, Product, Selection } from "@/lib/types";

interface Draft { source: "designer" | "upload"; design?: Design; sel: Selection; csv?: { path?: string; total: number; name: string }; savedId?: string | null; name?: string; artwork_path?: string; artwork_name?: string }

export default function CheckoutForm({ product, profile }: { product: Product; profile: { name: string; phone: string; address: Record<string, string> } }) {
  const router = useRouter();
  const cfg = product.config;
  const [draft, setDraft] = useState<Draft | null | undefined>(undefined);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  useEffect(() => {
    try { setDraft(JSON.parse(localStorage.getItem(`dh:draft:${product.slug}`) ?? "null")); } catch { setDraft(null); }
  }, [product.slug]);

  if (draft === undefined) return <div className="p-16 text-center text-[#777]">Loading…</div>;
  if (!draft) return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">Nothing to check out yet</h1>
      <p className="mt-2 text-[#666b61]">Configure a product and finish your design first.</p>
      <Link href={`/products/${product.slug}`} className="btn btn-primary mt-6">Configure {product.name}</Link>
    </div>
  );

  const qty = draft.csv ? Math.max(draft.sel.qty, draft.csv.total) : draft.sel.qty;
  const sel = { ...draft.sel, qty };
  const shape = effectiveShape(cfg, sel);
  const a = profile.address;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    setErr(""); setBusy(true);
    const f = new FormData(e.currentTarget);
    const shipping = { name: f.get("name"), line1: f.get("line1"), line2: f.get("line2"), city: f.get("city"), postcode: f.get("postcode"), country: "United Kingdom" };
    try {
      let designId: string | null = draft.savedId ?? null;
      if (draft.source === "designer" && draft.design) {
        const r = await fetch("/api/designs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: designId, product_id: product.id, name: draft.name ?? "Untitled design", design: draft.design, config: draft.sel, csv_path: draft.csv?.path, csv_rows: draft.csv?.total }) });
        if (r.ok) designId = (await r.json()).design.id;
      }
      const r = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        product_id: product.id, selection: sel, source: draft.source, design: draft.design, design_id: designId,
        artwork_path: draft.artwork_path, artwork_name: draft.artwork_name, csv_path: draft.csv?.path, csv_rows: draft.csv?.total, shipping, phone: f.get("phone"),
      }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      localStorage.removeItem(`dh:draft:${product.slug}`);
      router.push(`/orders/${j.order.id}/pay`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <div className="eyebrow mb-2">§ checkout</div>
      <h1 className="mb-6 text-4xl font-bold">Delivery <span className="italic-accent">details.</span></h1>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="name">Full name</label><input id="name" name="name" required className="input" defaultValue={a.name ?? profile.name} /></div>
            <div><label className="label" htmlFor="phone">Phone</label><input id="phone" name="phone" className="input" defaultValue={profile.phone} /></div>
          </div>
          <div><label className="label" htmlFor="line1">Address</label><input id="line1" name="line1" required className="input" defaultValue={a.line1} /></div>
          <div><label className="label" htmlFor="line2">Address line 2</label><input id="line2" name="line2" className="input" defaultValue={a.line2} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="city">Town / city</label><input id="city" name="city" required className="input" defaultValue={a.city} /></div>
            <div><label className="label" htmlFor="postcode">Postcode</label><input id="postcode" name="postcode" required className="input" defaultValue={a.postcode} /></div>
          </div>
          {err && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Creating your order…" : "Continue to payment →"}</button>
          <p className="text-center text-xs text-[#777]">VAT-inclusive total shown at right. Final price is confirmed server-side before you pay.</p>
        </form>
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="grid h-52 place-items-center p-4" style={{ background: "#14162a" }}>
              {draft.design ? <DesignSvg design={draft.design} shape={shape} radius={cfg.print.radius} bleed={cfg.print.bleed} values={{ number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" }} proofMask className="max-h-full max-w-full" />
                : <div className="text-center text-cream"><div className="text-3xl">📎</div><div className="mt-1 text-sm">{draft.artwork_name}</div></div>}
            </div>
            <div className="p-4 text-sm"><b>{product.name}</b><br />{sel.w} x {sel.h} mm - {cfg.materials.find((m) => m.id === sel.material)?.label} - qty {qty}{draft.csv ? ` (${draft.csv.total} CSV rows)` : ""}</div>
          </div>
          <PriceCard cfg={cfg} value={sel} />
        </div>
      </div>
    </div>
  );
}
