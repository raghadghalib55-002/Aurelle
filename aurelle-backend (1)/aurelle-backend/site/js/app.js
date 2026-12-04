/* =========================================================
   AURELLE — single-page app
   Sections: config · data · helpers · service · pages ·
             order wizard · admin · router
   ========================================================= */

/* ---------- Config ---------- */
const CONFIG = {
  // Deployed submit-request function URL (see README). Empty = derived from SB.
  SUBMIT_URL: '',
  // Supabase project URL — no trailing path (the code adds /rest/v1, /auth/v1, ...)
  SB: 'https://orzpnlujxxxloqezipjn.supabase.co',
  SB_KEY: 'sb_publishable_xfN_CGrVwvmDgvjiN7eH5w_Ey0hVWOq',
  WHATSAPP: '',
  TURNSTILE_SITE_KEY: '0x4AAAAAAGZQtLqpm8utjwGh', // public Cloudflare Turnstile site key — set before accepting orders
};

/* ---------- Images ---------- */
const ICON = 'images/icons/';
const IMG = {
  logo: 'images/logo.jpg',
  inv: {
    pink: 'images/invitation-pink.jpg',
    navy: 'images/invitation-navy.jpg',
    ivory: 'images/invitation-ivory.jpg',
    green: 'images/invitation-green.webp',
  },
  dress: {
    pink: 'images/dress-pink.jpg',
    navy: 'images/dress-navy.jpg',
    ivory: 'images/dress-ivory.jpg',
    green: 'images/dress-green.webp',
    lace: 'images/dress-ivory-lace.webp',
  },
};

/* ---------- Language & helpers ---------- */
let lang = 'en';
try {
  lang = localStorage.getItem('al') || 'en';
} catch (e) {}

/** Pick the English or Arabic string for the current language. */
const L = (en, ar) => (lang === 'ar' ? ar : en);
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

/* ---------- Static data ---------- */
const ST = [
  'Submitted', 'Under Review', 'Awaiting Payment', 'In Design', 'Preview Sent',
  'Revision Requested', 'Approved', 'Delivered', 'Declined', 'Cancelled', 'On Hold',
];
const STA = [
  'مُقدَّم', 'قيد المراجعة', 'بانتظار الدفع', 'قيد التصميم', 'تم إرسال المعاينة',
  'طلب تعديل', 'معتمد', 'تم التسليم', 'مرفوض', 'ملغى', 'معلّق',
];

/* ---------- Occasions (managed by the admin in the `occasions` table; built-in fallback) ---------- */
const OCC_BUILTIN = [
  ['Engagement', 'خطوبة'],
  ['Katb Kitab', 'كتب كتاب'],
  ['Wedding', 'زفاف'],
  ['Save the Date', 'احجز التاريخ'],
  ['Other', 'أخرى'],
].map(([en, ar], i) => ({ id: '', en, ar, active: true, sort: i + 1 }));
let OCC = OCC_BUILTIN.slice(); // offered in the order form (active only)
let OCC_ALL = OCC_BUILTIN.slice(); // every occasion, also hidden ones (labels for older items)
let OCCDB = false; // true once the occasions table (010) is known to exist
/** An occasion is identified by its English name. Older data used a number 0–4. */
const occKey = (v) => (typeof v === 'number' ? (OCC_BUILTIN[v] || OCC_BUILTIN[4]).en : String(v || ''));
const occFind = (k) => {
  const x = occKey(k).trim().toLowerCase();
  return OCC_ALL.find((o) => o.en.trim().toLowerCase() === x) || OCC_BUILTIN.find((o) => o.en.toLowerCase() === x);
};
/** Display name in the current language (plain text — escape before use in HTML). */
const occLabel = (k) => {
  const o = occFind(k);
  return o ? L(o.en, o.ar || o.en) : occKey(k);
};
const occEn = (k) => (occFind(k) || { en: occKey(k) }).en;
const fromOcc = (x) => ({ id: x.id, en: x.name_en, ar: x.name_ar || '', active: x.active !== false, sort: x.sort_order || 0 });
function setOccasions(rows) {
  OCC_ALL = rows.slice().sort((a, b) => a.sort - b.sort);
  OCC = OCC_ALL.filter((o) => o.active);
}
async function loadOccasions(rerender = true) {
  if (!CONFIG.SB) return;
  try {
    const r = await fetch(CONFIG.SB + '/rest/v1/occasions?select=*&order=sort_order.asc,created_at.asc', { headers: { apikey: CONFIG.SB_KEY } });
    if (!r.ok) return; // migration 010 not run yet: keep the built-in list
    const d = await r.json();
    OCCDB = true;
    if (Array.isArray(d) && d.length) setOccasions(d.map(fromOcc));
    const k = (location.hash.slice(1) || 'home').split('-')[0];
    if (rerender && ['home', 'portfolio', 'work', 'order', 'track', 'admin'].includes(k)) go();
  } catch (e) {}
}
/** Order form: pick an occasion by its position in OCC (names are admin-entered, so never inlined into JS). */
function pickOcc(i) {
  if (OCC[i]) W.occ = OCC[i].en;
}

/* ---------- Packages (managed by the admin in the `packages` table; built-in fallback) ---------- */
const PK_BUILTIN = [
  { en: 'Signature', ar: 'سيغنتشر', dEn: 'Static digital invitation', dAr: 'دعوة رقمية ثابتة' },
  { en: 'Animated', ar: 'متحرّكة', dEn: 'Invitation with subtle motion', dAr: 'دعوة بحركة هادئة' },
  { en: 'Suite', ar: 'سويت', dEn: 'Invitation plus companion pieces', dAr: 'دعوة مع قطع مكمّلة' },
].map((p, i) => ({ id: '', price: null, currency: 'JOD', active: true, sort: i + 1, ...p }));
let PK = PK_BUILTIN.map((p) => ({ ...p })); // packages shown on the website (active only)
let PKP = {}; // { [name_en]: { price, currency } } — includes hidden packages (used by the admin)
let PKLOADED = false;
const fmtPrice = (n) => (Number(n) % 1 ? Number(n).toFixed(2) : String(Number(n)));
const pkName = (p) => L(p.en, p.ar || p.en);
const pkDesc = (p) => L(p.dEn, p.dAr || p.dEn);
/** "From 120 JOD" for a package, or '' when no price is set. */
const pkPrice = (name) => {
  const p = PKP[name];
  return p && p.price != null ? L('From ', 'يبدأ من ') + fmtPrice(p.price) + ' ' + (p.currency || 'JOD') : '';
};
const fromPk = (x) => ({
  id: x.id, en: x.name_en, ar: x.name_ar || '', dEn: x.desc_en || '', dAr: x.desc_ar || '',
  price: x.price == null ? null : Number(x.price), currency: x.currency || 'JOD', active: x.active !== false, sort: x.sort_order || 0,
});
/** Replace the package lists from rows (all rows for the admin, active rows for visitors). */
function setPackages(rows) {
  const sorted = rows.slice().sort((a, b) => a.sort - b.sort);
  PK = sorted.filter((p) => p.active);
  PKP = {};
  sorted.forEach((p) => (PKP[p.en] = { price: p.price, currency: p.currency }));
}
async function loadPackages(rerender = true) {
  if (!CONFIG.SB) return;
  try {
    const h = { headers: { apikey: CONFIG.SB_KEY } };
    const r = await fetch(CONFIG.SB + '/rest/v1/packages?select=*&order=sort_order.asc,created_at.asc', h);
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d) && d.length) setPackages(d.map(fromPk));
    } else {
      // Migration 008 not run yet: keep the built-in list and read prices from 007.
      const r2 = await fetch(CONFIG.SB + '/rest/v1/package_prices?select=package,price,currency', h);
      const d = r2.ok ? await r2.json() : [];
      if (Array.isArray(d)) setPackages(PK_BUILTIN.map((p) => {
        const x = d.find((y) => y.package === p.en);
        return x ? { ...p, price: x.price == null ? null : Number(x.price), currency: x.currency || 'JOD' } : { ...p };
      }));
    }
    PKLOADED = true;
    const k = (location.hash.slice(1) || 'home').split('-')[0];
    if (rerender && ['home', 'how', 'order', 'admin'].includes(k)) go();
  } catch (e) {}
}
/** Order form: pick a package by its position in PK (names are admin-entered, so never inlined into JS). */
function pickPkg(i) {
  if (PK[i]) W.pkg = PK[i].en;
}

/* ---------- Contact details (managed by the admin in `site_contact`) ---------- */
let CONTACT = { email: '', whatsapp: CONFIG.WHATSAPP || '', phone: '', instagram: '', location_en: '', location_ar: '', hours_en: '', hours_ar: '' };
let CONTACT_LOADED = false;
async function loadContact(rerender = true) {
  if (!CONFIG.SB) return;
  try {
    const r = await fetch(CONFIG.SB + '/rest/v1/site_contact?select=*&id=eq.1', { headers: { apikey: CONFIG.SB_KEY } });
    if (!r.ok) return;
    const d = await r.json();
    if (Array.isArray(d) && d[0]) CONTACT = { ...CONTACT, ...d[0] };
    CONTACT_LOADED = true;
    if (rerender) go();
  } catch (e) {}
}
/** Validated contact links: [{ k, label, value, href, ico }] — only the fields that are set. */
function contactLinks() {
  const c = CONTACT;
  const out = [];
  const digits = (s) => String(s || '').replace(/[^0-9]/g, '');
  if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(c.email || '')) out.push({ k: 'email', label: L('Email', 'البريد الإلكتروني'), value: c.email, href: 'mailto:' + c.email, ico: 'mail' });
  if (digits(c.whatsapp).length >= 8) out.push({ k: 'wa', label: L('WhatsApp', 'واتساب'), value: c.whatsapp, href: 'https://wa.me/' + digits(c.whatsapp), ico: 'message' });
  if (digits(c.phone).length >= 6) out.push({ k: 'phone', label: L('Phone', 'الهاتف'), value: c.phone, href: 'tel:' + (String(c.phone).startsWith('+') ? '+' : '') + digits(c.phone), ico: 'phone' });
  if (/^[A-Za-z0-9._]{1,30}$/.test(c.instagram || '')) out.push({ k: 'ig', label: L('Instagram', 'إنستغرام'), value: '@' + c.instagram, href: 'https://instagram.com/' + c.instagram, ico: 'camera' });
  return out;
}
/** FAQ & Contact page: contact list, or the pre-launch note when nothing is set. */
function contactBlock() {
  const links = contactLinks();
  const loc = L(CONTACT.location_en, CONTACT.location_ar || CONTACT.location_en);
  const hours = L(CONTACT.hours_en, CONTACT.hours_ar || CONTACT.hours_en);
  if (!links.length && !loc) return `<p>${L('Contact details to be added before launch.', 'سيتم إضافة بيانات التواصل قبل الإطلاق.')}</p>`;
  return `
    <div class="contact-list">
      ${hours ? `<p class="body-sm">${esc(hours)}</p>` : ''}
      ${links.map((c) => `
        <a class="contact-row" href="${esc(c.href)}"${/^https?:/.test(c.href) ? ' target="_blank" rel="noopener noreferrer"' : ''}>
          <span class="ci">${ico(c.ico)}</span><span><small>${esc(c.label)}</small><b dir="ltr">${esc(c.value)}</b></span>
        </a>`).join('')}
      ${loc ? `<div class="contact-row"><span class="ci">${ico('map-pin')}</span><span><small>${L('Location', 'الموقع')}</small><b>${esc(loc)}</b></span></div>` : ''}
    </div>`;
}

const NAV = [
  ['portfolio', ['Portfolio', 'المعرض']],
  ['how', ['How it works', 'كيف نعمل']],
  ['about', ['About', 'عنّا']],
  ['info', ['FAQ & Contact', 'الأسئلة والتواصل']],
  ['track', ['Track order', 'تتبّع طلبك']],
];

/** Short explanation of each status for the customer (same order as ST). */
const STH = [
  ['We received your request and will review it soon.', 'استلمنا طلبك وسنراجعه قريبًا.'],
  ['We are reviewing your request.', 'نراجع طلبك حاليًا.'],
  ['Accepted — we will contact you to confirm payment.', 'تم قبول طلبك — سنتواصل معك لتأكيد الدفع.'],
  ['Payment confirmed — your invitation is being designed.', 'تم تأكيد الدفع — دعوتك قيد التصميم.'],
  ['A preview has been sent to you.', 'أرسلنا لك معاينة للتصميم.'],
  ['We are working on your requested changes.', 'نعمل على التعديلات التي طلبتها.'],
  ['Your design is approved.', 'تم اعتماد تصميمك.'],
  ['Your final files have been delivered.', 'تم تسليم الملفات النهائية.'],
  ['Unfortunately we cannot take this request.', 'نعتذر، لا نستطيع تنفيذ هذا الطلب.'],
  ['This request was cancelled.', 'تم إلغاء هذا الطلب.'],
  ['This request is on hold — we will contact you.', 'الطلب معلّق مؤقتًا — سنتواصل معك.'],
];

/** Short headline per status for the tracking card (same order as ST). */
const STT = [
  ['We received your request', 'استلمنا طلبك'],
  ['Your request is under review', 'طلبك قيد المراجعة'],
  ['Accepted — awaiting payment', 'تم القبول — بانتظار الدفع'],
  ['Your invitation is being designed', 'دعوتك قيد التصميم'],
  ['Your preview is ready', 'المعاينة جاهزة'],
  ['We are making your changes', 'نعمل على تعديلاتك'],
  ['Your design is approved', 'تم اعتماد تصميمك'],
  ['Delivered — enjoy your celebration', 'تم التسليم — مبارك'],
  ['Request declined', 'تم رفض الطلب'],
  ['Request cancelled', 'تم إلغاء الطلب'],
  ['Request on hold', 'الطلب معلّق'],
];
/** Main path shown as a timeline on the tracking page. */
const PATH = ['Submitted', 'Under Review', 'Awaiting Payment', 'In Design', 'Preview Sent', 'Approved', 'Delivered'];

const WORKS_BUILTIN = [
  {
    id: 'pink',
    occ: 'Wedding',
    t: ['Sequin Bloom', 'وردة التطريز'],
    s: [
      'A beaded rose bodice in blush, coral and teal became the border of a wedding invitation — the same sequin texture, the same palette, set around calligraphy in deep plum.',
      'صدرية مطرّزة بوردة من الترتر بدرجات الوردي والمرجاني والتركواز تحوّلت إلى إطار لدعوة زفاف بنفس الملمس واللوحة اللونية.',
    ],
  },
  {
    id: 'navy',
    occ: 'Katb Kitab',
    t: ['Midnight Sequins', 'ترتر منتصف الليل'],
    s: [
      'A navy corset gown with feathered sequin embroidery inspired a Katb Kitab invitation in silver monogram on midnight satin.',
      'فستان كحلي بتطريز ريش من الترتر ألهم دعوة كتب كتاب بمونوغرام فضي على ساتان كحلي.',
    ],
  },
  {
    id: 'ivory',
    occ: 'Engagement',
    t: ['Ivory Lace Border', 'حدود الدانتيل العاجي'],
    s: [
      'An ivory satin abaya trimmed with beaded floral lace was translated into a tonal engagement invitation with a gold calligraphic monogram.',
      'عباءة ساتان عاجية بدانتيل مطرّز تُرجمت إلى دعوة خطوبة بألوان متناسقة ومونوغرام ذهبي.',
    ],
  },
];

/* ---------- Portfolio (database-backed, built-in fallback) ---------- */
let WORKS = WORKS_BUILTIN.map((w) => ({ ...w, inv: IMG.inv[w.id], dress: IMG.dress[w.id], published: true }));
let PORTF_ALL = []; // admin: every item, including hidden ones
let PLOADED = false;
let PE = null; // admin portfolio editor state
let PE_OCC = []; // occasion names offered in the portfolio editor

/** Public URL for a portfolio image path (bucket file or built-in site image). */
const portfolioUrl = (path) =>
  !path ? '' : path.startsWith('images/') ? path
    : CONFIG.SB + '/storage/v1/object/public/portfolio/' + path.split('/').map(encodeURIComponent).join('/');

const fromRow = (x) => ({
  uuid: x.id, id: x.slug, occ: occKey(x.occasion),
  t: [x.title_en, x.title_ar || x.title_en], s: [x.story_en, x.story_ar || x.story_en],
  inv: portfolioUrl(x.invitation_path), dress: portfolioUrl(x.dress_path),
  invPath: x.invitation_path, dressPath: x.dress_path || '', published: x.published, sort: x.sort_order,
});

