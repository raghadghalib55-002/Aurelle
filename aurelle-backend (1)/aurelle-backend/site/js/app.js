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
const IMG = {
  logo: 'images/logo.jpg',
  inv: {
    pink: 'images/invitation-pink.jpg',
    navy: 'images/invitation-navy.jpg',
    ivory: 'images/invitation-ivory.jpg',
  },
  dress: {
    pink: 'images/dress-pink.jpg',
    navy: 'images/dress-navy.jpg',
    ivory: 'images/dress-ivory.jpg',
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

const OCC = [
  ['Engagement', 'خطوبة'],
  ['Katb Kitab', 'كتب كتاب'],
  ['Wedding', 'زفاف'],
  ['Save the Date', 'احجز التاريخ'],
  ['Other', 'أخرى'],
];

const PK = [
  ['Signature', 'Static digital invitation', 'دعوة رقمية ثابتة'],
  ['Animated', 'Invitation with subtle motion', 'دعوة بحركة هادئة'],
  ['Suite', 'Invitation plus companion pieces', 'دعوة مع قطع مكمّلة'],
];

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

const WORKS = [
  {
    id: 'pink',
    occ: 2,
    t: ['Sequin Bloom', 'وردة التطريز'],
    s: [
      'A beaded rose bodice in blush, coral and teal became the border of a wedding invitation — the same sequin texture, the same palette, set around calligraphy in deep plum.',
      'صدرية مطرّزة بوردة من الترتر بدرجات الوردي والمرجاني والتركواز تحوّلت إلى إطار لدعوة زفاف بنفس الملمس واللوحة اللونية.',
    ],
  },
  {
    id: 'navy',
    occ: 1,
    t: ['Midnight Sequins', 'ترتر منتصف الليل'],
    s: [
      'A navy corset gown with feathered sequin embroidery inspired a Katb Kitab invitation in silver monogram on midnight satin.',
      'فستان كحلي بتطريز ريش من الترتر ألهم دعوة كتب كتاب بمونوغرام فضي على ساتان كحلي.',
    ],
  },
  {
    id: 'ivory',
    occ: 0,
    t: ['Ivory Lace Border', 'حدود الدانتيل العاجي'],
    s: [
      'An ivory satin abaya trimmed with beaded floral lace was translated into a tonal engagement invitation with a gold calligraphic monogram.',
      'عباءة ساتان عاجية بدانتيل مطرّز تُرجمت إلى دعوة خطوبة بألوان متناسقة ومونوغرام ذهبي.',
    ],
  },
];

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

let filt = -1; // portfolio filter (-1 = all)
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
    occ: 2,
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
    occ: 1,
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
      return JSON.parse(localStorage.getItem('aur_req')) || seed;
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
      if (!x.ok) throw new Error('http');
      const j = await x.json();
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
    const n = r.payments.length;
    const draft = { ...r, payments: [...r.payments] };
    fn(draft);
    if (CONFIG.SB) await sbSave(draft, n);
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

/** fetch() against Supabase with the API key and the admin token. */
const sbf = async (p, o = {}) => {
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
    const d = await sbf('/rest/v1/requests?select=*,payments(*)&order=created_at.desc');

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
      occ: Math.max(0, OCC.findIndex((o) => o[0] === x.occasion)),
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
      price: x.price || '',
      deadline: x.deadline || '',
      notes: x.notes || '',
      payments: (x.payments || []).map((p) => ({ amt: p.amount, method: p.method, date: p.paid_on })),
    }));
    LOADERR = '';
  } catch (e) {
    if (e.message !== 'auth') LOADERR = 'Could not load requests (' + e.message + '). Please refresh and try again.';
  }
  LOADED = true;
  go();
}

/** Save a request; n = number of payments that already existed (only new ones are inserted). */
async function sbSave(r, n) {
  try {
    await sbf('/rest/v1/requests?ref=eq.' + encodeURIComponent(r.ref), {
      method: 'PATCH',
      body: JSON.stringify({ status: r.status, price: r.price, deadline: r.deadline || null, notes: r.notes }),
      headers: { Prefer: 'return=minimal' },
    });
    for (const p of r.payments.slice(n)) {
      await sbf('/rest/v1/payments', {
        method: 'POST',
        body: JSON.stringify({ ref: r.ref, amount: Number(p.amt), method: p.method, paid_on: p.date }),
        headers: { Prefer: 'return=minimal' },
      });
    }
  } catch (e) {
    throw e;
  }
}

