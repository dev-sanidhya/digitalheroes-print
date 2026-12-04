"use client";
import { useEffect, useState } from "react";
import { fontByKey } from "@/lib/fonts";
import { layoutTextEl } from "@/lib/layout";
import { advFor, loadDesignFonts } from "@/lib/measure";
import { shapePath } from "@/lib/geometry";
import type { Design, PrintShape } from "@/lib/types";

export function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { let on = true; loadDesignFonts().then(() => on && setReady(true)); return () => { on = false; }; }, []);
  return ready;
}

export const fileUrl = (path: string, bucket = "uploads") => `/api/files?bucket=${bucket}&path=${encodeURIComponent(path)}`;

/** Renders a design exactly as the print engine lays it out (same fitting rules). */
export default function DesignSvg({
  design, shape = "rect", radius = 0, bleed = 3, values = {}, localUrls, proofMask = false, className, children, svgRef, onOverflow, onPointerMove, onPointerUp,
}: {
  design: Design; shape?: PrintShape; radius?: number; bleed?: number; values?: Record<string, string>;
  localUrls?: Record<string, string>; proofMask?: boolean; className?: string; children?: React.ReactNode;
  svgRef?: React.Ref<SVGSVGElement>; onOverflow?: (ids: string[]) => void;
  onPointerMove?: React.PointerEventHandler<SVGSVGElement>; onPointerUp?: React.PointerEventHandler<SVGSVGElement>;
}) {
  const ready = useFontsReady();
  const W = design.w + 2 * bleed, H = design.h + 2 * bleed;
  const items = design.elements.map((el) => {
    if (el.type !== "text") return { el, t: null };
    return { el, t: ready ? layoutTextEl(el, values, advFor) : null };
  });
  const over = items.filter((i) => i.t?.overflow).map((i) => i.el.id).join(",");
  useEffect(() => { onOverflow?.(over ? over.split(",") : []); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const path = shapePath(shape, design.w, design.h, radius);
  const uid = `m${Math.abs(hash(JSON.stringify(design.bg) + design.w + design.h))}`;

  return (
    <svg ref={svgRef} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} viewBox={`${-bleed} ${-bleed} ${W} ${H}`} className={className} style={{ touchAction: "none", userSelect: "none" }} xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id={uid}><path d={path} /></clipPath></defs>
      <rect x={-bleed} y={-bleed} width={W} height={H} fill={design.bg} />
      {items.map(({ el, t }) => {
        const cx = el.x + el.w / 2, cy = el.y + el.h / 2;
        const tr = `rotate(${el.rotation} ${cx} ${cy})`;
        if (el.type === "rect") return <rect key={el.id} x={el.x} y={el.y} width={el.w} height={el.h} rx={el.radius ?? 0} fill={el.fill ?? "none"} stroke={el.stroke} strokeWidth={el.strokeW} transform={tr} />;
        if (el.type === "image") return <image key={el.id} href={localUrls?.[el.path!] ?? fileUrl(el.path!)} x={el.x} y={el.y} width={el.w} height={el.h} preserveAspectRatio="none" transform={tr} />;
        if (!t) return null;
        const f = fontByKey(t.fontKey);
        return (
          <g key={el.id} transform={tr}>
            {t.lines.map((l, i) => (
              <text key={i} x={l.x} y={l.baseline} fontFamily={`"${f.family}"`} fontSize={t.sizeMm} fill={t.color}
                style={{ letterSpacing: `${(t.tracking / 1000) * t.sizeMm}px`, fontKerning: "none", whiteSpace: "pre" }}>{l.text}</text>
            ))}
          </g>
        );
      })}
      {proofMask && <path d={`M ${-bleed} ${-bleed} H ${W - bleed} V ${H - bleed} H ${-bleed} Z ${path}`} fillRule="evenodd" fill="rgba(10,11,22,.55)" />}
      {proofMask && <path d={path} fill="none" stroke="#ff00ff" strokeWidth={0.3} />}
      {children}
    </svg>
  );
}

function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