/** Load published items for the public pages. Keeps the built-in items if the table does not exist yet. */
async function loadPortfolio() {
  if (!CONFIG.SB) return;
  try {
    const r = await fetch(CONFIG.SB + '/rest/v1/portfolio_items?select=*&published=eq.true&order=sort_order.asc,created_at.desc', {
      headers: { apikey: CONFIG.SB_KEY },
    });
    if (!r.ok) return;
    const d = await r.json();
    if (Array.isArray(d)) {
      WORKS = d.map(fromRow);
      const k = (location.hash.slice(1) || 'home').split('-')[0];
      if (['home', 'portfolio', 'work'].includes(k)) go();
    }
  } catch (e) {}
}

const FAQ = [
  [
    ['Do I need an account?', 'هل أحتاج إلى حساب؟'],
    ['No. Submit your request and keep your reference number.', 'لا. أرسل طلبك واحتفظ برقم المرجع.'],
  ],
  [
    ['Do I pay when I submit?', 'هل أدفع عند الإرسال؟'],
    [
      'No. We review first, confirm scope, price and deadline, and design begins after confirmed payment.',
      'لا. نراجع الطلب أولًا ونؤكد النطاق والسعر والموعد، ويبدأ التصميم بعد تأكيد الدفع.',
    ],
  ],
  [
    ['Can I request revisions?', 'هل يمكن طلب تعديلات؟'],
    ['Yes, within the agreed package (terms confirmed per request).', 'نعم، ضمن الباقة المتفق عليها.'],
  ],
  [
    ['Who sees my dress photos?', 'من يرى صور فستاني؟'],
    [
      'Only AURELLE. Photos are never published without your written permission.',
      'فريق أورِيل فقط. لا تُنشر الصور دون موافقتك الخطية.',
    ],
  ],
];

const STEPS = [
  ['Share', 'شارك', 'Send photos of your dress and event details.', 'أرسل صور فستانك وتفاصيل المناسبة.'],
  ['Review', 'راجع', 'We confirm scope, price and delivery date.', 'نؤكد النطاق والسعر وموعد التسليم.'],
  ['Design', 'صمّم', 'Design begins after confirmed payment; you receive a preview.', 'يبدأ التصميم بعد تأكيد الدفع وتصلك معاينة.'],
  ['Deliver', 'سلّم', 'Revisions within your package, then final files.', 'تعديلات ضمن باقتك ثم الملفات النهائية.'],
];

/* ---------- App state ---------- */
let LIVE = null; // response of the last real submit
let ROWS = []; // admin rows loaded from Supabase
let LOADED = false;
let LOADERR = '';

let filt = ''; // portfolio filter: occasion name ('' = all)
let PF_FILTERS = [''];
let W = null; // order wizard data
let step = 1; // wizard step 1..4
let E = {}; // validation errors
let busy = false; // submitting
let q = ''; // admin search
let sf = ''; // admin status filter
let TR = null; // order lookup: { ref, busy, row, err }

/* ---------- Mock data (demo mode, used when CONFIG.SB is empty) ---------- */
const seed = [
  {
    ref: 'AUR-2611-DEMO',
    status: 'Submitted',
    created: '2026-11-20',
    occ: 'Wedding',
    pkg: 'Signature',
    photos: [IMG.dress.pink],
    prefs: 'Keep the blush and teal florals; plum calligraphy.',
    names: 'Sara & Abdullah',
    date: '2027-03-03',
    time: '20:30',
    venue: 'Grand Ballroom, Amman',
    lang: 'Arabic',
    wording: '',
    delivery: '2027-02-10',
    name: 'Sara (sample)',
    email: 'sample@example.com',
    wa: '+962 7 0000 0000',
    price: '',
    deadline: '',
    payments: [],
    notes: '',
  },
  {
    ref: 'AUR-2611-SMPL',
    status: 'Awaiting Payment',
    created: '2026-11-18',
    occ: 'Katb Kitab',
    pkg: 'Signature',
    photos: [IMG.dress.navy],
    prefs: 'Silver on navy, minimal.',
    names: 'Ali & Reem',
    date: '2026-11-22',
    time: '19:00',
    venue: 'Private residence',
    lang: 'Arabic',
    wording: '',
    delivery: '2026-11-21',
    name: 'Reem (sample)',
    email: 'sample2@example.com',
    wa: '+962 7 1111 1111',
    price: '(set by admin)',
    deadline: '2026-11-21',
    payments: [],
    notes: 'Rush request — confirm feasibility.',
  },
];

/* ---------- Service: Supabase when configured, otherwise localStorage ---------- */
const Svc = {
  all() {
    if (CONFIG.SB) return ROWS;
    try {
      const a = JSON.parse(localStorage.getItem('aur_req')) || seed;
      a.forEach((r) => (r.occ = occKey(r.occ)));
      return a;
    } catch (e) {
      return seed;
    }
  },

  save(a) {
    try {
      localStorage.setItem('aur_req', JSON.stringify(a));
      return true;
    } catch (e) {
      return false;
    }
  },

  async submit(r) {
    const U = CONFIG.SUBMIT_URL || (CONFIG.SB && CONFIG.SB + '/functions/v1/submit-request');
    if (U) {
      const x = await fetch(U, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...r, website: '', turnstile_token: r.turnstile_token || '' }),
      });
      const j = await x.json().catch(() => ({}));
      if (!x.ok || !j.ref) {
        const err = new Error(j.error || 'http');
        err.fields = j.fields || [];
        throw err;
      }
      LIVE = j;
      return j.ref;
    }

    // demo mode
    await new Promise((x) => setTimeout(x, 700));
    const a = this.all();
    const d = new Date();
    r.ref =
      'AUR-' +
      String(d.getFullYear()).slice(2) +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      Math.random().toString(36).slice(2, 6).toUpperCase();
    r.occ = r.occasion || occKey(r.occ);
    delete r.occasion;
    r.status = 'Submitted';
    r.created = d.toISOString().slice(0, 10);
    r.payments = [];
    r.notes = '';
    r.price = '';
    r.deadline = '';
    a.unshift(r);
    if (!this.save(a)) throw new Error('storage');
    return r.ref;
  },

  async update(ref, fn) {
    const a = this.all();
    const r = a.find((x) => x.ref === ref);
    if (!r) throw new Error('Request not found');
    const draft = { ...r, payments: [...r.payments] };
    fn(draft);
    if (CONFIG.SB) await sbSave(r, draft);
    else if (!this.save(a.map(x => x.ref === ref ? draft : x))) throw new Error('Local save failed');
    Object.assign(r, draft);
    return a;
  },
};

/* ---------- Supabase helpers ---------- */
const isAdmin = () => {
  try {
    return CONFIG.SB ? !!sessionStorage.getItem('aur_tok') : sessionStorage.getItem('aur_admin') === '1';
  } catch (e) {
    return false;
  }
};

const tok = () => {
  try {
    return sessionStorage.getItem('aur_tok');
  } catch (e) {
    return null;
  }
};

/** Store the session returned by Supabase Auth (access + refresh token). */
function storeSession(j) {
  sessionStorage.setItem('aur_tok', j.access_token);
  if (j.refresh_token) sessionStorage.setItem('aur_rt', j.refresh_token);
  sessionStorage.setItem('aur_exp', String(j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600)));
}

