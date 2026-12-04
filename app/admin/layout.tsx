import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:grid-cols-[190px_1fr] md:px-6">
      <nav className="flex gap-2 overflow-x-auto md:flex-col md:gap-1">
        <div className="eyebrow mb-2 hidden md:block">Production console</div>
        {[["/admin", "Overview & reports"], ["/admin/orders", "Jobs pipeline"], ["/admin/users", "Users"], ["/admin/products", "Products & templates"]].map(([h, l]) => (
          <Link key={h} href={h} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold hover:bg-sage-soft">{l}</Link>
        ))}
        <a href="/api/admin/export" className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-copper hover:bg-copper-soft">⬇ Xero CSV export</a>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
