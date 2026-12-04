import { notFound } from "next/navigation";
import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import Configurator from "@/components/Configurator";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, templates, divisions } = await getCatalog();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();
  const division = divisions.find((d) => d.id === product.division_id);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-12">
      <Link href="/#products" className="eyebrow hover:underline">← All divisions</Link>
      <div className="mb-8 mt-3">
        <div className="eyebrow mb-2">{division?.name}</div>
        <h1 className="text-4xl font-bold md:text-5xl">{product.name}</h1>
        <p className="mt-2 max-w-2xl text-[#555b52]">{product.description}</p>
      </div>
      <Configurator product={product} templates={templates.filter((t) => t.product_id === product.id)} />
    </div>
  );
}
