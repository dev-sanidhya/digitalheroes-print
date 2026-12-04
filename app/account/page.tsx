import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { money } from "@/lib/pricing";
import { fmtDate } from "@/lib/format";
import { Empty, Heading, StatusBadge } from "@/components/ui";
import ProfileForm from "@/components/ProfileForm";
import ReorderButton from "@/components/ReorderButton";
import DesignCard from "@/components/DesignCard";

export const metadata = { title: "My dashboard - Digital Heroes Print" };

export default async function Account() {
  const me = await requireUser("/account");
  const sb = await supabaseServer();
  const [{ data: orders }, { data: designs }, { data: proofs }, { data: mails }] = await Promise.all([
    sb.from("orders").select("*, products(name,slug)").order("created_at", { ascending: false }),
    sb.from("designs").select("id,name,design,config,products(slug,name,config)").eq("source", "designer").order("updated_at", { ascending: false }),
    sb.from("proofs").select("order_id,version,status,preview_path").order("version", { ascending: false }),
    sb.from("notifications").select("id,subject,created_at,sent").order("created_at", { ascending: false }).limit(5),
  ]);
  const list = orders ?? [];
  const paid = list.filter((o) => o.payment_status === "paid");
  const active = list.filter((o) => o.status === "proof");
  const latestProof = (oid: string) => (proofs ?? []).find((p) => p.order_id === oid);
  const approvedOrders = new Set((proofs ?? []).filter((p) => p.status === "approved").map((p) => p.order_id));

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 md:px-6">
      <section>
        <Heading eyebrow="§ 10 · customer dashboard" title="Hello," accent={`${me.full_name?.split(" ")[0] ?? "there"}.`} />
        <div className="grid gap-4 md:grid-cols-4">
          {[["Account", "Active", me.email ?? ""], ["Orders", String(list.length), `${paid.length} paid`], ["Open proofs", String(active.length), active.length ? "need your approval" : "all clear"], ["Lifetime spend", money(paid.reduce((s, o) => s + o.total_cents, 0)), "VAT inclusive"]].map(([t, v, s]) => (
            <div key={t} className="card p-5"><div className="eyebrow">{t}</div><div className="mt-1 font-display text-3xl font-bold">{v}</div><div className="mt-1 truncate text-sm text-[#666b61]">{s}</div></div>
          ))}
        </div>
        <div className="card mt-4 p-5"><h3 className="font-bold">Profile &amp; settings</h3><p className="text-sm text-[#666b61]">Member since {fmtDate(me.created_at)} - role: {me.role}</p>
          <ProfileForm p={{ full_name: me.full_name ?? "", company: me.company ?? "", phone: me.phone ?? "" }} /></div>
      </section>

      <section>
        <Heading eyebrow="active proofs" title="Proofs" accent="in play." />
        {active.length === 0 ? <Empty>No proofs waiting. When a proof is ready it appears here with its version.</Empty> : (
          <div className="grid gap-4 md:grid-cols-3">
            {active.map((o) => { const p = latestProof(o.id); return (
              <Link key={o.id} href={`/orders/${o.id}`} className="tile card overflow-hidden">
                <div className="grid h-40 place-items-center p-3" style={{ background: "#14162a" }}>
                  {p?.preview_path ? <img src={`/api/files?bucket=proofs&path=${encodeURIComponent(p.preview_path)}`} alt="" className="max-h-full max-w-full" /> : <span className="text-cream/70">Preview pending</span>}
                </div>
                <div className="flex items-center justify-between p-4 text-sm"><div><b>{o.ref}</b><br /><span className="text-[#666b61]">{o.products.name}</span></div><span className="badge badge-copper">v{p?.version ?? 1} - {p?.status === "changes_requested" ? "changes asked" : "review"}</span></div>
              </Link>); })}
          </div>
        )}
      </section>

      <section>
        <Heading eyebrow="history" title="Order" accent="history." />
        {list.length === 0 ? <Empty href="/#products" cta="Browse products">No orders yet - your first one is a few clicks away.</Empty> : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line font-mono text-[11px] uppercase tracking-wider text-[#777]"><tr><th className="p-3">Order</th><th>Product</th><th>Date</th><th>Qty</th><th>Total</th><th>Status</th><th></th></tr></thead>
              <tbody>{list.map((o) => (
                <tr key={o.id} className="border-b border-line/60 last:border-0 hover:bg-sage-soft/40">
                  <td className="p-3 font-semibold"><Link href={`/orders/${o.id}`} className="underline decoration-sage underline-offset-2">{o.ref}</Link></td>
                  <td>{o.products.name}</td><td>{fmtDate(o.created_at)}</td><td>{o.quantity}</td><td>{money(o.total_cents)}</td><td><StatusBadge status={o.status} /></td>
                  <td className="space-x-2 whitespace-nowrap p-3 text-right">
                    {o.payment_status !== "paid" && <Link href={`/orders/${o.id}/pay`} className="btn btn-dark btn-sm">Pay</Link>}
                    {approvedOrders.has(o.id) && <ReorderButton orderId={o.id} small />}
                  </td>
                </tr>))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <Heading eyebrow="saved designs" title="Your" accent="designs." sub="Print-readiness score checks that every text box fits and every element sits inside the print area." />
        {(designs?.length ?? 0) === 0 ? <Empty href="/#products" cta="Start designing">Save a design in the editor and it will live here for fast repeat ordering.</Empty> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{designs!.map((d: any) => <DesignCard key={d.id} d={d} />)}</div>
        )}
      </section>

      <section>
        <Heading eyebrow="receipts" title="Invoices &" accent="receipts." />
        {paid.length === 0 ? <Empty>Invoices appear here once an order is paid.</Empty> : (
          <div className="card divide-y divide-line">
            {paid.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 p-4 text-sm"><span><b>INV-{o.ref}</b> - {fmtDate(o.paid_at)} - {o.products.name}</span>
                <span className="flex items-center gap-3"><b>{money(o.total_cents)}</b><a className="btn btn-ghost btn-sm" href={`/api/orders/${o.id}/invoice`} target="_blank">Download PDF</a></span></div>
            ))}
          </div>
        )}
      </section>

      {(mails?.length ?? 0) > 0 && (
        <section>
          <Heading eyebrow="notifications" title="Recent" accent="emails." />
          <ul className="card divide-y divide-line text-sm">{mails!.map((m) => <li key={m.id} className="flex justify-between p-3"><span>{m.subject}</span><span className="text-[#888]">{fmtDate(m.created_at)} {m.sent ? "· sent" : "· logged"}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
