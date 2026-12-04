import { supabaseAdmin } from "@/lib/supabase/server";
import { Heading } from "@/components/ui";
import ProductEditor from "@/components/ProductEditor";

export const dynamic = "force-dynamic";

export default async function AdminProducts() {
  const sb = supabaseAdmin();
  const [{ data: products }, { data: templates }, { data: divisions }] = await Promise.all([
    sb.from("products").select("*").order("sort"), sb.from("templates").select("id,product_id,name,active").order("sort"), sb.from("divisions").select("id,name"),
  ]);
  return (
    <div className="space-y-5">
      <Heading eyebrow="catalogue" title="Products &" accent="templates." sub="One flexible product per division. Sizes, materials, options and volume tiers live in the product's configuration - add a new range without a new SKU per size." />
      {products?.map((p) => (
        <ProductEditor key={p.id} product={p} division={divisions?.find((d) => d.id === p.division_id)?.name ?? ""} templates={(templates ?? []).filter((t) => t.product_id === p.id)} />
      ))}
    </div>
  );
}