let refreshing = null;
/** Exchange the refresh token for a new access token. Returns true on success. */
function refreshSession() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const rt = sessionStorage.getItem('aur_rt');
      if (!rt) return false;
      const r = await fetch(CONFIG.SB + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: CONFIG.SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: rt }),
      });
      if (!r.ok) return false;
      storeSession(await r.json());
      return true;
    } catch (e) {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

/** fetch() against Supabase with the API key and the admin token (refreshed when close to expiry). */
const sbf = async (p, o = {}, retried = false) => {
  if (tok() && Number(sessionStorage.getItem('aur_exp') || 0) - Date.now() / 1000 < 120) await refreshSession();
  const r = await fetch(CONFIG.SB + p, {
    ...o,
    headers: {
      apikey: CONFIG.SB_KEY,
      Authorization: 'Bearer ' + (tok() || CONFIG.SB_KEY),
      'Content-Type': 'application/json',
      ...(o.headers || {}),
    },
  });
  if (r.status === 401) {
    if (!retried && (await refreshSession())) return sbf(p, o, true);
    alogout();
    throw new Error('auth');
  }
  if (!r.ok) {
    let msg = '';
    try {
      const j = await r.json();
      msg = j.message || j.error || JSON.stringify(j);
    } catch (e) {}
    throw new Error(r.status + (msg ? ': ' + msg : ''));
  }
  // 201/204 with "return=minimal" have an empty body
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};

async function loadRows() {
  try {
    const d = await sbf('/rest/v1/requests?select=*,payments(*)&order=created_at.desc&payments.order=id.asc');

    // sign private photo URLs (valid 1 hour)
    const paths = d.flatMap((x) => x.photos || []);
    const m = {};
    if (paths.length) {
      const s = await sbf('/storage/v1/object/sign/dress-photos', {
        method: 'POST',
        body: JSON.stringify({ expiresIn: 3600, paths }),
      });
      s.forEach((x) => {
        if (x.signedURL) m[x.path] = CONFIG.SB + '/storage/v1' + x.signedURL;
      });
    }

    ROWS = d.map((x) => ({
      ref: x.ref,
      status: x.status,
      created: (x.created_at || '').slice(0, 10),
      occ: x.occasion || '',
      pkg: x.package || '',
      photos: (x.photos || []).map((p) => m[p]).filter(Boolean),
      prefs: x.preferences || '',
      names: x.names || '',
      date: x.event_date || '',
      time: x.event_time || '',
      venue: x.venue || '',
      lang: x.language || '',
      wording: x.wording || '',
      delivery: x.delivery_date || '',
      name: x.customer_name || '',
      email: x.email || '',
      wa: x.whatsapp || '',
      price: x.price == null ? '' : String(x.price),
      currency: x.currency || 'JOD',
      deadline: x.deadline || '',
      notes: x.notes || '',
      payments: (x.payments || []).map((p) => ({ amt: p.amount, method: p.method, date: p.paid_on, kind: p.kind || 'payment' })),
    }));
    LOADERR = '';
  } catch (e) {
    if (e.message !== 'auth') LOADERR = 'Could not load requests (' + String(e.message).slice(0, 200) + '). Please refresh and try again.';
  }
  LOADED = true;
  go();
}

/**
 * Save only the fields that changed (status, price, deadline, notes).
 * Payments are never written here — they go through the record_payment RPC.
 */
async function sbSave(old, draft) {
  const patch = {};
  if (draft.status !== old.status) patch.status = draft.status;
  if (draft.price !== old.price) {
    const p = String(draft.price).trim();
    if (p && !/^\d+(\.\d{1,2})?$/.test(p)) throw new Error('Price must be a number, e.g. 45 or 45.50');
    patch.price = p ? Number(p) : null;
  }
  if (draft.deadline !== old.deadline) patch.deadline = draft.deadline || null;
  if (draft.notes !== old.notes) patch.notes = draft.notes;
  if (!Object.keys(patch).length) return;
  await sbf('/rest/v1/requests?ref=eq.' + encodeURIComponent(old.ref), {
    method: 'PATCH',
    body: JSON.stringify(patch),
    headers: { Prefer: 'return=minimal' },
  });
}

/** Sum of payments minus refunds. */
const paidTotal = (r) =>
  r.payments.reduce((s, p) => s + (p.kind === 'refund' ? -1 : 1) * Number(p.amt || 0), 0);

/* ---------- Shared UI pieces ---------- */
function tg() {
  lang = lang === 'ar' ? 'en' : 'ar';
  try {
    localStorage.setItem('al', lang);
  } catch (e) {}
  go();
}

const ico = (name, cls = '') => `<img src="${ICON}${name}.svg" alt="" aria-hidden="true" width="20" height="20"${cls ? ` class="${cls}"` : ''}>`;
const CTA = (label) => `<a class="btn" href="#order">${label || L('Begin your invitation', 'ابدأ دعوتك')}</a>`;
const stSlug = (s) => 'st-' + String(s || '').toLowerCase().replace(/[^a-z]+/g, '-');
/** Status pill; customer-facing pages pass a translated label. */
const badge = (status, label) => `<span class="badge ${stSlug(status)}">${esc(label || status)}</span>`;
const secHead = (eyebrow, title, body, start, tag = 'h2') => `
  <div class="sec-head${start ? ' start' : ''}">
    <div class="eyebrow">${eyebrow}</div>
    <${tag}>${title}</${tag}>
    ${body ? `<p class="lead">${body}</p>` : ''}
  </div>`;

const card = (w) => `
  <a class="pcard" href="#work-${esc(w.id)}">
    <div class="art"><img src="${esc(w.inv)}" alt="${esc(L(w.t[0], w.t[1]))}" loading="lazy"></div>
    <div class="meta">
      <div class="eyebrow">${esc(occLabel(w.occ))}</div>
      <h3>${esc(L(w.t[0], w.t[1]))}</h3>
      <span class="more">${L('View the story', 'اقرأ القصة')} ${ico('arrow-right', 'flip')}</span>
    </div>
  </a>`;

function steps() {
  return `
  <div class="steps">
    ${STEPS.map(
      (s, i) => `
      <div class="step">
        <div class="n">0${i + 1}</div>
        <div class="rule"></div>
        <h3>${L(s[0], s[1])}</h3>
        <p class="body-sm">${L(s[2], s[3])}</p>
      </div>`
    ).join('')}
  </div>`;
}

const pricingNote = () =>
  `<p class="note">${ico('info')} ${L(
    'Pricing is confirmed after review — no payment is taken when you submit a request.',
    'يتم تأكيد السعر بعد المراجعة — لا يتم أخذ أي دفعة عند إرسال الطلب.'
  )}</p>`;

/* ---------- Pages ---------- */
const P = {
  home: () => `
    <div class="w">
      <section class="hero">
        <div class="copy">
          <div class="eyebrow">${L('Bespoke digital invitations', 'دعوات رقمية مصمَّمة خصيصًا')}</div>
          <h1 class="display">${L('Your Dress.<br>Your Story.<br><em>Your Invitation.</em>', 'فستانك.<br>حكايتك.<br><em>دعوتك.</em>')}</h1>
          <p class="lead">${L(
            'We translate the fabric, embroidery and silhouette of your dress into an invitation that feels unmistakably yours — in Arabic, English, or both.',
            'نحوّل قماش فستانك وتطريزه وقصّته إلى دعوة تشبهك تمامًا — بالعربية أو الإنجليزية أو بكلتيهما.'
          )}</p>
          <div class="btn-row">${CTA()} <a class="btn secondary" href="#portfolio">${L('View portfolio', 'شاهد المعرض')}</a></div>
          <div class="offer">${PK.map((p) => esc(pkName(p))).join('<i></i>')}</div>
        </div>
        <div class="hero-art" aria-hidden="true">
          <img class="ornament" src="${ICON}ornament.svg" alt="">
          <img class="dress" src="${IMG.dress.pink}" alt="">
          <img class="inv" src="${IMG.inv.pink}" alt="">
        </div>
      </section>
    </div>

    <section class="band weave-band" aria-labelledby="weave-title">
      <div class="w stack">
        <h2 class="weave-title" id="weave-title">${L('The Details You Love,<br><em>Woven Into Your Invitation</em>', 'التفاصيل التي تحبّينها،<br><em>منسوجة في دعوتك</em>')}</h2>
        <figure class="weave">
          <div class="weave-side"><img class="weave-inv" src="${IMG.inv.green}" alt="${L('Katb Kitab invitation for Farah & Omar, in soft green tulle with embroidered flowers', 'دعوة عقد قران فرح وعمر بتول أخضر ناعم وزهور مطرّزة')}" loading="lazy"></div>
          <div class="weave-side"><img class="weave-dress" src="${IMG.dress.green}" alt="${L('Sage green tulle gown with floral embroidery', 'فستان من التول الأخضر مع تطريز زهري')}" loading="lazy"></div>
          <span class="weave-lens" aria-hidden="true"></span>
          <svg class="weave-arrow" viewBox="0 0 300 130" aria-hidden="true"><path d="M262 6C255 80 190 122 120 122C80 122 45 112 18 100" /><path d="M36.5 89.5 18 100l17.5 12.5" /></svg>
          <figcaption class="sr-only">${L('The embroidered bodice of the dress inspired the floral tulle frame of the invitation.', 'ألهم تطريز صدر الفستان الإطار الزهري المصنوع من التول في الدعوة.')}</figcaption>
        </figure>
      </div>
    </section>

    <section class="band white">
      <div class="w stack">
        ${secHead(L('Portfolio', 'المعرض'), L('Recent commissions', 'من أحدث أعمالنا'),
          L('Each piece begins with fabric, texture and silhouette — then becomes paper, motion and type.',
            'كل قطعة تبدأ من القماش والملمس والقصّة — ثم تتحول إلى ورق وحركة وخط.'))}
        <div class="cards">${WORKS.slice(0, 3).map(card).join('')}</div>
        <a class="btn secondary" href="#portfolio">${L('View full portfolio', 'شاهد المعرض كاملًا')}</a>
      </div>
    </section>

    <section class="band">
      <div class="w concept">
        <img class="photo" src="${IMG.dress.lace}" alt="${L('Ivory satin gown with beaded floral lace trim', 'فستان ساتان عاجي بحواف دانتيل مطرّزة بالخرز')}" loading="lazy">
        <div class="copy">
          ${secHead(L('Our approach', 'أسلوبنا'), L('From couture to correspondence', 'من الأزياء الراقية إلى الدعوة'),
            L('Your dress is the brief. We study its fabric, embroidery and silhouette, then carry those details into every line of your invitation.',
              'فستانك هو نقطة البداية. ندرس قماشه وتطريزه وقصّته، ثم ننقل هذه التفاصيل إلى كل سطر في دعوتك.'), true)}
          ${[
            ['I', ['Fabric becomes texture', 'القماش يصبح ملمسًا'], ['Satin, tulle and lace inform the paper tone, sheen and grain.', 'الساتان والتول والدانتيل تحدد لون الورق ولمعته وملمسه.']],
            ['II', ['Embroidery becomes ornament', 'التطريز يصبح زخرفة'], ['Beading and motifs are redrawn as borders, monograms and flourishes.', 'نعيد رسم الخرز والنقوش كإطارات ومونوغرامات وزخارف.']],
            ['III', ['Silhouette becomes layout', 'القصّة تصبح تصميمًا'], ['The cut of the gown shapes proportion, rhythm and white space.', 'قصّة الفستان تحدد النِّسب والإيقاع والمساحات البيضاء.']],
          ].map((x) => `
            <div class="pillar"><span class="num">${x[0]}</span><div><h3>${L(x[1][0], x[1][1])}</h3><p class="body-sm">${L(x[2][0], x[2][1])}</p></div></div>`).join('')}
        </div>
      </div>
    </section>

    <section class="band deep">
      <div class="w stack">
        ${secHead(L('How it works', 'كيف نعمل'), L('Four quiet steps', 'أربع خطوات هادئة'),
          L('A considered, personal process — from your first photo to the final file.', 'رحلة شخصية مدروسة — من أول صورة حتى الملف النهائي.'))}
        ${steps()}
        ${pricingNote()}
      </div>
    </section>

    <section class="band white">
      <div class="w cta-band">
        <p class="big serif">${L('Let your dress set the tone.', 'دعي فستانك يرسم الطابع.')}</p>
        <p class="lead">${L('Begin with a few photos — we’ll take it from there.', 'ابدئي ببضع صور — ونكمل نحن من هناك.')}</p>
        <a class="btn" href="#order">${ico('sparkles')} ${L('Begin your invitation', 'ابدأ دعوتك')}</a>
      </div>
    </section>`,

  portfolio: () => {
    const used = OCC_ALL.map((o) => o.en).filter((k) => WORKS.some((w) => occEn(w.occ) === k));
    WORKS.forEach((w) => {
      const k = occEn(w.occ);
      if (k && !used.includes(k)) used.push(k);
    });
    PF_FILTERS = ['', ...used];
    if (!PF_FILTERS.includes(filt)) filt = '';
    const list = WORKS.filter((w) => !filt || occEn(w.occ) === filt);
    return `
    <section class="band">
      <div class="w stack">
        ${secHead(L('Portfolio', 'المعرض'), L('Invitations inspired by the dress', 'دعوات مستوحاة من الفستان'),
          L('Each piece begins with fabric, texture and silhouette — translated into paper, motion and type.',
            'كل قطعة تبدأ من القماش والملمس والقصّة — وتُترجم إلى ورق وحركة وخط.'), false, 'h1')}
        <div class="chips" role="group" aria-label="${L('Filter by occasion', 'تصفية حسب المناسبة')}">
          ${PF_FILTERS.map((v, i) => `<button class="chip ${filt === v ? 'on' : ''}" aria-pressed="${filt === v}" onclick="filt=PF_FILTERS[${i}];go()">${v ? esc(occLabel(v)) : L('All', 'الكل')}</button>`).join('')}
        </div>
        ${list.length ? `<div class="cards">${list.map(card).join('')}</div>` : `<p class="lead">${L('No invitations in this category yet.', 'لا توجد دعوات في هذه الفئة بعد.')}</p>`}
      </div>
    </section>`;
  },

  work: (id) => {
    const w = WORKS.find((x) => x.id === id);
    if (!w) return P.nf();
    return `
    <div class="w">
      <p style="padding-top:var(--s8)"><a class="btn ghost" href="#portfolio">${ico('arrow-left', 'flip')} ${L('Portfolio', 'المعرض')}</a></p>
      <section class="work">
        <div class="pair"${w.dress ? '' : ' style="grid-template-columns:1fr"'}>
          ${w.dress ? `<img class="dress" src="${esc(w.dress)}" alt="${L('Inspiration dress', 'فستان الإلهام')}">` : ''}
          <img src="${esc(w.inv)}" alt="${L('Invitation', 'الدعوة')}">
        </div>
        <div class="copy">
          <div class="eyebrow">${esc(occLabel(w.occ))}</div>
          <h1 class="h-lg">${esc(L(w.t[0], w.t[1]))}</h1>
          <p class="lead">${esc(L(w.s[0], w.s[1]))}</p>
          <p class="caption">${L('Names and details on sample designs are placeholders.', 'الأسماء والتفاصيل في النماذج للعرض فقط.')}</p>
          <div>${CTA()}</div>
        </div>
      </section>
    </div>`;
  },

  how: () => `
    <section class="band">
      <div class="w stack">
        ${secHead(L('How it works', 'كيف نعمل'), L('Four quiet steps', 'أربع خطوات هادئة'),
          L('Pricing, revision allowance and delivery timelines are confirmed per request after review.',
            'يتم تأكيد السعر وعدد التعديلات ومدة التسليم لكل طلب بعد المراجعة.'), false, 'h1')}
        ${steps()}
        <div class="grid-3" style="width:100%">
          ${PK.map((p) => `<div class="card pad"><div class="eyebrow">${L('Package', 'الباقة')}</div><h3 class="h-md" style="margin:8px 0">${esc(pkName(p))}</h3><p class="body-sm">${esc(pkDesc(p))}</p>${pkPrice(p.en) ? `<p class="pk-price">${esc(pkPrice(p.en))}</p>` : ''}</div>`).join('')}
        </div>
        ${pricingNote()}
        ${CTA()}
      </div>
    </section>`,

  about: () => `
    <section class="band">
      <div class="prose w">
        ${secHead(L('About', 'عنّا'), L('About AURELLE', 'عن أورِيل'), '', true, 'h1')}
        <p>${L(
          'AURELLE is a small atelier for custom digital invitations. We believe the invitation should belong to the same world as the dress — its thread, its sheen, its colour.',
          'أورِيل استوديو صغير للدعوات الرقمية المخصصة. نؤمن بأن الدعوة يجب أن تنتمي لعالم الفستان نفسه: خيوطه ولمعته وألوانه.'
        )}</p>
        <p class="serif" style="font:italic 300 32px/36px var(--serif);color:var(--text-accent)">${L('The Art of Elegant Invitations', 'فن الدعوات الأنيقة')}</p>
      </div>
    </section>`,

  info: () => `
    <section class="band">
      <div class="prose w">
        ${secHead(L('FAQ & Contact', 'الأسئلة والتواصل'), L('Questions, answered', 'إجابات أسئلتك'), '', true, 'h1')}
        <div>${FAQ.map((f) => `<details><summary>${L(f[0][0], f[0][1])}</summary><p>${L(f[1][0], f[1][1])}</p></details>`).join('')}</div>
        <h2 class="h-md" style="margin-top:var(--s8)">${L('Contact', 'تواصل')}</h2>
        ${contactBlock()}
      </div>
    </section>`,

  nf: () => `
    <section class="band"><div class="w stack">
      ${secHead('404', L('Page not found', 'الصفحة غير موجودة'), '', false, 'h1')}
      <a class="btn secondary" href="#home">${L('Home', 'الرئيسية')}</a>
    </div></section>`,

  success: (ref) => {
    const note = LIVE
      ? LIVE.notified
        ? L('Your request has been sent to AURELLE.', 'تم إرسال طلبك إلى أورِيل.')
        : L('Your request was saved; our notification may be delayed.', 'تم حفظ طلبك وقد يتأخر إشعارنا به.')
      : L('Demo: saved in this browser only — no email or WhatsApp notification was sent.', 'عرض تجريبي: محفوظ في هذا المتصفح فقط — لم يُرسل أي بريد أو رسالة واتساب.');
    return `
    <section class="band">
      <div class="w success">
        <div class="tick">${ico('check-circle')}</div>
        ${secHead(L('Request received', 'تم استلام الطلب'), L('Thank you', 'شكرًا لك'),
          L('Keep this reference. We will review your request and contact you by email or WhatsApp with scope, price and deadline.',
            'احتفظ بهذا الرقم. سنراجع طلبك ونتواصل معك عبر البريد أو واتساب لتأكيد النطاق والسعر والموعد.'), false, 'h1')}
        <div class="big-ref" id="rf" dir="ltr">${esc(ref)}</div>
        <div class="alert info">${ico('info')}<span>${L('No payment has been taken.', 'لم يتم أخذ أي دفعة.')} ${note}</span></div>
        <div class="btn-row" style="justify-content:center">
          <a class="btn" href="#track-${esc(ref)}">${L('Track this order', 'تتبّع هذا الطلب')}</a>
          <a class="btn secondary" href="#home">${L('Home', 'الرئيسية')}</a>
        </div>
      </div>
    </section>`;
  },
};

/* ---------- Order tracking ---------- */
function trackPage() {
  const t = TR || { ref: '' };
  let res = '';
  if (t.busy) {
    res = `<p class="lead" role="status">${L('Searching…', 'جارٍ البحث…')}</p>`;
  } else if (t.err) {
    res = `<div class="alert error mid" role="alert">${ico('alert-circle')}<span>${esc(t.err)}</span></div>`;
  } else if (t.row) {
    const r = t.row;
    const si = ST.indexOf(r.status);
    const label = si < 0 ? r.status : L(ST[si], STA[si]);
    const rows = [
      [L('Occasion', 'المناسبة'), occLabel(r.occasion)],
      [L('Package', 'الباقة'), r.package],
      [L('Submitted on', 'تاريخ الطلب'), r.created_on],
      [L('Event date', 'تاريخ المناسبة'), r.event_date],
      [L('Delivery deadline', 'موعد التسليم'), r.deadline],
      [L('Agreed price', 'السعر المتفق عليه'), r.price],
    ].filter((x) => x[1]);
    // Timeline: the main path; "Revision Requested" sits on the Preview step.
    const pos = r.status === 'Revision Requested' ? PATH.indexOf('Preview Sent') : PATH.indexOf(r.status);
    const timeline = pos < 0 ? '' : `
      <div class="timeline">
        <div class="label-caps">${L('Progress', 'مراحل الطلب')}</div>
        <ol>${PATH.map((p, i) => {
          const state = i < pos ? 'done' : i === pos ? 'current' : 'upcoming';
          const k = ST.indexOf(p);
          const title = i === pos && r.status === 'Revision Requested' ? L(ST[5], STA[5]) : L(ST[k], STA[k]);
          return `${i ? `<li aria-hidden="true"><div class="tl-conn ${i <= pos ? 'done' : ''}"></div></li>` : ''}
            <li class="si ${state}"${i === pos ? ' aria-current="step"' : ''}>
              <span class="c">${state === 'done' ? ico('check') : i + 1}</span>
              <span class="t">${i === pos ? `<small>${L('Now', 'الآن')}</small>` : ''}<b>${title}</b></span>
            </li>`;
        }).join('')}</ol>
      </div>`;
    res = `
      <div class="card raised result mid ${stSlug(r.status)}">
        <div class="top">
          <div><div class="label-caps">${L('Order reference', 'رقم الطلب')}</div><div class="ref" dir="ltr">${esc(r.ref)}</div></div>
          ${badge(r.status, label)}
        </div>
        ${si < 0 ? '' : `<div class="explain"><h3>${L(STT[si][0], STT[si][1])}</h3><p class="body-sm">${L(STH[si][0], STH[si][1])}</p></div>`}
        <div class="cols">
          ${timeline}
          <dl class="grid-2" style="flex:1;margin:0">${rows.map((x) => `<div class="dr"><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>
        </div>
      </div>`;
  }
  return `
    <div class="page-body">
      ${secHead(L('Track order', 'تتبّع الطلب'), L('Where is my invitation?', 'أين وصلت دعوتي؟'),
        L('Enter the reference number from your confirmation to see the latest status.', 'أدخل رقم المرجع من رسالة التأكيد لمعرفة آخر حالة لطلبك.'), false, 'h1')}
      <div class="card search-card mid">
        <div class="field">
          <label for="tref">${L('Reference number', 'رقم المرجع')}</label>
          <div class="control">${ico('search', 'ico')}<input id="tref" dir="ltr" autocomplete="off" placeholder="AUR-2612-XXXXXXXX" value="${esc(t.ref)}" onkeydown="if(event.key==='Enter')track(this.value)"></div>
        </div>
        <button class="btn" ${t.busy ? 'disabled' : ''} onclick="track($('#tref').value)">${L('Search', 'بحث')}</button>
      </div>
      ${res}
      <p class="body-sm">${L('Questions about your order?', 'لديك سؤال عن طلبك؟')} <a href="#info">${L('Message the atelier', 'راسل الأتيليه')}</a></p>
    </div>`;
}

async function track(ref) {
  ref = String(ref || '').trim().toUpperCase();
  if (!ref) return;
  TR = { ref, busy: true };
  go();
  try {
    if (!CONFIG.SB) {
      // demo mode: look in this browser's stored requests
      const r = Svc.all().find((x) => x.ref === ref);
      TR = {
        ref,
        row: r && {
          ref: r.ref, status: r.status, occasion: r.occ, package: r.pkg, created_on: r.created,
          event_date: r.date, deadline: r.deadline, price: r.price,
        },
      };
    } else {
      const x = await fetch(CONFIG.SB + '/rest/v1/rpc/track_request', {
        method: 'POST',
        headers: { apikey: CONFIG.SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_ref: ref }),
      });
      if (!x.ok) throw new Error(x.status);
      const d = await x.json();
      TR = { ref, row: d[0] };
    }
    if (!TR.row) {
      TR.err = L('No order found with this reference number. Please check it and try again.', 'لم نجد طلبًا بهذا الرقم. تأكد من الرقم وحاول مجددًا.');
    }
  } catch (e) {
    TR = { ref, err: L('Could not search right now. Please try again later.', 'تعذّر البحث حاليًا. حاول لاحقًا.') };
  }
  go();
}

/* ---------- Order wizard ---------- */
const newW = () => ({
  occ: '',
  pkg: '',
  photos: [],
  prefs: '',
  names: '',
  date: '',
  time: '',
  venue: '',
  lang: 'Arabic',
  wording: '',
  delivery: '',
  name: '',
  email: '',
  wa: '',
  agree: false,
  turnstile_token: '',
});

const errMsg = (k) => (E[k] ? `<p class="err" id="${k}-err" role="alert">${esc(E[k])}</p>` : '');

/** Text input bound to W[k], with optional leading icon and helper text. */
const fv = (k, lb, type = 'text', min = '', icon = '', help = '', extra = '') => `
  <div class="field${E[k] ? ' invalid' : ''}">
    <label for="${k}">${lb}</label>
    <div class="control">${icon ? ico(icon, 'ico') : ''}<input id="${k}" type="${type}" value="${esc(W[k])}" oninput="W.${k}=this.value" ${min ? `min="${min}"` : ''} ${E[k] ? `aria-invalid="true" aria-describedby="${k}-err"` : ''} ${type === 'email' ? 'autocomplete="email"' : ''} ${extra}></div>
    ${errMsg(k) || (help ? `<p class="help">${help}</p>` : '')}
  </div>`;

/** Selectable option row (radio). */
const optRow = (name, on, onchange, title, desc) => `
  <label class="opt${on ? ' on' : ''}">
    <input type="radio" name="${name}" ${on ? 'checked' : ''} onchange="${onchange};go()">
    <span class="dot" aria-hidden="true"></span>
    <span><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</span>
  </label>`;

const WSTEPS = [
  ['Occasion & package', 'المناسبة والباقة'],
  ['Dress photos', 'صور الفستان'],
  ['Details', 'التفاصيل'],
  ['Review & submit', 'المراجعة والإرسال'],
];

const stepHead = (title, body) => `
  <div class="step-head">
    <div class="eyebrow">${L(`Step ${step} of 4`, `الخطوة ${step} من 4`)}</div>
    <h2 class="h-md">${title}</h2>
    <p class="body-sm">${body}</p>
  </div>`;

function wizardStep1() {
  return `
    ${stepHead(L('The occasion', 'المناسبة'), L('What are we celebrating, and which package suits you?', 'ما المناسبة، وأي باقة تناسبك؟'))}
    <div class="group" role="radiogroup" aria-label="${L('Occasion', 'المناسبة')}">
      <div class="group-label">${L('Occasion', 'المناسبة')}</div>
      <div class="opts">${OCC.map((o, i) => optRow('occ', W.occ === o.en, `pickOcc(${i})`, esc(occLabel(o.en)))).join('')}</div>
      ${errMsg('occ')}
    </div>
    <div class="group" role="radiogroup" aria-label="${L('Preferred package', 'الباقة المفضلة')}">
      <div class="group-head"><div class="group-label">${L('Preferred package', 'الباقة المفضلة')}</div><span class="caption">${L('Pricing is confirmed by AURELLE after review.', 'يؤكد السعر بعد المراجعة.')}</span></div>
      <div class="opts">${PK.map((p, i) => optRow('pkg', W.pkg === p.en, `pickPkg(${i})`, esc(pkName(p)), esc(pkDesc(p)) + (pkPrice(p.en) ? ' · ' + esc(pkPrice(p.en)) : ''))).join('')}</div>
      ${errMsg('pkg')}
    </div>`;
}

function wizardStep2() {
  return `
    ${stepHead(L('Dress inspiration', 'إلهام الفستان'), L('Upload 1–5 photos of the dress, fabric or embroidery. Close-ups of the details help most.', 'ارفع من 1 إلى 5 صور للفستان أو القماش أو التطريز. الصور القريبة للتفاصيل هي الأفضل.'))}
    <label class="dropzone">
      ${ico('camera')}
      <b>${L('Choose photos', 'اختر صورًا')}</b>
      <span class="caption">${L('JPG, PNG or WebP · up to 8 MB each · max 5', 'JPG أو PNG أو WebP · حتى 8 ميغابايت · 5 صور كحد أقصى')}</span>
      <input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple onchange="addFiles(this.files)">
    </label>
    ${errMsg('photos')}
    ${W.photos.length ? `<div class="thumbs">${W.photos.map((p, i) => `<div class="thumb"><img src="${p}" alt="${L('Photo', 'صورة')} ${i + 1}"><button aria-label="${L('Remove photo', 'حذف الصورة')} ${i + 1}" onclick="W.photos.splice(${i},1);go()">${ico('x')}</button></div>`).join('')}</div>` : ''}
    <div class="field">
      <label for="prefs">${L('Design preferences (colours, mood, elements to keep)', 'تفضيلات التصميم (الألوان، الأجواء، عناصر للحفاظ عليها)')}</label>
      <textarea id="prefs" rows="5" maxlength="2000" oninput="W.prefs=this.value">${esc(W.prefs)}</textarea>
      <p class="help">${L('Optional', 'اختياري')}</p>
    </div>`;
}

function wizardStep3() {
  const n = ['names', 'venue', 'date', 'time', 'delivery', 'name', 'email', 'wa'].filter((k) => E[k]).length;
  return `
    ${stepHead(L('The details', 'التفاصيل'), L('Tell us about your celebration and how we can reach you.', 'أخبرنا عن مناسبتك وكيف نتواصل معك.'))}
    ${n ? `<div class="alert error" role="alert">${ico('alert-circle')}<span>${L(`Please check ${n} field${n > 1 ? 's' : ''} before continuing.`, `يرجى مراجعة ${n} من الحقول قبل المتابعة.`)}</span></div>` : ''}
    <div class="group">
      <h3 class="h-sm">${L('The celebration', 'المناسبة')}</h3>
      ${fv('names', L('Names on the invitation', 'الأسماء على الدعوة'))}
      ${fv('venue', L('Venue', 'المكان'), 'text', '', 'map-pin')}
      <div class="row2">
        ${fv('date', L('Event date', 'تاريخ المناسبة'), 'date', todayISO())}
        ${fv('time', L('Time', 'الوقت'), 'time')}
      </div>
      <div class="field" role="radiogroup" aria-label="${L('Invitation language', 'لغة الدعوة')}">
        <div class="group-label">${L('Invitation language', 'لغة الدعوة')}</div>
        <div class="row3">${[['Arabic', 'العربية'], ['English', 'الإنجليزية'], ['Bilingual', 'ثنائية اللغة']].map((x) => optRow('lang', W.lang === x[0], `W.lang='${x[0]}'`, L(x[0], x[1]))).join('')}</div>
      </div>
      <div class="field">
        <label for="wording">${L('Custom wording (optional)', 'صياغة خاصة (اختياري)')}</label>
        <textarea id="wording" rows="3" maxlength="3000" oninput="W.wording=this.value">${esc(W.wording)}</textarea>
      </div>
      ${fv('delivery', L('Requested delivery date', 'تاريخ التسليم المطلوب'), 'date', todayISO(), '', L('We’ll confirm a deadline after review.', 'سنؤكد الموعد بعد المراجعة.'))}
    </div>
    <div class="group">
      <div class="group-head"><h3 class="h-sm">${L('Your contact details', 'بيانات التواصل')}</h3><span class="caption">${L('We only use these to contact you about this order', 'نستخدمها فقط للتواصل معك بخصوص هذا الطلب')}</span></div>
      ${fv('name', L('Your name', 'اسمك'), 'text', '', 'user', '', 'autocomplete="name"')}
      <div class="row2">
        ${fv('email', L('Email', 'البريد الإلكتروني'), 'email', '', 'mail')}
        ${fv('wa', L('WhatsApp', 'واتساب'), 'tel', '', 'phone', L('Include your country code, e.g. +962 7X XXX XXXX.', 'أضف رمز الدولة، مثل ‎+962 7X XXX XXXX.'), 'dir="ltr" autocomplete="tel"')}
      </div>
    </div>`;
}

function wizardStep4() {
  const rows = [
    [L('Occasion', 'المناسبة'), W.occ ? occLabel(W.occ) : ''],
    [L('Package', 'الباقة'), W.pkg],
    [L('Names', 'الأسماء'), W.names],
    [L('Date / time', 'التاريخ والوقت'), W.date + ' ' + W.time],
    [L('Venue', 'المكان'), W.venue],
    [L('Language', 'اللغة'), W.lang],
    [L('Delivery by', 'التسليم'), W.delivery],
    [L('Contact', 'التواصل'), `${W.name} · ${W.email} · ${W.wa}`],
  ];
  return `
    ${stepHead(L('Review your request', 'راجع طلبك'), L('Check everything below. You can go back to make changes.', 'راجع كل شيء أدناه. يمكنك الرجوع للتعديل.'))}
    <dl class="summary" style="margin:0">${rows.map((r) => `<div class="dr"><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>
    <div class="thumbs">${W.photos.map((p, i) => `<div class="thumb"><img src="${p}" alt="${L('Photo', 'صورة')} ${i + 1}"></div>`).join('')}</div>
    <div class="group">
      <label class="check"><input type="checkbox" ${W.agree ? 'checked' : ''} onchange="W.agree=this.checked"> <span>${L(
        'I agree to the privacy policy and terms (final text pending).',
        'أوافق على سياسة الخصوصية والشروط (النص النهائي قيد الاعتماد).'
      )}</span></label>
      ${errMsg('agree')}
      ${CONFIG.TURNSTILE_SITE_KEY ? '<div id="aurelle-turnstile" class="ts-box"></div>' : `<div class="alert error">${ico('alert-circle')}<span>${L('Ordering is temporarily unavailable. Please contact AURELLE.', 'الطلبات غير متاحة مؤقتًا. يرجى التواصل مع أوريل.')}</span></div>`}
      <p id="ts-msg" class="err" role="alert"></p>
      ${errMsg('turnstile_token')}
      ${E.sub ? `<div class="alert error" role="alert">${ico('alert-circle')}<span>${esc(E.sub)}</span></div>` : ''}
    </div>`;
}

function wizard() {
  const body = [wizardStep1, wizardStep2, wizardStep3, wizardStep4][step - 1]();
  const nextLabel = busy ? L('Saving…', 'جارٍ الحفظ…') : step === 4 ? L('Submit request', 'إرسال الطلب') : L('Continue', 'متابعة');
  const prog = `
    <div class="wiz-progress narrow" aria-label="${L(`Step ${step} of 4`, `الخطوة ${step} من 4`)}">
      <ol class="wiz-steps" style="list-style:none;margin:0;padding:0">
        ${WSTEPS.map((t, i) => {
          const n = i + 1;
          const state = n < step ? 'done' : n === step ? 'current' : 'upcoming';
          return `${i ? `<li class="conn ${n <= step ? 'done' : ''}" aria-hidden="true"></li>` : ''}
            <li class="si ${state}"${n === step ? ' aria-current="step"' : ''}>
              <span class="c">${state === 'done' ? ico('check') : n}</span>
              <span class="t"><small>${L(`Step ${n} of 4`, `الخطوة ${n} من 4`)}</small><b>${L(t[0], t[1])}</b></span>
            </li>`;
        }).join('')}
      </ol>
      <div class="wiz-bar"><i style="width:${(step - 1) * 25 + 12.5}%"></i></div>
    </div>`;
  return `
    <div class="page-body">
      ${secHead(L('Custom order', 'طلب خاص'), L('Begin your invitation', 'ابدأ دعوتك'),
        L('A few details so we can design around your dress. It takes about five minutes — nothing is charged.',
          'بعض التفاصيل لنصمّم حول فستانك. يستغرق الأمر خمس دقائق تقريبًا — دون أي رسوم.'), false, 'h1')}
      ${prog}
      <div class="card form-card narrow">
        ${body}
        <div class="actions">
          ${step > 1 ? `<button class="btn ghost" onclick="step--;E={};go();scrollTo(0,0)">${ico('arrow-left', 'flip')} ${L('Back', 'رجوع')}</button>` : '<span></span>'}
          <button class="btn" ${busy ? 'disabled aria-busy="true"' : ''} onclick="next()">${nextLabel}</button>
        </div>
      </div>
    </div>`;
}

/** Validate, then convert each photo to JPEG (max 1600 px on the long edge, under the server's per-photo limit). */
const PHOTO_MAX_EDGE = 1600;
const PHOTO_MAX_CHARS = 1_900_000; // server rejects data URLs > 2,000,000 chars
let photosPending = 0;
function addFiles(fs) {
  E.photos = '';
  for (const f of fs) {
    if (W.photos.length + photosPending >= 5) {
      E.photos = L('Maximum 5 photos — extra photos were not added.', 'الحد الأقصى 5 صور — لم تتم إضافة الصور الزائدة.');
      break;
    }
    if (!/^image\/(jpe?g|png|webp)$/.test(f.type) || f.size > 8e6) {
      E.photos = L(
        `"${f.name}" is not a supported image under 8 MB. Please choose another.`,
        `الملف "${f.name}" غير مدعوم أو أكبر من 8 ميغابايت. اختر ملفًا آخر.`
      );
      continue;
    }
    photosPending++;
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        photosPending--;
        const s = Math.min(1, PHOTO_MAX_EDGE / Math.max(i.width, i.height));
        const c = document.createElement('canvas');
        c.width = Math.round(i.width * s);
        c.height = Math.round(i.height * s);
        c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
        let q = 0.88;
        let url = c.toDataURL('image/jpeg', q);
        while (url.length > PHOTO_MAX_CHARS && q > 0.4) {
          q -= 0.08;
          url = c.toDataURL('image/jpeg', q);
        }
        const total = W.photos.reduce((n, p) => n + p.length, 0) + url.length;
        if (url.length > PHOTO_MAX_CHARS || total > 9_500_000) {
          E.photos = L('This photo is too large even after compression. Please choose a smaller one.', 'الصورة كبيرة جدًا حتى بعد الضغط. اختر صورة أصغر.');
        } else if (W.photos.length < 5) {
          W.photos.push(url);
        }
        go();
      };
      i.onerror = () => {
        photosPending--;
        E.photos = L('Could not read the image — please try again.', 'تعذّر قراءة الصورة — حاول مجددًا.');
        go();
      };
      i.src = r.result;
    };
    r.readAsDataURL(f);
  }
  go();
}

/** Local date as YYYY-MM-DD. */
const todayISO = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

function validate() {
  const e = {};
  const R = L('Required', 'مطلوب');
  if (step === 1) {
    if (!W.occ) e.occ = R;
    if (!W.pkg) e.pkg = R;
  }
  if (step === 2 && photosPending) {
    e.photos = L('Please wait — photos are still being prepared.', 'انتظر قليلًا — ما زالت الصور قيد التحضير.');
  } else if (step === 2 && !W.photos.length) {
    e.photos = L('Please add at least one photo.', 'أضف صورة واحدة على الأقل.');
  }
  if (step === 3) {
    ['names', 'venue', 'date', 'time', 'delivery', 'name', 'wa'].forEach((k) => {
      if (!String(W[k]).trim()) e[k] = R;
    });
    if (!/^\S+@\S+\.\S+$/.test(W.email)) e.email = L('Enter a valid email.', 'أدخل بريدًا صحيحًا.');
    if (W.wa && !/^[+\d][\d\s-]{6,}$/.test(W.wa)) e.wa = L('Enter a valid number.', 'أدخل رقمًا صحيحًا.');
    const today = todayISO();
    if (W.date && W.date < today) e.date = L('The event date cannot be in the past.', 'لا يمكن أن يكون تاريخ المناسبة في الماضي.');
    if (W.delivery && W.delivery < today) e.delivery = L('The delivery date cannot be in the past.', 'لا يمكن أن يكون تاريخ التسليم في الماضي.');
    else if (W.delivery && W.date && W.delivery > W.date) e.delivery = L('Delivery must be on or before the event date.', 'يجب أن يكون التسليم في موعد المناسبة أو قبله.');
  }
  if (step === 4 && !W.agree) e.agree = L('Please agree to continue.', 'يرجى الموافقة للمتابعة.');
  if (step === 4 && (!CONFIG.TURNSTILE_SITE_KEY || !W.turnstile_token)) e.turnstile_token = L('Please complete the security check.', 'يرجى إكمال التحقق الأمني.');
  return e;
}

async function next() {
  if (busy) return;
  E = validate();
  if (Object.keys(E).length) {
    go();
    return;
  }
  if (step < 4) {
    step++;
    go();
    scrollTo(0, 0);
    return;
  }
  // Capture the completed Turnstile token BEFORE rerendering the form.
  // go() recreates the widget and clears W.turnstile_token.
  // `occasion` is checked by name; `occ` (built-in index, else "Other") keeps an older Edge Function working.
  const legacyOcc = OCC_BUILTIN.findIndex((o) => o.en === W.occ);
  const submission = { ...W, occasion: W.occ, occ: legacyOcc < 0 ? 4 : legacyOcc };
  busy = true;
  go();
  try {
    const ref = await Svc.submit(submission);
    W = null;
    busy = false;
    location.hash = 'success-' + ref;
  } catch (x) {
    busy = false;
    W.turnstile_token = '';
    const msg = {
      rate_limited: L('Too many attempts from your connection. Please wait an hour, or contact AURELLE on WhatsApp.', 'محاولات كثيرة من اتصالك. يرجى الانتظار ساعة أو التواصل مع أوريل عبر واتساب.'),
      captcha: L('The security check expired. Please complete it again and resubmit.', 'انتهت صلاحية التحقق الأمني. يرجى إكماله مجددًا ثم الإرسال.'),
      captcha_required: L('Please complete the security check.', 'يرجى إكمال التحقق الأمني.'),
      validation: L('Some details are invalid. Please review your dates, contact details and photos.', 'بعض البيانات غير صحيحة. راجع التواريخ وبيانات التواصل والصور.'),
      too_large: L('Your photos are too large. Please remove one and try again.', 'الصور كبيرة جدًا. احذف صورة وحاول مجددًا.'),
    }[x && x.message];
    E = {
      sub: msg || L(
        'We could not save your request. Nothing was submitted — please try again.',
        'تعذّر حفظ الطلب. لم يتم إرسال شيء — حاول مجددًا.'
      ),
    };
    go();
  }
}

/* ---------- Admin ---------- */
function adminLogin() {
  return `
    <div class="auth">
      <div class="card">
        <a class="logo" href="#home" style="align-self:center"><img class="logo-auth" src="images/logo-full.png" alt="AURELLE — The Art of Elegant Invitations" width="677" height="361"></a>
        <div class="step-head" style="text-align:center">
          <div class="eyebrow">Atelier admin</div>
          <h1 class="h-md">Sign in</h1>
          <p class="body-sm">Manage requests, previews and payments.</p>
        </div>
        ${CONFIG.SB
          ? `<div class="field"><label for="em">Email</label><div class="control">${ico('mail', 'ico')}<input id="em" type="email" autocomplete="username"></div></div>`
          : '<div class="alert info"><span>Demo only: password is <b>aurelle-demo</b>. Not secure.</span></div>'}
        <div class="field">
          <label for="pw">Password</label>
          <input id="pw" type="password" autocomplete="current-password" onkeydown="if(event.key==='Enter')alog()">
        </div>
        <p class="err" id="pe" role="alert"></p>
        <button class="btn block" onclick="alog()">Sign in</button>
        ${CONFIG.SB ? '<button type="button" class="btn ghost" style="align-self:center" onclick="sendPasswordRecovery()">Forgot password? / نسيت كلمة المرور؟</button><p id="recovery-msg" role="status" class="help" style="text-align:center"></p>' : ''}
      </div>
    </div>`;
}

async function sendPasswordRecovery() {
  const field = $('#em');
  const target = $('#recovery-msg');
  const email = field?.value.trim();
  if (!target || !field) return;
  if (!/^\S+@\S+\.\S+$/.test(email || '')) {
    target.textContent = 'Enter your account email first. / أدخلي الإيميل أولًا.';
    return;
  }
  target.textContent = 'Sending recovery instructions…';
  try {
    const redirect = new URL('reset-password.html', location.href).origin + '/reset-password.html';
    const res = await fetch(CONFIG.SB + '/auth/v1/recover?redirect_to=' + encodeURIComponent(redirect), {
      method: 'POST',
      headers: { apikey: CONFIG.SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) {
      target.textContent = res.status === 429
        ? 'Too many recovery emails were requested. Please wait about an hour and try again. / تم طلب رسائل كثيرة، حاولي بعد ساعة تقريبًا.'
        : 'Could not send recovery email. Please try later. / تعذّر إرسال رسالة الاستعادة، حاولي لاحقًا.';
      return;
    }
    target.textContent = 'If this account exists, recovery instructions will arrive by email. / إذا الحساب موجود، رح تصلك رسالة.';
  } catch (_) {
    target.textContent = 'Connection issue. Please try again.';
  }
}

/** Allowed next statuses — mirrors check_status_transition() in 005_integrity.sql. */
const NEXT = {
  'Submitted': ['Under Review', 'Awaiting Payment', 'Declined', 'Cancelled', 'On Hold'],
  'Under Review': ['Awaiting Payment', 'Declined', 'Cancelled', 'On Hold'],
  'Awaiting Payment': ['In Design', 'Under Review', 'Cancelled', 'On Hold'],
  'In Design': ['Preview Sent', 'Cancelled', 'On Hold'],
  'Preview Sent': ['Revision Requested', 'Approved', 'Cancelled', 'On Hold'],
  'Revision Requested': ['Preview Sent', 'Cancelled', 'On Hold'],
  'Approved': ['Delivered', 'Revision Requested', 'On Hold'],
  'On Hold': ['Under Review', 'Awaiting Payment', 'In Design', 'Preview Sent', 'Revision Requested', 'Approved', 'Cancelled'],
  'Declined': ['Under Review'],
  'Cancelled': ['Under Review'],
  'Delivered': [],
};

/** JS string literal safe to place inside a double-quoted HTML attribute. */
const jsAttr = (v) => esc(JSON.stringify(String(v)));

const money = (n, cur) => (Number.isFinite(Number(n)) ? Number(n).toFixed(2) : '—') + (cur ? ' ' + cur : '');

function adminDetail(r) {
  const paid = paidTotal(r);
  const price = r.price === '' ? null : Number(r.price);
  const balance = price == null ? null : price - paid;
  const R = jsAttr(r.ref);
  const next = NEXT[r.status] || [];
  const options = [r.status, ...next];
  const canDecide = next.includes('Awaiting Payment') && next.includes('Declined');
  const cur = esc(r.currency || 'JOD');
  const dr = (k, v) => `<div class="dr"><dt>${k}</dt><dd>${esc(v) || '—'}</dd></div>`;
  return `
      <p><a class="btn ghost" href="#admin">${ico('arrow-left-accent', 'flip')} All requests</a></p>
      <div class="admin-head">
        <h1 dir="ltr">${esc(r.ref)}</h1>
        ${badge(r.status)}
        <span class="sp"></span>
        <span class="body-sm" style="color:var(--text-3)">Submitted ${esc(r.created)}</span>
      </div>
      <div class="admin-cols">
        <section class="card" aria-labelledby="cust-h">
          <h2 class="h-md" id="cust-h">Customer</h2>
          <dl class="grid-2" style="margin:0">
            ${dr('Name', r.name)}${dr('Email', r.email)}${dr('WhatsApp', r.wa)}
            ${dr('Occasion · package', occEn(r.occ) + ' · ' + r.pkg)}${dr('Names', r.names)}
            ${dr('Event', [r.date, r.time, r.venue].filter(Boolean).join(' · '))}${dr('Language', r.lang)}${dr('Wanted by', r.delivery)}
          </dl>
          <div class="note-box"><div class="label-caps">Design preferences</div><p>${esc(r.prefs) || '—'}</p></div>
          <div class="note-box"><div class="label-caps">Custom wording</div><p>${esc(r.wording) || '—'}</p></div>
          <div class="group" style="gap:var(--s3)">
            <div class="label-caps">Dress photos (${r.photos.length})</div>
            <div class="thumbs">${r.photos.map((p, i) => `<a class="thumb" href="${esc(p)}" target="_blank" rel="noopener noreferrer"><img src="${esc(p)}" alt="Dress photo ${i + 1}"></a>`).join('') || '<span class="body-sm">No photos.</span>'}</div>
          </div>
        </section>

        <section class="card raised" aria-labelledby="mgmt-h">
          <div class="mgmt-head"><h2 class="h-md" id="mgmt-h">Management</h2><span id="savestate" role="status" aria-live="polite" class="save-ind ${saveClass()}">${saveInner()}</span></div>
          <div class="field">
            <label for="ps">Status</label>
            <select id="ps" onchange="upd(${R},x=>x.status=this.value)" ${options.length < 2 ? 'disabled' : ''}>
              ${options.map((s) => `<option ${s === r.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
            <p class="help">${next.length ? 'Next allowed: ' + esc(next.join(', ')) : 'Final status — no further changes.'}</p>
          </div>
          <div class="row2">
            <button class="btn" ${canDecide ? `onclick="upd(${R},x=>x.status='Awaiting Payment')"` : 'disabled'}>${ico('check-accept')} Accept</button>
            <button class="btn secondary" ${canDecide ? `onclick="upd(${R},x=>x.status='Declined')"` : 'disabled'}>${ico('x-decline')} Decline</button>
          </div>
          <p class="caption">Accept / Decline are available while a request is Submitted or Under Review.</p>
          <div class="row2">
            <div class="field"><label for="pp">Agreed price (${cur})</label><input id="pp" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(r.price)}" onchange="upd(${R},x=>x.price=this.value,1)">${r.price === '' && PKP[r.pkg] && PKP[r.pkg].price != null
              ? `<button class="btn ghost sm" type="button" onclick="upd(${R},x=>x.price='${fmtPrice(PKP[r.pkg].price)}',1)">Use ${esc(r.pkg)} price (${esc(fmtPrice(PKP[r.pkg].price))})</button>` : ''}</div>
            <div class="field"><label for="pd">Deadline</label><input id="pd" type="date" value="${esc(r.deadline)}" onchange="upd(${R},x=>x.deadline=this.value,1)"></div>
          </div>
          <div class="field">
            <label for="pn">Internal notes</label>
            <textarea id="pn" rows="3" onchange="upd(${R},x=>x.notes=this.value,1)">${esc(r.notes)}</textarea>
          </div>

          <div class="divider-top">
            <h3 class="h-sm">Payments</h3>
            ${r.payments.map((p) => `
              <div class="pay-row${p.kind === 'refund' ? ' refund' : ''}">
                <div class="m"><small>${esc(p.date)}</small><span>${esc(p.method)}</span></div>
                ${p.kind === 'refund' ? '<span class="tag-refund">Refund</span>' : ''}
                <span class="amt">${p.kind === 'refund' ? '− ' : ''}${esc(money(p.amt, r.currency))}</span>
              </div>`).join('') || '<p class="body-sm">None recorded.</p>'}
          </div>
          <div class="pay-summary">
            <div class="dr-inline"><span class="k">Paid</span><span>${esc(money(paid, r.currency))}</span></div>
            <div class="dr-inline"><span class="k">${balance == null ? 'Balance' : balance > 0 ? 'Balance due' : balance < 0 ? 'Overpaid' : 'Balance'}</span>
              ${balance == null ? '<span class="body-sm">Set the agreed price</span>'
                : balance > 0 ? `<span class="due">${esc(money(balance, r.currency))}</span>`
                : balance < 0 ? `<span class="over">${esc(money(-balance, r.currency))}</span>`
                : '<span class="full">Fully paid ✓</span>'}
            </div>
          </div>
          <div class="group" style="gap:var(--s4)">
            <div class="group-label">Record a payment</div>
            <div class="row2">
              <div class="field"><label for="pa">Amount (${cur})</label><input id="pa" type="number" min="0.01" step="0.01" inputmode="decimal" oninput="PAY_KEY=null"></div>
              <div class="field"><label for="pm">Method</label><input id="pm" list="pay-methods" maxlength="60" placeholder="e.g. CliQ" oninput="PAY_KEY=null"></div>
            </div>
            <datalist id="pay-methods"><option>Bank transfer (CliQ)</option><option>Cash</option><option>Card</option></datalist>
            <label class="check"><input type="checkbox" id="pr" onchange="PAY_KEY=null"> <span>This is a refund</span></label>
            <button class="btn secondary block" id="paybtn" onclick="pay(${R})">${ico('plus')} Record confirmed payment</button>
            <div id="paymsg" class="alert error" role="alert"></div>
          </div>
          <p class="caption">Previews, final files and portfolio uploads: wire to storage before launch.</p>
          <div class="danger-zone">
            <div><div class="group-label">Delete this request</div><p class="caption">Removes the request, its payments, history and dress photos permanently — for test orders or duplicates.</p></div>
            <button class="btn secondary danger" type="button" onclick="delReq(${R})">${ico('trash')} Delete request</button>
          </div>
        </section>
      </div>`;
}

function adminList(all) {
  const l = all.filter(
    (r) => (!sf || r.status === sf) && (!q || (r.ref + r.name + r.names + r.email).toLowerCase().includes(q.toLowerCase()))
  );
  const rows =
    l.map((r) => {
      const h = esc(JSON.stringify('admin-' + r.ref));
      return `
        <tr class="r" tabindex="0" onclick="location.hash=${h}" onkeydown="if(event.key==='Enter')location.hash=${h}">
          <td><a class="ref-link" href="#admin-${esc(r.ref)}" dir="ltr">${esc(r.ref)}</a></td>
          <td>${esc(r.name)}</td>
          <td>${esc(occEn(r.occ))}</td>
          <td>${esc(r.date)}</td>
          <td>${badge(r.status)}</td>
          <td>${esc(r.created)}</td>
          <td class="td-act"><button class="icon-btn del" type="button" title="Delete request" aria-label="Delete request ${esc(r.ref)}" onclick="event.stopPropagation();delReq(${jsAttr(r.ref)})" onkeydown="event.stopPropagation()">${ico('trash')}</button></td>
        </tr>`;
    }).join('') || '<tr><td colspan="7">No matching requests.</td></tr>';
  return `
      <div class="admin-head">
        <h1>Requests</h1>
        <span class="count">${l.length} of ${all.length}</span>
      </div>
      ${LOADERR ? `<div class="alert error" role="alert">${ico('alert-circle')}<span>${esc(LOADERR)}</span></div>` : ''}
      ${REQMSG ? `<div class="alert ${REQMSG.ok ? 'success' : 'error'}" role="status">${ico(REQMSG.ok ? 'check-circle' : 'alert-circle')}<span>${esc(REQMSG.t)}</span><button class="icon-btn" type="button" aria-label="Dismiss" onclick="REQMSG=null;go()">${ico('x')}</button></div>` : ''}
      <div class="toolbar">
        <div class="field"><label for="sq">Search</label><div class="control">${ico('search', 'ico')}<input id="sq" placeholder="Reference, name or email" value="${esc(q)}" oninput="q=this.value;go('sq')"></div></div>
        <div class="field sel"><label for="sfl">Status</label>
          <select id="sfl" onchange="sf=this.value;go()">
            <option value="">All statuses</option>
            ${ST.map((s) => `<option ${s === sf ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="tbl">
        <table>
          <thead><tr><th>Reference</th><th>Customer</th><th>Occasion</th><th>Event date</th><th>Status</th><th>Submitted</th><th><span class="sr-only">Delete</span></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
}

/* ---------- Admin: permanently delete a request (e.g. test orders) ---------- */
let REQMSG = null; // { ok, t } shown above the requests list
async function delReq(ref) {
  const r = Svc.all().find((x) => x.ref === ref);
  if (!r) return;
  const pays = r.payments.length ? `\n\nIt has ${r.payments.length} recorded payment(s) — these will be deleted too.` : '';
  if (!confirm(`Delete request ${ref} permanently?\n\nThis removes the request, its payments, its history and its dress photos. This cannot be undone.${pays}`)) return;
  try {
    if (CONFIG.SB) {
      const paths = await sbf('/rest/v1/rpc/admin_delete_request', { method: 'POST', body: JSON.stringify({ p_ref: ref }) });
      ROWS = ROWS.filter((x) => x.ref !== ref);
      let photoNote = '';
      if (Array.isArray(paths) && paths.length) {
        try {
          await sbf('/storage/v1/object/dress-photos', { method: 'DELETE', body: JSON.stringify({ prefixes: paths }) });
        } catch (e) {
          if (e.message === 'auth') return;
          photoNote = ' The dress photos could not be removed from storage — delete them in Supabase > Storage > dress-photos.';
        }
      }
      REQMSG = { ok: !photoNote, t: `Request ${ref} deleted.` + photoNote };
    } else {
      Svc.save(Svc.all().filter((x) => x.ref !== ref));
      REQMSG = { ok: true, t: `Request ${ref} deleted.` };
    }
  } catch (e) {
    if (e.message === 'auth') return;
    REQMSG = {
      ok: false,
      t: `Request ${ref} was not deleted: ` + (/admin_delete_request|PGRST202|42883/.test(e.message)
        ? 'run supabase/migrations/009_delete_requests.sql in Supabase first.'
        : friendlyDbError(e.message)),
    };
  }
  if (location.hash !== '#admin') location.hash = '#admin';
  else go();
}

/** Admin pages: admin bar + body. */
const adminShell = (inner, signedIn = true) => `
  <div class="admin-bar"><div class="bar">
    <div class="left">
      <a class="logo" href="#admin"><img class="logo-img sm" src="images/logo-header.png" alt="AURELLE" width="670" height="349"></a>
      <span class="vr"></span><span class="eyebrow">Atelier admin</span>
    </div>
    ${signedIn ? `<nav class="admin-tabs" aria-label="Admin sections">
      <a href="#admin"${ADMIN_TAB === 'requests' ? ' aria-current="page"' : ''}>Requests</a>
      <a href="#admin-portfolio"${ADMIN_TAB === 'portfolio' ? ' aria-current="page"' : ''}>Portfolio</a>
      <a href="#admin-packages"${ADMIN_TAB === 'packages' ? ' aria-current="page"' : ''}>Packages</a>
      <a href="#admin-occasions"${ADMIN_TAB === 'occasions' ? ' aria-current="page"' : ''}>Occasions</a>
      <a href="#admin-contact"${ADMIN_TAB === 'contact' ? ' aria-current="page"' : ''}>Contact</a>
    </nav>` : ''}
    ${signedIn ? `<button class="btn ghost" onclick="alogout()">${ico('log-out')} Sign out</button>` : '<a class="btn ghost" href="#home">Back to site</a>'}
  </div></div>
  ${signedIn ? `<div class="admin-body">${inner}</div>` : inner}`;

let ADMIN_TAB = 'requests';
function admin(id) {
  if (!isAdmin()) return adminShell(adminLogin(), false);
  if (id === 'portfolio' || id.startsWith('portfolio-')) {
    ADMIN_TAB = 'portfolio';
    if (CONFIG.SB && !PLOADED) {
      loadAdminPortfolio();
      return adminShell('<p class="lead" role="status">Loading portfolio…</p>');
    }
    return adminShell(id === 'portfolio' ? portfolioAdmin() : portfolioEditor(id.slice('portfolio-'.length)));
  }
  if (id === 'packages') {
    ADMIN_TAB = 'packages';
    return adminShell(packagesAdmin());
  }
  if (id === 'occasions') {
    ADMIN_TAB = 'occasions';
    return adminShell(occasionsAdmin());
  }
  if (id === 'contact') {
    ADMIN_TAB = 'contact';
    return adminShell(contactAdmin());
  }
  ADMIN_TAB = 'requests';
  const all = Svc.all();
  if (id) {
    const r = all.find((x) => x.ref === id);
    return adminShell(r ? adminDetail(r) : '<div class="alert error">' + ico('alert-circle') + '<span>Request not found.</span></div>');
  }
  return adminShell(adminList(all));
}

/* ---------- Admin: packages (add / rename / describe / price / hide / delete) ---------- */
let PK_ALL = []; // admin: every package, including hidden ones
let PKA_LOADED = false;
let PKA_ERR = '';
let PKMSG = {}; // { [id or 'new']: { ok, t } }
let PK_NEW = false;
async function loadAdminPackages() {
  try {
    const d = await sbf('/rest/v1/packages?select=*&order=sort_order.asc,created_at.asc');
    PK_ALL = d.map(fromPk);
    setPackages(PK_ALL);
    PKA_ERR = '';
  } catch (e) {
    if (e.message === 'auth') return;
    PK_ALL = [];
    PKA_ERR = /packages|PGRST205|42P01/.test(e.message)
      ? 'The packages table does not exist yet — run supabase/migrations/008_packages_and_contact.sql in Supabase first.'
      : 'Could not load packages (' + String(e.message).slice(0, 160) + ').';
  }
  PKA_LOADED = true;
  go();
}

function pkCard(p, key) {
  const isNew = key === 'new';
  const m = PKMSG[key];
  const f = (id, label, input) => `<div class="field"><label for="pk-${key}-${id}">${label}</label>${input}</div>`;
  const v = (x) => esc(x == null ? '' : x);
  return `
    <section class="card pad pk-card${p.active ? '' : ' pk-hidden'}">
      <div class="pk-top"><div class="eyebrow">${isNew ? 'New package' : 'Package'}</div>${!isNew && !p.active ? '<span class="pk-tag">Hidden</span>' : ''}</div>
      ${f('en', 'Name (English) *', `<input id="pk-${key}-en" maxlength="60" value="${v(p.en)}" placeholder="e.g. Signature">`)}
      ${f('ar', 'Name (Arabic)', `<input id="pk-${key}-ar" maxlength="60" dir="rtl" value="${v(p.ar)}" placeholder="مثال: سيغنتشر">`)}
      ${f('den', 'Description (English)', `<textarea id="pk-${key}-den" maxlength="300" rows="2">${v(p.dEn)}</textarea>`)}
      ${f('dar', 'Description (Arabic)', `<textarea id="pk-${key}-dar" maxlength="300" rows="2" dir="rtl">${v(p.dAr)}</textarea>`)}
      <div class="pk-row">
        ${f('price', `Starting price (${v(p.currency || 'JOD')})`, `<input id="pk-${key}-price" type="number" min="0" step="0.01" inputmode="decimal" value="${p.price == null ? '' : v(fmtPrice(p.price))}" placeholder="Not shown">`)}
        ${f('sort', 'Order', `<input id="pk-${key}-sort" type="number" step="1" value="${v(p.sort)}">`)}
      </div>
      <label class="pk-check"><input id="pk-${key}-active" type="checkbox"${p.active ? ' checked' : ''}> Show on the website</label>
      <div class="pk-actions">
        <button class="btn" onclick="pkSave('${key}')">${isNew ? 'Add package' : 'Save'}</button>
        ${isNew ? '<button class="btn ghost" onclick="pkCancel()">Cancel</button>' : `<button class="btn ghost" onclick="pkDelete('${key}')">${ico('x')} Delete</button>`}
      </div>
      ${m ? `<p class="caption ${m.ok ? 'ok-text' : 'err-text'}" role="status">${esc(m.t)}</p>` : ''}
    </section>`;
}

function packagesAdmin() {
  if (CONFIG.SB && !PKA_LOADED) {
    loadAdminPackages();
    return '<p class="lead" role="status">Loading packages…</p>';
  }
  if (!CONFIG.SB && !PK_ALL.length) PK_ALL = PK_BUILTIN.map((p, i) => ({ ...p, id: 'demo-' + i }));
  const nextSort = PK_ALL.reduce((m, p) => Math.max(m, p.sort || 0), 0) + 1;
  return `
      <div class="admin-head"><h1>Packages</h1>${PKA_ERR ? '' : `<button class="btn" onclick="pkAdd()">${ico('plus')} Add package</button>`}</div>
      <p class="body-sm">Packages appear on How it works and in the order form. Prices show as “From …” — leave the price empty to hide it.
        Renaming or deleting a package does not change existing requests; they keep the package name they were sent with.</p>
      ${PKA_ERR ? `<div class="alert error">${ico('alert-circle')}<span>${esc(PKA_ERR)}</span></div>` : ''}
      <div class="pf-grid">
        ${PK_NEW ? pkCard({ en: '', ar: '', dEn: '', dAr: '', price: null, currency: 'JOD', active: true, sort: nextSort }, 'new') : ''}
        ${PK_ALL.map((p) => pkCard(p, p.id)).join('')}
      </div>`;
}

function pkAdd() {
  PK_NEW = true;
  go();
  setTimeout(() => document.getElementById('pk-new-en')?.focus(), 0);
}
function pkCancel() {
  PK_NEW = false;
  delete PKMSG.new;
  go();
}

async function pkSave(key) {
  const val = (id) => String(document.getElementById(`pk-${key}-${id}`)?.value || '').trim();
  const en = val('en'), ar = val('ar'), dEn = val('den'), dAr = val('dar'), raw = val('price'), sortRaw = val('sort');
  const active = !!document.getElementById(`pk-${key}-active`)?.checked;
  const fail = (t) => {
    PKMSG[key] = { ok: false, t };
    go();
  };
  if (!en) return fail('English name is required.');
  if (PK_ALL.some((p) => p.id !== key && p.en.trim().toLowerCase() === en.toLowerCase())) return fail('Another package already uses this name.');
  if (raw !== '' && !/^\d+(\.\d{1,2})?$/.test(raw)) return fail('Price must be a number with at most 2 decimals.');
  if (sortRaw !== '' && !/^-?\d{1,6}$/.test(sortRaw)) return fail('Order must be a whole number.');
  const body = { name_en: en, name_ar: ar, desc_en: dEn, desc_ar: dAr, price: raw === '' ? null : Number(raw), active, sort_order: sortRaw === '' ? 0 : Number(sortRaw) };
  const old = PK_ALL.find((p) => p.id === key);
  try {
    let row;
    if (!CONFIG.SB) {
      row = fromPk({ ...body, id: key === 'new' ? 'demo-' + Date.now() : key, currency: 'JOD' });
    } else {
      const d = await sbf(key === 'new' ? '/rest/v1/packages' : '/rest/v1/packages?id=eq.' + encodeURIComponent(key), {
        method: key === 'new' ? 'POST' : 'PATCH', body: JSON.stringify(body), headers: { Prefer: 'return=representation' },
      });
      if (!Array.isArray(d) || !d.length) throw new Error('not saved (no permission?)');
      row = fromPk(d[0]);
    }
    PK_ALL = key === 'new' ? [...PK_ALL, row] : PK_ALL.map((p) => (p.id === key ? row : p));
    PK_ALL.sort((a, b) => a.sort - b.sort);
    setPackages(PK_ALL);
    if (key === 'new') {
      PK_NEW = false;
      delete PKMSG.new;
    }
    PKMSG[row.id] = {
      ok: true,
      t: key === 'new' ? 'Package added ✓' : old && old.en !== row.en ? `Saved ✓ — renamed from “${old.en}”. Existing requests keep the old name.` : 'Saved ✓',
    };
  } catch (e) {
    if (e.message === 'auth') return;
    return fail('Not saved: ' + (/duplicate|packages_name_en_key|23505/.test(e.message) ? 'another package already uses this name.' : friendlyDbError(e.message)));
  }
  go();
}

async function pkDelete(key) {
  const p = PK_ALL.find((x) => x.id === key);
  if (!p) return;
  if (!confirm(`Delete the package “${p.en}”? It will disappear from the website and the order form.\nExisting requests keep the name “${p.en}”. This cannot be undone.\n\nTip: untick “Show on the website” to hide it instead.`)) return;
  try {
    if (CONFIG.SB) {
      const d = await sbf('/rest/v1/packages?id=eq.' + encodeURIComponent(key), { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      if (!Array.isArray(d) || !d.length) throw new Error('not deleted (no permission?)');
    }
    PK_ALL = PK_ALL.filter((x) => x.id !== key);
    setPackages(PK_ALL);
    delete PKMSG[key];
  } catch (e) {
    if (e.message === 'auth') return;
    PKMSG[key] = { ok: false, t: 'Not deleted: ' + friendlyDbError(e.message) };
  }
  go();
}

/* ---------- Admin: occasion types (add / rename / hide / reorder / delete) ---------- */
let OC_ALL = []; // admin: rows of the occasions table
let OCA_LOADED = false;
let OCA_ERR = '';
let OCMSG = {}; // { [id or 'new']: { ok, t } }
let OC_NEW = false;
/** Site list after an admin change: the table, or the built-in list while the table is empty. */
const ocApply = () => setOccasions(OC_ALL.length ? OC_ALL : OCC_BUILTIN);
async function loadAdminOccasions() {
  try {
    const d = await sbf('/rest/v1/occasions?select=*&order=sort_order.asc,created_at.asc');
    OC_ALL = d.map(fromOcc);
    OCCDB = true;
    ocApply();
    OCA_ERR = '';
  } catch (e) {
    if (e.message === 'auth') return;
    OC_ALL = [];
    OCA_ERR = /occasions|PGRST205|42P01/.test(e.message)
      ? 'The occasions table does not exist yet — run supabase/migrations/010_occasions.sql in Supabase first.'
      : 'Could not load occasions (' + String(e.message).slice(0, 160) + ').';
  }
  OCA_LOADED = true;
  go();
}
/** Portfolio pieces that use an occasion (all pieces when the admin list is loaded, else the published ones). */
const ocUses = (en) => (PORTF_ALL.length ? PORTF_ALL : WORKS).filter((w) => occEn(w.occ) === en).length;

function ocCard(o, key) {
  const isNew = key === 'new';
  const m = OCMSG[key];
  const f = (id, label, input) => `<div class="field"><label for="oc-${key}-${id}">${label}</label>${input}</div>`;
  const v = (x) => esc(x == null ? '' : x);
  const n = isNew ? 0 : ocUses(o.en);
  return `
    <section class="card pad pk-card${o.active ? '' : ' pk-hidden'}">
      <div class="pk-top"><div class="eyebrow">${isNew ? 'New occasion' : 'Occasion'}</div>${!isNew && !o.active ? '<span class="pk-tag">Hidden</span>' : ''}</div>
      ${f('en', 'Name (English) *', `<input id="oc-${key}-en" maxlength="60" value="${v(o.en)}" placeholder="e.g. Henna night">`)}
      ${f('ar', 'Name (Arabic)', `<input id="oc-${key}-ar" maxlength="60" dir="rtl" value="${v(o.ar)}" placeholder="مثال: ليلة الحنّة">`)}
      <div class="pk-row">
        ${f('sort', 'Order', `<input id="oc-${key}-sort" type="number" step="1" value="${v(o.sort)}">`)}
      </div>
      <label class="pk-check"><input id="oc-${key}-active" type="checkbox"${o.active ? ' checked' : ''}> Offer in the order form</label>
      ${n ? `<p class="caption">Used by ${n} portfolio piece${n === 1 ? '' : 's'}.</p>` : ''}
      <div class="pk-actions">
        <button class="btn" onclick="ocSave('${key}')">${isNew ? 'Add occasion' : 'Save'}</button>
        ${isNew ? '<button class="btn ghost" onclick="ocCancel()">Cancel</button>' : `<button class="btn ghost" onclick="ocDelete('${key}')">${ico('x')} Delete</button>`}
      </div>
      ${m ? `<p class="caption ${m.ok ? 'ok-text' : 'err-text'}" role="status">${esc(m.t)}</p>` : ''}
    </section>`;
}

function occasionsAdmin() {
  if (CONFIG.SB && !OCA_LOADED) {
    loadAdminOccasions();
    return '<p class="lead" role="status">Loading occasions…</p>';
  }
  if (!CONFIG.SB && !OC_ALL.length) OC_ALL = OCC_BUILTIN.map((o, i) => ({ ...o, id: 'demo-' + i }));
  const nextSort = OC_ALL.reduce((m, o) => Math.max(m, o.sort || 0), 0) + 1;
  return `
      <div class="admin-head"><h1>Occasions</h1>${OCA_ERR ? '' : `<button class="btn" onclick="ocAdd()">${ico('plus')} Add occasion</button>`}</div>
      <p class="body-sm">Occasions are offered in the order form and used to filter the portfolio. Untick “Offer in the order form” to hide one without deleting it.
        Renaming or deleting an occasion does not change existing requests; they keep the name they were sent with. Renaming also renames it on portfolio pieces.</p>
      ${OCA_ERR ? `<div class="alert error">${ico('alert-circle')}<span>${esc(OCA_ERR)}</span></div>` : ''}
      <div class="pf-grid">
        ${OC_NEW ? ocCard({ en: '', ar: '', active: true, sort: nextSort }, 'new') : ''}
        ${OC_ALL.map((o) => ocCard(o, o.id)).join('')}
      </div>`;
}

function ocAdd() {
  OC_NEW = true;
  go();
  setTimeout(() => document.getElementById('oc-new-en')?.focus(), 0);
}
function ocCancel() {
  OC_NEW = false;
  delete OCMSG.new;
  go();
}
/** Keep the pages in step after a rename (the database renames portfolio pieces itself). */
function ocRenameLocal(from, to) {
  [WORKS, PORTF_ALL].forEach((list) => list.forEach((w) => {
    if (occEn(w.occ) === from) w.occ = to;
  }));
  if (W && W.occ === from) W.occ = to;
  if (filt === from) filt = to;
}

async function ocSave(key) {
  const val = (id) => String(document.getElementById(`oc-${key}-${id}`)?.value || '').trim();
  const en = val('en'), ar = val('ar'), sortRaw = val('sort');
  const active = !!document.getElementById(`oc-${key}-active`)?.checked;
  const fail = (t) => {
    OCMSG[key] = { ok: false, t };
    go();
  };
  if (!en) return fail('English name is required.');
  if (OC_ALL.some((o) => o.id !== key && o.en.trim().toLowerCase() === en.toLowerCase())) return fail('Another occasion already uses this name.');
  if (sortRaw !== '' && !/^-?\d{1,6}$/.test(sortRaw)) return fail('Order must be a whole number.');
  const body = { name_en: en, name_ar: ar, active, sort_order: sortRaw === '' ? 0 : Number(sortRaw) };
  const old = OC_ALL.find((o) => o.id === key);
  try {
    let row;
    if (!CONFIG.SB) {
      row = fromOcc({ ...body, id: key === 'new' ? 'demo-' + Date.now() : key });
    } else {
      const d = await sbf(key === 'new' ? '/rest/v1/occasions' : '/rest/v1/occasions?id=eq.' + encodeURIComponent(key), {
        method: key === 'new' ? 'POST' : 'PATCH', body: JSON.stringify(body), headers: { Prefer: 'return=representation' },
      });
      if (!Array.isArray(d) || !d.length) throw new Error('not saved (no permission?)');
      row = fromOcc(d[0]);
    }
    OC_ALL = key === 'new' ? [...OC_ALL, row] : OC_ALL.map((o) => (o.id === key ? row : o));
    OC_ALL.sort((a, b) => a.sort - b.sort);
    const renamed = old && old.en !== row.en;
    if (renamed) ocRenameLocal(old.en, row.en);
    ocApply();
    if (key === 'new') {
      OC_NEW = false;
      delete OCMSG.new;
    }
    OCMSG[row.id] = {
      ok: true,
      t: key === 'new' ? 'Occasion added ✓' : renamed ? `Saved ✓ — renamed from “${old.en}”. Existing requests keep the old name.` : 'Saved ✓',
    };
  } catch (e) {
    if (e.message === 'auth') return;
    return fail('Not saved: ' + (/duplicate|occasions_name_en_key|23505/.test(e.message) ? 'another occasion already uses this name.' : friendlyDbError(e.message)));
  }
  go();
}

async function ocDelete(key) {
  const o = OC_ALL.find((x) => x.id === key);
  if (!o) return;
  const n = ocUses(o.en);
  const used = n ? `\n\n${n} portfolio piece${n === 1 ? ' uses' : 's use'} it and will keep the name “${o.en}” (without the Arabic name) — change their occasion first if needed.` : '';
  if (!confirm(`Delete the occasion “${o.en}”? It will disappear from the order form.\nExisting requests keep the name “${o.en}”. This cannot be undone.${used}\n\nTip: untick “Offer in the order form” to hide it instead.`)) return;
  try {
    if (CONFIG.SB) {
      const d = await sbf('/rest/v1/occasions?id=eq.' + encodeURIComponent(key), { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      if (!Array.isArray(d) || !d.length) throw new Error('not deleted (no permission?)');
    }
    OC_ALL = OC_ALL.filter((x) => x.id !== key);
    ocApply();
    if (W && W.occ === o.en) W.occ = '';
    delete OCMSG[key];
  } catch (e) {
    if (e.message === 'auth') return;
    OCMSG[key] = { ok: false, t: 'Not deleted: ' + friendlyDbError(e.message) };
  }
  go();
}

/* ---------- Admin: contact details ---------- */
let CTMSG = null;
const CT_FIELDS = [
  ['email', 'Email', 'email', 'hello@aurelle.example', 'ltr', 'Shown as an email link.'],
  ['whatsapp', 'WhatsApp number', 'tel', '+9627XXXXXXXX', 'ltr', 'With country code. Opens a WhatsApp chat.'],
  ['phone', 'Phone', 'tel', '+9627XXXXXXXX', 'ltr', 'Optional. Opens the phone dialer.'],
  ['instagram', 'Instagram handle', 'text', 'aurelle.atelier', 'ltr', 'Without @ — letters, numbers, dots and underscores.'],
  ['location_en', 'Location (English)', 'text', 'Amman, Jordan', 'ltr', ''],
  ['location_ar', 'Location (Arabic)', 'text', 'عمّان، الأردن', 'rtl', ''],
  ['hours_en', 'Reply time / hours (English)', 'text', 'We reply within one working day.', 'ltr', ''],
  ['hours_ar', 'Reply time / hours (Arabic)', 'text', 'نرد خلال يوم عمل واحد.', 'rtl', ''],
];
function contactAdmin() {
  if (CONFIG.SB && !CONTACT_LOADED) {
    loadContact();
    return '<p class="lead" role="status">Loading contact details…</p>';
  }
  return `
      <div class="admin-head"><h1>Contact details</h1></div>
      <p class="body-sm">Shown on the FAQ &amp; Contact page and in the website footer. Leave a field empty to hide it.</p>
      <section class="card pad ct-card">
        <div class="ct-grid">
          ${CT_FIELDS.map((f) => `<div class="field"><label for="ct-${f[0]}">${f[1]}</label><input id="ct-${f[0]}" type="${f[2]}" dir="${f[4]}" maxlength="${f[0].startsWith('hours') ? 160 : 120}" value="${esc(CONTACT[f[0]] || '')}" placeholder="${esc(f[3])}">${f[5] ? `<span class="caption">${f[5]}</span>` : ''}</div>`).join('')}
        </div>
        <div class="pk-actions"><button class="btn" onclick="ctSave()">Save contact details</button></div>
        ${CTMSG ? `<p class="caption ${CTMSG.ok ? 'ok-text' : 'err-text'}" role="status">${esc(CTMSG.t)}</p>` : ''}
      </section>`;
}
async function ctSave() {
  const v = {};
  CT_FIELDS.forEach((f) => (v[f[0]] = String(document.getElementById('ct-' + f[0])?.value || '').trim()));
  v.whatsapp = v.whatsapp.replace(/[\s\-()]/g, '');
  v.phone = v.phone.replace(/[\s\-()]/g, '');
  v.instagram = v.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/$/, '');
  const fail = (t) => {
    CTMSG = { ok: false, t };
    go();
  };
  if (v.email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v.email)) return fail('Email address is not valid.');
  if (v.whatsapp && !/^\+?\d{8,15}$/.test(v.whatsapp)) return fail('WhatsApp must be digits with the country code, e.g. +962791234567.');
  if (v.phone && !/^\+?\d{6,15}$/.test(v.phone)) return fail('Phone must be digits, optionally starting with +.');
  if (v.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(v.instagram)) return fail('Instagram handle can only contain letters, numbers, dots and underscores.');
  try {
    if (CONFIG.SB) {
      const d = await sbf('/rest/v1/site_contact?id=eq.1', { method: 'PATCH', body: JSON.stringify(v), headers: { Prefer: 'return=representation' } });
      if (!Array.isArray(d) || !d.length) throw new Error('not saved (no permission or missing row)');
      CONTACT = { ...CONTACT, ...d[0] };
    } else CONTACT = { ...CONTACT, ...v };
    CTMSG = { ok: true, t: 'Saved ✓ — the website now shows these details.' };
  } catch (e) {
    if (e.message === 'auth') return;
    CTMSG = { ok: false, t: 'Not saved: ' + (/site_contact|PGRST205|42P01/.test(e.message) ? 'run supabase/migrations/008_packages_and_contact.sql first.' : friendlyDbError(e.message)) };
  }
  go();
}

/* ---------- Admin: portfolio ---------- */
let pLoading = false;
async function loadAdminPortfolio() {
  if (pLoading) return;
  pLoading = true;
  try {
    const d = await sbf('/rest/v1/portfolio_items?select=*&order=sort_order.asc,created_at.desc');
    PORTF_ALL = d.map(fromRow);
    LOADERR = '';
  } catch (e) {
    PORTF_ALL = [];
    if (e.message !== 'auth') LOADERR = /portfolio_items|PGRST205|42P01/.test(e.message)
      ? 'The portfolio table does not exist yet — run supabase/migrations/006_portfolio.sql first.'
      : 'Could not load the portfolio (' + String(e.message).slice(0, 160) + ').';
  }
  PLOADED = true;
  pLoading = false;
  go();
}

function portfolioAdmin() {
  const items = PORTF_ALL;
  return `
      <div class="admin-head">
        <h1>Portfolio</h1>
        <span class="count">${items.filter((w) => w.published).length} published · ${items.length} total</span>
        <span class="sp"></span>
        <a class="btn" href="#admin-portfolio-new">${ico('plus')} Add a piece</a>
      </div>
      ${LOADERR ? `<div class="alert error" role="alert">${ico('alert-circle')}<span>${esc(LOADERR)}</span></div>` : ''}
      <p class="body-sm">Published pieces appear on the website in this order. The first three are shown on the home page.</p>
      <div class="pf-grid">
        ${items.map((w, i) => {
          const U = jsAttr(w.uuid);
          return `
          <article class="card pf-item${w.published ? '' : ' hidden-item'}">
            <img class="pf-thumb" src="${esc(w.inv)}" alt="" loading="lazy">
            <div class="pf-meta">
              <div class="eyebrow">${esc(occEn(w.occ))}</div>
              <h3 class="h-sm">${esc(w.t[0])}</h3>
              <p class="caption" dir="rtl">${esc(w.t[1])}</p>
              <span class="badge ${w.published ? 'st-approved' : 'st-cancelled'}">${w.published ? 'Published' : 'Hidden'}</span>
            </div>
            <div class="pf-actions">
              <a class="btn secondary sm" href="#admin-portfolio-${esc(w.id)}">Edit</a>
              <button class="btn ghost sm" onclick="pfToggle(${U})">${w.published ? 'Hide' : 'Publish'}</button>
              <button class="btn ghost sm" aria-label="Move up" ${i === 0 ? 'disabled' : `onclick="pfMove(${U},-1)"`}>↑</button>
              <button class="btn ghost sm" aria-label="Move down" ${i === items.length - 1 ? 'disabled' : `onclick="pfMove(${U},1)"`}>↓</button>
            </div>
          </article>`;
        }).join('') || '<p class="lead">No pieces yet — add your first one.</p>'}
      </div>`;
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

function portfolioEditor(key) {
  const w = key === 'new' ? null : PORTF_ALL.find((x) => x.id === key);
  if (key !== 'new' && !w) return `<div class="alert error">${ico('alert-circle')}<span>Portfolio piece not found.</span></div>`;
  if (!PE || PE.key !== key) {
    PE = {
      key, uuid: w ? w.uuid : null,
      d: w ? { slug: w.id, occ: w.occ, te: w.t[0], ta: w.t[1] === w.t[0] ? '' : w.t[1], se: w.s[0], sa: w.s[1] === w.s[0] ? '' : w.s[1], published: w.published, sort: w.sort }
           : { slug: '', occ: (OCC.find((o) => o.en === 'Wedding') || OCC[0] || OCC_BUILTIN[2]).en, te: '', ta: '', se: '', sa: '', published: true, sort: (PORTF_ALL.reduce((m, x) => Math.max(m, x.sort), 0) || 0) + 1 },
      old: w ? { inv: w.invPath, dress: w.dressPath } : { inv: '', dress: '' },
      inv: null, dress: null, removeDress: false, busy: false, err: '',
    };
  }
  const d = PE.d;
  PE_OCC = OCC_ALL.map((o) => o.en);
  if (d.occ && !PE_OCC.includes(occEn(d.occ))) PE_OCC.push(occEn(d.occ));
  const invSrc = PE.inv || (w && w.inv) || '';
  const dressSrc = PE.removeDress ? '' : PE.dress || (w && w.dress) || '';
  const tf = (id, label, val, attrs = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${attrs}></div>`;
  const ta = (id, label, val, attrs = '') => `<div class="field"><label for="${id}">${label}</label><textarea id="${id}" rows="4" ${attrs}>${esc(val)}</textarea></div>`;
  return `
      <p><a class="btn ghost" href="#admin-portfolio" onclick="PE=null">${ico('arrow-left-accent', 'flip')} Portfolio</a></p>
      <div class="admin-head"><h1>${w ? 'Edit piece' : 'Add a piece'}</h1></div>
      <div class="admin-cols">
        <section class="card">
          <div class="row2">
            ${tf('pe-te', 'Title (English) *', d.te, `maxlength="80" oninput="PE.d.te=this.value${w ? '' : ";if(!PE.slugTouched){PE.d.slug=slugify(this.value);document.getElementById('pe-slug').value=PE.d.slug}"}"`)}
            ${tf('pe-ta', 'Title (Arabic)', d.ta, 'maxlength="80" dir="rtl" oninput="PE.d.ta=this.value"')}
          </div>
          <div class="row2">
            <div class="field"><label for="pe-occ">Occasion</label>
              <select id="pe-occ" onchange="PE.d.occ=PE_OCC[this.value]">${PE_OCC.map((k, i) => {
                const o = occFind(k);
                return `<option value="${i}" ${occEn(d.occ) === k ? 'selected' : ''}>${esc(k)}${o && o.ar ? ' · ' + esc(o.ar) : ''}${o && !o.active ? ' (hidden)' : ''}</option>`;
              }).join('')}</select>
            </div>
            ${tf('pe-slug', 'Web address name', d.slug, 'maxlength="40" dir="ltr" oninput="PE.slugTouched=true;PE.d.slug=this.value.toLowerCase()" aria-describedby="pe-slug-help"')}
          </div>
          <p class="help" id="pe-slug-help" style="margin-top:-12px">Lower-case letters, numbers and dashes — used in the link, e.g. <span dir="ltr">#work-golden-tulle</span>.</p>
          ${ta('pe-se', 'Story (English)', d.se, 'maxlength="1200" oninput="PE.d.se=this.value"')}
          ${ta('pe-sa', 'Story (Arabic)', d.sa, 'maxlength="1200" dir="rtl" oninput="PE.d.sa=this.value"')}
          <label class="check"><input type="checkbox" ${d.published ? 'checked' : ''} onchange="PE.d.published=this.checked"> <span>Published (visible on the website)</span></label>
        </section>
        <section class="card raised">
          <h2 class="h-sm">Images</h2>
          <div class="group" style="gap:var(--s3)">
            <div class="group-label">Invitation image *</div>
            ${invSrc ? `<img class="pf-preview" src="${esc(invSrc)}" alt="Invitation preview">` : ''}
            <label class="dropzone">${ico('camera')}<b>${invSrc ? 'Replace invitation image' : 'Choose invitation image'}</b><span class="caption">JPG, PNG or WebP · up to 15 MB</span>
              <input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onchange="peFile('inv',this.files[0])"></label>
          </div>
          <div class="group" style="gap:var(--s3)">
            <div class="group-label">Dress image (optional)</div>
            ${dressSrc ? `<img class="pf-preview" src="${esc(dressSrc)}" alt="Dress preview"><button class="btn ghost sm" onclick="PE.removeDress=true;PE.dress=null;go()">Remove dress image</button>` : ''}
            <label class="dropzone">${ico('camera')}<b>${dressSrc ? 'Replace dress image' : 'Choose dress image'}</b><span class="caption">Shown next to the invitation on the story page</span>
              <input class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onchange="peFile('dress',this.files[0])"></label>
          </div>
          ${PE.err ? `<div class="alert error" role="alert">${ico('alert-circle')}<span>${esc(PE.err)}</span></div>` : ''}
          <button class="btn block" ${PE.busy ? 'disabled aria-busy="true"' : ''} onclick="peSave()">${PE.busy ? 'Saving…' : w ? 'Save changes' : 'Add to portfolio'}</button>
          ${w ? `<button class="btn ghost block" ${PE.busy ? 'disabled' : ''} onclick="peDelete()">Delete this piece</button>` : ''}
        </section>
      </div>`;
}

/** Resize a chosen image to max 2000 px (JPEG) for the editor. */
function peFile(which, f) {
  if (!f) return;
  if (!/^image\/(jpe?g|png|webp)$/.test(f.type) || f.size > 15e6) {
    PE.err = 'Please choose a JPG, PNG or WebP image under 15 MB.';
    return go();
  }
  const r = new FileReader();
  r.onload = () => {
    const i = new Image();
    i.onload = () => {
      const k = Math.min(1, 2000 / Math.max(i.width, i.height));
      const c = document.createElement('canvas');
      c.width = Math.round(i.width * k);
      c.height = Math.round(i.height * k);
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      let q = 0.9;
      let url = c.toDataURL('image/jpeg', q);
      while (url.length > 6_500_000 && q > 0.5) url = c.toDataURL('image/jpeg', (q -= 0.1));
      PE[which] = url;
      if (which === 'dress') PE.removeDress = false;
      PE.err = '';
      go();
    };
    i.onerror = () => { PE.err = 'Could not read that image.'; go(); };
    i.src = r.result;
  };
  r.readAsDataURL(f);
}

const dataUrlToBlob = (u) => {
  const [head, b64] = u.split(',');
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: head.slice(5, head.indexOf(';')) });
};
const newUuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2));

async function uploadPortfolioImage(slug, dataUrl) {
  const path = `${slug}/${newUuid()}.jpg`;
  await sbf('/storage/v1/object/portfolio/' + path, {
    method: 'POST', body: dataUrlToBlob(dataUrl), headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
  });
  return path;
}
async function deletePortfolioImages(paths) {
  const bucketFiles = paths.filter((x) => x && !x.startsWith('images/'));
  if (!bucketFiles.length) return;
  try {
    await sbf('/storage/v1/object/portfolio', { method: 'DELETE', body: JSON.stringify({ prefixes: bucketFiles }) });
  } catch (e) {} // best effort: an orphaned public image is harmless
}

async function peSave() {
  if (!PE || PE.busy) return;
  const d = PE.d;
  d.slug = d.slug.trim();
  const errs = [];
  if (!d.te.trim()) errs.push('an English title');
  if (!SLUG_RE.test(d.slug)) errs.push('a web address name (2–40 lower-case letters, numbers or dashes)');
  if (!PE.inv && !PE.old.inv) errs.push('an invitation image');
  if (PORTF_ALL.some((x) => x.id === d.slug && x.uuid !== PE.uuid)) errs.push('a web address name that is not already used');
  if (errs.length) { PE.err = 'Please add ' + errs.join(', ') + '.'; return go(); }

  PE.busy = true; PE.err = ''; go();
  const uploaded = [];
  try {
    const invPath = PE.inv ? await uploadPortfolioImage(d.slug, PE.inv) : PE.old.inv;
    if (PE.inv) uploaded.push(invPath);
    let dressPath = PE.removeDress ? null : PE.old.dress || null;
    if (PE.dress) { dressPath = await uploadPortfolioImage(d.slug, PE.dress); uploaded.push(dressPath); }
    const row = {
      slug: d.slug,
      // After migration 010 the column holds the occasion name; before it, a number 0–4.
      occasion: OCCDB ? occEn(d.occ) : Math.max(0, OCC_BUILTIN.findIndex((o) => o.en === occEn(d.occ))),
      title_en: d.te.trim(), title_ar: d.ta.trim(),
      story_en: d.se.trim(), story_ar: d.sa.trim(), invitation_path: invPath, dress_path: dressPath,
      published: !!d.published, sort_order: Number(d.sort) || 0,
    };
    if (PE.uuid) {
      await sbf('/rest/v1/portfolio_items?id=eq.' + encodeURIComponent(PE.uuid), { method: 'PATCH', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });
    } else {
      await sbf('/rest/v1/portfolio_items', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } });
    }
    // Remove images that were replaced or removed.
    const stale = [];
    if (PE.inv && PE.old.inv) stale.push(PE.old.inv);
    if ((PE.dress || PE.removeDress) && PE.old.dress) stale.push(PE.old.dress);
    await deletePortfolioImages(stale);
    PE = null;
    PLOADED = false;
    loadPortfolio();
    location.hash = 'admin-portfolio';
  } catch (e) {
    await deletePortfolioImages(uploaded);
    PE.busy = false;
    PE.err = 'Not saved: ' + friendlyDbError(e.message);
    go();
  }
}

