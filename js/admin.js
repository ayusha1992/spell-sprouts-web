/* Owner admin for SpellEats: edits config.json in the public web repo through the GitHub API.
   Access control is GitHub itself: only a token that can push to the repo can save. */
(function () {
  const OWNER = 'ayusha1992', REPO = 'spell-sprouts-web', PATH = 'config.json', BRANCH = 'main';
  const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
  const KEY = 'ss-admin-token';
  const $ = (id) => document.getElementById(id);
  let sha = null;
  $('repo-name').textContent = `${OWNER}/${REPO}`;

  const gh = (path, opts = {}) => fetch(API + path, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${sessionStorage.getItem(KEY)}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.headers || {}) },
  });
  const say = (el, text, kind) => { el.textContent = text; el.className = 'msg ' + (kind || ''); };
  const b64 = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str)));
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

  const NUMS = ['freeWorlds', 'classroomFreeSchools'];
  const ECON = ['dailyPoints', 'wordCost', 'chestDiamonds', 'maxChestsPerDay', 'adSkipAfter', 'adLength'];
  const PRICES = ['fullGarden', 'classroom', 'wordPack'];

  function fill(c) {
    $('adsEnabled').checked = c.adsEnabled; $('dailyLimitEnabled').checked = c.dailyLimitEnabled;
    NUMS.forEach(k => $(k).value = c[k]);
    ECON.forEach(k => $(k).value = c.economy[k]);
    PRICES.forEach(t => ['USD', 'INR'].forEach(cur => $(`${t}.${cur}`).value = c.prices[t][cur]));
    $('purchaseMode').value = c.purchaseMode;
    $('adsenseClient').value = c.adsense.client; $('adsenseFreq').value = c.adsense.frequencyHint; $('adsenseTest').checked = c.adsense.test;
    $('ga4').value = c.analytics.ga4; $('formUrl').value = c.feedback.formUrl;
    $('reviewEnabled').checked = c.review.enabled; $('playLive').checked = c.review.playLive; $('askAfterWorlds').value = c.review.askAfterWorlds;
    $('stamp').textContent = c.updated ? `Last published ${new Date(c.updated).toLocaleString()}` : '';
  }
  function read() {
    const int = (id) => Math.round(Number($(id).value));
    const c = {
      adsEnabled: $('adsEnabled').checked, dailyLimitEnabled: $('dailyLimitEnabled').checked,
      freeWorlds: int('freeWorlds'), purchaseMode: $('purchaseMode').value,
      economy: Object.fromEntries(ECON.map(k => [k, int(k)])),
      prices: Object.fromEntries(PRICES.map(t => [t, { USD: Number($(`${t}.USD`).value), INR: Number($(`${t}.INR`).value) }])),
      classroomFreeSchools: int('classroomFreeSchools'),
      adsense: { client: $('adsenseClient').value.trim(), test: $('adsenseTest').checked, frequencyHint: $('adsenseFreq').value.trim() || '30s' },
      analytics: { ga4: $('ga4').value.trim().toUpperCase() },
      feedback: { formUrl: $('formUrl').value.trim() },
      review: { enabled: $('reviewEnabled').checked, playLive: $('playLive').checked, askAfterWorlds: int('askAfterWorlds') },
      updated: new Date().toISOString(),
    };
    // Run the same checks as the app; anything it would reject is reported instead of silently dropped.
    const cleaned = window.SS_CONFIG.clean(c), bad = [];
    for (const k of ['freeWorlds', 'classroomFreeSchools']) if (cleaned[k] !== c[k]) bad.push(k);
    for (const k of ECON) if (cleaned.economy[k] !== c.economy[k]) bad.push(k);
    for (const t of PRICES) for (const cur of ['USD', 'INR']) if (cleaned.prices[t][cur] !== Math.round(c.prices[t][cur] * 100) / 100) bad.push(`${t} ${cur}`);
    if (cleaned.adsense.client !== c.adsense.client) bad.push('Publisher ID (looks like ca-pub-1234567890123456)');
    if (cleaned.adsense.frequencyHint !== c.adsense.frequencyHint) bad.push('Minimum time between ads (like 30s)');
    if (cleaned.analytics.ga4 !== c.analytics.ga4) bad.push('GA4 Measurement ID (looks like G-ABC123XYZ9)');
    if (cleaned.feedback.formUrl !== c.feedback.formUrl) bad.push('Feedback link (must be a docs.google.com/forms or forms.gle link)');
    if (cleaned.review.askAfterWorlds !== c.review.askAfterWorlds) bad.push('Ask for a rating after (1-10 worlds)');
    if (bad.length) throw new Error('Check these values: ' + bad.join(', '));
    return cleaned;
  }

  async function load() {
    const r = await gh(`/contents/${PATH}?ref=${BRANCH}`);
    if (r.status === 404) { sha = null; fill(window.SS_CONFIG.defaults()); return; }
    if (!r.ok) throw new Error(`Could not read ${PATH} (${r.status})`);
    const j = await r.json(); sha = j.sha;
    fill(window.SS_CONFIG.clean(JSON.parse(unb64(j.content))));
  }

  async function signIn() {
    const msg = $('login-msg');
    const t = $('tok').value.trim() || sessionStorage.getItem(KEY);
    if (!t) return say(msg, 'Paste your token first.', 'err');
    sessionStorage.setItem(KEY, t); $('tok').value = '';
    say(msg, 'Checking…');
    try {
      const r = await gh('');
      if (r.status === 401) throw new Error('GitHub did not accept this token.');
      if (!r.ok) throw new Error(`This token cannot see ${OWNER}/${REPO}.`);
      const repo = await r.json();
      if (!repo.permissions || !repo.permissions.push) throw new Error('This token cannot change the repository. Give it Contents: Read and write.');
      await load();
      $('login').hidden = true; $('panel').hidden = false; say(msg, '');
    } catch (e) {
      sessionStorage.removeItem(KEY); say(msg, e.message, 'err');
    }
  }

  async function save(e) {
    e.preventDefault();
    const msg = $('save-msg'), btn = $('save');
    let c; try { c = read(); } catch (err) { return say(msg, err.message, 'err'); }
    btn.disabled = true; say(msg, 'Publishing…');
    try {
      const body = { message: `Admin: update app settings (ads ${c.adsEnabled ? 'on' : 'off'}, Full Garden $${c.prices.fullGarden.USD} / ₹${c.prices.fullGarden.INR})`, content: b64(JSON.stringify(c, null, 2) + '\n'), branch: BRANCH };
      if (sha) body.sha = sha;
      const r = await gh(`/contents/${PATH}`, { method: 'PUT', body: JSON.stringify(body) });
      if (r.status === 409 || r.status === 422) { await load(); throw new Error('Someone changed the settings meanwhile. Reloaded the latest values; check them and save again.'); }
      if (!r.ok) throw new Error(`GitHub refused the change (${r.status}).`);
      sha = (await r.json()).content.sha;
      fill(c);
      say(msg, 'Published. Players get the new settings the next time they open the app (about a minute for the website to update).', 'ok');
    } catch (err) { say(msg, err.message, 'err'); }
    btn.disabled = false;
  }

  $('signin').onclick = signIn;
  $('tok').addEventListener('keydown', e => { if (e.key === 'Enter') signIn(); });
  $('panel').addEventListener('submit', save);
  $('reload').onclick = () => load().then(() => say($('save-msg'), 'Reloaded.', 'ok'), err => say($('save-msg'), err.message, 'err'));
  $('signout').onclick = () => { sessionStorage.removeItem(KEY); sha = null; $('panel').hidden = true; $('login').hidden = false; };
  if (sessionStorage.getItem(KEY)) signIn();
})();
