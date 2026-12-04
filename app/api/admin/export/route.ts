import { NextResponse } from "next/server";
import Papa from "papaparse";
import { apiAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/server";

// Xero-ready export: matches Xero's "Sales Invoices" CSV import columns.
// A full Xero API sync can replace this later by posting the same rows to /Invoices.
export async function GET() {
  const a = await apiAdmin();
  if ("error" in a) return a.error;
  const { data } = await supabaseAdmin()
    .from("orders").select("ref,created_at,paid_at,total_cents,vat_cents,quantity,subtotal_cents,products(name),profiles(full_name,email)")
    .eq("payment_status", "paid").order("created_at");
  const rows = (data ?? []).map((o: any) => {
    const date = new Date(o.paid_at ?? o.created_at);
    const d = (x: Date) => x.toLocaleDateString("en-GB");
    return {
      ContactName: o.profiles?.full_name ?? o.profiles?.email, EmailAddress: o.profiles?.email, InvoiceNumber: `INV-${o.ref}`,
      Reference: o.ref, InvoiceDate: d(date), DueDate: d(date), Description: `${o.products?.name} x ${o.quantity}`,
      Quantity: 1, UnitAmount: ((o.total_cents - o.vat_cents) / 100).toFixed(2), AccountCode: "200", TaxType: "20% (VAT on Income)", Currency: "GBP",
    };
  });
  return new NextResponse(Papa.unparse(rows), { headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="xero-sales-invoices.csv"' } });
}
