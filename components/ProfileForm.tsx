"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ProfileForm({ p }: { p: { full_name: string; company: string; phone: string } }) {
  const router = useRouter();
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setMsg("");
      const f = new FormData(e.currentTarget);
      const r = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(f)) });
      setBusy(false); setMsg(r.ok ? "Saved" : "Could not save"); router.refresh();
    }}>
      <div><label className="label">Name</label><input name="full_name" className="input" defaultValue={p.full_name} required /></div>
      <div><label className="label">Company</label><input name="company" className="input" defaultValue={p.company} /></div>
      <div><label className="label">Phone</label><input name="phone" className="input" defaultValue={p.phone} /></div>
      <div className="flex items-center gap-3 sm:col-span-3"><button className="btn btn-dark btn-sm" disabled={busy}>Update profile</button><span className="text-sm text-sage-dark">{msg}</span></div>
    </form>
  );
}
