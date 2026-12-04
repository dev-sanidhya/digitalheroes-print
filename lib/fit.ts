import { PT_TO_MM } from "./fonts";
import type { DesignElement } from "./types";

/**
 * Per-placeholder fitting - shared by the browser preview and the server renderer.
 *  1. shrink the font down to the placeholder's min size,
 *  2. then tighten tracking (down to minTracking),
 *  3. otherwise flag overflow.
 * `fill` mode also grows the font up to max so short content (e.g. race numbers) fills the box.
 * `advance(char, sizeMm)` returns the glyph advance in mm for the element's font.
 */
export type Advance = (ch: string, sizeMm: number) => number;

export interface FitResult {
  sizePt: number;
  tracking: number;
  lines: string[];
  widths: number[]; // mm per line
  lineHeight: number; // mm
  capMm: number; // cap height in mm at the fitted size
  overflow: boolean;
}

const LINE_HEIGHT = 1.12;

function measure(line: string, sizeMm: number, tracking: number, adv: Advance) {
  let w = 0;
  const chars = Array.from(line);
  for (const ch of chars) w += adv(ch, sizeMm);
  w += Math.max(0, chars.length - 1) * (tracking / 1000) * sizeMm;
  return w;
}

export function fitText(el: DesignElement, text: string, adv: Advance, cap = 0.72): FitResult {
  const lines = text.split("\n");
  const fit = el.fit ?? { mode: "none" as const, min: el.size ?? 12, max: el.size ?? 12 };
  const requested = el.size ?? 12;
  const baseTracking = el.tracking ?? 0;
  const boxW = Math.max(0.1, el.w);
  const boxH = Math.max(0.1, el.h);

  const fits = (pt: number, tr: number) => {
    const mm = pt * PT_TO_MM;
    const widths = lines.map((l) => measure(l, mm, tr, adv));
    const ok = Math.max(...widths, 0) <= boxW + 1e-6 && ((lines.length - 1) * mm * LINE_HEIGHT + cap * mm) <= boxH + 1e-6;
    return { ok, widths, mm };
  };

  let pt = requested;
  let tracking = baseTracking;

  if (fit.mode === "fill") {
    // largest size in [min,max] that fits - binary search
    let lo = fit.min, hi = fit.max;
    if (fits(lo, tracking).ok) {
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid, tracking).ok) lo = mid; else hi = mid;
      }
      pt = lo;
    } else pt = fit.min;
  } else if (fit.mode === "shrink") {
    pt = Math.min(Math.max(requested, fit.min), fit.max);
    if (!fits(pt, tracking).ok) {
      let lo = fit.min, hi = pt;
      if (fits(lo, tracking).ok) {
        for (let i = 0; i < 24; i++) {
          const mid = (lo + hi) / 2;
          if (fits(mid, tracking).ok) lo = mid; else hi = mid;
        }
        pt = lo;
      } else pt = fit.min;
    }
  }

  let res = fits(pt, tracking);
  // still too wide at min size -> tighten tracking
  if (!res.ok && fit.mode !== "none") {
    const floor = fit.minTracking ?? -40;
    while (!res.ok && tracking > floor) {
      tracking -= 5;
      res = fits(pt, tracking);
    }
  }
  return { sizePt: pt, tracking, lines, widths: res.widths, lineHeight: res.mm * LINE_HEIGHT, capMm: cap * res.mm, overflow: !res.ok };
}

export const fillTokens = (text: string, values: Record<string, string>) =>
  text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, k) => values[k] ?? values[k.toLowerCase()] ?? "");

export const tokensIn = (text: string) => {
  const out = new Set<string>();
  text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, k) => (out.add(k), ""));
  return [...out];
};
