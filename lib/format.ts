export const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-";
export const fmtDateTime = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
export const slugify = (s: string) => s.replace(/[^a-z0-9]+/gi, "").slice(0, 24) || "Product";
export const STATUS_LABEL: Record<string, string> = {
  quote: "Quote", order: "Order", artwork: "Artwork", proof: "Proof", production: "Production", completed: "Completed",
};
