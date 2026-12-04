// One-shot backend setup for a fresh Supabase project:
//   1. applies supabase/migrations/*.sql (needs DATABASE_URL)
//   2. creates the private storage buckets
//   3. seeds the catalogue (divisions, products, templates)
//   4. creates the demo admin + customer accounts
// Usage: npm run db:setup   (reads .env.local)
import { readFileSync, readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { divisions, products } from "./seed-data.mjs";

try { process.loadEnvFile(".env.local"); } catch {}

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, DATABASE_URL: dbUrl } = process.env;
if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local");

const ADMIN = { email: process.env.SEED_ADMIN_EMAIL || "admin@dhprint.demo", password: process.env.SEED_PASSWORD || "DHprint#2026", name: "Print Admin" };
const CUSTOMER = { email: process.env.SEED_CUSTOMER_EMAIL || "customer@dhprint.demo", password: process.env.SEED_PASSWORD || "DHprint#2026", name: "Demo Customer" };

if (dbUrl) {
  const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  for (const f of readdirSync("supabase/migrations").sort()) {
    console.log("migrating", f);
    await client.query(readFileSync(`supabase/migrations/${f}`, "utf8"));
  }
  await client.end();
} else {
  console.log("DATABASE_URL not set - skipping migration (run supabase/migrations/*.sql in the SQL editor first).");
}

const sb = createClient(url, key, { auth: { persistSession: false } });

for (const b of ["uploads", "proofs", "production"]) {
  const { error } = await sb.storage.createBucket(b, { public: false });
  console.log("bucket", b, error ? error.message : "created");
}

const divIds = {};
for (const d of divisions) {
  const { data, error } = await sb.from("divisions").upsert(d, { onConflict: "slug" }).select().single();
  if (error) throw error;
  divIds[d.slug] = data.id;
}
for (const [i, p] of products.entries()) {
  const { division, templates, ...rest } = p;
  const { data, error } = await sb.from("products").upsert({ ...rest, division_id: divIds[division], sort: i + 1 }, { onConflict: "slug" }).select().single();
  if (error) throw error;
  await sb.from("templates").delete().eq("product_id", data.id);
  const { error: te } = await sb.from("templates").insert(templates.map((t, j) => ({ ...t, product_id: data.id, sort: j })));
  if (te) throw te;
  console.log("product", p.slug);
}

async function ensureUser(u, role) {
  const { data: list } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
  let user = list?.users?.find((x) => x.email === u.email);
  if (!user) {
    const { data, error } = await sb.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true, user_metadata: { full_name: u.name } });
    if (error) throw error;
    user = data.user;
  }
  await sb.from("profiles").upsert({ id: user.id, email: u.email, full_name: u.name, role });
  console.log(role, u.email);
}
await ensureUser(ADMIN, "admin");
await ensureUser(CUSTOMER, "customer");
console.log("done");
