"use client";
import { FONTS, fontByKey } from "./fonts";
import type { Advance } from "./fit";

// Browser-side glyph advances - same font files as the server, so fitting matches the print output.
let ctx: CanvasRenderingContext2D | null = null;
const cache = new Map<string, number>();

export const advFor = (key: string): Advance => (ch, sizeMm) => {
  const k = `${key}|${ch}`;
  let a = cache.get(k);
  if (a === undefined) {
    if (!ctx) ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `1000px "${fontByKey(key).family}"`;
    a = ctx.measureText(ch).width / 1000;
    cache.set(k, a);
  }
  return a * sizeMm;
};

let loading: Promise<void> | null = null;
export function loadDesignFonts(): Promise<void> {
  if (!loading) {
    loading = Promise.all(FONTS.map((f) => document.fonts.load(`20px "${f.family}"`)))
      .then(() => { cache.clear(); })
      .catch(() => {});
  }
  return loading;
}
