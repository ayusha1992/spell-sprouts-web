/* Spell Sprouts — progress persistence (localStorage, versioned). */
window.SS_STORE = (function () {
  const KEY = 'spellSprouts.v1';
  const defaults = () => ({
    name: '',
    onboarded: false,
    stars: {},          // word -> best stars (1..3)
    seeds: 0,           // currency
    badges: [],
    taps: { right: 0, wrong: 0 },
    streak: { count: 0, last: '' },
    settings: { sfx: true, voice: true, rate: 0.9, letterMode: 'names', unlockAll: false },
  });

  let state;
  try {
    let raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
    const d = defaults();
    const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (!obj(raw.stars)) raw.stars = {};
    else for (const k of Object.keys(raw.stars)) { const v = raw.stars[k]; if (!(Number.isInteger(v) && v >= 1 && v <= 3)) delete raw.stars[k]; }
    if (!Array.isArray(raw.badges)) raw.badges = [];
    raw.badges = raw.badges.filter(b => typeof b === 'string');
    if (!(Number.isFinite(raw.seeds) && raw.seeds >= 0)) raw.seeds = 0;
    if (typeof raw.name !== 'string') raw.name = '';
    raw.onboarded = raw.onboarded === true;
    if (!obj(raw.streak) || typeof raw.streak.last !== 'string' || !Number.isFinite(raw.streak.count)) raw.streak = d.streak;
    if (!obj(raw.settings)) raw.settings = {};
    if (!obj(raw.taps)) raw.taps = {};
    state = Object.assign(d, raw);
    state.settings = Object.assign(defaults().settings, (raw && raw.settings) || {});
    state.taps = Object.assign(defaults().taps, (raw && raw.taps) || {});
    for (const k of ['right', 'wrong']) if (!Number.isFinite(state.taps[k])) state.taps[k] = 0;
    const ds = defaults().settings;
    for (const k of Object.keys(ds)) if (typeof state.settings[k] !== typeof ds[k]) state.settings[k] = ds[k];
  } catch (e) { state = defaults(); }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full / private mode */ } }
  function reset() { const keep = state.settings; state = defaults(); state.settings = Object.assign(state.settings, keep); save(); }

  function today(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function touchStreak(now = new Date()) {
    const t = today(now);
    if (state.streak.last === t) return state.streak.count;
    const y = new Date(now); y.setDate(y.getDate() - 1);
    state.streak.count = state.streak.last === today(y) ? state.streak.count + 1 : 1;
    state.streak.last = t; save();
    return state.streak.count;
  }

  return { get s() { return state; }, save, reset, touchStreak, today };
})();
