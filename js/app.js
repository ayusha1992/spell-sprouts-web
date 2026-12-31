/* Spell Sprouts — app controller. Plain JS, no build step; runs in Android WebView, PWA and desktop browsers. */
(function () {
  const D = window.SS_DATA, C = window.SS_CHARS, A = window.SS_AUDIO, S = window.SS_STORE;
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

  /* ---------- navigation ---------- */
  function go(name, args) {
    token++; A.stop();
    if (name !== 'parents') gatePassed = false;
    document.querySelectorAll('.drag-ghost').forEach(g => g.remove());
    screen = name; screenArgs = args;
    app.className = 'screen-' + name;
    const r = { home, onboard, worlds, words, play: playScreen, garden, parents }[name];
    app.innerHTML = '';
    r(args);
    app.firstElementChild && app.firstElementChild.classList.add('enter');
    const focusable = $('[autofocus], .primary', app);
    if (focusable && !matchMedia('(pointer: coarse)').matches) focusable.focus({ preventScroll: true });
  }

  // Android back button / Escape key. Returns true if handled (false = let Android close the app).
  function back() {
    const modal = $('.modal');
    if (modal) { modal.remove(); return true; }
    switch (screen) {
      case 'play': go('words', D.worlds[play.wi]); return true;
      case 'words': go('worlds'); return true;
      case 'onboard': if (!S.s.onboarded) return false; go('home'); return true;
      case 'worlds': case 'garden': case 'parents': go('home'); return true;
      default: return false;
    }
  }
  window.SpellSprouts = { back, go, _state: () => ({ screen, play }) };

  const topBar = (title, opts = {}) => `
    <header class="topbar">
      ${opts.noBack ? '<span></span>' : `<button class="icon-btn back" data-act="back" aria-label="Back">${icons.back}</button>`}
      <h1>${title}</h1>
      <div class="pill seeds" role="img" aria-label="${S.s.seeds} seeds"><img src="${img('seedling')}" alt="">${S.s.seeds}</div>
    </header>`;

  const icons = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    speaker: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z" fill="currentColor"/><rect x="8.5" y="18.5" width="7" height="3" rx="1.5" fill="currentColor"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zm8.6 4.9l-1.8-.4a7 7 0 01-.6 1.5l1 1.6-1.6 1.6-1.6-1a7 7 0 01-1.5.6l-.4 1.8h-2.2l-.4-1.8a7 7 0 01-1.5-.6l-1.6 1-1.6-1.6 1-1.6a7 7 0 01-.6-1.5l-1.8-.4v-2.2l1.8-.4a7 7 0 01.6-1.5l-1-1.6 1.6-1.6 1.6 1a7 7 0 011.5-.6l.4-1.8h2.2l.4 1.8a7 7 0 011.5.6l1.6-1 1.6 1.6-1 1.6a7 7 0 01.6 1.5l1.8.4z" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>',
  };

  const starRow = (n, cls = '') => `<span class="stars ${cls}" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<img src="${img('star')}" class="${i <= n ? 'on' : 'off'}" alt="">`).join('')}</span>`;

  /* ---------- HOME ---------- */
  function home() {
    if (!S.s.onboarded) return go('onboard');
    const streak = S.touchStreak();
    if (streak >= 3) award('streak3');
    const name = S.s.name;
    app.innerHTML = `
      <section class="home">
        <div class="logo" aria-label="Spell Sprouts">
          <span class="logo-word">${'Spell'.split('').map((c, i) => `<b style="--i:${i}">${c}</b>`).join('')}</span>
          <span class="logo-word two">${'Sprouts'.split('').map((c, i) => `<b style="--i:${i + 5}">${c}</b>`).join('')}</span>
          <img class="logo-sprout" src="${img('seedling')}" alt="">
        </div>
        <div class="home-stage">
          <div class="kid-wrap big bob">${C.svg('mira', 'wave')}</div>
          <div class="bubble">${name ? `Hi ${esc(name)}! ` : 'Hi! '}I'm Mira. Let's spell yummy fruits and veggies!</div>
        </div>
        <div class="home-actions">
          <button class="btn primary huge" data-act="worlds">${icons.play}<span>Play</span></button>
          <button class="btn secondary" data-act="garden"><img src="${img('basket')}" alt=""><span>My Garden</span></button>
        </div>
        <div class="home-stats">
          <span class="pill"><img src="${img('seedling')}" alt="">${S.s.seeds} seeds</span>
          <span class="pill"><img src="${img('apple')}" alt="">${learnedCount()}/${D.all.length} words</span>
          <span class="pill"><img src="${img('trophy')}" alt="">${S.s.streak.count}-day streak</span>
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
          <h2>Welcome to Spell Sprouts!</h2>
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
      S.s.onboarded = true; S.save(); A.play('chatter'); go('home');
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
          const open = worldUnlocked(wi), st = worldStars(wd), max = wd.words.length * 3;
          return `<button class="world-card ${open ? '' : 'locked'}" data-world="${wi}" style="--c1:${wd.colors[0]};--c2:${wd.colors[1]}" ${open ? '' : 'aria-disabled="true"'} aria-label="${wd.name}${open ? '' : ', locked'}">
            <div class="world-art">
              <div class="kid-wrap">${C.svg(wd.guide, 'wave')}</div>
              <div class="world-fruit">${wd.words.slice(0, 3).map((x, i) => `<img src="${img(x.w)}" style="--i:${i}" alt="">`).join('')}</div>
            </div>
            <div class="world-info">
              <span class="world-num">World ${wi + 1} · ${wd.kind}</span>
              <h2>${wd.name}</h2>
              <p>${open ? wd.blurb : `Finish ${D.worlds[wi - 1].name} to unlock`}</p>
              <div class="meter" role="progressbar" aria-label="${wd.name} stars" aria-valuemin="0" aria-valuenow="${st}" aria-valuemax="${max}"><i style="width:${(st / max) * 100}%"></i></div>
              <span class="world-stars"><img src="${img('star')}" alt="">${st}/${max}</span>
            </div>
            ${open ? '' : `<span class="lock">${icons.lock}</span>`}
          </button>`;
        }).join('')}
      </section>`;
    $$('.world-card').forEach(b => b.onclick = () => {
      const wi = +b.dataset.world;
      if (!worldUnlocked(wi)) { A.play('wrong'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); A.say(`Finish ${D.worlds[wi - 1].name} first!`, { clip: `finish-${D.worlds[wi - 1].id}` }); return; }
      A.play('chatter'); go('words', D.worlds[wi]);
    });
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
    if (!play || play.phase !== 'meet') return;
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
    const nextWorld = worldJustDone && wi + 1 < D.worlds.length ? D.worlds[wi + 1] : null;
    const m = document.createElement('div');
    m.className = 'modal win-modal';
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Well done');
    m.innerHTML = `<div class="card win-card">
      <div class="win-kids">${worldJustDone ? ['pip', 'zuri', 'leo', 'mira'].map(k => `<div class="kid-wrap bob">${C.svg(k, 'cheer')}</div>`).join('') : `<div class="kid-wrap bob">${C.svg(wd.guide, 'cheer')}</div>`}</div>
      <h2>${worldJustDone ? `${wd.name} complete!` : cheer}</h2>
      <div class="win-word"><img src="${img(x.w)}" alt="">${x.w}</div>
      ${starRow(stars, 'big pop-stars')}
      <p class="gain"><img src="${img('seedling')}" alt=""> +${gained} seeds</p>
      ${newBadges.map(b => { const bd = D.badges.find(z => z.id === b); return `<div class="badge-new"><img src="${img(bd.icon)}" alt=""><span>New badge: <b>${bd.name}</b></span></div>`; }).join('')}
      ${nextWorld ? `<p class="unlocked">You unlocked <b>${nextWorld.name}</b>!</p>` : ''}
      <div class="row">
        <button class="btn ghost" data-act="again">Again</button>
        ${next ? `<button class="btn ${nextWorld ? 'secondary' : 'primary'}" data-act="next">Next word</button>` : ''}${nextWorld ? `<button class="btn primary" data-act="nextworld">Go to ${nextWorld.name}</button>` : ''}${!next && !nextWorld ? `<button class="btn primary" data-act="map">More worlds</button>` : ''}
      </div></div>`;
    app.appendChild(m);
    $$('.pill.seeds').forEach(p => { p.lastChild.textContent = S.s.seeds; p.setAttribute('aria-label', S.s.seeds + ' seeds'); });
    focusDialog(m);
    const t = token;
    $$('.pop-stars img', m).forEach((s, k) => setTimeout(() => { if (t === token && k < stars) A.play('star'); }, 400 + k * 250));
    if (newBadges.length) setTimeout(() => t === token && A.play('unlock'), 1300);
    $('[data-act=again]', m).onclick = () => go('play', { wi, i });
    const nb = $('[data-act=next]', m); if (nb) nb.onclick = () => go('play', next);
    const nw = $('[data-act=nextworld]', m); if (nw) nw.onclick = () => go('words', nextWorld);
    const mp = $('[data-act=map]', m); if (mp) mp.onclick = () => go('worlds');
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

  /* ---------- GARDEN (sticker book + badges) ---------- */
  function garden() {
    app.innerHTML = `${topBar('My Garden')}
      <section class="garden">
        <div class="badges">${D.badges.map(b => { const got = S.s.badges.includes(b.id); return `<div class="badge ${got ? 'got' : ''}" title="${b.desc}"><img src="${img(b.icon)}" alt=""><b>${b.name}</b><small>${b.desc}</small></div>`; }).join('')}</div>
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
        if (+btn.dataset.v === ans) { gatePassed = true; go('parents'); }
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
          <p class="fine">Spell Sprouts works offline, has no ads, no in-app purchases and collects no personal data. Progress is saved only on this device.</p>
          <p class="fine">Fruit &amp; vegetable artwork: Twemoji © Twitter/X and contributors, CC-BY 4.0. Characters and app © Spell Sprouts.</p>
        </div>
      </section>`;
    $$('.switch input').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.k, v = inp.checked;
      if (k === 'slow') s.rate = v ? 0.75 : 0.9;
      else if (k === 'sounds') s.letterMode = v ? 'sounds' : 'names';
      else s[k] = v;
      S.save(); A.setSettings(s); A.play('tap');
    });
    $('[data-act=reset]').onclick = () => confirmBox('Reset all progress? Stars, seeds and badges will be cleared.', () => { S.reset(); go('home'); });
  }
  const toggle = (k, label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><i></i></label>`;

  function focusDialog(m) {
    const f = m.querySelector('.btn.primary, .btn.danger, button');
    if (f) f.focus({ preventScroll: true });
  }
  function confirmBox(msg, yes) {
    if ($('.modal')) return;
    const m = document.createElement('div');
    m.className = 'modal'; m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Confirm');
    m.innerHTML = `<div class="card confirm"><p>${msg}</p><div class="row"><button class="btn ghost" data-a="no">Cancel</button><button class="btn danger" data-a="yes">Reset</button></div></div>`;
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
    else if (act === 'worlds' || act === 'garden' || act === 'parents') { A.play('pop'); go(act); }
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
  // First user gesture unlocks audio on mobile browsers.
  document.addEventListener('pointerdown', () => A.unlock(), { once: true });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.AndroidTTS) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  go('home');
})();
