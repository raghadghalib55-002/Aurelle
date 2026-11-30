# AURELLE — go-live guide (email notifications to raghadghalib55@gmail.com)

## What you get
- site/ — the website: index.html (page shell), css/style.css, js/app.js (all logic + CONFIG), images/
- supabase/migrations/001_init.sql — tables, private photo bucket, access rules (only raghadghalib55@gmail.com can read data)
- supabase/functions/submit-request — validates the request, saves it + photos privately, emails you

## Steps (about 20 minutes)
1. Create a free project at supabase.com. In SQL Editor, paste and run 001_init.sql.
2. Create a free account at resend.com **using raghadghalib55@gmail.com** and make an API key.
   Without a verified domain, Resend only delivers to that account's own email — which is exactly your address, so it works for testing.
   Later, verify your own domain and set FROM_EMAIL (e.g. "AURELLE <hello@yourdomain.com>").
3. Install the Supabase CLI, then in this folder:
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set RESEND_API_KEY=re_xxx ADMIN_EMAIL=raghadghalib55@gmail.com ALLOWED_ORIGIN=https://YOUR-SITE-DOMAIN
   supabase functions deploy submit-request --no-verify-jwt
4. In Supabase > Authentication > Users, click "Add user", use raghadghalib55@gmail.com + a strong password, tick "Auto Confirm User". Also turn OFF "Allow new users to sign up" (Authentication > Providers > Email) so nobody else can create accounts.
5. In Supabase > Project Settings > API copy the Project URL and the anon public key. In site/js/app.js set:
   const CONFIG={SUBMIT_URL:'', SB:'https://YOUR_PROJECT_REF.supabase.co', SB_KEY:'YOUR_ANON_KEY', WHATSAPP:''}
   (The anon key is meant to be public; the database rules make everything unreadable except to your signed-in account.)
6. Host the site folder (Netlify / Vercel / Cloudflare Pages — drag & drop works).
7. Test: submit a request, check your inbox and Supabase > Table Editor > requests.

## Honest limits
- Admin (#admin) is live once SB is set: sign in with your email/password to see requests, photos (1-hour private links), change status, price, deadline, notes, accept/decline and record payments. Only raghadghalib55@gmail.com can read or change data (database rules); any other account sees nothing.
- Not built yet: uploading previews/final files and managing portfolio items from the admin screen.
- Email only. WhatsApp: the email contains a one-tap wa.me link to the customer. Automatic WhatsApp messages need Meta's Business API (separate approval).
- No confirmation email to the customer yet (needs a verified sending domain).
- Add bot protection (Cloudflare Turnstile) and a rate limit before heavy promotion; a honeypot is included.
- Policies/terms/pricing text still need your approval.
