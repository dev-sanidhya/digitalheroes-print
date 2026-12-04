"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfigPanel, PriceCard } from "./ConfigPanel";
import { clampSelection, defaultSelection } from "@/lib/pricing";
import { uploadFile } from "@/lib/upload";
import type { Product, Selection } from "@/lib/types";

/** Upload path: customers may supply finished artwork (PDF, SVG, AI, PNG, JPG) instead of using the designer. */
export default function UploadArtwork({ product, loggedIn, reviseOrderId }: { product: Product; loggedIn: boolean; reviseOrderId?: string }) {
  const router = useRouter();
  const cfg = product.config;
  const [sel, setSel] = useState<Selection>(() => defaultSelection(cfg));
  const [file, setFile] = useState<{ path: string; name: string; url?: string } | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [over, setOver] = useState(false);

  useEffect(() => {
    try { const c = JSON.parse(sessionStorage.getItem(`dh:cfg:${product.slug}`) ?? "null"); if (c?.sel) setSel(c.sel); } catch {}
  }, [product.slug]);

  async function pick(f: File) {
    setErr("");
    if (!loggedIn) { router.push(`/login?next=${encodeURIComponent(`/design/${product.slug}?mode=upload`)}`); return; }
    if (!/\.(pdf|svg|ai|png|jpe?g)$/i.test(f.name)) return setErr("Upload a PDF, SVG, AI, PNG or JPG file.");
    setBusy(true);
    try { const path = await uploadFile(f); setFile({ path, name: f.name, url: /\.(png|jpe?g|svg)$/i.test(f.name) ? URL.createObjectURL(f) : undefined }); }
    catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  async function next() {
    if (!file) return setErr("Upload your artwork first.");
    if (reviseOrderId) {
      setBusy(true);
      const r = await fetch(`/api/orders/${reviseOrderId}/revise`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ artwork_path: file.path, artwork_name: file.name }) });
      const j = await r.json(); setBusy(false);
      if (!r.ok) return setErr(j.error);
      router.push(`/orders/${reviseOrderId}?revised=${j.version}`); return;
    }
    localStorage.setItem(`dh:draft:${product.slug}`, JSON.stringify({ source: "upload", sel: clampSelection(cfg, sel), artwork_path: file.path, artwork_name: file.name }));
    router.push(`/checkout?product=${product.slug}`);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-6">
      <Link href={`/products/${product.slug}`} className="eyebrow hover:underline">← Configure</Link>
      <h1 className="mb-6 mt-3 text-3xl font-bold">Upload artwork <span className="italic-accent">for {product.name}</span></h1>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) pick(f); }}
            className={`card grid min-h-64 cursor-pointer place-items-center border-2 !border-dashed p-6 text-center transition ${over ? "!border-copper bg-copper-soft" : ""}`}>
            {file ? (
              <div>
                {file.url ? <img src={file.url} alt="" className="mx-auto max-h-56 rounded" /> : <div className="grid h-24 w-24 place-items-center rounded-xl bg-ink text-xl font-bold text-cream">{file.name.split(".").pop()?.toUpperCase()}</div>}
                <p className="mt-3 text-sm font-semibold">{file.name}</p><p className="text-xs text-[#777]">Click to replace</p>
              </div>
            ) : (<div><div className="text-4xl">⬆</div><p className="mt-2 font-semibold">{busy ? "Uploading…" : "Drop your file here or click to browse"}</p><p className="mt-1 text-xs text-[#777]">PDF, SVG, AI, PNG or JPG - up to 40 MB</p></div>)}
            <input type="file" className="hidden" accept=".pdf,.svg,.ai,.png,.jpg,.jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }} />
          </label>
          {err && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">{err}</p>}
          <p className="text-xs text-[#666b61]">We check your artwork, then issue a proof for you to approve. Print files only unlock after you approve.</p>
        </div>
        <div className="space-y-4">
          {!reviseOrderId && <div className="card p-5"><ConfigPanel cfg={cfg} value={sel} onChange={setSel} /></div>}
          {!reviseOrderId && <PriceCard cfg={cfg} value={sel} />}
          <button className="btn btn-primary w-full" disabled={busy || !file} onClick={next}>{reviseOrderId ? "Submit revised artwork →" : "Continue to checkout →"}</button>
        </div>
      </div>
    </div>
  );
}
