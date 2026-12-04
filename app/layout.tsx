import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Digital Heroes Print - design, proof and order custom print",
  description: "Labels, race numbers, MTB boards, stamps, trophies and laser-cut work. Instant pricing, in-browser designer, proofs and one-click reorder.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a0b16" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <footer className="mt-16 bg-ink px-4 py-10 text-sm text-cream/70 md:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
            <div><span className="font-display text-lg font-bold text-cream">digital<span className="text-sage">.</span></span> Print - six divisions, one platform.</div>
            <div className="flex gap-5"><Link href="/#products">Products</Link><Link href="/gallery">Gallery</Link><Link href="/login">Sign in</Link></div>
          </div>
        </footer>
      </body>
    </html>
  );
}
