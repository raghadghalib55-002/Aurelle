# AURELLE — Prelaunch security hardening (staging only)

> **Do not merge/deploy until these prerequisites are completed and tested.**
> Changes on `security/prelaunch-hardening-2026-11-30` have NOT been tested against the live Supabase project.

## Changes

- Server-side confirmation of consent, basic decoded JPEG checks and aggregate photo-size limit.
- Cloudflare Turnstile verified by Supabase Edge Function, including expected hostname.
- Hourly request rate-limiter SQL RPC using service-role-only access.
- Browser validation-error escaping and mandatory Turnstile in the request form.
- Admin changes now await Supabase persistence, and failed writes trigger a reload.
- Email image-link lifetime reduced from 7 days to 1 hour.

## MUST DO before deploying

1. In Supabase SQL Editor, execute `supabase/migrations/004_rate_limit.sql` on the **correct** project. The Edge Function fails closed when the RPC is absent.
2. In Cloudflare Turnstile, create a widget with **your actual Render hostname** (and a separate staging hostname for tests). Enter the **public** site key at `site/js/app.js` → `CONFIG.TURNSTILE_SITE_KEY`. Never put the secret here.
3. Configure Supabase Edge Function secrets: `TURNSTILE_SECRET_KEY`, `RATE_LIMIT_SALT` (a long random secret), `ALLOWED_ORIGIN` (exact deployed HTTPS origin). Keep `RESEND_API_KEY`, `ADMIN_EMAIL` and any existing secrets configured. No secrets in GitHub.
4. Check the Supabase Edge Function ingress: the rate limiter currently derives an IP from `cf-connecting-ip` or `x-forwarded-for`. Confirm that a trusted proxy sets these headers and they cannot be spoofed directly. Otherwise replace this limiter with one at a trusted ingress before launch.
5. Deploy the Edge Function to a **staging** Supabase environment and host the front end at a matching staging origin. Public submission requires anonymous access with verification performed inside the handler; check deployed JWT settings.
6. Confirm that the privacy/terms text is final and accurate. Existing UI copy explicitly calls these texts pending; do not accept commercial orders with placeholders.
7. Smoke test valid/invalid submission, absent consent, unverified/expired Turnstile token, corrupted JPEG, five images, repeated submissions, mail failure after DB save, admin login, unauthorized RLS access, payment failure and Arabic RTL on mobile.
8. After testing and reviewing, merge PR deliberately; do not auto-deploy `main` before the config is ready.

## Known limitations — still open

- Front-end payment recording makes a PATCH and payment INSERT in separate database requests (not atomic). Implement one DB transaction/RPC if automatic financial reporting is important.
- Browser admin access token does not currently support refresh; sessions will expire.
- Public order tracking by reference reveals some non-name fields including price and event date. Consider an independent private tracking token, and add tracking rate limiting.
- Email dress-photo URLs work for anyone possessing the link until expiry; move viewing behind admin authentication for stronger protection.
- Photos are verified by base64 prefix and JPEG beginning/end markers only; not a full image decoder nor malware scanning.
- No automated tests or confirmed live Render/Supabase end-to-end test was executed here.
- The system is not yet a complete digital-deliverables manager (previews, final uploads and portfolio CMS are out of scope of this patch).

## Render static-site configuration

- Branch: `main` **after** PR approval (use the security branch for staging).
- Root Directory: `aurelle-backend (1)/aurelle-backend`
- Build Command: `echo "No build required"`
- Publish Directory: `site`

Do not configure this as a Node Web Service; `site/` is static, while backend code runs on Supabase.
