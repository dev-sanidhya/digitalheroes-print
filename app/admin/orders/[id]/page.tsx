import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { money } from "@/lib/pricing";
import { fmtDateTime } from "@/lib/format";
import { nextStatus } from "@/lib/orders";
import { STATUS_LABEL } from "@/lib/format";
import { Pipeline, StatusBadge } from "@/components/ui";
import AdminOrderActions from "@/components/AdminOrderActions";

export const dynamic = "force-dynamic";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = supabaseAdmin();
  const { data: o } = await sb.from("orders").select("*, products(name,slug,config), profiles(full_name,email,phone,company)").eq("id", id).single();
  if (!o) notFound();
  const [{ data: proofs }, { data: events }, { data: files }] = await Promise.all([
    sb.from("proofs").select("*").eq("order_id", id).order("version", { ascending: false }),
    sb.from("order_events").select("*, profiles(full_name,email)").eq("order_id", id).order("created_at", { ascending: false }),
    sb.from("print_files").select("*").eq("order_id", id).order("created_at"),
  ]);
  const approved = proofs?.find((p) => p.status === "approved");
  const latest = proofs?.[0];
  const nx = nextStatus(o.status);
  const c = o.config;
  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="eyebrow hover:underline">← Jobs</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl font-bold">{o.ref} <StatusBadge status={o.status} /></h1>
        <span className={`badge ${approved ? "" : "badge-warn"}`}>{approved ? `🔓 Ready for production (proof v${approved.version} approved)` : "🔒 Print files locked - no approved proof"}</span>
      </div>
      <Pipeline status={o.status} />
      <AdminOrderActions id={o.id} status={o.status} next={nx ? STATUS_LABEL[nx] : null} variable={!!o.products.config.variable_data} completed={o.status === "completed"} archived={!!o.archived_at} paid={o.payment_status === "paid"} />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="border-b border-line px-5 py-3 font-bold">Artwork &amp; proofs</div>
            <div className="grid place-items-center p-4" style={{ background: "#14162a" }}>
              {latest?.preview_path ? <img src={`/api/files?bucket=proofs&path=${encodeURIComponent(latest.preview_path)}`} alt="Latest proof" className="max-h-96 rounded" /> : <p className="p-8 text-cream/80">No preview yet.{o.artwork_path && <> Uploaded: <a className="underline" href={`/api/files?bucket=uploads&path=${encodeURIComponent(o.artwork_path)}&download=1`}>{o.artwork_name}</a></>}</p>}
            </div>
            <ul className="divide-y divide-line text-sm">
              {proofs?.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-2 px-5 py-2"><b>v{p.version}</b><span className="badge">{p.status.replace("_", " ")}</span><span className="text-[#777]">{fmtDateTime(p.created_at)}</span>{p.change_note && <span className="text-copper-dark">“{p.change_note}”</span>}{p.approved_at && <span className="text-sage-dark">approved {fmtDateTime(p.approved_at)}</span>}</li>)}
              {!proofs?.length && <li className="px-5 py-3 text-[#777]">No proofs yet.</li>}
            </ul>
          </section>

          <section className="card p-5">
            <h3 className="mb-1 font-bold">Production files</h3>
            <p className="mb-3 text-xs text-[#777]">Folder: OrderID_ProductType_Date_Output. Admin only, every download is logged.</p>
            {approved ? (
              (files?.length ?? 0) ? (
                <ul className="divide-y divide-line text-sm">{files!.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 truncate"><span className="badge mr-2">{f.kind}</span>{f.name}</span>
                    <span className="flex shrink-0 items-center gap-3 text-[#777]">{f.bytes ? `${(f.bytes / 1024).toFixed(0)} KB` : ""}<a className="btn btn-dark btn-sm" href={`/api/admin/files/${f.id}`}>Download</a></span></li>))}</ul>
              ) : <p className="text-sm text-[#777]">Proof approved - advance to Production (or press Regenerate) to build the print files.</p>
            ) : <p className="text-sm text-copper-dark">Locked: files unlock only once the customer approves a proof.</p>}
          </section>

          <section className="card p-5">
            <h3 className="mb-3 font-bold">Audit log</h3>
            <ol className="space-y-2 text-sm">{events?.map((e: any) => (
              <li key={e.id} className="flex gap-3"><span className="w-28 shrink-0 font-mono text-[11px] text-[#888]">{fmtDateTime(e.created_at)}</span>
                <span><b>{e.kind.replace(/_/g, " ")}</b>{e.proof_version ? ` v${e.proof_version}` : ""}{e.to_status ? ` → ${e.to_status}` : ""} <span className="text-[#888]">by {e.profiles?.full_name ?? e.actor_role}</span>{e.note ? <span className="text-[#666b61]"> - {e.note}</span> : null}</span></li>))}</ol>
          </section>
        </div>
        <aside className="space-y-4">
          <div className="card space-y-1 p-5 text-sm">
            <h3 className="font-bold">Customer</h3>
            <p>{o.profiles?.full_name}{o.profiles?.company ? ` - ${o.profiles.company}` : ""}</p><p className="text-[#666b61]">{o.profiles?.email} {o.profiles?.phone}</p>
            {o.shipping_address && <p className="text-[#666b61]">{[o.shipping_address.name, o.shipping_address.line1, o.shipping_address.line2, o.shipping_address.city, o.shipping_address.postcode].filter(Boolean).join(", ")}</p>}
          </div>
          <div className="card space-y-1 p-5 text-sm">
            <h3 className="font-bold">{o.products.name}</h3>
            <p>{c.w} x {c.h} mm - {c.material}</p>{Object.entries(c.options ?? {}).map(([k, v]) => <p key={k} className="text-[#666b61]">{k}: {String(v)}</p>)}
            <p>Qty {o.quantity}{o.csv_rows ? ` - CSV ${o.csv_rows} rows` : ""}</p>
            {o.reorder_of && <p className="text-sage-dark">Reorder of previously approved artwork</p>}
            <hr className="my-2 border-line" />
            <div className="flex justify-between"><span>Goods</span><span>{money(o.subtotal_cents)}</span></div>
            <div className="flex justify-between"><span>Delivery</span><span>{money(o.shipping_cents)}</span></div>
            <div className="flex justify-between text-[#777]"><span>VAT incl.</span><span>{money(o.vat_cents)}</span></div>
            <div className="flex justify-between font-bold"><span>Total ({o.payment_status})</span><span>{money(o.total_cents)}</span></div>
            {o.csv_path && <a className="btn btn-ghost btn-sm mt-2" href={`/api/files?bucket=uploads&path=${encodeURIComponent(o.csv_path)}&download=1`}>Download CSV</a>}
            <a className="btn btn-ghost btn-sm mt-2" href={`/api/orders/${o.id}/invoice`} target="_blank">Invoice PDF</a>
          </div>
        </aside>
      </div>
    </div>
  );
}
