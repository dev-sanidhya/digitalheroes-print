import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import { computePrice, defaultSelection, money, effectiveShape } from "@/lib/pricing";
import DesignSvg from "@/components/DesignSvg";
import Calculator from "@/components/Calculator";
import { Heading } from "@/components/ui";

export default async function Home() {
  const { divisions, products, templates } = await getCatalog();
  const sample = { number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" };
  return (
    <>
      <section className="relative overflow-hidden bg-ink text-cream">
        <div className="grain absolute inset-0" />
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-forest" />
        <div className="absolute bottom-10 right-16 hidden h-16 w-16 rounded-full bg-copper md:block" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 md:px-6 md:py-28">
          <div className="eyebrow !text-sage">§ web-to-print platform · 2026</div>
          <h1 className="mt-4 max-w-4xl text-5xl font-bold leading-[1.02] md:text-7xl">
            Design it. Proof it. <span className="italic-accent">Print it.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-cream/75">Six print divisions, one platform. Configure any size, see your price instantly, design in the browser and approve a proof - we handle the rest.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#products" className="btn btn-primary">Browse the range →</Link>
            <Link href="#calculator" className="btn btn-ghost !border-white/25 !text-cream hover:!bg-white/10">Get an instant price</Link>
          </div>
          <dl className="mt-12 flex flex-wrap gap-x-8 gap-y-4 text-cream/70">
            {[["6", "product divisions"], ["Instant", "pricing, no quotes"], ["1-click", "reorder"]].map(([a, b]) => (
              <div key={b}><dt className="whitespace-nowrap font-display text-3xl font-bold text-cream">{a}</dt><dd className="font-mono text-[11px] uppercase tracking-[0.14em]">{b}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <section id="products" className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <Heading eyebrow="§ 04 · the six divisions" title="One catalogue," accent="no bloat." sub="Every range is a single flexible product - choose any size, material and quantity instead of hunting through dozens of near-identical SKUs." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((d, i) => {
            const p = products.find((x) => x.division_id === d.id);
            if (!p) return null;
            const t = templates.find((x) => x.product_id === p.id);
            const sel = defaultSelection(p.config);
            const from = computePrice(p.config, sel).total_cents;
            return (
              <Link key={d.id} href={`/products/${p.slug}`} className="tile card rise group overflow-hidden" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="grid h-44 place-items-center bg-ink-2 p-5" style={{ background: "#14162a" }}>
                  {t && <DesignSvg design={t.design} shape={effectiveShape(p.config, sel)} radius={p.config.print.radius} bleed={p.config.print.bleed} values={sample}
                    className="max-h-full max-w-full drop-shadow-[0_10px_16px_rgba(0,0,0,.5)] transition group-hover:scale-105" />}
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div><h3 className="text-xl font-bold">{d.name}</h3><p className="mt-1 text-sm text-[#5d6157]">{d.tagline}</p></div>
                    <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: d.accent ?? "#6ea57f" }} />
                  </div>
                  <div className="mt-4 flex items-center justify-between text-sm"><span className="font-mono text-[11px] uppercase tracking-wider text-[#777]">from {money(from)}</span><span className="font-semibold text-copper">Configure →</span></div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="calculator" className="bg-paper py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <Heading eyebrow="§ 05 · money in" title="Instant" accent="pricing." sub="Per-unit pricing by size, material and quantity - volume discounts applied automatically. All prices include VAT." />
          {products.length > 0 && <Calculator products={products} />}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
        <Heading eyebrow="the flow" title="From idea to" accent="doorstep." />
        <ol className="grid gap-4 md:grid-cols-4">
          {[["01", "Configure", "Pick size, material, finish and quantity. Price updates live."], ["02", "Design", "Edit inside the print area or upload finished artwork."], ["03", "Proof", "Approve a versioned proof - or request changes."], ["04", "Print & reorder", "We produce it; reorder from saved artwork in one click."]].map(([n, t, d]) => (
            <li key={n} className="card p-5"><div className="font-mono text-sm text-sage-dark">{n}</div><h3 className="mt-2 text-lg font-bold">{t}</h3><p className="mt-1 text-sm text-[#5d6157]">{d}</p></li>
          ))}
        </ol>
      </section>
    </>
  );
}
