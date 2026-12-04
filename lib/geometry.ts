import type { Design, DesignElement, PrintShape, ProductConfig } from "./types";

export interface Rect { x: number; y: number; w: number; h: number }

/** Print area = trim inset by the safe margin; circles use the inscribed square. */
export function printArea(cfg: ProductConfig, w: number, h: number, shape: PrintShape): Rect {
  const s = cfg.print.safe;
  if (shape === "circle") {
    const d = Math.min(w, h);
    const side = d / Math.SQRT2 - s * 0.5;
    return { x: (w - side) / 2, y: (h - side) / 2, w: side, h: side };
  }
  return { x: s, y: s, w: Math.max(1, w - 2 * s), h: Math.max(1, h - 2 * s) };
}

/** Rotated element's axis-aligned half-extents. */
export function halfExtents(w: number, h: number, rotDeg: number) {
  const r = (rotDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  return { hw: (w * c + h * s) / 2, hh: (w * s + h * c) / 2 };
}

/** Lock an element inside the print area. Elements can never leave the printable zone. */
export function clampElement(el: DesignElement, area: Rect): DesignElement {
  let { w, h } = el;
  const ext = halfExtents(w, h, el.rotation);
  const scale = Math.min(1, area.w / (ext.hw * 2), area.h / (ext.hh * 2));
  if (scale < 1) { w *= scale; h *= scale; }
  const e2 = halfExtents(w, h, el.rotation);
  let cx = el.x + el.w / 2, cy = el.y + el.h / 2;
  cx = Math.min(area.x + area.w - e2.hw, Math.max(area.x + e2.hw, cx));
  cy = Math.min(area.y + area.h - e2.hh, Math.max(area.y + e2.hh, cy));
  return { ...el, w, h, x: cx - w / 2, y: cy - h / 2 };
}

export function clampDesign(design: Design, area: Rect): Design {
  return { ...design, elements: design.elements.map((e) => (e.locked ? e : clampElement(e, area))) };
}

/** Scale a design (e.g. a template) to a different trim size. */
export function adaptDesign(design: Design, w: number, h: number): Design {
  if (Math.abs(design.w - w) < 0.01 && Math.abs(design.h - h) < 0.01) return design;
  const sx = w / design.w, sy = h / design.h, sf = Math.min(sx, sy);
  return {
    ...design, w, h,
    elements: design.elements.map((e) => ({
      ...e,
      x: e.x * sx, y: e.y * sy, w: e.w * sx, h: e.h * sy,
      size: e.size ? e.size * sf : e.size,
      fit: e.fit ? { ...e.fit, min: e.fit.min * sf, max: e.fit.max * sf } : e.fit,
      strokeW: e.strokeW ? e.strokeW * sf : e.strokeW,
      radius: e.radius ? e.radius * sf : e.radius,
    })),
  };
}

export const uid = () => Math.random().toString(36).slice(2, 10);

/** SVG path for the trim / cut shape. */
export function shapePath(shape: PrintShape, w: number, h: number, radius: number) {
  if (shape === "circle") {
    const r = Math.min(w, h) / 2, cx = w / 2, cy = h / 2;
    return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  }
  const r = shape === "rounded" ? Math.min(radius, w / 2, h / 2) : 0;
  if (!r) return `M 0 0 H ${w} V ${h} H 0 Z`;
  return `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
}
