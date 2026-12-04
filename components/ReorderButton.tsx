"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ReorderButton({ orderId, small, className }: { orderId: string; small?: boolean; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  return (
    <span>
      <button className={`btn btn-primary ${small ? "btn-sm" : ""} ${className ?? ""}`} disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        const r = await fetch(`/api/orders/${orderId}/reorder`, { method: "POST" });
        const j = await r.json();
        if (!r.ok) { setErr(j.error); setBusy(false); return; }
        router.push(`/orders/${j.order.id}/pay`);
      }}>{busy ? "…" : "↻ Reorder"}</button>
      {err && <span className="ml-2 text-xs text-[#b3261e]">{err}</span>}
    </span>
  );
}
