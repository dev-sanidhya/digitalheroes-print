"use client";
import { supabaseBrowser } from "./supabase/browser";

/** Direct-to-storage upload via a server-issued signed token (keeps large artwork off the app server). */
export async function uploadFile(file: File): Promise<string> {
  if (file.size > 40 * 1024 * 1024) throw new Error("File is larger than 40 MB.");
  const r = await fetch("/api/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: file.name }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Upload failed");
  const { error } = await supabaseBrowser().storage.from("uploads").uploadToSignedUrl(j.path, j.token, file, { contentType: file.type || undefined });
  if (error) throw new Error(error.message);
  return j.path as string;
}

export const imageSize = (url: string) =>
  new Promise<{ w: number; h: number }>((res, rej) => {
    const i = new Image();
    i.onload = () => res({ w: i.naturalWidth || 100, h: i.naturalHeight || 100 });
    i.onerror = () => rej(new Error("Could not read that image."));
    i.src = url;
  });
