import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { money } from "@/lib/pricing";
import PayForm from "@/components/PayForm";

export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/orders/${id}/pay`);
  const sb = await supabaseServer();
  const { data: o } = await sb.from("orders").select("*, products(name)").eq("id", id).single();
  if (!o) notFound();
  if (o.payment_status === "paid") redirect(`/orders/${id}`);
  const c = o.config;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 md:px-6">
      <div className="eyebrow mb-2">§ payment</div>
      <h1 className="mb-6 text-4xl font-bold">Pay for <span className="italic-accent">{o.ref}.</span></h1>
      <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
        <div className="card h-fit space-y-2 p-5 text-sm">
          <h2 className="text-xl font-bold">{o.products?.name}</h2>
          <p className="text-[#666b61]">{c.w} x {c.h} mm - {c.material} - qty {o.quantity}</p>
          <hr className="border-line" />
          <div className="flex justify-between"><span>Goods</span><span>{money(o.subtotal_cents)}</span></div>
          <div className="flex justify-between"><span>Delivery</span><span>{o.shipping_cents ? money(o.shipping_cents) : "Free"}</span></div>
          <div className="flex justify-between text-[#777]"><span>Includes VAT</span><span>{money(o.vat_cents)}</span></div>
          <div className="flex justify-between border-t border-line pt-2 font-display text-2xl font-bold"><span>Total</span><span>{money(o.total_cents)}</span></div>
          {o.reorder_of && <p className="rounded-lg bg-sage-soft p-2 text-xs text-sage-dark">Reorder: your previously approved artwork is reused, so it goes straight to production.</p>}
        </div>
        <PayForm orderId={o.id} total={money(o.total_cents)} stripe={!!process.env.STRIPE_SECRET_KEY} />
      </div>
    </div>
  );
}
