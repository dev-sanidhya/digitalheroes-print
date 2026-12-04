import { supabaseAdmin } from "@/lib/supabase/server";
import { money } from "@/lib/pricing";
import { ORDER_STATUSES } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/format";
import { Heading } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const { data } = await supabaseAdmin().from("orders").select("id,status,quantity,total_cents,payment_status,paid_at,created_at,products(name,divisions(name))");
  const orders = (data ?? []) as any[];
  const paid = orders.filter((o) => o.payment_status === "paid");
  const revenue = paid.reduce((s, o) => s + o.total_cents, 0);
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length]));

  const fam = new Map<string, { orders: number; units: number; revenue: number }>();
  for (const o of paid) {
    const k = o.products?.divisions?.name ?? "Other";
    const f = fam.get(k) ?? { orders: 0, units: 0, revenue: 0 };
    f.orders++; f.units += o.quantity; f.revenue += o.total_cents; fam.set(k, f);
  }
  const famRows = [...fam.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
  const maxFam = Math.max(1, ...famRows.map(([, f]) => f.revenue));

  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return d.toISOString().slice(0, 10); });
  const perDay = days.map((d) => ({ d, v: paid.filter((o) => (o.paid_at ?? o.created_at).slice(0, 10) === d).reduce((s, o) => s + o.total_cents, 0) }));
  const maxDay = Math.max(1, ...perDay.map((x) => x.v));

  return (
    <div className="space-y-8">
      <Heading eyebrow="§ 11 · reports & analytics" title="Overview" accent="today." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[["Total orders", String(orders.length)], ["Paid revenue", money(revenue)], ["Avg order value", money(paid.length ? Math.round(revenue / paid.length) : 0)], ["Units produced / queued", String(paid.reduce((s, o) => s + o.quantity, 0))]].map(([t, v]) => (
          <div key={t} className="card p-5"><div className="eyebrow">{t}</div><div className="mt-1 font-display text-3xl font-bold">{v}</div></div>
        ))}
      </div>

      <section className="card p-5">
        <h3 className="mb-3 font-bold">Pipeline</h3>
        <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {ORDER_STATUSES.map((s) => <div key={s} className="rounded-xl border border-line p-3 text-center"><div className="font-display text-2xl font-bold">{byStatus[s]}</div><div className="font-mono text-[10px] uppercase tracking-wider text-[#777]">{STATUS_LABEL[s]}</div></div>)}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h3 className="mb-4 font-bold">Product-family throughput</h3>
          {famRows.length === 0 ? <p className="text-sm text-[#777]">No paid orders yet.</p> : (
            <ul className="space-y-3">{famRows.map(([name, f]) => (
              <li key={name} className="text-sm"><div className="mb-1 flex justify-between"><b>{name}</b><span>{f.orders} orders - {f.units} units - {money(f.revenue)}</span></div>
                <div className="h-2 rounded-full bg-sage-soft"><div className="h-2 rounded-full bg-sage" style={{ width: `${(f.revenue / maxFam) * 100}%` }} /></div></li>))}</ul>
          )}
        </section>
        <section className="card p-5">
          <h3 className="mb-4 font-bold">Revenue - last 14 days</h3>
          <div className="flex h-40 items-end gap-1.5">
            {perDay.map((x) => (<div key={x.d} className="group relative flex flex-1 flex-col items-center justify-end" title={`${x.d}: ${money(x.v)}`}>
              <div className="w-full rounded-t bg-copper transition-all group-hover:bg-copper-dark" style={{ height: `${Math.max(3, (x.v / maxDay) * 100)}%` }} />
              <span className="mt-1 font-mono text-[9px] text-[#888]">{x.d.slice(8)}</span></div>))}
          </div>
        </section>
      </div>
    </div>
  );
}
