"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DesignSvg from "./DesignSvg";
import { effectiveShape } from "@/lib/pricing";
import type { Design, ProductConfig, Selection } from "@/lib/types";

export default function DesignCard({ d }: { d: { id: string; name: string; design: Design; config: Selection | null; products: { slug: string; name: string; config: ProductConfig } } }) {
  const router = useRouter();
  const [over, setOver] = useState<string[]>([]);
  const cfg = d.products.config;
  const sel = d.config ?? { w: d.design.w, h: d.design.h, material: cfg.materials[0].id, options: {}, qty: 1 };
  const score = d.design.elements.length === 0 ? 0 : Math.max(0, 100 - over.length * 25);
  return (
    <div className="card overflow-hidden">
      <div className="grid h-36 place-items-center p-3" style={{ background: "#14162a" }}>
        <DesignSvg design={d.design} shape={effectiveShape(cfg, sel)} radius={cfg.print.radius} bleed={cfg.print.bleed} onOverflow={setOver} values={{ number: "1204", name: "Alex Johnson", class: "ELITE", year: "2026" }} className="max-h-full max-w-full" />
      </div>
      <div className="space-y-2 p-4 text-sm">
        <div className="flex items-center justify-between"><b className="truncate">{d.name}</b><span className={`badge ${score >= 90 ? "" : "badge-warn"}`}>{score}/100</span></div>
        <p className="text-xs text-[#666b61]">{d.products.name} - {sel.w}x{sel.h}mm - {cfg.materials.find((m) => m.id === sel.material)?.label}</p>
        <div className="flex gap-2">
          <Link className="btn btn-primary btn-sm flex-1" href={`/design/${d.products.slug}?design=${d.id}`}>Edit &amp; order</Link>
          <button className="btn btn-ghost btn-sm" onClick={async () => { if (confirm("Delete this saved design?")) { await fetch(`/api/designs?id=${d.id}`, { method: "DELETE" }); router.refresh(); } }}>✕</button>
        </div>
      </div>
    </div>
  );
}
