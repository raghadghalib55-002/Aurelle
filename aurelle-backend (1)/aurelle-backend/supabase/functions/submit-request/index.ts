import { createClient } from 'npm:@supabase/supabase-js@2';
const ADMIN = Deno.env.get('ADMIN_EMAIL') ?? 'raghadghalib55@gmail.com';
const FROM = Deno.env.get('FROM_EMAIL') ?? 'AURELLE <onboarding@resend.dev>';
const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') ?? '';
const cors = { 'Access-Control-Allow-Origin': allowedOrigin,
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const OCC = ['Engagement', 'Katb Kitab', 'Wedding', 'Save the Date', 'Other'];
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  const salt = Deno.env.get('RATE_LIMIT_SALT');
  if (!allowedOrigin || !secret || !salt) return json({ error: 'service_not_configured' }, 503);
  if (req.headers.get('origin') !== allowedOrigin) return json({ error: 'origin' }, 403);
  let b: any;
  try {
    const raw = await req.text();
    if (raw.length > 12_000_000) return json({ error: 'too_large' }, 413);
    b = JSON.parse(raw);
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Error('Invalid body');
  } catch { return json({ error: 'bad_json_or_too_large' }, 400); }

  // IP headers must be set by a trusted proxy. Confirm ingress behavior before production.
  const clientIp = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (!clientIp) return json({ error: 'client_identity' }, 403);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + clientIp));
  const keyHash = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
  const { data: permitted, error: rateError } = await sb.rpc('rate_limit_submit', { p_key: keyHash, p_limit: 5 });
  if (rateError) return json({ error: 'rate_limit_unavailable' }, 503);
  if (!permitted) return json({ error: 'rate_limited' }, 429);
  if (b.website) return json({ ref: 'AUR-0000-0000', notified: false }); // honeypot: pretend success to bots
  const s = (k: string, max = 300) => String(b[k] ?? '').trim().slice(0, max);
  const errs: string[] = [];
  const occ = Number(b.occ); if (!Number.isInteger(occ) || occ < 0 || occ > 4) errs.push('occ');
  for (const k of ['pkg', 'names', 'venue', 'date', 'time', 'delivery', 'name', 'wa']) if (!s(k)) errs.push(k);
  if (!/^\S+@\S+\.\S+$/.test(s('email'))) errs.push('email');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s('date')) || !/^\d{4}-\d{2}-\d{2}$/.test(s('delivery'))) errs.push('dates');
  const ph: string[] = Array.isArray(b.photos) ? b.photos : [];
  if (ph.length < 1 || ph.length > 5) errs.push('photos');
  if (b.agree !== true) errs.push('consent');
  if (ph.some(p => typeof p !== 'string' || !p.startsWith('data:image/jpeg;base64,') || p.length > 2_000_000)) errs.push('photo format');
  const decodedPhotos: Uint8Array[] = [];
  if (!errs.length) {
    try {
      let total = 0;
      for (const photo of ph) {
        const bin = Uint8Array.from(atob(photo.split(',')[1]), c => c.charCodeAt(0));
        if (bin.length < 4 || bin[0] !== 0xff || bin[1] !== 0xd8 ||
            bin[bin.length - 2] !== 0xff || bin[bin.length - 1] !== 0xd9) throw new Error('Invalid JPEG');
        total += bin.length;
        if (total > 7_500_000) throw new Error('Too large');
        decodedPhotos.push(bin);
      }
    } catch { errs.push('photo content'); }
  }
  if (errs.length) return json({ error: 'validation', fields: errs }, 422);
  const token = String(b.turnstile_token || '').slice(0, 2500);
  if (!token) return json({ error: 'captcha_required' }, 422);
  let verified = false;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, remoteip: clientIp })
    });
    const result = await response.json();
    verified = response.ok && result.success === true && result.hostname === new URL(allowedOrigin).hostname;
  } catch { verified = false; }
  if (!verified) return json({ error: 'captcha' }, 403);

  const d = new Date(), rnd = crypto.getRandomValues(new Uint8Array(4)); 
  const ref = `AUR-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-${[...rnd].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 6).toUpperCase()}`;
  const paths: string[] = [];
  for (let i = 0; i < ph.length; i++) {
    const bin = decodedPhotos[i];
    const path = `${ref}/${i + 1}.jpg`;
    const { error } = await sb.storage.from('dress-photos').upload(path, bin, { contentType: 'image/jpeg' });
    if (error) { if (paths.length) await sb.storage.from('dress-photos').remove(paths); return json({ error: 'upload' }, 500); }
    paths.push(path);
  }
  const { error: dbErr } = await sb.from('requests').insert({ ref, occasion: OCC[occ], package: s('pkg'), preferences: s('prefs', 2000), names: s('names'),
    event_date: s('date'), event_time: s('time', 20), venue: s('venue'), language: s('lang', 20), wording: s('wording', 3000),
    delivery_date: s('delivery'), customer_name: s('name'), email: s('email'), whatsapp: s('wa', 30), photos: paths, consent_at: new Date().toISOString() });
  if (dbErr) { await sb.storage.from('dress-photos').remove(paths); return json({ error: 'save' }, 500); }

  // Request is saved. Now notify; a failed email never loses the request.
  let notified = false;
  try {
    const { data: urls } = await sb.storage.from('dress-photos').createSignedUrls(paths, 60 * 60 * 24 * 7);
    const wa = s('wa').replace(/[^\d]/g, '');
    const html = `<div style="font-family:Georgia,serif;color:#49372C"><h2>New AURELLE request ${esc(ref)}</h2>
      <p><b>${esc(OCC[occ])}</b> · ${esc(s('pkg'))} · ${esc(s('lang', 20))}</p>
      <p><b>Names:</b> ${esc(s('names'))}<br><b>Event:</b> ${esc(s('date'))} ${esc(s('time', 20))} · ${esc(s('venue'))}<br><b>Wanted by:</b> ${esc(s('delivery'))}</p>
      <p><b>Preferences:</b> ${esc(s('prefs', 2000))}<br><b>Wording:</b> ${esc(s('wording', 3000))}</p>
      <p><b>Customer:</b> ${esc(s('name'))} · ${esc(s('email'))} · <a href="https://wa.me/${wa}">WhatsApp ${esc(s('wa', 30))}</a></p>
      <p>Dress photos (private links, expire in 7 days):<br>${(urls ?? []).map((u, i) => `<a href="${esc(u.signedUrl)}">Photo ${i + 1}</a>`).join(' · ')}</p></div>`;
    const r = await fetch('https://api.resend.com/emails', { method: 'POST',
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [ADMIN], reply_to: s('email'), subject: `New AURELLE request ${ref} — ${OCC[occ]}`, html }) });
    notified = r.ok;
  } catch { notified = false; }
  return json({ ref, notified });
});
