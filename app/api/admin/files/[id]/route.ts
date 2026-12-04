import { NextResponse } from "next/server";
import { apiAdmin, logEvent } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Production file download - admin only, and logged.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const { id } = await params;
  const sb = supabaseAdmin();
  const { data: f } = await sb.from("print_files").select("*").eq("id", id).single();
  if (!f) return new NextResponse("Not found", { status: 404 });
  const { data } = await sb.storage.from("production").createSignedUrl(f.path, 60, { download: f.name });
  if (!data) return new NextResponse("Could not sign URL", { status: 500 });
  await logEvent({ order_id: f.order_id, kind: "file_downloaded", actor: a.profile, note: f.name });
  return NextResponse.redirect(data.signedUrl);
}
