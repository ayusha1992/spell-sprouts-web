/* SpellEats — rewarded ad slot behind the treasure chest.
 *
 * SS_ADS.show() resolves true once the child has earned the reward (watched past the skip point
 * or to the end). Providers, in order:
 *   1. A native ad network in the Android app, if one is wired in: window.AndroidAds.isReady() and
 *      AndroidAds.show(); the app must then call window.__ssAdDone(true|false).
 *      Use a child-directed, Google Play Families certified SDK (e.g. AdMob with
 *      tagForChildDirectedTreatment and max ad content rating G).
 *   2. Google AdSense on the website (not in the Android WebView: AdSense policy forbids it there),
 *      through the H5 Games Ad Placement API: a rewarded adBreak(). Every request is tagged for child
 *      treatment (data-tag-for-age-treatment="1") and asks for non-personalised ads. Enabled only when
 *      the owner sets a publisher ID in config.json (admin page); otherwise nothing is loaded from Google.
 *      If Google has no ad ready (not approved yet, no fill, ad blocker, offline) the house ad plays instead.
 *   3. Built-in "house ads": short, child-friendly healthy-habit spots, no network, no tracking.
 * Timings come from SS_DATA.economy (adSkipAfter seconds before Skip appears, adLength total).
 */
window.SS_ADS = (function () {
  const E = () => window.SS_DATA.economy;
  const HOUSE = [
    { id: 'rainbow', title: 'Eat a rainbow!', text: 'Red, orange, yellow, green and purple. Try a new colour today!',
      foods: ['tomato', 'orange', 'banana', 'broccoli', 'grape'], bg: ['#FFD1DC', '#FFF0B3'], kid: 'mira' },
    { id: 'water', title: 'Sip, sip, hooray!', text: 'Water helps your body grow big and strong.',
      foods: ['watermelon', 'cucumber', 'lemon', 'melon', 'lettuce'], bg: ['#C9F0FF', '#E6FFF4'], kid: 'zuri' },
    { id: 'wash', title: 'Wash and munch!', text: 'Wash your hands and your fruit before snack time.',
      foods: ['apple', 'pear', 'strawberry', 'carrot', 'peach'], bg: ['#E3F9D9', '#FFF6D6'], kid: 'pip' },
    { id: 'garden', title: 'Grow a little garden!', text: 'Plant a seed with a grown-up and watch it sprout.',
      foods: ['seedling', 'pepper', 'peas', 'corn', 'potato'], bg: ['#EDE3FF', '#E3F9D9'], kid: 'leo' },
  ];
  let next = 0, gShowing = false, gLoaded = false;

  const gCfg = () => {
    const c = window.SS_CONFIG && window.SS_CONFIG.c.adsense;
    return c && /^ca-pub-\d{10,20}$/.test(c.client) && /^https?:$/.test(location.protocol) && !window.AndroidTTS ? c : null;
  };
  // Load the AdSense tag ahead of time so a rewarded ad can be preloaded. Called by the app only when ads are on (free plan).
  function prepare() {
    const c = gCfg(); if (!c || gLoaded) return;
    gLoaded = true;
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = 1;
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(c.client);
    s.setAttribute('data-ad-frequency-hint', c.frequencyHint);
    s.setAttribute('data-tag-for-age-treatment', '1');
    if (c.test) s.setAttribute('data-adbreak-test', 'on');
    document.head.appendChild(s);
    window.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }

  function show() {
    if (window.AndroidAds && typeof AndroidAds.isReady === 'function') {
      try { if (AndroidAds.isReady()) return native(); } catch (e) { /* fall through */ }
    }
    if (gCfg()) { prepare(); return google(); }
    return house();
  }

  // Rewarded AdSense ad. Resolves true when watched to the end, false when the child closed it early.
  function google() {
    return new Promise(resolve => {
      let settled = false, started = false;
      const done = (v) => { if (settled) return; settled = true; gShowing = false; clearTimeout(guard); resolve(v); };
      const fallback = () => { if (!settled && !started) { settled = true; clearTimeout(guard); house().then(resolve); } };
      const guard = setTimeout(fallback, 3000);   // tag blocked or never answered
      try {
        window.adBreak({
          type: 'reward', name: 'treasure_chest',
          beforeAd: () => { started = true; gShowing = true; },
          afterAd: () => { gShowing = false; },
          beforeReward: (showAdFn) => { started = true; clearTimeout(guard); showAdFn(); },   // the child already chose to open the chest
          adViewed: () => done(true),
          adDismissed: () => done(false),
          adBreakDone: () => { if (!started) fallback(); else if (!settled) done(false); },
        });
      } catch (e) { fallback(); }
    });
  }

  function native() {
    return new Promise(resolve => {
      window.__ssAdDone = (ok) => { window.__ssAdDone = null; resolve(ok !== false); };
      try { AndroidAds.show(); } catch (e) { window.__ssAdDone = null; house().then(resolve); }
    });
  }

  function house() {
    const ad = HOUSE[next++ % HOUSE.length];
    const skipAfter = E().adSkipAfter, total = E().adLength;
    return new Promise(resolve => {
      const el = document.createElement('div');
      el.className = 'ad-overlay';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Advertisement');
      el.style.setProperty('--b1', ad.bg[0]); el.style.setProperty('--b2', ad.bg[1]); el.style.setProperty('--len', total + 's');
      el.innerHTML = `
        <span class="ad-tag">Ad</span>
        <button class="ad-skip" disabled aria-live="polite">Skip in <span class="ad-count">${Math.ceil(skipAfter)}</span></button>
        <div class="ad-body" data-ad="${ad.id}">
          <div class="ad-foods">${ad.foods.map((f, i) => `<img src="assets/produce/${f}.svg" alt="" style="--i:${i}">`).join('')}</div>
          <div class="ad-kid kid-wrap">${window.SS_CHARS.svg(ad.kid, 'cheer')}</div>
          <h2>${ad.title}</h2>
          <p>${ad.text}</p>
        </div>
        <div class="ad-bar"><i></i></div>`;
      document.body.appendChild(el);
      const skip = el.querySelector('.ad-skip'), count = el.querySelector('.ad-count');
      const t0 = Date.now();
      let done = false;
      const finish = () => { if (done) return; done = true; clearInterval(iv); clearTimeout(end); el.remove(); resolve(true); };
      const iv = setInterval(() => {
        const left = Math.ceil(skipAfter - (Date.now() - t0) / 1000);
        if (left > 0) { count.textContent = left; return; }
        clearInterval(iv);
        skip.disabled = false; skip.classList.add('ready');
        skip.innerHTML = 'Skip <svg viewBox="0 0 24 24"><path d="M6 5l8 7-8 7zM16 5h3v14h-3z" fill="currentColor"/></svg>';
        skip.setAttribute('aria-label', 'Skip ad');
        skip.focus({ preventScroll: true });
      }, 100);
      const end = setTimeout(finish, total * 1000);
      skip.onclick = () => { if (!skip.disabled) finish(); };
    });
  }

  const active = () => gShowing || !!document.querySelector('.ad-overlay');
  const provider = () => (window.AndroidAds && typeof AndroidAds.isReady === 'function') ? 'native' : gCfg() ? 'google' : 'house';
  return { show, prepare, provider, active, house: HOUSE };
})();
