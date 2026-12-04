import { PT_TO_MM } from "./fonts";
import { FONT_METRICS } from "./font-metrics";
import { fitText, fillTokens, type Advance } from "./fit";
import type { DesignElement } from "./types";

/** Pure text layout - identical code path in the browser preview and the server print engine. */
export interface TextLayout {
  el: DesignElement; fontKey: string; sizeMm: number; tracking: number; color: string;
  lines: { text: string; x: number; baseline: number }[]; overflow: boolean;
}

export function layoutTextEl(el: DesignElement, values: Record<string, string>, advFor: (key: string) => Advance): TextLayout | null {
  const raw = fillTokens(el.text ?? "", values);
  if (!raw.trim()) return null;
  const fontKey = el.font ?? "inter";
  const cap = FONT_METRICS[fontKey]?.cap ?? 0.72;
  const f = fitText(el, raw, advFor(fontKey), cap);
  const sizeMm = f.sizePt * PT_TO_MM;
  const blockH = (f.lines.length - 1) * f.lineHeight + f.capMm;
  const top = el.y + (el.h - blockH) / 2;
  const lines = f.lines.map((t, i) => {
    const w = f.widths[i];
    const x = el.align === "left" ? el.x : el.align === "right" ? el.x + el.w - w : el.x + (el.w - w) / 2;
    return { text: t, x, baseline: top + f.capMm + i * f.lineHeight };
  });
  return { el, fontKey, sizeMm, tracking: f.tracking, color: el.color ?? "#000000", lines, overflow: f.overflow };
}
