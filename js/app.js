/* SpellEats — app controller. Plain JS, no build step; runs in Android WebView, PWA and desktop browsers. */
(function () {
  const D = window.SS_DATA, C = window.SS_CHARS, A = window.SS_AUDIO, S = window.SS_STORE, ART = window.SS_ART, ADS = window.SS_ADS, CFG = window.SS_CONFIG;
  const TR = window.SS_TRACK || { event() {} };   // anonymous GA4 events (no names), off until the owner sets an ID
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const app = $('#app');
  const img = (n) => `assets/produce/${n}.svg`;
  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  A.setSettings(S.s.settings);
  let screen = 'home';
  let screenArgs = null;
  let play = null;          // active round state
  let gatePassed = false;   // set only by answering the grown-up question
  let token = 0;            // invalidates async sequences when the screen changes

  /* ---------- progress helpers ---------- */
  const starsOf = (w) => S.s.stars[w] || 0;
  const worldDone = (wd) => wd.words.every(x => starsOf(x.w) > 0);
  const worldStars = (wd) => wd.words.reduce((n, x) => n + starsOf(x.w), 0);
  const worldUnlocked = (wi) => S.s.settings.unlockAll || wi === 0 || worldDone(D.worlds[wi - 1]);
  const wordUnlocked = (wd, i) => S.s.settings.unlockAll || i === 0 || starsOf(wd.words[i - 1].w) > 0;
  const learnedCount = () => D.all.filter(x => starsOf(x.w) > 0).length;
  const crowns = () => D.worlds.filter(worldDone).length;
  const isMaster = () => crowns() === D.worlds.length;

  /* ---------- plans: Free (worlds 1-2, daily points, chest ads) vs Full Garden (one-time unlock) ---------- */
  const isFull = () => S.s.plan === 'full';
  const adsOn = () => CFG.c.adsEnabled && !isFull();            // ads only ever appear in the free version
  const limitOn = () => CFG.c.dailyLimitEnabled && !isFull();
  const paidOffered = () => CFG.c.purchaseMode !== 'off' && !isFull();
  const worldPaid = (wi) => !isFull() && wi >= CFG.c.freeWorlds; // needs the Full Garden unlock
  const badgeArt = (b) => b.art ? ART[b.art]() : `<img src="${img(b.icon)}" alt="">`;

  /* ---------- daily points, diamonds, treasure chests ---------- */
  const E = D.economy;
  function wallet() {
    const w = S.s.wallet, t = S.today();
    if (w.day !== t) { w.day = t; w.used = 0; w.chests = 0; S.save(); }
    return w;
  }
  const pointsLeft = () => Math.max(0, E.dailyPoints - wallet().used);
  // Free points first, then one diamond per word. Returns false when the child is out of both.
  function payWord() {
    if (!limitOn()) return true;
    const w = wallet();
    if (pointsLeft() >= E.wordCost) w.used += E.wordCost;
    else if (w.diamonds > 0) w.diamonds--;
    else return false;
    S.save(); refreshWallet(true);
    return true;
  }
  const walletHtml = () => {
    const pts = pointsLeft(), gems = wallet().diamonds;
    return `<div class="wallet">
      ${limitOn() ? `<div class="pill points" role="img" aria-label="${pts} points left today">${ART.coin()}<span>${pts}</span></div>` : ''}
      ${gems ? `<div class="pill gems" role="img" aria-label="${gems} diamonds">${ART.gem()}<span>${gems}</span></div>` : ''}
      <div class="pill seeds" role="img" aria-label="${S.s.seeds} seeds"><img src="${img('seedling')}" alt="">${S.s.seeds}</div>
    </div>`;
  };
  function refreshWallet(bump) {
    $$('.wallet').forEach(w => {
      const n = document.createElement('div'); n.innerHTML = walletHtml();
      const fresh = n.firstElementChild; w.replaceWith(fresh);
      if (bump) { const p = $('.pill.points', fresh); if (p) p.classList.add('bump'); }
    });
  }

  /* ---------- navigation ---------- */
  function go(name, args) {
    token++; A.stop();
    if (name !== 'parents') gatePassed = false;
    document.querySelectorAll('.drag-ghost, canvas.sparkles').forEach(g => g.remove());
    screen = name; screenArgs = args;
    app.className = 'screen-' + name;
    const r = { home, onboard, worlds, words, play: playScreen, garden, parents, journey, finale, certificate }[name];
    app.innerHTML = '';
    r(args);
    app.firstElementChild && app.firstElementChild.classList.add('enter');
    const focusable = $('[autofocus], .primary', app);
    if (focusable && !matchMedia('(pointer: coarse)').matches) focusable.focus({ preventScroll: true });
  }

  // Android back button / Escape key. Returns true if handled (false = let Android close the app).
  function back() {
    if (ADS.active()) return true; // an ad closes only through its own Skip button
    const modal = $('.modal');
    if (modal) { if (!modal.classList.contains('busy')) modal.remove(); return true; }
    switch (screen) {
      case 'play': go('words', D.worlds[play.wi]); return true;
      case 'words': go('worlds'); return true;
      case 'onboard': if (!S.s.onboarded) return false; go('home'); return true;
      case 'journey': go('worlds'); return true;
      case 'certificate': go(screenArgs && screenArgs.from === 'finale' ? 'finale' : 'home'); return true;
      case 'worlds': case 'garden': case 'parents': case 'finale': go('home'); return true;
      default: return false;
    }
  }
  window.SpellSprouts = { back, go, _state: () => ({ screen, play }) };

  const topBar = (title, opts = {}) => `
    <header class="topbar">
      ${opts.noBack ? '<span></span>' : `<button class="icon-btn back" data-act="back" aria-label="Back">${icons.back}</button>`}
      <h1>${title}</h1>
      ${walletHtml()}
    </header>`;

  const icons = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z" fill="currentColor"/><rect x="8.5" y="18.5" width="7" height="3" rx="1.5" fill="currentColor"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm8.6 4.9l-1.8-.4a7 7 0 01-.6 1.5l1 1.6-1.6 1.6-1.6-1a7 7 0 01-1.5.6l-.4 1.8h-2.2l-.4-1.8a7 7 0 01-1.5-.6l-1.6 1-1.6-1.6 1-1.6a7 7 0 01-.6-1.5l-1.8-.4v-2.2l1.8-.4a7 7 0 01.6-1.5l-1-1.6 1.6-1.6 1.6 1a7 7 0 011.5-.6l.4-1.8h2.2l.4 1.8a7 7 0 011.5.6l1.6-1 1.6 1.6-1 1.6a7 7 0 01.6 1.5l1.8.4z" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
  };
  const mapIcon = '<svg class="map-ic" viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="#FFF6D6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="2"/><path d="M5 14c2-1 3-4 6-3s3 3 7 0" fill="none" stroke="#FF4D6D" stroke-width="2" stroke-dasharray="2 2"/></svg>';

  const starRow = (n, cls = '') => `<span class="stars ${cls}" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<img src="${img('star')}" class="${i <= n ? 'on' : 'off'}" alt="">`).join('')}</span>`;

  /* ---------- HOME ---------- */
  function home() {
    if (!S.s.onboarded) return go('onboard');
    const streak = S.touchStreak();
    if (streak >= 3) award('streak3');
    const name = S.s.name;
    app.innerHTML = `
      <section class="home">
        <div class="logo" aria-label="SpellEats">
          <span class="logo-word">${'Spell'.split('').map((c, i) => `<b style="--i:${i}">${c}</b>`).join('')}</span>
          <span class="logo-word two">${'Eats'.split('').map((c, i) => `<b style="--i:${i + 5}">${c}</b>`).join('')}</span>
          <img class="logo-sprout" src="${img('seedling')}" alt="">
        </div>
        <div class="home-stage">
          <div class="kid-wrap big bob">${C.svg('mira', 'wave')}</div>
          <div class="bubble">${name ? `Hi ${esc(name)}! ` : 'Hi! '}I'm Mira. Let's spell yummy fruits and veggies!</div>
        </div>
        <div class="home-actions">
          <button class="btn primary huge" data-act="worlds">${icons.play}<span>Play</span></button>
          <button class="btn secondary" data-act="garden"><img src="${img('basket')}" alt=""><span>My Garden</span></button>
          ${isMaster() ? `<button class="btn secondary cert-btn" data-act="certificate">${ART.crown()}<span>My Certificate</span></button>` : ''}
        </div>
        <div class="home-stats">
          <span class="pill"><img src="${img('seedling')}" alt="">${S.s.seeds} seeds</span>
          <span class="pill"><img src="${img('apple')}" alt="">${learnedCount()}/${D.all.length} words</span>
          <span class="pill"><img src="${img('trophy')}" alt="">${S.s.streak.count}-day streak</span>
          <span class="pill crowns-stat">${ART.crown()}${crowns()}/${D.worlds.length} crowns</span>
          ${limitOn() ? `<span class="pill points-stat">${ART.coin()}${pointsLeft()} points today</span>` : ''}
          ${isFull() ? `<span class="pill plan-stat">${ART.gem()}Full Garden</span>` : ''}
        </div>
        <button class="parents-link" data-act="parents">${icons.gear}<span>Grown-ups</span></button>
      </section>`;
    const t = token;
    setTimeout(() => { if (t === token) A.say(name ? `Hi ${name}! I'm Mira. Let's spell yummy fruits and veggies!` : `Hi! I'm Mira. Let's spell yummy fruits and veggies!`, { clip: 'hello' }); }, 500);
  }

  /* ---------- ONBOARDING ---------- */
  function onboard() {
    app.innerHTML = `
      <section class="onboard">
        <div class="team">
          ${['pip', 'zuri', 'leo', 'mira'].map((k, i) => `<div class="kid-wrap bob" style="--d:${i * 0.2}s">${C.svg(k, i % 2 ? 'cheer' : 'wave')}<span class="kid-name">${C.kids[k].name}</span></div>`).join('')}
        </div>
        <div class="card onboard-card">
          <h2>Welcome to SpellEats!</h2>
          <p>Meet Pip, Zuri, Leo and Mira. They'll help you spell 33 fruits and vegetables.</p>
          <label for="nm">What's your name?</label>
          <input id="nm" maxlength="16" autocomplete="off" placeholder="Type your name" autofocus>
          <div class="row">
            <button class="btn primary" data-act="start">Let's go!</button>
            <button class="btn ghost" data-act="skip">Skip</button>
          </div>
        </div>
      </section>`;
    const finish = (named) => {
      const nm = $('#nm'); if (!nm) return; // a queued Enter can fire after the screen has already changed
      S.s.name = named ? Array.from(nm.value.normalize('NFC').trim().replace(/[^\p{L}\p{M}\p{N} '-]/gu, '').replace(/^\p{M}+/u, '')).slice(0, 16).join('') : '';
      S.s.onboarded = true; S.save(); A.play('chatter');
      TR.event('sign_up', { method: named && S.s.name ? 'name' : 'skip' });
      go('home');
    };
    $('[data-act=start]').onclick = () => finish(true);
    $('[data-act=skip]').onclick = () => finish(false);
    $('#nm').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); setTimeout(() => finish(true), 0); } });
  }

  /* ---------- WORLD MAP ---------- */
  function worlds() {
    app.innerHTML = `${topBar('Choose a World')}
      <section class="world-grid">
        ${D.worlds.map((wd, wi) => {
          const paid = worldPaid(wi), open = worldUnlocked(wi) && !paid, st = worldStars(wd), max = wd.words.length * 3;
          return `<button class="world-card ${open ? '' : 'locked'} ${paid ? 'paid' : ''}" data-world="${wi}" style="--c1:${wd.colors[0]};--c2:${wd.colors[1]}" ${open ? '' : 'aria-disabled="true"'} aria-label="${wd.name}${paid ? ', in the Full Garden' : open ? '' : ', locked'}">
            <div class="world-art">
              <div class="kid-wrap">${C.svg(wd.guide, 'wave')}</div>
              <div class="world-fruit">${wd.words.slice(0, 3).map((x, i) => `<img src="${img(x.w)}" style="--i:${i}" alt="">`).join('')}</div>
            </div>
            <div class="world-info">
              <span class="world-num">World ${wi + 1} · ${wd.kind}</span>
              <h2>${wd.name}</h2>
              <p>${paid ? 'Part of the Full Garden. Ask a grown-up!' : open ? wd.blurb : `Finish ${D.worlds[wi - 1].name} to unlock`}</p>
              <div class="meter" role="progressbar" aria-label="${wd.name} stars" aria-valuemin="0" aria-valuenow="${st}" aria-valuemax="${max}"><i style="width:${(st / max) * 100}%"></i></div>
              <span class="world-stars"><img src="${img('star')}" alt="">${st}/${max}</span>
            </div>
            ${paid ? `<span class="paid-tag">${icons.lock}<span>Full Garden</span></span>` : open ? '' : `<span class="lock">${icons.lock}</span>`}
            ${worldDone(wd) ? `<span class="world-crown" title="Crown earned">${ART.crown()}</span>` : ''}
          </button>`;
        }).join('')}
      </section>
      <div class="worlds-foot"><button class="btn secondary map-btn" data-act="journey">${mapIcon}<span>My Map</span></button></div>`;
    $$('.world-card').forEach(b => b.onclick = () => openWorld(+b.dataset.world, b));
  }
  // Shared by the world cards, the map islands and the win dialog.
  function openWorld(wi, b) {
    if (worldPaid(wi)) { A.play('pop'); return paywall(D.worlds[wi]); }
    if (!worldUnlocked(wi)) {
      A.play('wrong');
      if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      A.say(`Finish ${D.worlds[wi - 1].name} first!`, { clip: `finish-${D.worlds[wi - 1].id}` });
      return;
    }
    A.play('chatter'); go('words', D.worlds[wi]);
  }

  /* ---------- WORD (LEVEL) PICKER ---------- */
  function words(wd) {
    const guide = C.kids[wd.guide];
    app.innerHTML = `${topBar(wd.name)}
      <section class="words" style="--c1:${wd.colors[0]};--c2:${wd.colors[1]}">
        <aside class="guide">
          <div class="kid-wrap bob">${C.svg(wd.guide, 'wave')}</div>
          <div class="bubble">I'm ${guide.name}! Pick a ${wd.kind === 'Vegetables' ? 'veggie' : 'fruit'} to spell.</div>
        </aside>
        <div class="word-grid">
          ${wd.words.map((x, i) => {
            const open = wordUnlocked(wd, i), st = starsOf(x.w);
            return `<button class="word-tile ${open ? '' : 'locked'} ${st ? 'done' : ''}" data-i="${i}" aria-label="${open ? x.w : 'locked'}" ${open ? '' : 'aria-disabled="true"'}>
              <span class="num">${i + 1}</span>
              <img src="${img(x.w)}" alt="" class="${open ? '' : 'silhouette'}">
              ${open ? starRow(st) : `<span class="lock">${icons.lock}</span>`}
            </button>`;
          }).join('')}
        </div>
      </section>`;
    $$('.word-tile').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (!wordUnlocked(wd, i)) { A.play('wrong'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      A.play('pop'); go('play', { wi: D.worlds.indexOf(wd), i });
    });
    const t = token;
    setTimeout(() => { if (t === token) A.say(`I'm ${guide.name}! Pick a ${wd.kind === 'Vegetables' ? 'veggie' : 'fruit'} to spell.`, { clip: `intro-${wd.guide}` }); }, 350);
  }

  /* ---------- PLAY ---------- */
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function makeTiles(word, decoys) {
    const letters = word.split('');
    const pool = alphabet.split('').filter(c => !letters.includes(c));
    const extra = shuffle(pool).slice(0, decoys);
    let tiles = shuffle(letters.concat(extra));
    for (let k = 0; k < 5 && tiles.join('') === word; k++) tiles = shuffle(tiles);
    return tiles.map((c, id) => ({ c, id, used: false }));
  }
  const letterSay = (c) => S.s.settings.letterMode === 'sounds' ? D.letterSounds[c] : c.toUpperCase();
  // Pre-recorded clip key for a letter in a character's voice (name or phonics sound, per settings).
  const letterClip = (who, c, forceName) => `${who}/${!forceName && S.s.settings.letterMode === 'sounds' ? 's' : 'l'}-${c}`;
  const guideOfWord = (w) => (D.worlds.find(wd => wd.words.some(x => x.w === w)) || D.worlds[0]).guide;

  function playScreen({ wi, i }) {
    const wd = D.worlds[wi], x = wd.words[i];
    play = { wi, i, wd, x, pos: 0, mistakes: 0, misses: 0, hints: 0, phase: 'meet', tiles: makeTiles(x.w, wd.decoys), busy: false };
    app.innerHTML = `${topBar(`${wd.name} · ${i + 1}/${wd.words.length}`)}
      <section class="play" style="--c1:${wd.colors[0]};--c2:${wd.colors[1]};--len:${x.w.length}">
        <div class="stage">
          <div class="produce-card"><div class="sunburst"></div><img class="produce" src="${img(x.w)}" alt="Picture of the food to spell"></div>
          <div class="kid-wrap side bob">${C.svg(wd.guide, 'wave')}</div>
          <div class="bubble play-bubble" aria-live="polite"></div>
        </div>
        <div class="board">
          <div class="slots" role="group" aria-label="Spelling slots">${x.w.split('').map((c, k) => `<div class="slot" data-k="${k}"><span></span></div>`).join('')}</div>
          <div class="tray" role="group" aria-label="Letter tiles"></div>
          <div class="controls">
            <button class="icon-btn round" data-act="hear" aria-label="Hear the word">${icons.speaker}</button>
            <button class="btn primary go-spell" data-act="spell">Let's spell it!</button>
            <button class="icon-btn round hint" data-act="hint" aria-label="Hint" hidden>${icons.bulb}</button>
          </div>
        </div>
      </section>`;
    $('[data-act=hear]').onclick = () => { A.play('tap'); A.say(x.w, { rate: 0.85, clip: `w/${x.w}` }); };
    $('[data-act=spell]').onclick = () => startSpell();
    $('[data-act=hint]').onclick = () => hint();
    meet();
  }

  function bubble(text) { const b = $('.play-bubble'); if (b) { b.textContent = text; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
  function setKidPose(pose) {
    const w = $('.play .kid-wrap'); if (!w) return;
    w.innerHTML = C.svg(play.wd.guide, pose);
  }

  async function meet() {
    const t = token, { x, wd } = play;
    const alive = () => t === token && play && play.phase === 'meet';
    const slots = $$('.slot');
    bubble(`Look! It's ${x.say}!`);
    await wait(350); if (!alive()) return;
    await A.say(`Look! It's ${x.say}!`, { clip: `w/${x.w}-look` });
    for (let k = 0; k < x.w.length; k++) {
      if (!alive()) return;
      slots[k].querySelector('span').textContent = x.w[k];
      slots[k].classList.add('reveal');
      A.play('tap');
      await Promise.all([A.say(letterSay(x.w[k]), { rate: 0.9, clip: letterClip(wd.guide, x.w[k]) }), wait(420)]);
    }
    if (!alive()) return;
    bubble(`${x.w.toUpperCase().split('').join('-')} spells ${x.w}!`);
    await A.say(`${x.w}!`, { rate: 0.85, clip: `w/${x.w}` });
    if (!alive()) return;
    bubble(x.fact);
    $('.go-spell').classList.add('pulse');
    await A.say(x.fact, { clip: `w/${x.w}-fact` });
  }

  function startSpell() {
    if (!play || play.phase !== 'meet' || $('.modal')) return;
    if (!payWord()) { token++; A.stop(); treasure(() => { if (screen === 'play' && play && play.phase === 'meet') startSpell(); }); return; }
    token++; A.stop();
    const { x, wd } = play;
    play.phase = 'spell';
    A.play('whoosh');
    $('.go-spell').hidden = true;
    $('.hint').hidden = false;
    $$('.slot').forEach((s, k) => {
      s.classList.remove('reveal', 'filled');
      const ghost = k < wd.ghost;
      s.querySelector('span').textContent = ghost ? x.w[k] : '';
      s.classList.toggle('ghost', ghost);
    });
    $('.slot').classList.add('next');
    renderTray();
    const msg = wd.peek ? `Now spell ${x.w} from memory!` : `Tap the letters to spell ${x.w}!`;
    bubble(msg); A.say(msg, { clip: `w/${x.w}-go` });
    play.started = Date.now();
  }

  function renderTray() {
    const tray = $('.tray');
    tray.innerHTML = play.tiles.map(t => `<button class="tile" data-id="${t.id}" aria-label="Letter ${t.c.toUpperCase()}" style="--r:${(t.id * 37 % 11) - 5}deg;--d:${t.id * 0.05}s">${t.c}</button>`).join('');
    $$('.tile', tray).forEach(el => attachDrag(el));
  }

  // Tap or drag a tile onto the board. A short press counts as a tap.
  function attachDrag(el) {
    let sx, sy, ghost = null, moved = false, pid = null;
    el.addEventListener('pointerdown', e => {
      if (el.disabled || play.phase !== 'spell') return;
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false;
      el.setPointerCapture(pid);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 12) {
        moved = true;
        const r = el.getBoundingClientRect();
        ghost = el.cloneNode(true); ghost.classList.add('drag-ghost');
        ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px';
        ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px';
        document.body.appendChild(ghost); el.classList.add('lifted');
      }
      if (ghost) ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.12) rotate(-4deg)`;
      if (ghost) $('.slots').classList.toggle('drop-hover', overBoard(e.clientX, e.clientY));
    });
    const end = (e, cancelled) => {
      if (e.pointerId !== pid) return;
      pid = null;
      $('.slots') && $('.slots').classList.remove('drop-hover');
      if (ghost) {
        const hit = !cancelled && overBoard(e.clientX, e.clientY);
        ghost.remove(); ghost = null; el.classList.remove('lifted');
        if (hit) choose(+el.dataset.id);
      } else if (!cancelled) choose(+el.dataset.id);
    };
    el.addEventListener('pointerup', e => end(e, false));
    el.addEventListener('pointercancel', e => end(e, true));
    el.addEventListener('click', e => { if (e.detail === 0) choose(+el.dataset.id); }); // keyboard activation (Enter/Space)
  }
  function overBoard(x, y) {
    const r = $('.slots').getBoundingClientRect();
    return x > r.left - 30 && x < r.right + 30 && y > r.top - 40 && y < r.bottom + 40;
  }

  function choose(id) {
    if (!play || play.phase !== 'spell' || play.busy) return;
    const tile = play.tiles.find(t => t.id === id);
    if (!tile || tile.used) return;
    const el = $(`.tile[data-id="${id}"]`);
    const need = play.x.w[play.pos];
    if (tile.c === need) {
      tile.used = true; S.s.taps.right++;
      el.disabled = true; el.classList.add('used');
      const slot = $$('.slot')[play.pos];
      slot.classList.remove('next', 'ghost'); slot.classList.add('filled');
      slot.querySelector('span').textContent = tile.c;
      flyTo(el, slot);
      $$('.tile.glow').forEach(t => t.classList.remove('glow'));
      A.play('correct'); A.say(letterSay(tile.c), { rate: 1.05, clip: letterClip(play.wd.guide, tile.c) });
      play.pos++; play.misses = 0;
      const nxt = $$('.slot')[play.pos];
      if (nxt) nxt.classList.add('next'); else win();
    } else {
      S.s.taps.wrong++; play.mistakes++; play.misses++;
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake', 'bad');
      setTimeout(() => el.classList.remove('bad'), 600);
      A.play('wrong');
      const m = rand(D.oops); bubble(m);
      setKidPose('sad'); setTimeout(() => play && play.phase === 'spell' && setKidPose('wave'), 900);
      if (play.misses >= 3) { glowNext(); A.say(`Look for the letter ${need.toUpperCase()}`, { clip: [`${play.wd.guide}/lookfor`, letterClip(play.wd.guide, need, true)] }); }
      else A.say(m, { clip: `${play.wd.guide}/oops-${D.oops.indexOf(m)}` });
    }
    S.save();
  }

  function flyTo(fromEl, slot) {
    const a = fromEl.getBoundingClientRect(), b = slot.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'fly'; f.textContent = fromEl.textContent;
    Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(f);
    requestAnimationFrame(() => {
      f.style.transform = `translate(${b.left - a.left + (b.width - a.width) / 2}px, ${b.top - a.top + (b.height - a.height) / 2}px) scale(${b.width / a.width})`;
      f.style.opacity = '0.2';
    });
    setTimeout(() => f.remove(), 380);
    slot.classList.remove('bump'); void slot.offsetWidth; slot.classList.add('bump');
  }

  function glowNext() {
    const need = play.x.w[play.pos];
    const t = play.tiles.find(t => !t.used && t.c === need);
    if (t) $(`.tile[data-id="${t.id}"]`).classList.add('glow');
  }

  function hint() {
    if (!play || play.phase !== 'spell') return;
    play.hints++; play.mistakes++;
    A.play('tap'); glowNext();
    const need = play.x.w[play.pos];
    bubble(`Try the letter ${need.toUpperCase()}!`);
    A.say(`Try the letter ${letterSay(need)}`, { clip: [`${play.wd.guide}/try`, letterClip(play.wd.guide, need)] });
  }

  async function win() {
    play.phase = 'won';
    const { x, wd, wi, i } = play;
    const stars = play.mistakes === 0 ? 3 : play.mistakes <= 2 ? 2 : 1;
    const prev = starsOf(x.w);
    const firstTime = prev === 0;
    const gained = Math.max(0, stars - prev) * 10 + (firstTime ? 10 : 2);
    S.s.stars[x.w] = Math.max(prev, stars);
    S.s.seeds += gained;
    S.save();
    const newBadges = [];
    if (award('first')) newBadges.push('first');
    if (worldDone(wd) && award(wd.id)) newBadges.push(wd.id);
    if (Object.values(S.s.stars).filter(v => v === 3).length >= 10 && award('perfect10')) newBadges.push('perfect10');

    $$('.slot').forEach((s, k) => setTimeout(() => s.classList.add('dance'), k * 60));
    setKidPose('cheer');
    A.play('win'); confetti();
    const cheer = rand(D.cheers);
    const t0 = token;
    await wait(500);
    if (t0 !== token || screen !== 'play') return;
    const next = i + 1 < wd.words.length ? { wi, i: i + 1 } : null;
    const worldJustDone = newBadges.includes(wd.id);
    if (worldJustDone) TR.event('world_complete', { world: wd.id, worlds_done: D.worlds.filter(worldDone).length });
    const nextWorld = worldJustDone && wi + 1 < D.worlds.length ? D.worlds[wi + 1] : null;
    const finished = worldJustDone && isMaster(); // that crown was the last one: the grand finale is next
    const m = document.createElement('div');
    m.className = 'modal win-modal' + (worldJustDone ? ' crowned' : '');
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Well done');
    m.innerHTML = `<div class="card win-card">
      ${worldJustDone ? `<div class="win-crown">${ART.crown()}</div>` : ''}
      <div class="win-kids">${worldJustDone ? ['pip', 'zuri', 'leo', 'mira'].map(k => `<div class="kid-wrap bob">${C.svg(k, 'cheer')}</div>`).join('') : `<div class="kid-wrap bob">${C.svg(wd.guide, 'cheer')}</div>`}</div>
      <h2>${worldJustDone ? `${wd.name} complete!` : cheer}</h2>
      ${worldJustDone ? `<p class="crown-note">You earned the <b>${wd.name}</b> crown!</p>` : ''}
      <div class="win-word"><img src="${img(x.w)}" alt="">${x.w}</div>
      ${starRow(stars, 'big pop-stars')}
      <p class="gain"><img src="${img('seedling')}" alt=""> +${gained} seeds</p>
      ${newBadges.map(b => { const bd = D.badges.find(z => z.id === b); return `<div class="badge-new">${badgeArt(bd)}<span>New badge: <b>${bd.name}</b></span></div>`; }).join('')}
      ${nextWorld ? worldPaid(wi + 1) ? `<p class="unlocked">Next: <b>${nextWorld.name}</b> is waiting in the Full Garden!</p>` : `<p class="unlocked">You unlocked <b>${nextWorld.name}</b>!</p>` : ''}
      <div class="row">
        <button class="btn ghost" data-act="again">Again</button>
        ${finished ? `<button class="btn primary big-crown-btn" data-act="finale">${ART.crown()}<span>Get your BIG crown!</span></button>`
          : worldJustDone ? `<button class="btn primary" data-act="journey">${mapIcon}<span>See my map</span></button>${nextWorld ? `<button class="btn secondary" data-act="nextworld">Go to ${nextWorld.name}</button>` : ''}`
          : `${next ? `<button class="btn primary" data-act="next">Next word</button>` : ''}${!next ? `<button class="btn primary" data-act="map">More worlds</button>` : ''}`}
      </div></div>`;
    app.appendChild(m);
    $$('.pill.seeds').forEach(p => { p.lastChild.textContent = S.s.seeds; p.setAttribute('aria-label', S.s.seeds + ' seeds'); });
    if (worldJustDone) sparkles({ count: 110, ms: 4500 });
    focusDialog(m);
    const t = token;
    $$('.pop-stars img', m).forEach((s, k) => setTimeout(() => { if (t === token && k < stars) A.play('star'); }, 400 + k * 250));
    if (newBadges.length) setTimeout(() => t === token && A.play('unlock'), 1300);
    $('[data-act=again]', m).onclick = () => go('play', { wi, i });
    const nb = $('[data-act=next]', m); if (nb) nb.onclick = () => go('play', next);
    const nw = $('[data-act=nextworld]', m); if (nw) nw.onclick = () => { m.remove(); openWorld(wi + 1); };
    const mp = $('[data-act=map]', m); if (mp) mp.onclick = () => go('worlds');
    const jn = $('[data-act=journey]', m); if (jn) jn.onclick = (e) => { e.stopPropagation(); A.play('pop'); go('journey', { from: wi }); };
    const fn = $('[data-act=finale]', m); if (fn) fn.onclick = () => { A.play('unlock'); go('finale'); };
    ($('.primary', m)).focus({ preventScroll: true });
    A.say(worldJustDone ? `Hooray! You finished ${wd.name}!` : `${cheer} You spelled ${x.w}!`,
      { clip: worldJustDone ? `done-${wd.id}` : [`${wd.guide}/cheer-${D.cheers.indexOf(cheer)}`, `w/${x.w}-spelled`] });
  }

  function award(id) {
    if (S.s.badges.includes(id)) return false;
    S.s.badges.push(id); S.save(); return true;
  }

  /* ---------- confetti ---------- */
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'); cv.className = 'confetti';
    document.body.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
    const g = cv.getContext('2d');
    const cols = ['#FF4D6D', '#FFC233', '#2BB673', '#5BC0EB', '#8E5CF7', '#FF9F1C'];
    const ps = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .45, vx: (Math.random() - .5) * 26 * dpr, vy: (-Math.random() * 22 - 8) * dpr, s: (6 + Math.random() * 8) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: rand(cols), shape: Math.random() < .3 }));
    // End by elapsed time, not frame count, with a timer backstop: slow devices and background tabs drop frames.
    const t0 = performance.now(), done = () => cv.remove(); setTimeout(done, 3000);
    (function tick() {
      g.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .7 * dpr; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        if (p.shape) { g.beginPath(); g.arc(0, 0, p.s / 2, 0, 7); g.fill(); } else g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        g.restore(); });
      if (performance.now() - t0 < 2500 && cv.isConnected) requestAnimationFrame(tick); else done();
    })();
  }

  /* ---------- glitter sparkles (crowns, finale) ---------- */
  // Twinkling four-point stars that drift down. ms: 0 = keep going until the screen changes.
  function sparkles({ count = 100, ms = 4000, burst = false } = {}) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'); cv.className = 'sparkles';
    document.body.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W, H;
    const size = () => { W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };
    size(); addEventListener('resize', size);
    const g = cv.getContext('2d');
    const cols = ['#FFD84D', '#FFF6C2', '#FFFFFF', '#FF8FB1', '#7FE7FF', '#C9A2FF', '#FFC233'];
    const mk = (fromTop) => ({ x: Math.random() * W, y: fromTop ? -20 * dpr - Math.random() * H * 0.3 : Math.random() * H,
      vy: (0.6 + Math.random() * 1.6) * dpr, vx: (Math.random() - 0.5) * 0.6 * dpr, s: (4 + Math.random() * 10) * dpr,
      ph: Math.random() * 6.3, sp: 0.06 + Math.random() * 0.12, c: rand(cols) });
    const ps = Array.from({ length: count }, () => mk(!burst));
    if (burst) ps.forEach(p => { p.x = W / 2; p.y = H * 0.4; const a = Math.random() * 6.3, v = (3 + Math.random() * 9) * dpr; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; });
    const t0 = performance.now();
    const star = (x, y, r) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
    const stop = () => { removeEventListener('resize', size); cv.remove(); };
    if (ms) setTimeout(stop, ms + 600);
    (function tick() {
      if (!cv.isConnected) return stop();
      const t = performance.now() - t0, fade = ms ? Math.max(0, Math.min(1, (ms - t) / 800)) : 1;
      g.clearRect(0, 0, W, H);
      ps.forEach(p => {
        if (burst) { p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.12 * dpr; }
        p.x += p.vx; p.y += p.vy; p.ph += p.sp;
        if (!ms && p.y > H + 20 * dpr) Object.assign(p, mk(true));
        g.globalAlpha = fade * (0.55 + 0.45 * Math.sin(p.ph)); g.fillStyle = p.c;
        star(p.x, p.y, p.s * (0.7 + 0.3 * Math.sin(p.ph * 1.3)));
      });
      if (!ms || t < ms) requestAnimationFrame(tick); else stop();
    })();
  }

  /* ---------- TREASURE CHEST (out of daily points) ---------- */
  function treasure(resume) {
    if ($('.modal')) return;
    const w = wallet(), capped = w.chests >= E.maxChestsPerDay;
    const m = document.createElement('div');
    m.className = 'modal chest-modal';
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Treasure chest');
    const msg = capped ? 'What a lot of spelling! Come back tomorrow for more points.' : 'You used all your points for today! Tap the treasure chest to find diamonds!';
    m.innerHTML = `<div class="card chest-card">
      <h2>${capped ? 'Super busy speller!' : 'Out of points!'}</h2>
      <p class="chest-msg">${capped ? `You can open ${E.maxChestsPerDay} chests a day. ${E.dailyPoints} new points arrive tomorrow!` : `You used today's ${E.dailyPoints} free points. Diamonds are hiding in the treasure chest!`}</p>
      <button class="chest-btn ${capped ? 'tired' : 'wobble'}" data-act="openchest" aria-label="${capped ? 'Treasure chest, come back tomorrow' : 'Open the treasure chest'}" ${capped ? 'disabled' : ''}>${ART.chest(false)}</button>
      ${capped || !adsOn() ? '' : `<p class="fine ad-note">Grown-ups: the chest plays a short ad first. ${ADS.provider() === 'house' ? `It can be skipped after ${E.adSkipAfter} seconds.` : 'Watch it to the end to get the diamonds.'}</p>`}
      <div class="row"><button class="btn ghost" data-act="notnow">${capped ? 'OK' : 'Not now'}</button>${capped || !paidOffered() ? '' : '<button class="btn secondary" data-act="upgrade">No ads: Full Garden</button>'}</div>
    </div>`;
    app.appendChild(m);
    focusDialog(m);
    const t = token;
    A.say(msg, { clip: capped ? 'chest-tomorrow' : 'chest-find' });
    $('[data-act=notnow]', m).onclick = () => { A.play('tap'); m.remove(); };
    const up = $('[data-act=upgrade]', m); if (up) up.onclick = () => { A.play('tap'); m.remove(); go('parents', { upgrade: true }); };
    const btn = $('[data-act=openchest]', m);
    btn.onclick = async () => {
      if (capped || m.classList.contains('busy')) return;
      m.classList.add('busy'); A.stop(); A.play('pop');
      const watched = adsOn() ? await ADS.show() : true;
      if (t !== token || !m.isConnected) return;
      if (watched === false) {   // Google rewarded ad closed early: no reward (AdSense rule); the child may try again
        m.classList.remove('busy');
        $('.chest-msg', m).textContent = 'The chest stayed shut. Watch the whole video to find the diamonds!';
        A.play('wrong'); btn.focus({ preventScroll: true });
        return;
      }
      const ww = wallet(); ww.chests++; ww.diamonds += E.chestDiamonds; S.save();
      TR.event('chest_open', { ad: adsOn() ? ADS.provider() : 'none' });
      btn.classList.remove('wobble'); btn.disabled = true;
      btn.innerHTML = ART.chest(true) + Array.from({ length: E.chestDiamonds }, (_, k) => `<span class="gem-fly" style="--k:${k}">${ART.gem()}</span>`).join('');
      $('h2', m).textContent = `You found ${E.chestDiamonds} diamonds!`;
      $('.chest-msg', m).textContent = `Each diamond lets you spell one more word.`;
      const note = $('.ad-note', m); if (note) note.remove();
      A.play('unlock'); sparkles({ count: 70, ms: 2600, burst: true });
      refreshWallet(); $$('.pill.gems').forEach(p => p.classList.add('bump'));
      const row = $('.row', m);
      row.innerHTML = `<button class="btn primary" data-act="keepgoing">Keep spelling!</button>`;
      m.classList.remove('busy');
      const kg = $('[data-act=keepgoing]', m); kg.focus({ preventScroll: true });
      kg.onclick = () => { A.play('tap'); m.remove(); resume && resume(); };
      A.say("Wow! You found diamonds! Let's keep spelling!", { clip: 'chest-open' });
    };
  }

  /* ---------- JOURNEY MAP (progress through the worlds) ---------- */
  // Island positions in % of the map: landscape snakes left to right, portrait climbs bottom to top.
  const MAP_PTS = {
    land: [[9, 72], [30, 34], [51, 70], [72, 32], [91, 62]],
    port: [[26, 89], [72, 71], [28, 52], [72, 33], [44, 12]],
  };
  function trailPath(pts) {
    // Catmull-Rom through the islands -> smooth cubic Bézier path in a 0..100 viewBox
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k - 1] || pts[k], p1 = pts[k], p2 = pts[k + 1], p3 = pts[k + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }
  const posVars = (n) => `--lx:${MAP_PTS.land[n][0]}%;--ly:${MAP_PTS.land[n][1]}%;--px:${MAP_PTS.port[n][0]}%;--py:${MAP_PTS.port[n][1]}%`;

  function journey(args = {}) {
    const done = D.worlds.map(worldDone), all = done.every(Boolean);
    const here = all ? D.worlds.length : done.indexOf(false); // the child's marker: first world without a crown
    const from = Number.isInteger(args.from) ? Math.min(args.from, here) : here;
    const lit = (key) => trailPath(MAP_PTS[key].slice(0, here + 1));
    const trails = ['land', 'port'].map(key => `<svg class="trail ${key}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="road" d="${trailPath(MAP_PTS[key])}"/>${here > 0 ? `<path class="road lit" d="${lit(key)}"/>` : ''}</svg>`).join('');
    const nextWd = D.worlds[here];
    const msg = all ? 'Look at all your crowns! Tap the big crown!'
      : Number.isInteger(args.from) && here > 0 ? `Look at your map! Next stop, ${nextWd.name}!`
      : 'Here is your map! Tap a world to play.';
    app.innerHTML = `${topBar('My Map')}
      <section class="journey">
        <div class="map">
          ${trails}
          ${D.worlds.map((wd, wi) => {
            const paid = worldPaid(wi), open = worldUnlocked(wi) && !paid, st = worldStars(wd), max = wd.words.length * 3;
            return `<button class="island ${done[wi] ? 'done' : ''} ${open ? '' : 'locked'} ${paid ? 'paid' : ''} ${wi === here ? 'here' : ''}" data-world="${wi}" style="${posVars(wi)};--c1:${wd.colors[0]};--c2:${wd.colors[1]}" aria-label="${wd.name}${done[wi] ? ', crown earned' : paid ? ', in the Full Garden' : open ? '' : ', locked'}">
              <span class="isle"><img src="${img(wd.words[0].w)}" alt=""></span>
              ${done[wi] ? `<span class="isle-crown ${wi === args.from ? 'land-crown' : ''}">${ART.crown()}</span>` : open ? '' : `<span class="lock">${icons.lock}</span>`}
              <span class="isle-name">${wd.name}</span>
              <span class="isle-stars"><img src="${img('star')}" alt="">${st}/${max}</span>
            </button>`;
          }).join('')}
          <button class="island master ${all ? 'done here' : 'locked'}" data-act="finale" style="${posVars(D.worlds.length)}" aria-label="${all ? 'Big crown: Master of Fruits and Vegetables' : 'Big crown, finish every world first'}" ${all ? '' : 'aria-disabled="true"'}>
            <span class="isle big">${ART.crown()}</span>
            <span class="isle-name">${all ? 'Master!' : 'Big crown'}</span>
          </button>
          <div class="you" style="${posVars(from)}" aria-hidden="true"><span>${esc(S.s.name || 'You')}</span></div>
        </div>
        <div class="journey-foot">
          <div class="bubble">${msg}</div>
          ${all ? `<button class="btn primary" data-act="finale">${ART.crown()}<span>My big crown</span></button>`
            : `<button class="btn primary" data-act="goworld">Go to ${nextWd.name}</button>`}
        </div>
      </section>`;
    const you = $('.you');
    if (from !== here) setTimeout(() => { if (you.isConnected) { you.setAttribute('style', posVars(here)); you.classList.add('walk'); A.play('whoosh'); } }, 900);
    if (Number.isInteger(args.from) && done[args.from]) sparkles({ count: 60, ms: 3000 });
    $$('.island[data-world]').forEach(b => b.onclick = () => openWorld(+b.dataset.world, b));
    $$('[data-act=finale]').forEach(b => b.onclick = () => { if (!all) { A.play('wrong'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; } A.play('unlock'); go('finale'); });
    const gw = $('[data-act=goworld]'); if (gw) gw.onclick = () => openWorld(here, gw);
    const t = token;
    setTimeout(() => { if (t === token) A.say(msg, { clip: all ? 'map-all' : Number.isInteger(args.from) && here > 0 ? `map-next-${nextWd.id}` : 'map' }); }, 400);
  }

  /* ---------- FINALE (every world finished) ---------- */
  function finale() {
    if (!isMaster()) return go('journey');
    if (!S.s.masterOn) { S.s.masterOn = S.today(); S.save(); }
    award('master');
    const name = S.s.name;
    app.innerHTML = `
      <section class="finale">
        <div class="finale-crown">${ART.crown()}<i class="shine"></i></div>
        <div class="finale-kids">${['pip', 'zuri', 'leo', 'mira'].map((k, i) => `<div class="kid-wrap bob" style="--d:${i * 0.15}s">${C.svg(k, 'cheer')}</div>`).join('')}</div>
        <h2 class="finale-title">Congratulations${name ? `, ${esc(name)}` : ''}!</h2>
        <p class="finale-sub">You are now a <b>Master of Fruits &amp; Vegetables!</b></p>
        <div class="row">
          <button class="btn primary" data-act="cert">Get my certificate</button>
          <button class="btn ghost" data-act="journey">My map</button>
          <button class="btn ghost" data-act="home">Home</button>
        </div>
      </section>`;
    sparkles({ count: 180, ms: 0 });
    sparkles({ count: 120, ms: 3500, burst: true });
    A.play('win'); A.play('unlock'); confetti();
    $('[data-act=cert]').onclick = () => { A.play('pop'); go('certificate', { from: 'finale' }); };
    $('[data-act=home]').onclick = () => { A.play('tap'); go('home'); };
    const t = token;
    setTimeout(() => { if (t === token) A.say(`Congratulations${name ? ' ' + name : ''}! You are now a master of fruits and vegetables!`, { clip: 'master' }); }, 900);
  }

  /* ---------- CERTIFICATE (download a PNG with the child's name) ---------- */
  const cleanName = (v) => Array.from(String(v).normalize('NFC').trim().replace(/[^\p{L}\p{M}\p{N} '-]/gu, '').replace(/^\p{M}+/u, '')).slice(0, 24).join('');
  const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  async function drawCertificate(name) {
    const W = 2000, H = 1414, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const F = (w, px) => `${w} ${px}px 'Baloo 2', 'Arial Rounded MT Bold', sans-serif`;
    try { await Promise.all([document.fonts.load(F(800, 100)), document.fonts.load(F(600, 50))]); } catch (e) { /* system font fallback */ }
    const bg = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7); bg.addColorStop(0, '#FFFDF4'); bg.addColorStop(1, '#FFF0C9');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.lineWidth = 26; g.strokeStyle = '#F2B705'; rr(40, 40, W - 80, H - 80, 60); g.stroke();
    g.lineWidth = 8; g.strokeStyle = '#2BB673'; rr(84, 84, W - 168, H - 168, 40); g.stroke();
    g.setLineDash([4, 22]); g.lineCap = 'round'; g.lineWidth = 10; g.strokeStyle = '#FF9F1C'; rr(112, 112, W - 224, H - 224, 28); g.stroke(); g.setLineDash([]);
    const star = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
    [[170, 170], [W - 170, 170], [170, H - 170], [W - 170, H - 170]].forEach(([x, y]) => star(x, y, 34, '#FFC233'));
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // same sparkle pattern on every render
    for (let k = 0; k < 26; k++) star(200 + rnd() * (W - 400), 180 + rnd() * 120, 6 + rnd() * 8, ['#FFD84D', '#FF8FB1', '#7FE7FF', '#C9A2FF'][k % 4]);
    const [crownIm, ...kidIms] = await Promise.all([loadImg(ART.dataUrl(ART.crown(), 132, 104)), ...['pip', 'zuri', 'leo', 'mira'].map(k => loadImg(ART.dataUrl(C.svg(k, 'cheer'), 220, 360)))]);
    if (crownIm) g.drawImage(crownIm, W / 2 - 165, 150, 330, 260);
    const kh = 420, kw = kh * 220 / 360, ky = H - 140 - kh;
    [[150, ky], [150 + kw * 0.78, ky + 30], [W - 150 - kw * 1.78, ky + 30], [W - 150 - kw, ky]].forEach(([x, y], k) => kidIms[k] && g.drawImage(kidIms[k], x, y, kw, kh));
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const text = (s, y, font, fill, max = W - 520) => { g.font = font; g.fillStyle = fill; g.fillText(s, W / 2, y, max); };
    text('Certificate of Mastery', 520, F(800, 118), '#FF4D6D');
    text('This certificate is proudly awarded to', 610, F(600, 50), '#5B5880');
    const nm = name || 'A Super Speller';
    let px = 170; g.font = F(800, px); while (g.measureText(nm).width > W - 700 && px > 70) { px -= 6; g.font = F(800, px); }
    const ng = g.createLinearGradient(0, 640, 0, 800); ng.addColorStop(0, '#2BB673'); ng.addColorStop(1, '#157A47');
    g.fillStyle = ng; g.fillText(nm, W / 2, 790);
    g.strokeStyle = '#F2B705'; g.lineWidth = 6; g.beginPath(); g.moveTo(W / 2 - 520, 830); g.lineTo(W / 2 + 520, 830); g.stroke();
    text('Master of Fruits & Vegetables', 940, F(800, 92), '#FF9F1C');
    text(`for spelling all ${D.all.length} fruits and vegetables in SpellEats`, 1020, F(600, 46), '#2D2A4A');
    const on = S.s.masterOn ? new Date(S.s.masterOn + 'T12:00:00') : new Date();
    text(on.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), 1110, F(700, 44), '#5B5880', 700);
    const sx = W / 2, sy = 1225; // gold seal
    g.fillStyle = '#FFC233'; g.beginPath(); for (let k = 0; k < 32; k++) { const a = k * Math.PI / 16, q = k % 2 ? 78 : 92; g.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); } g.closePath(); g.fill();
    g.fillStyle = '#FF4D6D'; g.beginPath(); g.arc(sx, sy, 64, 0, 7); g.fill();
    star(sx, sy - 4, 40, '#FFF6C2');
    text(`${D.worlds.length} crowns`, sy + 130, F(700, 34), '#B86E00', 400);
    return cv;
  }

  function certificate() {
    if (!isMaster()) return go('journey');
    app.innerHTML = `${topBar('My Certificate')}
      <section class="cert">
        <div class="cert-preview"><img alt="Your certificate" hidden><div class="cert-wait">Making your certificate…</div></div>
        <div class="card cert-side">
          <label for="cn">Name on the certificate</label>
          <input id="cn" maxlength="24" autocomplete="off" placeholder="Type your name" value="${esc(S.s.name)}">
          <button class="btn primary" data-act="download">Download certificate</button>
          <p class="fine cert-msg" aria-live="polite"></p>
        </div>
      </section>`;
    const t = token, im = $('.cert-preview img'), input = $('#cn'), msg = $('.cert-msg');
    let canvas = null, drawnFor = null, timer = 0, gen = 0;
    const render = async () => {
      const my = ++gen, nm = cleanName(input.value), cv = await drawCertificate(nm);
      if (t !== token || my !== gen) return;
      canvas = cv; drawnFor = nm; im.src = cv.toDataURL('image/png'); im.hidden = false;
      const w = $('.cert-wait'); if (w) w.remove();
      im.alt = `Certificate for ${nm || 'a super speller'}`;
    };
    render();
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 250); });
    $('[data-act=download]').onclick = async () => {
      const nm = cleanName(input.value);
      if (nm && !S.s.name) { S.s.name = nm; S.save(); }
      A.play('pop');
      if (!canvas || drawnFor !== nm) { clearTimeout(timer); await render(); }
      if (t !== token || !canvas) return;
      TR.event('certificate_download');
      const file = `SpellEats-Certificate-${(nm || 'Master').replace(/[^\p{L}\p{N}-]+/gu, '-')}.png`;
      if (window.AndroidFiles && typeof AndroidFiles.saveImage === 'function') {
        window.__ssSaved = (r) => { msg.textContent = r === 'ok' ? 'Saved to your Pictures folder!' : 'Could not save the certificate. Please allow storage and try again.'; };
        const r = AndroidFiles.saveImage(canvas.toDataURL('image/png').split(',')[1], file);
        if (r !== 'pending') window.__ssSaved(r);
        return;
      }
      canvas.toBlob(b => {
        if (!b) { msg.textContent = 'Could not make the file. Please try again.'; return; }
        const u = URL.createObjectURL(b), a = document.createElement('a');
        a.href = u; a.download = file; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 10000);
        msg.textContent = 'Downloaded! Print it or keep it forever.';
      }, 'image/png');
    };
    setTimeout(() => { if (t === token) A.say('Here is your certificate. You can download it and keep it forever!', { clip: 'cert' }); }, 400);
  }

  /* ---------- GARDEN (sticker book + badges) ---------- */
  function garden() {
    app.innerHTML = `${topBar('My Garden')}
      <section class="garden">
        <div class="badges">${D.badges.map(b => { const got = S.s.badges.includes(b.id); return `<div class="badge ${got ? 'got' : ''}" title="${b.desc}">${badgeArt(b)}<b>${b.name}</b><small>${b.desc}</small></div>`; }).join('')}</div>
        ${D.worlds.map(wd => `<h3>${wd.name}</h3><div class="plots">${wd.words.map(x => { const st = starsOf(x.w); return `<button class="plot ${st ? 'grown' : ''}" data-w="${x.w}" aria-label="${st ? x.w : 'not grown yet'}">
          ${st ? `<img src="${img(x.w)}" alt=""><span class="plot-name">${x.w}</span>${starRow(st)}` : `<img src="${img('seedling')}" class="sprout" alt=""><span class="plot-name">?</span>`}
        </button>`; }).join('')}</div>`).join('')}
      </section>`;
    $$('.plot').forEach(p => p.onclick = () => {
      const x = D.all.find(z => z.w === p.dataset.w);
      if (!starsOf(x.w)) { A.play('tap'); A.say('Spell this one to grow it!', { clip: 'grow' }); return; }
      p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
      A.play('pop'); const who = guideOfWord(x.w);
      A.say(`${x.w}. ${x.w.toUpperCase().split('').map(letterSay).join(', ')}. ${x.w}!`,
        { clip: [`w/${x.w}`, ...x.w.split('').map(c => letterClip(who, c)), `w/${x.w}`] });
    });
  }

  /* ---------- PARENTS ---------- */
  function parents(args) {
    if (!gatePassed) {
      const a = 3 + Math.floor(Math.random() * 6), b = 4 + Math.floor(Math.random() * 6), ans = a + b;
      const opts = shuffle([ans, ans + 1, ans - 2, ans + 3]);
      app.innerHTML = `${topBar('Grown-ups only')}
        <section class="gate card">
          <h2>Ask a grown-up</h2>
          <p>What is <b>${a} + ${b}</b>?</p>
          <div class="row gate-opts">${opts.map(o => `<button class="btn secondary" data-v="${o}">${o}</button>`).join('')}</div>
        </section>`;
      $$('.gate-opts button').forEach(btn => btn.onclick = () => {
        if (+btn.dataset.v === ans) { gatePassed = true; go('parents', args); }
        else { A.play('wrong'); go('home'); }
      });
      return;
    }
    const s = S.s.settings, t = S.s.taps, acc = t.right + t.wrong ? Math.round(t.right / (t.right + t.wrong) * 100) : 0;
    const three = Object.values(S.s.stars).filter(v => v === 3).length;
    app.innerHTML = `${topBar('Grown-ups')}
      <section class="parents">
        <div class="card report">
          <h2>Progress${S.s.name ? ` for ${esc(S.s.name)}` : ''}</h2>
          <div class="kpis">
            <div><b>${learnedCount()}</b><span>of ${D.all.length} words</span></div>
            <div><b>${three}</b><span>perfect words</span></div>
            <div><b>${acc}%</b><span>letter accuracy</span></div>
            <div><b>${S.s.streak.count}</b><span>day streak</span></div>
          </div>
          <p class="plan-line">${isFull() ? '<b>Full Garden</b>: every world, no ads, no daily limit.'
            : `<b>Free plan</b>${limitOn() ? ` · ${pointsLeft()} of ${E.dailyPoints} points left today · ${wallet().diamonds} diamonds · ${wallet().chests}/${E.maxChestsPerDay} chests opened today` : ''}`}</p>
          ${D.worlds.map(wd => `<div class="wrow"><span>${wd.name}</span><div class="meter" role="progressbar" aria-label="${wd.name} stars" aria-valuemin="0" aria-valuemax="${wd.words.length * 3}" aria-valuenow="${worldStars(wd)}"><i style="width:${worldStars(wd) / (wd.words.length * 3) * 100}%"></i></div><small>${wd.words.filter(x => starsOf(x.w)).length}/${wd.words.length}</small></div>`).join('')}
          ${(() => { const tricky = D.all.filter(x => S.s.stars[x.w] === 1).map(x => x.w); return tricky.length ? `<p class="tricky">Practise again: <b>${tricky.join(', ')}</b></p>` : ''; })()}
        </div>
        <div class="card settings">
          <h2>Settings</h2>
          ${toggle('sfx', 'Sound effects', s.sfx)}
          ${toggle('voice', 'Voice (reads words and letters)', s.voice)}
          ${toggle('slow', 'Slow, clear voice', s.rate < 0.85)}
          ${toggle('sounds', 'Say letter sounds (ah, buh, kuh) instead of names', s.letterMode === 'sounds')}
          ${toggle('unlockAll', 'Unlock all worlds and words', s.unlockAll)}
          <button class="btn danger" data-act="reset">Reset all progress</button>
          <p class="fine">${isFull() ? 'Full Garden: no ads and no daily limit.' : `Free plan: worlds 1–${CFG.c.freeWorlds}${limitOn() ? `, ${E.dailyPoints / E.wordCost} free words a day` : ''}${adsOn() ? ', and a short child-friendly ad (skippable after ' + E.adSkipAfter + ' seconds) only when your child chooses to open a treasure chest for extra words' : ''}.`} SpellEats collects no personal data; progress is saved only on this device.${CFG.c.analytics.ga4 ? ' We count anonymous app use (for example, how many worlds are finished) to improve the game. No names are sent.' : ''}</p>
          <p class="fine">Fruit &amp; vegetable artwork: Twemoji © Twitter/X and contributors, CC-BY 4.0. Characters and app © SpellEats.</p>
        </div>
        ${plansCard()}
        ${helpCard()}
      </section>`;
    $$('.switch input').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.k, v = inp.checked;
      if (k === 'slow') s.rate = v ? 0.75 : 0.9;
      else if (k === 'sounds') s.letterMode = v ? 'sounds' : 'names';
      else s[k] = v;
      S.save(); A.setSettings(s); A.play('tap');
    });
    $('[data-act=reset]').onclick = () => confirmBox('Reset all progress? Stars, seeds and badges will be cleared.', () => { S.reset(); go('home'); });
    wirePlans(args);
    wireHelp();
    askForReview();
  }

  /* ---------- FEEDBACK + RATINGS (grown-ups only) ---------- */
  const store = () => window.AndroidStore;
  const canRate = () => CFG.c.review.enabled && (!!store() || CFG.c.review.playLive);
  function helpCard() {
    const form = CFG.c.feedback.formUrl;
    if (!form && !canRate()) return '';
    return `<div class="card help-card">
      <h2>Help SpellEats grow</h2>
      <p>Tell us what your child loves, or what we can do better. It takes a minute.</p>
      <div class="row">
        ${canRate() ? `<button class="btn primary" data-act="rate">${'\u2605'.repeat(5)} <span>Rate us on Google Play</span></button>` : ''}
        ${form ? '<button class="btn secondary" data-act="feedback">Send feedback</button>' : ''}
      </div>
    </div>`;
  }
  function openOut(url) {
    if (store() && typeof store().open === 'function') return store().open(url);
    const w = window.open(url, '_blank', 'noopener');
    if (!w) location.href = url;
  }
  function wireHelp() {
    const rate = $('[data-act=rate]'), fb = $('[data-act=feedback]');
    if (rate) rate.onclick = () => {
      A.play('tap'); TR.event('rate_open', { from: 'button' });
      if (store() && typeof store().rate === 'function') store().rate(); else openOut(CFG.PLAY_URL);
    };
    if (fb) fb.onclick = () => { A.play('tap'); TR.event('feedback_open'); openOut(CFG.c.feedback.formUrl); };
  }
  // Google Play's own star sheet, shown at a calm moment: a grown-up just passed the gate, and the child has
  // finished enough worlds. Google decides whether it actually appears (it has its own quota), so we ask at most
  // once every 30 days. Never during play, and never filtered by a "do you like us?" question (Play policy).
  function askForReview() {
    const r = CFG.c.review, st = store();
    if (!r.enabled || !st || typeof st.askReview !== 'function') return;
    if (D.worlds.filter(worldDone).length < r.askAfterWorlds) return;
    const last = S.s.reviewAskedAt || 0;
    if (Date.now() - last < 30 * 864e5) return;
    S.s.reviewAskedAt = Date.now(); S.save();
    TR.event('review_prompt');
    setTimeout(() => { if (screen === 'parents') st.askReview(); }, 1200);
  }

  /* ---------- SHOP: Full Garden unlock (behind the grown-up gate) ---------- */
  const TIERS = () => [
    { id: 'free', name: 'Free', price: 'Free', items: [`Worlds 1–${CFG.c.freeWorlds} (${D.worlds.slice(0, CFG.c.freeWorlds).reduce((n, w) => n + w.words.length, 0)} words)`, 'All characters, garden and badges', ...(CFG.c.dailyLimitEnabled ? [`${E.dailyPoints / E.wordCost} free words a day, then treasure chests`] : [])] },
    { id: 'fullGarden', name: 'Full Garden', note: 'One-time unlock', price: CFG.price('fullGarden'), items: [`Worlds ${CFG.c.freeWorlds + 1}–${D.worlds.length}: all ${D.all.length} words`, 'No ads and no daily limit', 'Printable certificate', 'All future word packs in v1.x'] },
    { id: 'classroom', name: 'Classroom licence', soon: true, price: `${CFG.price('classroom')}/classroom/year`, items: ['Multi-child profiles', 'Class progress view', 'Printable worksheets', `Free pilot for the first ${CFG.c.classroomFreeSchools} schools`] },
    { id: 'wordPack', name: 'Word packs', soon: true, price: `Included in Full Garden, or ${CFG.price('wordPack')} each`, items: ['Around the World Foods', 'Kitchen words', 'Regional-language packs'] },
  ];
  function plansCard() {
    if (CFG.c.purchaseMode === 'off' && !isFull()) return '';
    return `<div class="card plans" id="plans">
      <h2>Plans</h2>
      <div class="tiers">${TIERS().map(t => `<div class="tier ${t.id} ${(t.id === 'free' && !isFull()) || (t.id === 'fullGarden' && isFull()) ? 'current' : ''}">
        <h3>${t.name}${t.soon ? ' <span class="soon">Coming soon</span>' : ''}</h3>
        ${t.note ? `<small>${t.note}</small>` : ''}
        <p class="price">${t.price}</p>
        <ul>${t.items.map(i => `<li>${i}</li>`).join('')}</ul>
        ${t.id === 'fullGarden' ? isFull() ? '<p class="owned">Unlocked on this device. Thank you!</p>'
          : `<button class="btn primary" data-act="buy">Unlock for ${t.price}</button>` : ''}
      </div>`).join('')}</div>
      <div class="row plan-actions">
        ${isFull() ? '' : '<button class="btn ghost" data-act="restore">Restore purchase</button>'}
        ${isFull() && CFG.c.purchaseMode === 'test' ? '<button class="btn ghost" data-act="tofree">Back to free plan (testing)</button>' : ''}
      </div>
      <p class="fine shop-msg" aria-live="polite">${CFG.c.purchaseMode === 'test' ? 'Test mode: unlocking is free while payments are being set up.' : ''}</p>
    </div>`;
  }
  function wirePlans(args) {
    const msg = $('.shop-msg');
    const done = (ok, text) => {
      if (ok) { S.s.plan = 'full'; S.save(); TR.event('unlock_full_garden', { mode: CFG.c.purchaseMode }); A.play('unlock'); sparkles({ count: 80, ms: 2500, burst: true }); go('parents'); }
      else if (msg) msg.textContent = text || 'The purchase did not finish. You have not been charged.';
    };
    window.__ssPurchased = (ok) => done(ok === true || ok === 'ok');
    const buy = $('[data-act=buy]');
    if (buy) buy.onclick = () => {
      A.play('tap');
      if (CFG.c.purchaseMode === 'store') {
        if (window.AndroidBilling && typeof AndroidBilling.buy === 'function') AndroidBilling.buy('full_garden');
        else done(false, 'Purchases open in the SpellEats app from Google Play.');
      } else confirmBox(`Test purchase: unlock the Full Garden without paying? (Real price ${CFG.price('fullGarden')})`, () => done(true), 'Unlock');
    };
    const rs = $('[data-act=restore]');
    if (rs) rs.onclick = () => {
      A.play('tap');
      if (window.AndroidBilling && typeof AndroidBilling.restore === 'function') AndroidBilling.restore();
      else done(false, 'No earlier purchase was found on this device.');
    };
    const tf = $('[data-act=tofree]');
    if (tf) tf.onclick = () => { S.s.plan = 'free'; S.save(); A.play('tap'); go('parents'); };
    if (args && args.upgrade) { const p = $('#plans'); if (p) { p.scrollIntoView({ block: 'start' }); p.classList.add('glow'); } }
  }
  // A child tapped a Full Garden world: explain, then send them to a grown-up.
  function paywall(wd) {
    if ($('.modal')) return;
    const m = document.createElement('div');
    m.className = 'modal paywall'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Full Garden');
    m.innerHTML = `<div class="card paywall-card">
      <div class="pw-art">${D.worlds.slice(CFG.c.freeWorlds).map(w => `<img src="${img(w.words[0].w)}" alt="">`).join('')}</div>
      <h2>${wd ? wd.name : 'More worlds'} is in the Full Garden</h2>
      <p>Ask a grown-up to unlock every world, with no ads!</p>
      <div class="row"><button class="btn ghost" data-act="notnow">Not now</button>${CFG.c.purchaseMode === 'off' ? '' : '<button class="btn primary" data-act="askgrownup">Ask a grown-up</button>'}</div>
    </div>`;
    app.appendChild(m);
    focusDialog(m);
    A.say('This world is in the Full Garden. Ask a grown-up!', { clip: 'paywall' });
    $('[data-act=notnow]', m).onclick = () => { A.play('tap'); m.remove(); };
    const ask = $('[data-act=askgrownup]', m); if (ask) ask.onclick = () => { A.play('pop'); m.remove(); go('parents', { upgrade: true }); };
  }
  const toggle = (k, label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><i></i></label>`;

  function focusDialog(m) {
    const f = m.querySelector('.btn.primary, .btn.danger, button');
    if (f) f.focus({ preventScroll: true });
  }
  function confirmBox(msg, yes, yesLabel = 'Reset') {
    if ($('.modal')) return;
    const m = document.createElement('div');
    m.className = 'modal'; m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Confirm');
    m.innerHTML = `<div class="card confirm"><p>${msg}</p><div class="row"><button class="btn ghost" data-a="no">Cancel</button><button class="btn ${yesLabel === 'Reset' ? 'danger' : 'primary'}" data-a="yes">${yesLabel}</button></div></div>`;
    app.appendChild(m);
    $('[data-a=no]', m).focus();
    $('[data-a=no]', m).onclick = () => m.remove();
    $('[data-a=yes]', m).onclick = () => { m.remove(); yes(); };
  }

  /* ---------- global events ---------- */
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'back') { A.play('tap'); back(); }
    else if (['worlds', 'garden', 'parents', 'journey', 'certificate'].includes(act)) { A.play('pop'); go(act); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') { if (back()) e.preventDefault(); return; }
    const dlg = $('.modal');
    if (dlg && e.key === 'Tab') {
      const f = $$('button', dlg); if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
      return;
    }
    if (dlg || e.repeat) return;
    if (screen !== 'play' || !play) return;
    const onControl = e.target.closest && e.target.closest('button, a, input, select, textarea');
    if (play.phase === 'meet' && !onControl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); startSpell(); return; }
    if (play.phase === 'spell' && /^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const c = e.key.toLowerCase();
      const need = play.x.w[play.pos];
      const t = play.tiles.find(t => !t.used && t.c === (c === need ? need : c));
      if (t) choose(t.id);
      else { S.s.taps.wrong++; play.mistakes++; play.misses++; A.play('wrong'); const sl = $$('.slot')[play.pos]; sl.classList.remove('shake'); void sl.offsetWidth; sl.classList.add('shake'); bubble(rand(D.oops)); if (play.misses >= 3) glowNext(); S.save(); }
    }
    if (play.phase === 'spell' && e.key === ' ' && e.target === document.body) { e.preventDefault(); A.say(play.x.w, { clip: `w/${play.x.w}` }); }
  });
  // New settings from config.json (ads, limits, prices) arrive after start: refresh what's on screen.
  window.addEventListener('ss-config', () => { if (!$('.modal')) refreshWallet(); if (adsOn()) ADS.prepare(); });
  if (adsOn()) ADS.prepare();   // preload Google's rewarded ad (website, free plan, publisher ID set); no-op otherwise
  // First user gesture unlocks audio on mobile browsers.
  document.addEventListener('pointerdown', () => A.unlock(), { once: true });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.AndroidTTS) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  if (S.s.onboarded) TR.event('login', { method: 'returning', words: learnedCount(), plan: isFull() ? 'full' : 'free' });
  go('home');
})();
