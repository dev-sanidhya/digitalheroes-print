import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/catalog";
import { requireUser } from "@/lib/auth";
import CheckoutForm from "@/components/CheckoutForm";

export const metadata = { title: "Checkout - Digital Heroes Print" };

export default async function Checkout({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const { product: slug } = await searchParams;
  const me = await requireUser(`/checkout?product=${slug ?? ""}`);
  const { products } = await getCatalog();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();
  return <CheckoutForm product={product} profile={{ name: me.full_name ?? "", phone: me.phone ?? "", address: me.default_address ?? {} }} />;
}