async function peDelete() {
  if (!PE || !PE.uuid || PE.busy) return;
  if (!confirm(`Delete "${PE.d.te}" from the portfolio? This cannot be undone.`)) return;
  PE.busy = true; go();
  try {
    await sbf('/rest/v1/portfolio_items?id=eq.' + encodeURIComponent(PE.uuid), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    await deletePortfolioImages([PE.old.inv, PE.old.dress]);
    PE = null;
    PLOADED = false;
    loadPortfolio();
    location.hash = 'admin-portfolio';
  } catch (e) {
    PE.busy = false;
    PE.err = 'Not deleted: ' + friendlyDbError(e.message);
    go();
  }
}

async function pfToggle(uuid) {
  const w = PORTF_ALL.find((x) => x.uuid === uuid);
  if (!w) return;
  try {
    await sbf('/rest/v1/portfolio_items?id=eq.' + encodeURIComponent(uuid), { method: 'PATCH', body: JSON.stringify({ published: !w.published }), headers: { Prefer: 'return=minimal' } });
  } catch (e) {
    alert('Not saved: ' + friendlyDbError(e.message));
  }
  PLOADED = false;
  loadPortfolio();
  go();
}

async function pfMove(uuid, dir) {
  const i = PORTF_ALL.findIndex((x) => x.uuid === uuid);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= PORTF_ALL.length) return;
  // Renumber everything so the order is unambiguous, then swap the two.
  const order = PORTF_ALL.map((x) => x.uuid);
  [order[i], order[j]] = [order[j], order[i]];
  try {
    for (let k = 0; k < order.length; k++) {
      const cur = PORTF_ALL.find((x) => x.uuid === order[k]);
      if (cur.sort !== k + 1) {
        await sbf('/rest/v1/portfolio_items?id=eq.' + encodeURIComponent(order[k]), { method: 'PATCH', body: JSON.stringify({ sort_order: k + 1 }), headers: { Prefer: 'return=minimal' } });
      }
    }
  } catch (e) {
    alert('Not saved: ' + friendlyDbError(e.message));
  }
  PLOADED = false;
  loadPortfolio();
  go();
}

