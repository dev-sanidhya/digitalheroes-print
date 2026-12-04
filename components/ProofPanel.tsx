"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fmtDateTime } from "@/lib/format";

interface Proof { id: string; version: number; preview_path: string | null; status: string; change_note: string | null; approved_at: string | null; created_at: string; artwork_path: string | null }

const label: Record<string, string> = { pending: "Awaiting your approval", approved: "Approved", changes_requested: "Changes requested", superseded: "Superseded" };

export default function ProofPanel({ orderId, orderStatus, slug, source, proofs }: { orderId: string; orderStatus: string; slug: string; source: string; proofs: Proof[] }) {
  const router = useRouter();
  const sorted = [...proofs].sort((a, b) => b.version - a.version);
  const [vi, setVi] = useState(sorted[0]?.version);
  const cur = sorted.find((p) => p.version === vi) ?? sorted[0];
  const [note, setNote] = useState(""); const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  if (!cur) return null;
  const latest = sorted[0];
  const open = orderStatus === "proof" && cur.version === latest.version && cur.status === "pending";

  async function act(action: "approve" | "changes") {
    setBusy(true); setErr("");
    const r = await fetch(`/api/orders/${orderId}/proof`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, version: cur.version, note }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error);
    setAsking(false); setNote(""); router.refresh();
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
        <h2 className="mr-2 text-lg font-bold">Proof</h2>
        {sorted.map((p) => (
          <button key={p.id} onClick={() => setVi(p.version)} className={`badge cursor-pointer ${p.version === cur.version ? "badge-dark" : ""}`}>v{p.version}{p.status === "approved" ? " ✓" : ""}</button>
        ))}
        <span className={`badge ml-auto ${cur.status === "approved" ? "" : cur.status === "changes_requested" ? "badge-copper" : "badge-dark"}`}>{label[cur.status]}</span>
      </div>
      <div className="grid place-items-center p-4 md:p-6" style={{ background: "#14162a" }}>
        {cur.preview_path ? <img src={`/api/files?bucket=proofs&path=${encodeURIComponent(cur.preview_path)}`} alt={`Proof version ${cur.version}`} className="max-h-[480px] w-auto max-w-full rounded drop-shadow-2xl" />
          : <p className="p-10 text-cream/80">Your uploaded file ({cur.artwork_path?.split("/").pop()}) is attached. A preview image will appear once our team has checked it.</p>}
      </div>
      <div className="space-y-3 p-5 text-sm">
        <p className="text-[#666b61]">Version v{cur.version} - issued {fmtDateTime(cur.created_at)}{cur.approved_at ? ` - approved ${fmtDateTime(cur.approved_at)}` : ""}. The darkened area is outside the cut line; magenta is the cut contour. <b>What you approve is what gets printed.</b></p>
        {cur.change_note && cur.status === "changes_requested" && <p className="rounded-lg bg-copper-soft p-3 text-copper-dark"><b>Your change request:</b> {cur.change_note}</p>}
        {err && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-[#b3261e]">{err}</p>}
        {open && !asking && (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={busy} onClick={() => act("approve")}>{busy ? "Approving…" : `Approve v${cur.version} for production`}</button>
            <button className="btn btn-ghost" onClick={() => setAsking(true)}>Request changes</button>
          </div>
        )}
        {open && asking && (
          <div className="space-y-2">
            <textarea className="input" rows={3} placeholder="Tell us exactly what to change…" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex gap-2"><button className="btn btn-dark" disabled={busy} onClick={() => act("changes")}>Send request</button><button className="btn btn-ghost" onClick={() => setAsking(false)}>Cancel</button></div>
          </div>
        )}
        {orderStatus === "proof" && cur.version === latest.version && cur.status === "changes_requested" && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#666b61]">Make your edits, then submit a new version:</span>
            {source === "designer"
              ? <Link href={`/design/${slug}?revise=${orderId}`} className="btn btn-primary btn-sm">Revise design in the editor →</Link>
              : <Link href={`/design/${slug}?mode=upload&revise=${orderId}`} className="btn btn-primary btn-sm">Upload revised artwork →</Link>}
          </div>
        )}
      </div>
    </section>
  );
}
