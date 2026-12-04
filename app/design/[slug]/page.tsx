import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/catalog";
import { getProfile } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import Designer from "@/components/Designer";
import UploadArtwork from "@/components/UploadArtwork";

export const metadata = { title: "Designer - Digital Heroes Print" };

export default async function DesignPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string; design?: string; revise?: string }> }) {
  const { slug } = await params;
  const q = await searchParams;
  const { products, templates } = await getCatalog();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();
  const me = await getProfile();
  const sb = await supabaseServer();

  let saved = null, revise = null;
  if (q.design && me) {
    const { data } = await sb.from("designs").select("id,name,design,config,csv_path,csv_rows").eq("id", q.design).single();
    saved = data;
  }
  if (q.revise && me) {
    const { data: o } = await sb.from("orders").select("id,ref,design_snapshot,config,quantity,csv_path,csv_rows,status,source").eq("id", q.revise).single();
    if (o?.status === "proof" && o.design_snapshot) revise = { id: o.id, ref: o.ref, design: o.design_snapshot, selection: { ...o.config, qty: o.quantity }, csv_path: o.csv_path, csv_rows: o.csv_rows };
  }
  if (q.mode === "upload" || (revise === null && q.revise)) {
    return <UploadArtwork product={product} loggedIn={!!me} reviseOrderId={q.revise} />;
  }
  return <Designer product={product} templates={templates.filter((t) => t.product_id === product.id)} saved={saved} revise={revise} loggedIn={!!me} isAdmin={me?.role === "admin"} />;
}
