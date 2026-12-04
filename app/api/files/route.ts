import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Authenticated file proxy. uploads: owner or admin. proofs: order owner or admin. production: admin only.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const bucket = url.searchParams.get("bucket") ?? "uploads";
  const path = url.searchParams.get("path") ?? "";
  const dl = url.searchParams.get("download");
  const me = await getProfile();
  if (!me) return new NextResponse("Unauthorized", { status: 401 });
  if (!["uploads", "proofs", "production"].includes(bucket) || path.includes("..")) return new NextResponse("Bad request", { status: 400 });
  const sb = supabaseAdmin();
  let allowed = me.role === "admin";
  if (!allowed && bucket === "uploads") allowed = path.split("/")[0] === me.id;
  if (!allowed && bucket === "proofs") {
    const { data } = await sb.from("orders").select("user_id").eq("id", path.split("/")[0]).single();
    allowed = data?.user_id === me.id;
  }
  if (!allowed) return new NextResponse("Forbidden", { status: 403 });
  const { data, error } = await sb.storage.from(bucket).download(path);
  if (error || !data) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(data, {
    headers: {
      "Content-Type": data.type || "application/octet-stream",
      "Cache-Control": "private, max-age=300",
      ...(dl ? { "Content-Disposition": `attachment; filename="${path.split("/").pop()}"` } : {}),
    },
  });
}
