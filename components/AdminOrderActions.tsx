"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadFile } from "@/lib/upload";

export default function AdminOrderActions({ id, status, next, variable, completed, archived, paid }: { id: string; status: string; next: string | null; variable: boolean; completed: boolean; archived: boolean; paid: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(""); const [msg, setMsg] = useState<{ ok: boolean; s: string } | null>(null);

  async function call(action: string, extra: Record<string, unknown> = {}, label = action) {
    setBusy(label); setMsg(null);
    const r = await fetch(`/api/admin/orders/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
    const j = await r.json(); setBusy("");
    setMsg({ ok: r.ok, s: r.ok ? (j.created ? `Generated: ${j.created.join(", ")}` : "Done") : j.error });
    if (r.ok) router.refresh();
  }
  async function withFile(accept: string, fn: (path: string, name: string) => Promise<void>) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = accept;
    inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; setBusy("upload"); try { await fn(await uploadFile(f), f.name); } catch (e) { setMsg({ ok: false, s: (e as Error).message }); setBusy(""); } };
    inp.click();
  }

  return (
    <div className="card space-y-3 p-5">
      <h3 className="font-bold">Run the job</h3>
      <div className="flex flex-wrap gap-2">
        {next && <button className="btn btn-primary" disabled={!!busy || !paid} onClick={() => call("advance", {}, "advance")}>{busy === "advance" ? "Working…" : `Advance → ${next}`}</button>}
        <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => withFile(".pdf,.png,.jpg,.jpeg,.svg,.ai", (path, name) => call("issue_proof", { artwork_path: path, artwork_name: name, note: "Revised by production team" }, "proof"))}>Upload artwork &amp; issue new proof</button>
        {variable && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => withFile(".csv", (path) => call("attach_csv", { csv_path: path }, "csv"))}>Attach / replace CSV</button>}
        {["production", "completed"].includes(status) && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => call("generate", {}, "generate")}>{busy === "generate" ? "Generating…" : "Regenerate print files"}</button>}
        {completed && !archived && <button className="btn btn-dark btn-sm" disabled={!!busy} onClick={() => call("archive")}>Archive</button>}
        {archived && <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => call("unarchive")}>Restore from archive</button>}
      </div>
      {!paid && <p className="text-xs text-copper-dark">Unpaid - the pipeline is locked until the customer pays.</p>}
      {busy && <p className="text-xs text-[#777]">Working… large CSV merges can take up to a minute.</p>}
      {msg && <p role="status" className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? "bg-sage-soft text-sage-dark" : "bg-[#fdecea] text-[#b3261e]"}`}>{msg.s}</p>}
    </div>
  );
}
