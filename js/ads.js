/* Spell Sprouts — rewarded ad slot behind the treasure chest.
 *
 * SS_ADS.show() resolves true once the child has earned the reward (watched past the skip point
 * or to the end). Providers, in order:
 *   1. A native ad network in the Android app, if one is wired in: window.AndroidAds.isReady() and
 *      AndroidAds.show(); the app must then call window.__ssAdDone(true|false).
 *      Use a child-directed, Google Play Families certified SDK (e.g. AdMob with
 *      tagForChildDirectedTreatment and max ad content rating G).
 *   2. Built-in "house ads": short, child-friendly healthy-habit spots, no network, no tracking.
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
  let next = 0;

  function show() {
    if (window.AndroidAds && typeof AndroidAds.isReady === 'function') {
      try { if (AndroidAds.isReady()) return native(); } catch (e) { /* fall through to a house ad */ }
    }
    return house();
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

  const active = () => !!document.querySelector('.ad-overlay');
  return { show, active, house: HOUSE };
})();
