/* SpellEats — business settings (ads on/off, daily limit, prices).
   Defaults ship inside the app. The owner changes them on admin.html, which commits config.json
   to the public web repo; the app fetches that file on start, caches it, and applies it next to the defaults. */
window.SS_CONFIG = (function () {
  const REMOTE = 'https://ayusha1992.github.io/spell-sprouts-web/config.json';
  const CACHE = 'spellSprouts.config';
  const defaults = () => ({
    adsEnabled: true,          // free plan: the treasure chest plays a short ad before giving diamonds
    dailyLimitEnabled: true,   // free plan: daily free points, each word costs points
    freeWorlds: 2,             // worlds open on the free plan (the rest need Full Garden)
    purchaseMode: 'test',      // 'store' = Google Play Billing, 'test' = unlock without payment (demos), 'off' = hide the shop
    economy: { dailyPoints: 1000, wordCost: 50, chestDiamonds: 3, maxChestsPerDay: 10, adSkipAfter: 5, adLength: 15 },
    prices: {
      fullGarden: { USD: 3.99, INR: 199 },
      classroom: { USD: 29, INR: 1999 },
      wordPack: { USD: 1.99, INR: 99 },
    },
    classroomFreeSchools: 50,
    // Google AdSense (website only; the Android app must use AdMob). Empty client = AdSense off, built-in ads are used.
    // Uses the H5 Games Ad Placement API (rewarded adBreak) and tags every request as child-directed.
    adsense: { client: '', test: true, frequencyHint: '30s' },
    // Google Analytics 4 Measurement ID (G-XXXX). Empty = no tracking at all. Anonymous events only (see js/track.js).
    analytics: { ga4: '' },
    // Grown-ups' feedback goes to the owner's Google Form; empty hides the button.
    feedback: { formUrl: '' },
    // Ratings: the Android app asks Google Play for its in-app review sheet after a grown-up passes the gate,
    // once the child has finished this many worlds. playLive shows a "Rate us on Google Play" link on the website too.
    review: { enabled: true, askAfterWorlds: 1, playLive: false },
    updated: '',
  });
  // Only Google Forms links: the button must never send grown-ups to an arbitrary site.
  const FORM_URL = /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)[\w\-\/?=&.%]{1,300}$/;
  const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.spelleats.app';
  const LIMITS = { dailyPoints: [0, 100000], wordCost: [1, 10000], chestDiamonds: [1, 100], maxChestsPerDay: [0, 100], adSkipAfter: [0, 30], adLength: [3, 60] };

  // Accept only known keys with sane values, so a bad file can never break the game.
  function clean(raw) {
    const d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    for (const k of ['adsEnabled', 'dailyLimitEnabled']) if (typeof raw[k] === 'boolean') d[k] = raw[k];
    if (Number.isInteger(raw.freeWorlds) && raw.freeWorlds >= 0 && raw.freeWorlds <= 10) d.freeWorlds = raw.freeWorlds;
    if (['store', 'test', 'off'].includes(raw.purchaseMode)) d.purchaseMode = raw.purchaseMode;
    if (raw.economy && typeof raw.economy === 'object') for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
      const v = raw.economy[k]; if (Number.isInteger(v) && v >= lo && v <= hi) d.economy[k] = v;
    }
    if (raw.prices && typeof raw.prices === 'object') for (const t of Object.keys(d.prices)) {
      const p = raw.prices[t]; if (!p || typeof p !== 'object') continue;
      for (const c of ['USD', 'INR']) if (typeof p[c] === 'number' && p[c] >= 0 && p[c] < 100000) d.prices[t][c] = Math.round(p[c] * 100) / 100;
    }
    if (Number.isInteger(raw.classroomFreeSchools) && raw.classroomFreeSchools >= 0) d.classroomFreeSchools = raw.classroomFreeSchools;
    if (raw.adsense && typeof raw.adsense === 'object') {
      const a = raw.adsense;
      if (typeof a.client === 'string' && (a.client === '' || /^ca-pub-\d{10,20}$/.test(a.client))) d.adsense.client = a.client;
      if (typeof a.test === 'boolean') d.adsense.test = a.test;
      if (typeof a.frequencyHint === 'string' && /^\d{2,3}s$/.test(a.frequencyHint)) d.adsense.frequencyHint = a.frequencyHint;
    }
    if (raw.analytics && typeof raw.analytics === 'object' && typeof raw.analytics.ga4 === 'string'
      && (raw.analytics.ga4 === '' || /^G-[A-Z0-9]{4,15}$/.test(raw.analytics.ga4))) d.analytics.ga4 = raw.analytics.ga4;
    if (raw.feedback && typeof raw.feedback === 'object' && typeof raw.feedback.formUrl === 'string'
      && (raw.feedback.formUrl === '' || FORM_URL.test(raw.feedback.formUrl))) d.feedback.formUrl = raw.feedback.formUrl;
    if (raw.review && typeof raw.review === 'object') {
      const r = raw.review;
      for (const k of ['enabled', 'playLive']) if (typeof r[k] === 'boolean') d.review[k] = r[k];
      if (Number.isInteger(r.askAfterWorlds) && r.askAfterWorlds >= 1 && r.askAfterWorlds <= 10) d.review.askAfterWorlds = r.askAfterWorlds;
    }
    if (typeof raw.updated === 'string') d.updated = raw.updated.slice(0, 40);
    return d;
  }

  let cfg;
  try { cfg = clean(JSON.parse(localStorage.getItem(CACHE) || 'null')); } catch (e) { cfg = defaults(); }
  const apply = () => { if (window.SS_DATA) Object.assign(window.SS_DATA.economy, cfg.economy); };
  apply();

  // Refresh from the web. Same-origin on the website; the Android app (file://) reads the published copy.
  const url = location.protocol.startsWith('http') ? 'config.json' : REMOTE;
  const ready = (typeof fetch === 'function' ? fetch(url + '?t=' + Date.now(), { cache: 'no-store' }) : Promise.reject())
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(j => {
      cfg = clean(j); apply();
      try { localStorage.setItem(CACHE, JSON.stringify(cfg)); } catch (e) { /* private mode */ }
      window.dispatchEvent(new Event('ss-config'));
    })
    .catch(() => { /* offline: keep the cached or built-in settings */ });

  // Regional pricing: rupees for India, US dollars everywhere else.
  function currency() {
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old WebView */ }
    const langs = navigator.languages || [navigator.language || ''];
    return /^Asia\/(Kolkata|Calcutta)$/.test(tz) || langs.some(l => /-IN$/i.test(l)) ? 'INR' : 'USD';
  }
  function price(tier, cur = currency()) {
    const v = (cfg.prices[tier] || {})[cur];
    if (typeof v !== 'number') return '';
    try { return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: v % 1 ? 2 : 0 }).format(v); }
    catch (e) { return (cur === 'INR' ? '₹' : '$') + v; }
  }

  return { get c() { return cfg; }, clean, defaults, ready, currency, price, PLAY_URL };
})();
