"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PayForm({ orderId, total, stripe }: { orderId: string; total: string; stripe: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [card, setCard] = useState("4242 4242 4242 4242"); const [exp, setExp] = useState("12/30"); const [cvc, setCvc] = useState("123");

  async function pay(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await fetch(stripe ? `/api/orders/${orderId}/stripe` : `/api/orders/${orderId}/pay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ card, exp, cvc }) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error ?? "Payment failed"); setBusy(false); return; }
    if (stripe && j.url) { window.location.href = j.url; return; }
    router.push(`/orders/${orderId}?paid=1`); router.refresh();
  }

  return (
    <form onSubmit={pay} className="card space-y-4 p-6">
      <h2 className="text-xl font-bold">{stripe ? "Secure checkout" : "Card payment"} <span className="badge ml-2">{stripe ? "Stripe" : "Test mode"}</span></h2>
      {stripe ? <p className="text-sm text-[#666b61]">You will be redirected to Stripe&apos;s PCI-compliant hosted checkout to pay {total}.</p> : (
        <>
          <p className="rounded-lg bg-copper-soft p-3 text-xs text-copper-dark">Sandbox gateway - no real charge. Use test card <b>4242 4242 4242 4242</b>, any future expiry and CVC. Try <b>4000 0000 0000 0002</b> to see a decline.</p>
          <div><label className="label" htmlFor="card">Card number</label><input id="card" inputMode="numeric" className="input" value={card} onChange={(e) => setCard(e.target.value)} autoComplete="off" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="exp">Expiry (MM/YY)</label><input id="exp" className="input" value={exp} onChange={(e) => setExp(e.target.value)} /></div>
            <div><label className="label" htmlFor="cvc">CVC</label><input id="cvc" inputMode="numeric" className="input" value={cvc} onChange={(e) => setCvc(e.target.value)} /></div>
          </div>
        </>
      )}
      {err && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">{err}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Processing…" : stripe ? `Pay ${total} with Stripe` : `Pay ${total}`}</button>
    </form>
  );
}
