"use client";
import { useState } from "react";
import Link from "next/link";
import { ConfigPanel, PriceCard } from "./ConfigPanel";
import { defaultSelection } from "@/lib/pricing";
import type { Product, Selection } from "@/lib/types";

/** Public instant-price calculator on the home page. */
export default function Calculator({ products }: { products: Product[] }) {
  const [slug, setSlug] = useState(products[0].slug);
  const product = products.find((p) => p.slug === slug)!;
  const [sel, setSel] = useState<Selection>(() => defaultSelection(product.config));
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="card p-5">
        <label className="label" htmlFor="calc-product">Product</label>
        <select id="calc-product" className="input mb-5" value={slug} onChange={(e) => { setSlug(e.target.value); setSel(defaultSelection(products.find((p) => p.slug === e.target.value)!.config)); }}>
          {products.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
        </select>
        <ConfigPanel cfg={product.config} value={sel} onChange={setSel} />
      </div>
      <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <PriceCard cfg={product.config} value={sel} dark />
        <Link href={`/products/${product.slug}`} className="btn btn-primary w-full">Configure &amp; design this →</Link>
      </div>
    </div>
  );
}
