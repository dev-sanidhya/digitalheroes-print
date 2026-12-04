import Link from "next/link";
import { getProfile } from "@/lib/auth";
import SignOut from "./SignOut";

export default async function Header() {
  const me = await getProfile();
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 text-cream backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 md:px-6">
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-copper text-sm text-white">d</span>
          digital<span className="text-sage">.</span><span className="hidden font-mono text-[10px] font-normal tracking-[0.2em] text-sage sm:inline">PRINT</span>
        </Link>
        <nav className="ml-4 hidden items-center gap-5 text-sm md:flex">
          <Link href="/#products" className="hover:text-sage">Products</Link>
          <Link href="/#calculator" className="hover:text-sage">Instant price</Link>
          <Link href="/gallery" className="hover:text-sage">Gallery</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {me ? (
            <>
              {me.role === "admin" && <Link href="/admin" className="btn btn-sm border border-sage/60 text-sage hover:bg-sage/10">Admin</Link>}
              <Link href="/account" className="btn btn-sm btn-ghost !border-white/20 !text-cream hover:!bg-white/10">{me.full_name?.split(" ")[0] ?? "Account"}</Link>
              <SignOut />
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-sm btn-ghost !border-white/20 !text-cream hover:!bg-white/10">Sign in</Link>
              <Link href="/signup" className="btn btn-sm btn-primary">Start free</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
