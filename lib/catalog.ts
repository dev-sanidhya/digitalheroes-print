import { supabaseServer } from "./supabase/server";
import type { Division, Product, Template } from "./types";

export async function getCatalog() {
  const sb = await supabaseServer();
  const [d, p, t] = await Promise.all([
    sb.from("divisions").select("*").eq("active", true).order("sort"),
    sb.from("products").select("*").eq("active", true).order("sort"),
    sb.from("templates").select("*").eq("active", true).order("sort"),
  ]);
  return {
    divisions: (d.data ?? []) as Division[],
    products: (p.data ?? []) as Product[],
    templates: (t.data ?? []) as Template[],
  };
}
