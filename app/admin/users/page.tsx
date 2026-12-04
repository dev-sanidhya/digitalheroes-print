import { supabaseAdmin } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/pricing";
import { fmtDate } from "@/lib/format";
import { Heading } from "@/components/ui";
import RoleSelect from "@/components/RoleSelect";

export const dynamic = "force-dynamic";

export default async function Users() {
  const me = await requireAdmin();
  const sb = supabaseAdmin();
  const [{ data: users }, { data: orders }] = await Promise.all([
    sb.from("profiles").select("*").order("created_at", { ascending: false }),
    sb.from("orders").select("user_id,total_cents,payment_status"),
  ]);
  const stat = new Map<string, { n: number; spend: number }>();
  for (const o of orders ?? []) { const s = stat.get(o.user_id) ?? { n: 0, spend: 0 }; s.n++; if (o.payment_status === "paid") s.spend += o.total_cents; stat.set(o.user_id, s); }
  return (
    <div className="space-y-5">
      <Heading eyebrow="user management" title="People &" accent="roles." />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-line font-mono text-[11px] uppercase tracking-wider text-[#777]"><tr><th className="p-3">Name</th><th>Email</th><th>Joined</th><th>Orders</th><th>Spend</th><th>Role</th></tr></thead>
          <tbody>{users?.map((u) => { const s = stat.get(u.id); return (
            <tr key={u.id} className="border-b border-line/60 last:border-0">
              <td className="p-3 font-semibold">{u.full_name}{u.company && <div className="text-xs font-normal text-[#888]">{u.company}</div>}</td><td>{u.email}</td><td>{fmtDate(u.created_at)}</td><td>{s?.n ?? 0}</td><td>{money(s?.spend ?? 0)}</td>
              <td><RoleSelect id={u.id} role={u.role} self={u.id === me.id} /></td></tr>); })}</tbody>
        </table>
      </div>
    </div>
  );
}
