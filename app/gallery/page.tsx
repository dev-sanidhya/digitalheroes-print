import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import DesignSvg from "@/components/DesignSvg";
import { effectiveShape, defaultSelection } from "@/lib/pricing";
import { Heading } from "@/components/ui";

export const metadata = { title: "Live work gallery - Digital Heroes Print" };

export default async function Gallery() {
  const { divisions, products, templates } = await getCatalog();
  const samples: Record<string, string>[] = [
    { number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" },
    { number: "87", name: "Priya Nair", class: "MASTERS", year: "2026" },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
      <Heading eyebrow="§ live work" title="Real print work," accent="by family." sub="Every tile below is rendered live by the same engine that produces our print files." />
      {divisions.map((d) => {
        const p = products.find((x) => x.division_id === d.id);
        if (!p) return null;
        const ts = templates.filter((t) => t.product_id === p.id);
        const shape = effectiveShape(p.config, defaultSelection(p.config));
        return (
          <section key={d.id} className="mb-10">
            <div className="mb-3 flex items-end justify-between border-b border-line pb-2">
              <h3 className="text-xl font-bold"><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: d.accent ?? "#6ea57f" }} />{d.name}</h3>
              <Link href={`/products/${p.slug}`} className="text-sm font-semibold text-copper">Start a project →</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ts.flatMap((t) => samples.map((s, i) => ({ t, s, i }))).map(({ t, s, i }) => (
                <Link href={`/products/${p.slug}`} key={t.id + i} className="tile card overflow-hidden">
                  <div className="grid h-40 place-items-center bg-ink-2 p-4" style={{ background: "#14162a" }}>
                    <DesignSvg design={t.design} shape={shape} radius={p.config.print.radius} bleed={p.config.print.bleed} values={s} className="max-h-full max-w-full drop-shadow-[0_8px_14px_rgba(0,0,0,.5)]" />
                  </div>
                  <div className="px-4 py-3 text-sm font-semibold">{t.name}<span className="ml-2 font-mono text-[10px] text-[#888]">{t.design.w}x{t.design.h}mm</span></div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
