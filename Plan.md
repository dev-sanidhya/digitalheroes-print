# Plan - Digital Heroes Print (PRD Level 2 assignment)

## Approach
Next.js 16 + Supabase. Everything parameter-driven: products are rows with a `config` jsonb (sizes, materials, options, tiers, print rules), designs are JSON (mm coordinates), and one layout/fitting code path drives the browser preview and the server print engine.

## State (this session)
- Full app built and compiling (`next build` passes). Print engine verified by rendering all 6 products to PDF/PNG and a 3-row CSV merge.
- Run end to end against Supabase project dh-print-platform and deployed to Vercel: https://dh-print-platform.vercel.app (team sanidhyas-projects). Live order, proof approval, print files, invoice verified.
- Remaining: designer drag/resize manual QA, mobile QA, Stripe/Resend untested, push to GitHub, submit to hr@digitalheroes.co.in.

## Key decisions
- Server-authoritative pricing; print-area clamp enforced client and server.
- Approval gate: print files only generate after an approved proof (`generatePrintFiles` throws otherwise; admin advance to production is blocked).
- Sandbox payment gateway + Stripe Checkout when keys exist.
- Service-role signup to avoid email-confirm blocking review.

## Next steps
1. User creates NEW Supabase project + NEW Vercel account; fills `.env.local`.
2. `npm run db:setup`, then end-to-end test: signup, configure, design, checkout, proof approve, admin download, CSV merge, reorder.
3. Deploy to Vercel (env vars in dashboard), smoke test live URL, put test credentials in README/submission.
4. Email hr@digitalheroes.co.in with live link + credentials.

## Session 2 update
- Live QA (50 automated checks against production) passed: auth, pricing/discount tiers, server-side clamps, RLS isolation, approval gate, print files, Xero export, audit log.
- Fixed: designer drag (pointer capture handlers moved to the svg), mobile hero overlap.
- Test data cleaned (unpaid quotes, QA user); 5 paid sample orders remain.
- Submission email drafted in SUBMISSION_EMAIL.html (not sent). Repo is private: make public or add reviewers before sending.

## Session 3: SMTP email verification (new requirement)
- Built: nodemailer SMTP, `email_verifications` table (migration 0002), /api/auth/{signup,verify,resend}, login blocked until verified, Check-your-inbox UI with resend. 18/18 tests pass against a local SMTP server.
- DONE: Gmail SMTP (app password 'DH Print') set in .env.local + Vercel env, deployed. Live test passed: signup -> email in real inbox -> login blocked -> link verifies -> login works -> link single-use. To revoke: delete 'DH Print' at myaccount.google.com/apppasswords and rotate SMTP_PASS on Vercel.