async function alog() {
  if (CONFIG.SB) {
    try {
      const r = await fetch(CONFIG.SB + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: CONFIG.SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: $('#em').value.trim(), password: $('#pw').value }),
      });
      const j = await r.json();
      if (!r.ok || !j.access_token) {
        $('#pe').textContent = 'Incorrect email or password.';
        return;
      }
      storeSession(j);
      LOADED = false;
      go();
    } catch (e) {
      $('#pe').textContent = 'Could not sign in. Please try again.';
    }
    return;
  }

  // demo mode
  if ($('#pw').value === 'aurelle-demo') {
    try {
      sessionStorage.setItem('aur_admin', '1');
    } catch (e) {}
    go();
  } else {
    $('#pe').textContent = 'Incorrect password.';
  }
}

function alogout() {
  const t = tok();
  if (CONFIG.SB && t) {
    // Revoke the session on the server too (best effort).
    fetch(CONFIG.SB + '/auth/v1/logout', { method: 'POST', headers: { apikey: CONFIG.SB_KEY, Authorization: 'Bearer ' + t } }).catch(() => {});
  }
  try {
    ['aur_tok', 'aur_rt', 'aur_exp', 'aur_admin'].forEach((k) => sessionStorage.removeItem(k));
  } catch (e) {}
  LOADED = false;
  ROWS = [];
  PLOADED = false;
  PORTF_ALL = [];
  PE = null;
  go();
}

