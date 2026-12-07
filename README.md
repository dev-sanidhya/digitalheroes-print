# Digital Heroes Print

A web-to-print platform for a six-division print business: labels & stickers, race & event numbers, MTB boards, stamps, trophies and laser-cut work. Customers configure, price, design, proof and order online; staff run every job from quote to production in one console. Built for the Digital Heroes PRD (Level 2).

**Stack:** Next.js 16 (App Router) + React 19 + Tailwind 4, Supabase (Postgres, Auth, Storage), server-side print engine (`pdf-lib` + `@napi-rs/canvas`), Stripe Checkout (optional) with a built-in test-mode gateway.

**Live:** https://dh-print-platform.vercel.app

## Test credentials (created by `npm run db:setup`)

| Role | Email | Password |
|---|---|---|
| Customer | `customer@dhprint.demo` | `DHprint#2026` |
| Admin | `admin@dhprint.demo` | `DHprint#2026` |

Anyone can also sign up at `/signup`: a verification email is sent over SMTP and the account can only sign in after the link is clicked (the two demo accounts are pre-verified). Test card for the sandbox gateway: `4242 4242 4242 4242`, any future expiry, any CVC. `4000 0000 0000 0002` demonstrates a decline.

## Setup

1. Create a **new** Supabase project and a **new** Vercel account (per the brief).
2. `cp .env.example .env.local` and fill in the Supabase URL, anon key, service-role key, the database connection string and the SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`).
3. `npm install`
4. `npm run db:setup` - applies `supabase/migrations/0001_init.sql`, creates the three private storage buckets, seeds the catalogue (6 divisions, 6 flexible products, 12 templates) and the two demo accounts.
5. `npm run dev`

Deploy: import the repo into Vercel, add the same environment variables (never committed), deploy. Optional: `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` for real card payments (`/api/stripe/webhook`), `RESEND_API_KEY` for email delivery.

## What is built (PRD section → where)

| PRD | Feature | Code |
|---|---|---|
| 03 Roles | Visitor / customer / admin, enforced three ways: route gate (`proxy.ts`), server checks (`lib/auth.ts`), Postgres RLS | `proxy.ts`, `lib/auth.ts`, `supabase/migrations` |
| 04 Catalogue | One parameter-driven product per division: sizes, materials, options, tiers and print rules live in `products.config` (jsonb) - no SKU per size | `scripts/seed-data.mjs`, `lib/types.ts` |
| 05 Pricing | Live per-unit pricing by size, material, options, quantity; automatic volume discounts; VAT-inclusive totals; one shared function in browser and server (server is authoritative) | `lib/pricing.ts` |
| 05 Checkout | Stripe Checkout when configured, otherwise a sandbox card gateway with decline cases; order + payment written to Postgres; Xero-shaped CSV export | `app/api/orders/**`, `app/api/stripe/**`, `app/api/admin/export` |
| 06 Designer | Browser editor: text, fonts, colours, logo upload, move/resize/rotate; everything locked inside the print area; live proof preview; upload path for finished PDF/SVG/AI/PNG | `components/Designer.tsx`, `lib/geometry.ts` |
| 07 Print engine | Server-side vector PDF + high-res PNG with bleed and cut contour; CSV variable-data merge (one PDF per row + zip + combined PDF); per-placeholder shrink-to-fit / fill / tracking / min-max font; `OrderID_ProductType_Date_Output` folders | `lib/render.ts`, `lib/orders.ts`, `lib/fit.ts` |
| 08 Proofs | Versioned proofs (v1, v2 ...), approval log (who/which version/when), change requests, **approval gate** - print files only generate after an approved proof | `lib/orders.ts`, `components/ProofPanel.tsx` |
| 09-10 Customer | Auth, order history, active proofs with version state, saved designs with print-readiness score, one-click reorder, downloadable invoices, profile | `app/account`, `app/orders` |
| 11 Production | Searchable job DB (status/customer/date/product), ready-for-production indicator, authenticated file download (logged), pipeline advance, reports, archive | `app/admin/**` |
| 12 UI/UX | Boutique-industrial: neutral cream/ink base, copper call-to-action, geometric display type, mono spec labels, mobile-first, subtle motion, live-rendered gallery | `app/globals.css` |
| 13 Technical | Mobile-first, session auth (HTTPS), email notifications (Resend + outbox table), server-side file generation | `lib/notify.ts` |
| 14 Scalability | New division = insert rows; templates and options are data; multi-account ready (`orders.user_id`, extendable to `accounts`); `orders` is source for a future mobile API; Xero export shape is ready for the API | see Decisions |

## Pipeline

`quote → order → artwork → proof → production → completed`

- Checkout creates a **quote** (price recomputed server-side).
- Payment moves it to **order**. In-browser designs auto-generate proof **v1** and land on **proof**; uploaded artwork lands on **artwork** for staff to check and issue a proof.
- Customer **approves** (logged) → **production**, print files are generated on the server and unlocked for admins. A change request creates the next version (v2, v3 ...).
- Reorder reuses approved artwork, so it is pre-approved and goes straight to production after payment.
- Admin advances to **completed**, then can **archive**.

## Database schema

`supabase/migrations/0001_init.sql` is the documented source of truth. Tables: `profiles` (role), `divisions`, `products` (config jsonb), `templates` (design jsonb), `designs` (saved), `orders`, `proofs` (versions), `order_events` (audit trail), `print_files` (admin only), `notifications` (email outbox). RLS: customers can only read their own rows; `print_files` has no customer policy at all. Files live in three private buckets (`uploads`, `proofs`, `production`) and are only reachable through the authenticated `/api/files` proxy or admin-signed URLs.

## Decisions on ambiguous points

- **Currency / VAT:** GBP, 20% VAT, all prices VAT-inclusive; delivery £4.95 free over £75.
- **Single-item orders:** one configured product per order keeps proofing and the pipeline unambiguous. `orders` can gain an `order_items` table for multi-item baskets without touching proofs/files.
- **Print area for circular products:** the inscribed square minus the safe margin.
- **Email verification (SMTP):** sign-up creates an unconfirmed Supabase user and emails a single-use link via nodemailer (`lib/mail.ts`, `lib/verification.ts`). Only the SHA-256 of the token is stored (`email_verifications`), links expire after 24h, resend has a 60s cooldown and never reveals whether an account exists. Supabase refuses password login until `email_confirmed_at` is set, so verification cannot be bypassed.
- **Payments:** a sandbox gateway runs when no Stripe key is configured; card data is validated but never stored. Setting `STRIPE_SECRET_KEY` switches to hosted Stripe Checkout (PCI-compliant redirect) with webhook confirmation.
- **CSV merge** is capped at 500 rows per run to stay inside a serverless invocation; larger jobs can be split or moved to a queue.
- **Fonts:** six open fonts shipped once in `public/fonts` and used by both browser and server so the proof matches the print file.

## Project layout

```
app/            routes (storefront, designer, checkout, account, admin, api)
components/     UI (Designer, DesignSvg, ConfigPanel, ProofPanel, admin widgets)
lib/            pricing, fit, geometry, layout (shared) - render, orders, invoice, notify (server)
scripts/        setup.mjs (migrate + seed), seed-data.mjs
supabase/       migrations
```
