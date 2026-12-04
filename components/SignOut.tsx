"use client";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

export default function SignOut() {
  const router = useRouter();
  return (
    <button className="btn btn-sm btn-ghost !border-white/20 !text-cream hover:!bg-white/10" onClick={async () => {
      await supabaseBrowser().auth.signOut();
      router.push("/"); router.refresh();
    }}>Sign out</button>
  );
}
