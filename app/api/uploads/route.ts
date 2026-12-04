import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

const ALLOWED = ["png", "jpg", "jpeg", "svg", "pdf", "ai", "csv", "webp"];

// Hands the browser a signed upload token so large artwork goes straight to storage.
export async function POST(req: Request) {
  const a = await apiUser();
  if ("error" in a) return a.error;
  const { filename } = await req.json().catch(() => ({}));
  const ext = String(filename ?? "").split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED.includes(ext)) return NextResponse.json({ error: `Unsupported file type .${ext}. Use PDF, SVG, AI, PNG or JPG.` }, { status: 400 });
  const safe = String(filename).replace(/[^a-z0-9._-]+/gi, "_").slice(-60);
  const path = `${a.profile.id}/${crypto.randomUUID().slice(0, 8)}-${safe}`;
  const { data, error } = await supabaseAdmin().storage.from("uploads").createSignedUploadUrl(path);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ path, token: data.token });
}
