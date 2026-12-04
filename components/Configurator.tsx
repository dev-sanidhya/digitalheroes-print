"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DesignSvg from "./DesignSvg";
import { ConfigPanel, PriceCard } from "./ConfigPanel";
import { adaptDesign } from "@/lib/geometry";
import { clampSelection, defaultSelection, effectiveShape } from "@/lib/pricing";
import type { Product, Selection, Template } from "@/lib/types";

export default function Configurator({ product, templates }: { product: Product; templates: Template[] }) {
  const router = useRouter();
  const cfg = product.config;
  const [sel, setSel] = useState<Selection>(() => defaultSelection(cfg));
  const [tpl, setTpl] = useState(templates[0]?.id);

  useEffect(() => {
    try { const s = JSON.parse(sessionStorage.getItem(`dh:cfg:${product.slug}`) ?? "null"); if (s?.sel) { setSel(s.sel); if (s.tpl) setTpl(s.tpl); } } catch {}
  }, [product.slug]);

  const clamped = clampSelection(cfg, sel);
  const shape = effectiveShape(cfg, sel);
  const template = templates.find((t) => t.id === tpl) ?? templates[0];
  const preview = useMemo(() => (template ? adaptDesign(template.design, clamped.w, clamped.h) : null), [template, clamped.w, clamped.h]);
  const sample = { number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" };

  const go = (mode: "designer" | "upload") => {
    sessionStorage.setItem(`dh:cfg:${product.slug}`, JSON.stringify({ sel: clamped, tpl }));
    localStorage.removeItem(`dh:draft:${product.slug}`);
    router.push(`/design/${product.slug}${mode === "upload" ? "?mode=upload" : ""}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
      <div className="space-y-4">
        <div className="card grain flex min-h-[340px] items-center justify-center bg-ink-2 p-6 md:p-10" style={{ background: "#14162a" }}>
          {preview && (
            <DesignSvg design={preview} shape={shape} radius={cfg.print.radius} bleed={cfg.print.bleed} values={sample} proofMask
              className="max-h-[420px] w-full drop-shadow-[0_20px_30px_rgba(0,0,0,.5)]" />
          )}
        </div>
        <div className="eyebrow">Starting points - live preview at {clamped.w} x {clamped.h} mm</div>
        <div className="flex flex-wrap gap-3">
          {templates.map((t) => (
            <button key={t.id} onClick={() => setTpl(t.id)} className={`card w-32 overflow-hidden p-2 text-left transition ${t.id === tpl ? "!border-copper ring-2 ring-copper/30" : "hover:border-sage"}`}>
              <DesignSvg design={t.design} shape={shape} radius={cfg.print.radius} bleed={cfg.print.bleed} values={sample} className="h-20 w-full" />
              <div className="mt-1 truncate text-xs font-semibold">{t.name}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        <div className="card p-5"><ConfigPanel cfg={cfg} value={sel} onChange={setSel} /></div>
        <PriceCard cfg={cfg} value={sel} />
        <div className="grid gap-3 sm:grid-cols-2">
          <button className="btn btn-primary" onClick={() => go("designer")}>Design it online →</button>
          <button className="btn btn-ghost" onClick={() => go("upload")}>Upload finished artwork</button>
        </div>
        <p className="text-xs text-[#666b61]">Prices update as you change options. The final VAT-inclusive total is confirmed at checkout - no surprises. <Link href="/gallery" className="underline">See real work</Link>.</p>
      </div>
    </div>
  );
}
