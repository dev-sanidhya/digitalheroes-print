import type { FontDef, FontKey } from "./types";

// The same font files drive the browser designer and the server-side print engine,
// so what the customer approves is what gets printed.
export const FONTS: FontDef[] = [
  { key: "inter", label: "Inter", family: "DH Inter", file: "Inter_400Regular.ttf" },
  { key: "inter-bold", label: "Inter Bold", family: "DH Inter Bold", file: "Inter_700Bold.ttf" },
  { key: "grotesk", label: "Space Grotesk", family: "DH Grotesk", file: "SpaceGrotesk_700Bold.ttf" },
  { key: "serif", label: "DM Serif Display", family: "DH Serif", file: "DMSerifDisplay_400Regular.ttf" },
  { key: "bebas", label: "Bebas Neue", family: "DH Bebas", file: "BebasNeue_400Regular.ttf" },
  { key: "mono", label: "JetBrains Mono", family: "DH Mono", file: "JetBrainsMono_700Bold.ttf" },
];

export const fontByKey = (k?: string): FontDef => FONTS.find((f) => f.key === k) ?? FONTS[0];
export const FONT_KEYS = FONTS.map((f) => f.key) as FontKey[];

export const PT_TO_MM = 25.4 / 72;