/* ---------- Admin saves: queued, never dropped ---------- */
let saveChain = Promise.resolve();
let pendingSaves = 0;
let lastSave = ''; // '', 'ok', 'fail'
const saveLabel = () =>
  pendingSaves ? 'Saving…' : lastSave === 'ok' ? 'All changes saved' : lastSave === 'fail' ? 'Last change was NOT saved — data reloaded.' : '';
const saveClass = () => (pendingSaves ? '' : lastSave === 'ok' ? 'ok' : lastSave === 'fail' ? 'fail' : '');
const saveInner = () => {
  const t = saveLabel();
  return t ? (saveClass() === 'ok' ? ico('check-circle') : '') + `<span>${esc(t)}</span>` : '';
};
function showSaveState() {
  const el = $('#savestate');
  if (el) {
    el.className = 'save-ind ' + saveClass();
    el.innerHTML = saveInner();
  }
}
addEventListener('beforeunload', (e) => {
  if (pendingSaves) {
    e.preventDefault();
    e.returnValue = '';
  }
});

/** Queue a change; each change is saved in order, even if the admin edits quickly. */
function upd(ref, fn, quiet) {
  pendingSaves++;
  showSaveState();
  saveChain = saveChain.then(async () => {
    try {
      await Svc.update(ref, fn);
      lastSave = 'ok';
      if (!quiet) go();
    } catch (e) {
      lastSave = 'fail';
      alert('Save failed: ' + friendlyDbError(e.message) + '\nThe request will be reloaded from the database.');
      if (CONFIG.SB) {
        LOADED = false;
        await loadRows();
      } else go();
    } finally {
      pendingSaves--;
      showSaveState();
    }
  });
  return saveChain;
}

