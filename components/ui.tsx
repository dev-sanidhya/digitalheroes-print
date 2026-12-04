import Link from "next/link";
import { ORDER_STATUSES } from "@/lib/types";
import { STATUS_LABEL } from "@/lib/format";

export function Heading({ eyebrow, title, accent, sub }: { eyebrow?: string; title: string; accent?: string; sub?: string }) {
  return (
    <div className="mb-6">
      {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
      <h2 className="text-3xl font-bold md:text-4xl">{title} {accent && <span className="italic-accent text-[1.1em]">{accent}</span>}</h2>
      {sub && <p className="mt-2 max-w-2xl text-[15px] text-[#555b52]">{sub}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls = status === "completed" ? "badge-copper" : status === "production" ? "badge-dark" : "";
  return <span className={`badge ${cls}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function Pipeline({ status }: { status: string }) {
  const idx = ORDER_STATUSES.indexOf(status as never);
  return (
    <ol className="flex flex-wrap gap-2">
      {ORDER_STATUSES.map((s, i) => (
        <li key={s} className={`badge ${i < idx ? "" : i === idx ? "badge-dark" : "opacity-50"} ${s === "completed" && i === idx ? "badge-copper" : ""}`}>
          {i < idx ? "✓ " : ""}{STATUS_LABEL[s]}
        </li>
      ))}
    </ol>
  );
}

export function Empty({ children, href, cta }: { children: React.ReactNode; href?: string; cta?: string }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-10 text-center text-[#666b61]">
      <p>{children}</p>
      {href && <Link href={href} className="btn btn-primary btn-sm">{cta}</Link>}
    </div>
  );
}
