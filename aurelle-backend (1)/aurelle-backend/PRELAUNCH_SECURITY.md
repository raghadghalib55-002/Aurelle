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

## Audit fixes (2026-11-30) — deploy in this order

The front end, the Edge Function and migration `005_integrity.sql` depend on each other. Deploy them together, in this order, during a quiet period:

1. **Database:** open `supabase/migrations/005_integrity.sql` and replace `__ADMIN_EMAIL__` with the admin login email (do not commit that edit). Run the whole file in the Supabase SQL Editor. It is a single transaction and aborts without changes if the admin user is not found.
1b. **Portfolio:** run `supabase/migrations/006_portfolio.sql` (after 005). It creates the `portfolio_items` table, the public `portfolio` image bucket (separate from the private dress-photos bucket) and admin-only write rules, and seeds the three current pieces. Until it runs, the site keeps showing the built-in pieces.
1c. **Package prices:** run `supabase/migrations/007_package_prices.sql` (after 005). It creates `package_prices` (public read, admin-only update). Set prices in the dashboard under **Packages**; the site shows them as “From …” on How it works and the order form. Empty = price hidden.
1d. **Packages & contact details:** run `supabase/migrations/008_packages_and_contact.sql` (after 007). It creates `packages` (admin can add, rename, describe, price, hide, reorder and delete packages — existing prices are copied over) and `site_contact` (email, WhatsApp, phone, Instagram, location, reply time). Both are public-read and admin-only write. Manage them in the dashboard under **Packages** and **Contact**. Until it is run, the site keeps the three built-in packages and the 007 prices.
1e. **Deleting requests:** run `supabase/migrations/009_delete_requests.sql` (after 005). It adds `admin_delete_request(ref)` (admin-only; deletes the request with its payments and history) and lets the admin remove files from the private `dress-photos` bucket. Direct `DELETE` on `requests` stays revoked. Use the trash button in the requests list or **Delete request** on a request's page — for test orders and duplicates only, as it cannot be undone.
1f. **Occasion types:** run `supabase/migrations/010_occasions.sql` (after 006). It creates `occasions` (admin can add, rename, hide, reorder and delete occasion types; the five current ones are seeded) and converts `portfolio_items.occasion` from a number to the occasion name. Renaming an occasion also renames it on portfolio pieces; requests keep the name they were sent with. Then **redeploy the `submit-request` Edge Function** (step 2) so it accepts the new occasions by name — until then an order with a new occasion is saved as “Other”. Manage them in the dashboard under **Occasions**.
2. **Edge Function:** `supabase functions deploy submit-request --no-verify-jwt`. Then confirm the `ADMIN_EMAIL` secret is set (`supabase secrets list`). The function no longer falls back to a hard-coded address, so without the secret no notification email is sent.
3. **Front end:** push or merge the branch Render deploys from.
4. **Smoke test:** submit one order, then as admin edit price, deadline and notes in quick succession, reload, record a payment, reload, then try an invalid status change (e.g. Delivered → Submitted). It must be refused.

What changed:
- Admin access is checked by user id (`public.admins`), not by the e-mail claim.
- `price` is numeric with a `currency` column. Statuses are constrained, and transitions are enforced by a trigger (Delivered is final, In Design requires a payment, Delivered requires full payment).
- Payments are an append-only ledger (payments and refunds) written only through the `record_payment()` RPC. The RPC is atomic and idempotent, so a retry can never duplicate a payment.
- `request_events` keeps an audit trail of status, price, deadline, notes, payment and refund changes.
- Admin UI: edits are queued instead of silently dropped, with a visible "Saving… / All changes saved" state. The session refreshes automatically, and logout revokes the session server-side. The UI shows balance due and overpayment and only offers valid next statuses.
- Order form: past dates and a delivery date after the event are rejected (client and server). Photos are kept at up to 1600 px instead of 480 px. Each failure gets a clear bilingual error message, and Turnstile failures show guidance.
- Edge Function: Turnstile is verified before the photos are decoded, and references now have 8 random characters (e.g. `AUR-2612-7KQ3MXR2`) with collision retry. The admin email links to the dashboard. The rate limit is 10 attempts/hour/IP, because failed attempts also count.

### Dashboard-only steps (cannot be done from code)

- **Supabase → Authentication → SMTP:** configure custom SMTP (e.g. Resend SMTP with a verified domain). The built-in sender's hourly limit blocks password recovery.
- **Supabase → Authentication → URL Configuration:** add `https://<site>/reset-password.html` to the allowed redirect URLs.
- **Supabase → Authentication → MFA:** enable TOTP and enrol the admin. Then switch `public.is_admin()` to the `aal2` variant shown in `005_integrity.sql`, and add an MFA prompt to the admin login.
- **Render → Static Site → Headers** (path `/*`): `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. A full Content-Security-Policy needs the inline `onclick` handlers removed first.
- **Resend:** verify a sending domain and set the `FROM_EMAIL` secret.
- **Content:** publish the final privacy policy, terms, refund/revision policy and contact details (the site still shows placeholders).
- **Cleanup:** delete the test orders and the QA TEST payment before launch.

## Portfolio manager (admin)

Admin → **Portfolio** tab:
- **Add a piece:** English/Arabic title and story, occasion, a web address name (e.g. `golden-tulle` → `#work-golden-tulle`), an invitation image (required) and a dress image (optional). Images are resized to max 2000 px.
- **Edit, Hide/Publish, ↑/↓ to reorder.** Delete is inside Edit. The first three published pieces appear on the home page.
- Only the admin (`public.is_admin()`) can write. Visitors only see published pieces. Replaced or deleted images are removed from storage.
