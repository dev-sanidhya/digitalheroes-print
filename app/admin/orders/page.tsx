import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/server";
import { money } from "@/lib/pricing";
import { fmtDate } from "@/lib/format";
import { ORDER_STATUSES } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/format";
import { Heading, StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const sb = supabaseAdmin();
  const { data: divisions } = await sb.from("divisions").select("id,name").order("sort");
  let query = sb.from("orders").select("*, products!inner(name,division_id), profiles(full_name,email)").order("created_at", { ascending: false }).limit(200);
  query = q.archived === "1" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (q.status) query = query.eq("status", q.status);
  if (q.division) query = query.eq("products.division_id", q.division);
  if (q.from) query = query.gte("created_at", q.from);
  if (q.to) query = query.lte("created_at", q.to + "T23:59:59");
  if (q.q) {
    const term = q.q.replace(/[%,()]/g, "");
    const { data: ps } = await sb.from("profiles").select("id").or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
    const ids = (ps ?? []).map((p) => p.id);
    query = query.or(`ref.ilike.%${term}%${ids.length ? `,user_id.in.(${ids.join(",")})` : ""}`);
  }
  const { data } = await query;
  const orders = (data ?? []) as any[];
  const { data: ap } = orders.length ? await sb.from("proofs").select("order_id").eq("status", "approved").in("order_id", orders.map((o) => o.id)) : { data: [] };
  const unlocked = new Set((ap ?? []).map((p) => p.order_id));

  return (
    <div className="space-y-5">
      <Heading eyebrow="§ 11 · searchable job database" title="Jobs" accent="pipeline." />
      <form className="card grid gap-3 p-4 md:grid-cols-6">
        <input name="q" defaultValue={q.q} placeholder="Order ref, customer name or email" className="input md:col-span-2" />
        <select name="status" defaultValue={q.status ?? ""} className="input"><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        <select name="division" defaultValue={q.division ?? ""} className="input"><option value="">All products</option>{divisions?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <input name="from" type="date" defaultValue={q.from} className="input" aria-label="From date" />
        <input name="to" type="date" defaultValue={q.to} className="input" aria-label="To date" />
        <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" name="archived" value="1" defaultChecked={q.archived === "1"} /> Show archive</label>
        <div className="flex justify-end gap-2 md:col-span-3"><Link href="/admin/orders" className="btn btn-ghost btn-sm">Reset</Link><button className="btn btn-dark btn-sm">Search</button></div>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-line font-mono text-[11px] uppercase tracking-wider text-[#777]"><tr><th className="p-3">Job</th><th>Customer</th><th>Product</th><th>Date</th><th>Qty</th><th>Total</th><th>Status</th><th>Files</th></tr></thead>
          <tbody>
            {orders.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-[#777]">No jobs match.</td></tr>}
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-line/60 last:border-0 hover:bg-sage-soft/40">
                <td className="p-3 font-semibold"><Link className="underline decoration-sage" href={`/admin/orders/${o.id}`}>{o.ref}</Link></td>
                <td>{o.profiles?.full_name ?? "-"}<div className="text-xs text-[#888]">{o.profiles?.email}</div></td>
                <td>{o.products.name}</td><td>{fmtDate(o.created_at)}</td><td>{o.quantity}</td><td>{money(o.total_cents)}</td>
                <td><StatusBadge status={o.status} />{o.payment_status !== "paid" && <span className="badge badge-warn ml-1">unpaid</span>}</td>
                <td>{unlocked.has(o.id) ? <span className="badge">🔓 ready</span> : <span className="badge opacity-60">🔒 locked</span>}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
