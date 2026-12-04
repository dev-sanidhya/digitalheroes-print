"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RoleSelect({ id, role, self }: { id: string; role: string; self: boolean }) {
  const router = useRouter(); const [err, setErr] = useState("");
  return (
    <span>
      <select className="input !w-32 !py-1.5" defaultValue={role} disabled={self} onChange={async (e) => {
        const r = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, role: e.target.value }) });
        if (!r.ok) setErr((await r.json()).error); else router.refresh();
      }}><option value="customer">customer</option><option value="admin">admin</option></select>
      {err && <span className="ml-2 text-xs text-[#b3261e]">{err}</span>}
    </span>
  );
}