/* ---------- Shared UI pieces ---------- */
function tg() {
  lang = lang === 'ar' ? 'en' : 'ar';
  try {
    localStorage.setItem('al', lang);
  } catch (e) {}
  go();
}

const CTA = () => `<a class="btn" href="#order">${L('Begin your invitation', 'ابدأ دعوتك')}</a>`;

const card = (w) => `
  <a class="card" href="#work-${w.id}" style="text-decoration:none">
    <img src="${IMG.inv[w.id]}" alt="${esc(L(w.t[0], w.t[1]))}" loading="lazy">
    <div class="t">
      <h3>${L(w.t[0], w.t[1])}</h3>
      <small>${L(OCC[w.occ][0], OCC[w.occ][1])}</small>
    </div>
  </a>`;

function steps() {
  return `
  <div class="steps">
    ${STEPS.map(
      (s, i) => `
      <div>
        <div class="n">0${i + 1}</div>
        <h3>${L(s[0], s[1])}</h3>
        <p>${L(s[2], s[3])}</p>
      </div>`
    ).join('')}
  </div>`;
}

/* ---------- Pages ---------- */
const P = {
  home: () => `
    <div class="w">
      <section class="hero">
        <div>
          <div class="eyebrow">${L('Bespoke digital invitations', 'دعوات رقمية مصمَّمة خصيصًا')}</div>
          <h1>${L('Your Dress.<br>Your Story.<br>Your Invitation.', 'فستانك.<br>حكايتك.<br>دعوتك.')}</h1>
          <p>${L(
            'We translate the embroidery, fabric, colour and couture detail of your dress into an invitation made for you alone.',
            'نحوّل تطريز فستانك وقماشه وألوانه وتفاصيله الراقية إلى دعوة مصمَّمة لك وحدك.'
          )}</p>
          ${CTA()} <a class="btn o" href="#portfolio">${L('View portfolio', 'المعرض')}</a>
        </div>
        <div class="logobox" role="img" aria-label="AURELLE logo" style="background-image:url(${IMG.logo})"></div>
      </section>
    </div>

    <section class="sec band">
      <div class="w">
        <h2>${L('Portfolio highlights', 'من أعمالنا')}</h2>
        <div class="grid">${WORKS.map(card).join('')}</div>
      </div>
    </section>

    <section class="sec">
      <div class="w" style="max-width:720px;text-align:center">
        <div class="eyebrow">${L('The concept', 'الفكرة')}</div>
        <h2>${L('From couture to correspondence', 'من الأزياء الراقية إلى الدعوة')}</h2>
        <p>${L(
          'Every AURELLE invitation begins with a photograph of the dress. We study its textures and palette, then compose the invitation as a companion piece to it — never a template.',
          'تبدأ كل دعوة من صورة الفستان. ندرس ملمسه وألوانه ثم نصمّم الدعوة كقطعة تكمّله — لا قوالب جاهزة.'
        )}</p>
      </div>
    </section>

    <section class="sec band">
      <div class="w">
        ${steps()}
        <p style="margin-top:34px">${CTA()}</p>
      </div>
    </section>`,

  portfolio: () => {
    const filters = [['All', 'الكل'], ...OCC.slice(0, 3)];
    const list = WORKS.filter((w) => filt < 0 || w.occ === filt);
    return `
    <div class="w sec">
      <h2>${L('Portfolio', 'المعرض')}</h2>
      <div class="chips" role="group">
        ${filters
          .map(
            (o, i) =>
              `<button class="chip ${filt === i - 1 ? 'on' : ''}" aria-pressed="${filt === i - 1}" onclick="filt=${i - 1};go()">${L(o[0], o[1])}</button>`
          )
          .join('')}
      </div>
      ${
        list.length
          ? `<div class="grid">${list.map(card).join('')}</div>`
          : `<p>${L('No invitations in this category yet.', 'لا توجد دعوات في هذه الفئة بعد.')}</p>`
      }
    </div>`;
  },

  work: (id) => {
    const w = WORKS.find((x) => x.id === id);
    if (!w) return P.nf();
    return `
    <div class="w sec">
      <a href="#portfolio">← ${L('Portfolio', 'المعرض')}</a>
      <div class="hero">
        <div class="pair">
          <img src="${IMG.dress[id]}" alt="${L('Inspiration dress', 'فستان الإلهام')}">
          <img src="${IMG.inv[id]}" alt="${L('Invitation', 'الدعوة')}">
        </div>
        <div>
          <div class="eyebrow">${L(OCC[w.occ][0], OCC[w.occ][1])}</div>
          <h1 style="font-size:48px">${L(w.t[0], w.t[1])}</h1>
          <p>${L(w.s[0], w.s[1])}</p>
          <small>${L('Names and details on sample designs are placeholders.', 'الأسماء والتفاصيل في النماذج للعرض فقط.')}</small>
          <p>${CTA()}</p>
        </div>
      </div>
    </div>`;
  },

  how: () => `
    <div class="w sec">
      <h2>${L('How it works', 'كيف نعمل')}</h2>
      ${steps()}
      <p style="margin-top:30px;opacity:.75">${L(
        'Pricing, revision allowance and delivery timelines are confirmed per request after review.',
        'يتم تأكيد السعر وعدد التعديلات ومدة التسليم لكل طلب بعد المراجعة.'
      )}</p>
      ${CTA()}
    </div>`,

  about: () => `
    <div class="w sec" style="max-width:720px">
      <h2>${L('About AURELLE', 'عن أورِيل')}</h2>
      <p>${L(
        'AURELLE is a small atelier for custom digital invitations. We believe the invitation should belong to the same world as the dress — its thread, its sheen, its colour.',
        'أورِيل استوديو صغير للدعوات الرقمية المخصصة. نؤمن بأن الدعوة يجب أن تنتمي لعالم الفستان نفسه: خيوطه ولمعته وألوانه.'
      )}</p>
      <p class="serif" style="font-size:26px;color:var(--gold)">${L('The Art of Elegant Invitations', 'فن الدعوات الأنيقة')}</p>
    </div>`,

  info: () => `
    <div class="w sec" style="max-width:760px">
      <h2>${L('FAQ', 'الأسئلة الشائعة')}</h2>
      ${FAQ.map(
        (f) => `
        <details>
          <summary>${L(f[0][0], f[0][1])}</summary>
          <p>${L(f[1][0], f[1][1])}</p>
        </details>`
      ).join('')}

      <h2 style="margin-top:48px">${L('Policies', 'السياسات')}</h2>
      <p>${L(
        'Privacy policy, terms, and refund policy: final text pending approval by the business.',
        'سياسة الخصوصية والشروط والاسترداد: النص النهائي بانتظار اعتماد الإدارة.'
      )}</p>

      <h2 style="margin-top:36px">${L('Contact', 'تواصل')}</h2>
      <p>${L('Contact details to be added before launch.', 'سيتم إضافة بيانات التواصل قبل الإطلاق.')}</p>
    </div>`,

  nf: () => `
    <div class="w sec">
      <h2>404</h2>
      <a href="#home">${L('Home', 'الرئيسية')}</a>
    </div>`,

  success: (ref) => {
    const note = LIVE
      ? LIVE.notified
        ? L('Your request has been sent to AURELLE.', 'تم إرسال طلبك إلى أورِيل.')
        : L('Your request was saved; our notification may be delayed.', 'تم حفظ طلبك وقد يتأخر إشعارنا به.')
      : L(
          'Demo: saved in this browser only — no email or WhatsApp notification was sent.',
          'عرض تجريبي: محفوظ في هذا المتصفح فقط — لم يُرسل أي بريد أو رسالة واتساب.'
        );
    return `
    <div class="w sec" style="max-width:560px;text-align:center">
      <div class="eyebrow">${L('Request received', 'تم استلام الطلب')}</div>
      <h2>${L('Thank you', 'شكرًا لك')}</h2>
      <div class="big" id="rf">${esc(ref)}</div>
      <p>${L(
        'Keep this reference. We will review your request and contact you by email or WhatsApp with scope, price and deadline. No payment has been taken.',
        'احتفظ بهذا الرقم. سنراجع طلبك ونتواصل معك عبر البريد أو واتساب لتأكيد النطاق والسعر والموعد. لم يتم أخذ أي دفعة.'
      )}</p>
      <small>${note}</small>
      <p>
        <a class="btn" href="#track-${esc(ref)}">${L('Track this order', 'تتبّع هذا الطلب')}</a>
        <a class="btn o" href="#home">${L('Home', 'الرئيسية')}</a>
      </p>
    </div>`;
  },
};