/** Turn PostgREST / trigger errors into short admin-facing text. */
function friendlyDbError(m) {
  m = String(m || '');
  const i = m.indexOf(': ');
  return (i > 0 ? m.slice(i + 2) : m).slice(0, 200);
}

/** Idempotency key for the payment currently being entered (reused on retry). */
let PAY_KEY = null;

async function pay(ref) {
  const msg = $('#paymsg');
  const btn = $('#paybtn');
  const amount = Number($('#pa').value);
  const method = $('#pm').value.trim() || '—';
  const refund = !!$('#pr')?.checked;
  msg.textContent = '';
  if (!(amount > 0) || !/^\d+(\.\d{1,2})?$/.test($('#pa').value.trim())) {
    msg.textContent = 'Enter an amount greater than 0 (max 2 decimals).';
    return;
  }
  const r = Svc.all().find((x) => x.ref === ref);
  const paid = paidTotal(r);
  if (refund && amount > paid) {
    msg.textContent = 'A refund cannot exceed the amount paid (' + paid.toFixed(2) + ').';
    return;
  }
  if (!refund && r.price !== '' && paid + amount > Number(r.price) &&
      !confirm(`Total paid would be ${(paid + amount).toFixed(2)}, more than the agreed price ${Number(r.price).toFixed(2)}. Record anyway?`)) return;
  if (!confirm(`${refund ? 'Record REFUND' : 'Record payment'} of ${amount.toFixed(2)} (${method}) for ${ref}?`)) return;

  PAY_KEY = PAY_KEY || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
  btn.disabled = true;
  pendingSaves++;
  showSaveState();
  saveChain = saveChain.then(async () => {
    try {
      if (CONFIG.SB) {
        await sbf('/rest/v1/rpc/record_payment', {
          method: 'POST',
          body: JSON.stringify({
            p_ref: ref, p_amount: amount, p_method: method,
            p_paid_on: new Date().toISOString().slice(0, 10), p_key: PAY_KEY, p_kind: refund ? 'refund' : 'payment',
          }),
        });
        PAY_KEY = null;
        lastSave = 'ok';
        LOADED = false;
        await loadRows(); // show exactly what the database recorded
      } else {
        await Svc.update(ref, (x) => {
          x.payments.push({ amt: amount, method, date: new Date().toISOString().slice(0, 10), kind: refund ? 'refund' : 'payment' });
          if (!refund && x.status === 'Awaiting Payment') x.status = 'In Design';
        });
        PAY_KEY = null;
        lastSave = 'ok';
        go();
      }
    } catch (e) {
      // Keep PAY_KEY: retrying the same payment can never create a duplicate.
      const m = $('#paymsg');
      if (m) m.textContent = 'Payment NOT recorded: ' + friendlyDbError(e.message) + ' — you can safely retry.';
      const b = $('#paybtn');
      if (b) b.disabled = false;
    } finally {
      pendingSaves--;
      showSaveState();
    }
  });
  return saveChain;
}

