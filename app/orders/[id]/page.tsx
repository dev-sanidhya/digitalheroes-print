import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { money } from "@/lib/pricing";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { Pipeline, StatusBadge } from "@/components/ui";
import ProofPanel from "@/components/ProofPanel";
import ReorderButton from "@/components/ReorderButton";

const KIND: Record<string, string> = { quote_created: "Quote created", paid: "Payment received", status: "Status changed", proof_issued: "Proof issued", approved: "Proof approved", changes_requested: "Changes requested", files_generated: "Production files generated", archived: "Archived", csv_attached: "CSV attached" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string; revised?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  await requireUser(`/orders/${id}`);
  const sb = await supabaseServer();
  const { data: o } = await sb.from("orders").select("*, products(name,slug)").eq("id", id).single();
  if (!o) notFound();
  const [{ data: proofs }, { data: events }] = await Promise.all([
    sb.from("proofs").select("*").eq("order_id", id).order("version"),
    sb.from("order_events").select("*").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  const approved = (proofs ?? []).find((p) => p.status === "approved");
  const c = o.config;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <Link href="/account" className="eyebrow hover:underline">← Dashboard</Link>
      <div className="mb-6 mt-3 flex flex-wrap items-end justify-between gap-3">
        <div><div className="eyebrow">Order</div><h1 className="text-4xl font-bold">{o.ref} <StatusBadge status={o.status} /></h1></div>
        <div className="flex gap-2">
          {o.payment_status === "paid" && <a className="btn btn-ghost btn-sm" href={`/api/orders/${o.id}/invoice`} target="_blank">Invoice PDF</a>}
          {approved && <ReorderButton orderId={o.id} small />}
          {o.payment_status !== "paid" && <Link href={`/orders/${o.id}/pay`} className="btn btn-primary btn-sm">Pay {money(o.total_cents)}</Link>}
        </div>
      </div>
      {q.paid && <div className="mb-4 rounded-lg bg-sage-soft px-4 py-3 text-sage-dark">Payment received - thank you! {o.source === "designer" ? "Your proof is ready below." : "We are checking your artwork and will send a proof shortly."}</div>}
      {q.revised && <div className="mb-4 rounded-lg bg-sage-soft px-4 py-3 text-sage-dark">Revision submitted as proof v{q.revised}. Review and approve it below.</div>}
      <div className="mb-6"><Pipeline status={o.status} /></div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {(proofs?.length ?? 0) > 0
            ? <ProofPanel orderId={o.id} orderStatus={o.status} slug={o.products.slug} source={o.source} proofs={proofs!} />
            : <div className="card p-6 text-[#666b61]">{o.payment_status === "paid" ? "Your artwork is being prepared - a proof will appear here for approval." : "Pay to start production: we will generate your proof straight away."}</div>}
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">Approval &amp; activity log</h2>
            <ol className="space-y-2 text-sm">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex gap-3"><span className="w-28 shrink-0 font-mono text-[11px] text-[#888]">{fmtDateTime(e.created_at)}</span>
                  <span><b>{KIND[e.kind] ?? e.kind}</b>{e.proof_version ? ` v${e.proof_version}` : ""}{e.to_status ? ` → ${e.to_status}` : ""}{e.note ? <span className="text-[#666b61]"> - {e.note}</span> : null}</span></li>
              ))}
            </ol>
          </section>
        </div>
        <aside className="space-y-4">
          <div className="card space-y-2 p-5 text-sm">
            <h2 className="text-lg font-bold">{o.products.name}</h2>
            <dl className="space-y-1 text-[#555b52]">
              <div className="flex justify-between"><dt>Size</dt><dd>{c.w} x {c.h} mm</dd></div>
              <div className="flex justify-between"><dt>Material</dt><dd>{c.material}</dd></div>
              {Object.entries(c.options ?? {}).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="capitalize">{k}</dt><dd>{String(v)}</dd></div>)}
              <div className="flex justify-between"><dt>Quantity</dt><dd>{o.quantity}</dd></div>
              {o.csv_rows ? <div className="flex justify-between"><dt>CSV rows</dt><dd>{o.csv_rows}</dd></div> : null}
              <div className="flex justify-between"><dt>Ordered</dt><dd>{fmtDate(o.created_at)}</dd></div>
            </dl>
            <hr className="border-line" />
            <div className="flex justify-between text-[#777]"><span>Includes VAT</span><span>{money(o.vat_cents)}</span></div>
            <div className="flex justify-between font-display text-xl font-bold"><span>Total</span><span>{money(o.total_cents)}</span></div>
          </div>
          <div className="card p-5 text-sm">
            <h3 className="font-bold">Print files</h3>
            <p className="mt-1 text-[#666b61]">{approved ? "🔓 Unlocked - your approved proof has been released to production." : "🔒 Locked until you approve a proof. This keeps what you approve identical to what is printed."}</p>
          </div>
          {o.shipping_address && <div className="card p-5 text-sm"><h3 className="font-bold">Delivery</h3><p className="mt-1 text-[#666b61]">{[o.shipping_address.name, o.shipping_address.line1, o.shipping_address.line2, o.shipping_address.city, o.shipping_address.postcode].filter(Boolean).join(", ")}</p></div>}
        </aside>
      </div>
    </div>
  );
}