/* ---------- Order tracking ---------- */
function trackPage() {
  const t = TR || { ref: '' };
  let res = '';
  if (t.busy) {
    res = `<p>${L('Searching…', 'جارٍ البحث…')}</p>`;
  } else if (t.err) {
    res = `<div class="err" role="alert">${t.err}</div>`;
  } else if (t.row) {
    const r = t.row;
    const si = ST.indexOf(r.status);
    const oi = OCC.findIndex((o) => o[0] === r.occasion);
    const rows = [
      [L('Occasion', 'المناسبة'), oi < 0 ? r.occasion : L(OCC[oi][0], OCC[oi][1])],
      [L('Package', 'الباقة'), r.package],
      [L('Submitted on', 'تاريخ الطلب'), r.created_on],
      [L('Event date', 'تاريخ المناسبة'), r.event_date],
      [L('Delivery deadline', 'موعد التسليم'), r.deadline],
      [L('Agreed price', 'السعر المتفق عليه'), r.price],
    ].filter((x) => x[1]);
    res = `
      <div class="pad card" style="margin-top:22px">
        <div class="eyebrow">${esc(r.ref)}</div>
        <h3>${L('Status', 'الحالة')}: <span class="st">${si < 0 ? esc(r.status) : L(ST[si], STA[si])}</span></h3>
        ${si < 0 ? '' : `<p>${L(STH[si][0], STH[si][1])}</p>`}
        <dl>${rows.map((x) => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>
      </div>`;
  }
  return `
    <div class="w sec" style="max-width:560px">
      <h2>${L('Track your order', 'تتبّع طلبك')}</h2>
      <p>${L('Enter the reference number you received when you submitted your request.', 'أدخل رقم المرجع الذي حصلت عليه عند إرسال طلبك.')}</p>
      <label for="tref">${L('Reference number', 'رقم المرجع')}</label>
      <input id="tref" dir="ltr" placeholder="AUR-2611-XXXXXX" value="${esc(t.ref)}" onkeydown="if(event.key==='Enter')track(this.value)">
      <p><button ${t.busy ? 'disabled' : ''} onclick="track($('#tref').value)">${L('Search', 'بحث')}</button></p>
      ${res}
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
          ref: r.ref, status: r.status, occasion: OCC[r.occ][0], package: r.pkg, created_on: r.created,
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

const errMsg = (k) => (E[k] ? `<div class="err" role="alert">${esc(E[k])}</div>` : '');

/** Text input bound to W[k]. */
const fv = (k, lb, type = 'text') => `
  <div>
    <label for="${k}">${lb}</label>
    <input id="${k}" type="${type}" value="${esc(W[k])}" oninput="W.${k}=this.value" ${type === 'email' ? 'autocomplete="email"' : ''}>
    ${errMsg(k)}
  </div>`;

function wizardStep1() {
  return `
    <h2>${L('The occasion', 'المناسبة')}</h2>
    ${OCC.map(
      (o, i) =>
        `<label class="opt"><input type="radio" name="occ" ${W.occ === i ? 'checked' : ''} onchange="W.occ=${i}"> ${L(o[0], o[1])}</label>`
    ).join('')}
    ${errMsg('occ')}

    <h3 style="margin-top:28px">${L('Preferred package', 'الباقة المفضلة')}</h3>
    <small>${L('Pricing is confirmed by AURELLE after review.', 'يؤكد السعر بعد المراجعة.')}</small>
    ${PK.map(
      (p) =>
        `<label class="opt"><input type="radio" name="pkg" ${W.pkg === p[0] ? 'checked' : ''} onchange="W.pkg='${p[0]}'"> <span><b>${p[0]}</b> — ${L(p[1], p[2])}</span></label>`
    ).join('')}
    ${errMsg('pkg')}`;
}

function wizardStep2() {
  return `
    <h2>${L('Dress inspiration', 'إلهام الفستان')}</h2>
    <p>${L(
      'Upload 1–5 photos of the dress, fabric or embroidery (JPG, PNG, WebP).',
      'ارفع من 1 إلى 5 صور للفستان أو القماش أو التطريز.'
    )}</p>
    <label class="btn o" style="cursor:pointer">${L('Choose photos', 'اختر صورًا')}<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onchange="addFiles(this.files)"></label>
    ${errMsg('photos')}
    <div class="thumbs">
      ${W.photos
        .map(
          (p, i) =>
            `<div><img src="${p}" alt="${L('Photo', 'صورة')} ${i + 1}"><button class="s" aria-label="${L('Remove', 'حذف')}" onclick="W.photos.splice(${i},1);go()">×</button></div>`
        )
        .join('')}
    </div>
    <label for="prefs">${L(
      'Design preferences (colours, mood, elements to keep)',
      'تفضيلات التصميم (الألوان، الأجواء، عناصر للحفاظ عليها)'
    )}</label>
    <textarea id="prefs" rows="5" oninput="W.prefs=this.value">${esc(W.prefs)}</textarea>`;
}

function wizardStep3() {
  return `
    <h2>${L('Invitation details', 'تفاصيل الدعوة')}</h2>
    <div class="two">
      ${fv('names', L('Names on the invitation', 'الأسماء على الدعوة'))}
      ${fv('venue', L('Venue', 'المكان'))}
      ${fv('date', L('Event date', 'تاريخ المناسبة'), 'date')}
      ${fv('time', L('Time', 'الوقت'), 'time')}
    </div>

    <label for="lang">${L('Invitation language', 'لغة الدعوة')}</label>
    <select id="lang" onchange="W.lang=this.value">
      ${['Arabic', 'English', 'Bilingual'].map((x) => `<option ${W.lang === x ? 'selected' : ''}>${x}</option>`).join('')}
    </select>

    <label for="wording">${L('Custom wording (optional)', 'صياغة خاصة (اختياري)')}</label>
    <textarea id="wording" rows="3" oninput="W.wording=this.value">${esc(W.wording)}</textarea>

    <div class="two">
      ${fv('delivery', L('Requested delivery date', 'تاريخ التسليم المطلوب'), 'date')}
      ${fv('name', L('Your name', 'اسمك'))}
      ${fv('email', L('Email', 'البريد الإلكتروني'), 'email')}
      ${fv('wa', L('WhatsApp', 'واتساب'), 'tel')}
    </div>`;
}

function wizardStep4() {
  const rows = [
    [L('Occasion', 'المناسبة'), W.occ !== '' ? L(OCC[W.occ][0], OCC[W.occ][1]) : ''],
    [L('Package', 'الباقة'), W.pkg],
    [L('Names', 'الأسماء'), W.names],
    [L('Date / time', 'التاريخ'), W.date + ' ' + W.time],
    [L('Venue', 'المكان'), W.venue],
    [L('Language', 'اللغة'), W.lang],
    [L('Delivery by', 'التسليم'), W.delivery],
    [L('Contact', 'التواصل'), `${W.name} · ${W.email} · ${W.wa}`],
  ];
  return `
    <h2>${L('Review your request', 'راجع طلبك')}</h2>
    <dl>${rows.map((r) => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
    <div class="thumbs">
      ${W.photos.map((p) => `<img src="${p}" alt="" style="width:70px;height:90px;object-fit:cover">`).join('')}
    </div>
    <label class="opt" style="margin-top:22px"><input type="checkbox" ${W.agree ? 'checked' : ''} onchange="W.agree=this.checked"> <span>${L(
      'I agree to the privacy policy and terms (final text pending).',
      'أوافق على سياسة الخصوصية والشروط (النص النهائي قيد الاعتماد).'
    )}</span></label>
    ${errMsg('agree')}
    ${CONFIG.TURNSTILE_SITE_KEY ? '<div id="aurelle-turnstile" style="margin:16px 0"></div>' : `<p class="err">${L('Ordering is temporarily unavailable. Please contact AURELLE.', 'الطلبات غير متاحة مؤقتًا. يرجى التواصل مع أوريل.')}</p>`}
    ${errMsg('turnstile_token')}
    ${errMsg('sub')}`;
}

function wizard() {
  const body = [wizardStep1, wizardStep2, wizardStep3, wizardStep4][step - 1]();
  const nextLabel = busy
    ? L('Saving…', 'جارٍ الحفظ…')
    : step === 4
      ? L('Submit request', 'إرسال الطلب')
      : L('Continue', 'متابعة');
  return `
    <div class="w sec" style="max-width:720px">
      <div class="prog" aria-label="${L('Step', 'الخطوة')} ${step}/4">
        ${[1, 2, 3, 4].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}
      </div>
      ${body}
      <div style="display:flex;justify-content:space-between;margin-top:34px">
        ${step > 1 ? `<button class="o" onclick="step--;E={};go()">${L('Back', 'رجوع')}</button>` : '<span></span>'}
        <button ${busy ? 'disabled' : ''} onclick="next()">${nextLabel}</button>
      </div>
    </div>`;
}

/** Validate, then downscale each photo to max 480px wide JPEG. */
function addFiles(fs) {
  E.photos = '';
  for (const f of fs) {
    if (W.photos.length >= 5) {
      E.photos = L('Maximum 5 photos.', 'الحد الأقصى 5 صور.');
      break;
    }
    if (!/^image\/(jpe?g|png|webp)$/.test(f.type) || f.size > 8e6) {
      E.photos = L(
        `"${f.name}" is not a supported image under 8 MB. Please choose another.`,
        `الملف "${f.name}" غير مدعوم أو أكبر من 8 ميغابايت. اختر ملفًا آخر.`
      );
      continue;
    }
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const s = Math.min(1, 480 / i.width);
        const c = document.createElement('canvas');
        c.width = i.width * s;
        c.height = i.height * s;
        c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
        if (W.photos.length < 5) W.photos.push(c.toDataURL('image/jpeg', 0.75));
        go();
      };
      i.onerror = () => {
        E.photos = L('Could not read the image — please try again.', 'تعذّر قراءة الصورة — حاول مجددًا.');
        go();
      };
      i.src = r.result;
    };
    r.readAsDataURL(f);
  }
  go();
}

function validate() {
  const e = {};
  const R = L('Required', 'مطلوب');
  if (step === 1) {
    if (W.occ === '') e.occ = R;
    if (!W.pkg) e.pkg = R;
  }
  if (step === 2 && !W.photos.length) {
    e.photos = L('Please add at least one photo.', 'أضف صورة واحدة على الأقل.');
  }
  if (step === 3) {
    ['names', 'venue', 'date', 'time', 'delivery', 'name', 'wa'].forEach((k) => {
      if (!String(W[k]).trim()) e[k] = R;
    });
    if (!/^\S+@\S+\.\S+$/.test(W.email)) e.email = L('Enter a valid email.', 'أدخل بريدًا صحيحًا.');
    if (W.wa && !/^[+\d][\d\s-]{6,}$/.test(W.wa)) e.wa = L('Enter a valid number.', 'أدخل رقمًا صحيحًا.');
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
  const submission = { ...W };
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
    E = {
      sub: L(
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
    <div class="w sec" style="max-width:400px">
      <h2>${L('Admin', 'الإدارة')}</h2>
      <div class="pad card" style="margin-top:12px">
        ${
          CONFIG.SB
            ? '<label for="em">Email</label><input id="em" type="email" autocomplete="username">'
            : '<small>Demo only: password is <b>aurelle-demo</b>. Not secure.</small>'
        }
        <label for="pw">Password</label>
        <input id="pw" type="password" onkeydown="if(event.key==='Enter')alog()">
        <div class="err" id="pe" role="alert"></div>
        <p><button onclick="alog()">Sign in</button></p>
        ${CONFIG.SB ? '<p style="margin-top:14px"><button type="button" class="o" onclick="sendPasswordRecovery()">Forgot password? / نسيت كلمة المرور؟</button></p><p id="recovery-msg" role="status" style="font-size:13px"></p>' : ''}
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
      const data = await res.json().catch(() => ({}));
      target.textContent = data.msg || data.message || 'Could not send recovery email. Please try later.';
      return;
    }
    target.textContent = 'If this account exists, recovery instructions will arrive by email. / إذا الحساب موجود، رح تصلك رسالة.';
  } catch (_) {
    target.textContent = 'Connection issue. Please try again.';
  }
}

function adminDetail(r) {
  const paid = r.payments.reduce((s, p) => s + Number(p.amt || 0), 0);
  return `
    <div class="w sec">
      <a href="#admin">← Requests</a>
      <h2 style="margin-top:10px">${esc(r.ref)} <span class="st">${r.status}</span></h2>
      <div class="two" style="gap:26px">

        <div class="pad card">
          <h3>Customer</h3>
          <dl>
            <dt>Name</dt><dd>${esc(r.name)}</dd>
            <dt>Email</dt><dd>${esc(r.email)}</dd>
            <dt>WhatsApp</dt><dd>${esc(r.wa)}</dd>
            <dt>Occasion</dt><dd>${OCC[r.occ][0]} · ${esc(r.pkg)}</dd>
            <dt>Names</dt><dd>${esc(r.names)}</dd>
            <dt>Event</dt><dd>${esc(r.date)} ${esc(r.time)} · ${esc(r.venue)}</dd>
            <dt>Language</dt><dd>${esc(r.lang)}</dd>
            <dt>Wanted by</dt><dd>${esc(r.delivery)}</dd>
            <dt>Preferences</dt><dd>${esc(r.prefs) || '—'}</dd>
            <dt>Wording</dt><dd>${esc(r.wording) || '—'}</dd>
          </dl>
          <div class="thumbs">${r.photos.map((p) => `<img src="${p}" alt="Dress photo">`).join('')}</div>
        </div>

        <div class="pad card">
          <h3>Management</h3>
          <label for="ps">Status</label>
          <select id="ps" onchange="upd('${r.ref}',x=>x.status=this.value)">
            ${ST.map((s) => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <p>
            <button class="s" onclick="upd('${r.ref}',x=>x.status='Awaiting Payment')">Accept</button>
            <button class="s o" onclick="upd('${r.ref}',x=>x.status='Declined')">Decline</button>
          </p>
          <div class="two">
            <div>
              <label for="pp">Agreed price (set by business)</label>
              <input id="pp" value="${esc(r.price)}" onchange="upd('${r.ref}',x=>x.price=this.value,1)">
            </div>
            <div>
              <label for="pd">Deadline</label>
              <input id="pd" type="date" value="${esc(r.deadline)}" onchange="upd('${r.ref}',x=>x.deadline=this.value,1)">
            </div>
          </div>
          <label for="pn">Internal notes</label>
          <textarea id="pn" rows="3" onchange="upd('${r.ref}',x=>x.notes=this.value,1)">${esc(r.notes)}</textarea>

          <h3 style="margin-top:22px">Payments (confirmed)</h3>
          ${r.payments.map((p) => `<div>${esc(p.date)} · ${esc(p.amt)} · ${esc(p.method)}</div>`).join('') || '<small>None recorded.</small>'}
          <div class="two">
            <input id="pa" type="number" min="0" placeholder="Amount">
            <input id="pm" placeholder="Method (e.g. bank transfer)">
          </div>
          <p>
            <button class="s" onclick="pay('${r.ref}')">Record confirmed payment</button>
            <small>Total: ${paid}</small>
          </p>
          <small>Previews, final files and portfolio uploads: wire to storage before launch.</small>
        </div>

      </div>
    </div>`;
}

function adminList(all) {
  const l = all.filter(
    (r) =>
      (!sf || r.status === sf) &&
      (!q || (r.ref + r.name + r.names + r.email).toLowerCase().includes(q.toLowerCase()))
  );
  const rows =
    l
      .map(
        (r) => `
        <tr class="r" tabindex="0" onclick="location.hash='admin-${r.ref}'" onkeydown="if(event.key==='Enter')location.hash='admin-${r.ref}'">
          <td>${esc(r.ref)}</td>
          <td>${esc(r.name)}</td>
          <td>${OCC[r.occ][0]}</td>
          <td>${esc(r.date)}</td>
          <td><span class="st">${r.status}</span></td>
        </tr>`
      )
      .join('') || '<tr><td colspan="5">No matching requests.</td></tr>';

  return `
    <div class="w sec">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <h2>Requests</h2>
        <button class="o s" onclick="alogout()">Sign out</button>
      </div>
      ${LOADERR ? `<div class="err" role="alert">${LOADERR}</div>` : ''}
      <div class="two">
        <input id="sq" placeholder="Search ref, name, email" value="${esc(q)}" oninput="q=this.value;go('sq')" aria-label="Search">
        <select aria-label="Status" onchange="sf=this.value;go()">
          <option value="">All statuses</option>
          ${ST.map((s) => `<option ${s === sf ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="tbl" style="margin-top:18px">
        <table>
          <tr><th>Ref</th><th>Customer</th><th>Occasion</th><th>Event</th><th>Status</th></tr>
          ${rows}
        </table>
      </div>
    </div>`;
}

function admin(id) {
  if (!isAdmin()) return adminLogin();
  const all = Svc.all();
  if (id) {
    const r = all.find((x) => x.ref === id);
    return r ? adminDetail(r) : P.nf();
  }
  return adminList(all);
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
      sessionStorage.setItem('aur_tok', j.access_token);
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
  try {
    sessionStorage.removeItem('aur_tok');
    sessionStorage.removeItem('aur_admin');
  } catch (e) {}
  LOADED = false;
  ROWS = [];
  go();
}

let adminSaving = false;
async function upd(ref, fn, quiet) {
  if (adminSaving) return;
  adminSaving = true;
  try {
    await Svc.update(ref, fn);
    if (!quiet) go();
  } catch (e) {
    alert('Save failed. Reloading from Supabase: ' + e.message);
    LOADED = false;
    await loadRows();
  } finally { adminSaving = false; }
}

async function pay(ref) {
  if (adminSaving) return;
  const amount = $('#pa').value;
  const method = $('#pm').value || '—';
  if (!(Number(amount) > 0)) return;
  await upd(ref, (x) => {
    x.payments.push({ amt: amount, method, date: new Date().toISOString().slice(0, 10) });
    if (x.status === 'Awaiting Payment') x.status = 'In Design';
  });
  go();
}

/* ---------- Router ---------- */
function renderChrome() {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';

  $('#lg').textContent = lang === 'ar' ? 'EN' : 'عربي';

  const demo = $('#demo');
  demo.style.display = CONFIG.SB ? 'none' : '';
  demo.textContent = L(
    'Preview with sample data — requests are stored in this browser only; no backend is connected.',
    'معاينة ببيانات تجريبية — تُحفظ الطلبات في هذا المتصفح فقط ولا يوجد خادم متصل.'
  );

  const nl =
    NAV.map((n) => `<a href="#${n[0]}">${L(n[1][0], n[1][1])}</a>`).join('') +
    `<a href="#order" style="color:var(--gold)">${L('Custom order', 'اطلب تصميمك')}</a>`;
  $('#links').innerHTML = nl;
  $('#mm').innerHTML = nl;

  $('#foot').innerHTML = `
    <div class="logo" style="font-size:20px">AURELLE</div>
    <div>${L('The Art of Elegant Invitations', 'فن الدعوات الأنيقة')}</div>
    <p><a href="#info">${L('Policies & Contact', 'السياسات والتواصل')}</a> · <a href="#admin">Admin${CONFIG.SB ? '' : ' (demo)'}</a></p>`;
}

/** Render the page for the current #hash. `focus` = id of an input to keep focused. */
function go(focus) {
  // hash format: "#page" or "#page-arg"
  const h = location.hash.slice(1) || 'home';
  const i = h.indexOf('-');
  const k = i < 0 ? h : h.slice(0, i);
  const a = i < 0 ? '' : h.slice(i + 1);

  renderChrome();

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
      o = '<div class="w sec">Loading…</div>';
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
      W.turnstile_token = '';
      window.turnstile.render(target, {
        sitekey: CONFIG.TURNSTILE_SITE_KEY,
        callback: token => { if (W) W.turnstile_token = token; },
        'expired-callback': () => { if (W) W.turnstile_token = ''; },
        'error-callback': () => { if (W) W.turnstile_token = ''; }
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