/* ---------- Router ---------- */
function renderChrome(page) {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.body.classList.toggle('is-admin', page === 'admin');

  $('#lgt').textContent = lang === 'ar' ? 'EN' : 'عربي';
  $('#lg').setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
  $('#cta').textContent = L('Custom order', 'اطلب تصميمك');

  const links = NAV.map((n) => `<a href="#${n[0]}"${page === n[0] ? ' aria-current="page"' : ''}>${L(n[1][0], n[1][1])}</a>`).join('');
  $('#links').innerHTML = links;
  $('#mm').innerHTML = links + `<a class="cta" href="#order">${L('Custom order', 'اطلب تصميمك')}</a>`;

  const col = (title, items) => `<div class="col"><div class="eyebrow">${title}</div>${items
    .map((i) => `<a href="${esc(i[0])}"${/^https?:/.test(i[0]) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(i[1])}</a>`).join('')}</div>`;
  $('#foot').innerHTML = `
    <div class="inner">
      <div class="top">
        <div>
          <a class="logo dark" href="#home"><img class="logo-foot" src="images/logo-light.png" alt="AURELLE — The Art of Elegant Invitations" width="677" height="361"></a>
        </div>
        <div class="cols">
          ${col(L('Explore', 'استكشف'), [['#portfolio', L('Portfolio', 'المعرض')], ['#how', L('How it works', 'كيف نعمل')], ['#order', L('Custom order', 'اطلب تصميمك')], ['#track', L('Track order', 'تتبّع طلبك')]])}
          ${col(L('Atelier', 'الأتيليه'), [['#about', L('About', 'عنّا')], ['#info', L('FAQ', 'الأسئلة الشائعة')]])}
          ${(() => {
            const cl = contactLinks();
            return col(L('Contact', 'تواصل'), cl.length ? cl.map((c) => [c.href, c.label, c.k]) : [['#info', L('Contact details', 'بيانات التواصل')]]);
          })()}
        </div>
      </div>
      <hr>
      <div class="bottom">
        <span>© ${new Date().getFullYear()} AURELLE Atelier. ${L('All rights reserved.', 'جميع الحقوق محفوظة.')}</span>
        <span><a href="#admin">Admin${CONFIG.SB ? '' : ' (demo)'}</a></span>
      </div>
    </div>`;
}

/** Render the page for the current #hash. `focus` = id of an input to keep focused. */
function go(focus) {
  // hash format: "#page" or "#page-arg"
  const h = location.hash.slice(1) || 'home';
  const i = h.indexOf('-');
  const k = i < 0 ? h : h.slice(0, i);
  const a = i < 0 ? '' : h.slice(i + 1);

  renderChrome(k);

  let o;
  if (k === 'order') {
    if (!W) {
      W = newW();
      step = 1;
      E = {};
    }
    o = wizard();
  } else if (k === 'work') {
    o = P.work(a);
  } else if (k === 'success') {
    o = P.success(a);
  } else if (k === 'track') {
    // "#track-REF" opens the page and searches right away
    if (a && (!TR || TR.ref !== a.toUpperCase())) {
      track(a);
      return;
    }
    o = trackPage();
  } else if (k === 'admin') {
    if (CONFIG.SB && isAdmin() && !LOADED) {
      loadRows();
      o = adminShell('<p class="lead" role="status">Loading requests…</p>');
    } else {
      o = admin(a);
    }
  } else {
    o = (P[k] || P.nf)();
  }

  // Remove an existing Turnstile instance before replacing its DOM node.
  // Otherwise Cloudflare logs "Cannot find Widget" on later re-renders.
  if (window.turnstile && document.getElementById('aurelle-turnstile')) {
    try { window.turnstile.remove('#aurelle-turnstile'); } catch (_) {}
  }
  $('#app').innerHTML = o;
  if (k === 'order' && step === 4 && W && !busy && CONFIG.TURNSTILE_SITE_KEY) {
    const target = document.getElementById('aurelle-turnstile');
    if (target && window.turnstile) {
      const note = (t) => { const n = document.getElementById('ts-msg'); if (n) n.textContent = t; };
      window.turnstile.render(target, {
        sitekey: CONFIG.TURNSTILE_SITE_KEY,
        callback: (token) => { if (W) W.turnstile_token = token; note(''); },
        'expired-callback': () => {
          if (W) W.turnstile_token = '';
          note(L('The security check expired — please verify again.', 'انتهت صلاحية التحقق — يرجى التحقق مجددًا.'));
        },
        'error-callback': () => {
          if (W) W.turnstile_token = '';
          note(L('Security check failed. Please refresh the page, try another browser or turn off VPN — or contact AURELLE on WhatsApp.',
                 'فشل التحقق الأمني. حدّث الصفحة أو جرّب متصفحًا آخر أو أوقف الـ VPN — أو تواصل مع أوريل عبر واتساب.'));
          return true;
        },
      });
    }
  }

  if (focus) {
    const e = $('#' + focus);
    if (e) {
      e.focus();
      e.setSelectionRange?.(99, 99);
    }
  }
}

addEventListener('hashchange', () => {
  E = {};
  go();
  scrollTo(0, 0);
});

go();
loadPortfolio();
loadPackages();
loadContact();
loadOccasions();
