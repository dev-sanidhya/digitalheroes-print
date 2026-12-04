"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/account";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const signup = mode === "signup";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr(""); setBusy(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim(), password = String(f.get("password"));
    try {
      if (signup) {
        const res = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, full_name: f.get("name") }) });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
      }
      const { error } = await supabaseBrowser().auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
      router.push(next); router.refresh();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 md:grid-cols-2 md:py-20">
      <div className="hidden flex-col justify-center md:flex">
        <div className="eyebrow mb-3">§ {signup ? "New account" : "Welcome back"}</div>
        <h1 className="text-5xl font-bold leading-[1.05]">{signup ? "Create your" : "Sign in to your"} <span className="italic-accent">print studio.</span></h1>
        <ul className="mt-6 space-y-2 text-[15px] text-[#555b52]">
          <li>• Save designs and approved proofs</li><li>• Track every order through production</li><li>• Reorder past jobs in one click</li>
        </ul>
      </div>
      <form onSubmit={submit} className="card rise space-y-4 p-6 md:p-8">
        <h2 className="text-2xl font-bold">{signup ? "Create account" : "Sign in"}</h2>
        {signup && <div><label className="label" htmlFor="name">Full name</label><input id="name" name="name" required className="input" autoComplete="name" /></div>}
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={8} className="input" autoComplete={signup ? "new-password" : "current-password"} /></div>
        {err && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Please wait..." : signup ? "Create account" : "Sign in"}</button>
        <p className="text-center text-sm text-[#666b61]">
          {signup ? <>Already have an account? <Link className="font-semibold text-sage-dark underline" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></>
            : <>New here? <Link className="font-semibold text-sage-dark underline" href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
