/* SpellEats — anonymous usage tracking with Google Analytics 4 (owner sets the Measurement ID on admin.html).
   Kids' app rules: no names, no user IDs, no ad personalisation, no Google signals. Off until a G- ID is configured.
   Events: sign_up (a new player joins), login (a returning player opens the app), world_complete,
   unlock_full_garden, chest_open, certificate_download, feedback_open, rate_open, review_prompt. */
window.SS_TRACK = (function () {
  const ID_KEY = 'spellEats.aid';
  const queue = [];
  let loadedId = '', dropped = false;

  const isAndroid = () => !!window.AndroidTTS;
  const platform = () => isAndroid() ? 'android' : 'web';
  const gaId = () => { const c = window.SS_CONFIG && SS_CONFIG.c; return (c && c.analytics && c.analytics.ga4) || ''; };

  // A random install ID (never the child's name). Needed on Android, where file:// pages cannot keep GA cookies.
  function installId() {
    let id = '';
    try { id = localStorage.getItem(ID_KEY) || ''; } catch (e) { /* private mode */ }
    if (!/^\d+\.\d+$/.test(id)) {
      id = Math.floor(Math.random() * 2147483647) + '.' + Math.floor(Date.now() / 1000);
      try { localStorage.setItem(ID_KEY, id); } catch (e) { /* private mode */ }
    }
    return id;
  }

  function load(id) {
    if (loadedId || !/^https?:|^file:/.test(location.protocol)) return;
    loadedId = id;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    const opts = {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      send_page_view: false,
      app_platform: platform(),
    };
    if (location.protocol === 'file:') Object.assign(opts, {
      client_storage: 'none', client_id: installId(),
      page_location: 'https://app.spelleats/android', page_title: 'SpellEats (Android)',
    });
    gtag('config', id, opts);
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(s);
    while (queue.length) send(...queue.shift());
  }

  function send(name, params) { gtag('event', name, Object.assign({ app_platform: platform() }, params)); }

  // Only short, known-safe values may be sent: event names and small labels like a world id. Never free text.
  function clean(params) {
    const out = {};
    for (const [k, v] of Object.entries(params || {})) {
      if (typeof v === 'number' && isFinite(v)) out[k] = v;
      else if (typeof v === 'string' && /^[a-z0-9_-]{1,40}$/i.test(v)) out[k] = v;
    }
    return out;
  }

  function event(name, params) {
    if (!/^[a-z_]{1,40}$/.test(name)) return;
    const p = clean(params);
    if (loadedId) send(name, p);
    else if (!dropped && queue.length < 50) queue.push([name, p]);
  }

  // Start once the owner's settings are known (cached immediately, refreshed from config.json).
  function init() {
    const id = gaId();
    if (/^G-[A-Z0-9]{4,15}$/.test(id)) load(id);
  }
  init();
  if (window.SS_CONFIG) SS_CONFIG.ready.then(() => { init(); if (!loadedId) { dropped = true; queue.length = 0; } });
  window.addEventListener('ss-config', init);

  return { event, get on() { return !!loadedId; } };
})();
