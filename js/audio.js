/* Spell Sprouts — character voices + synthesized sound effects.
 * Character lines are pre-recorded clips (assets/voice/<key>.mp3, listed in js/voice-manifest.js),
 * one voice per character. Anything without a clip falls back to text-to-speech: the native
 * Android TextToSpeech bridge inside the app (WebView has no speechSynthesis), else the Web Speech API.
 */
window.SS_AUDIO = (function () {
  let ctx = null;
  let settings = { sfx: true, voice: true, rate: 0.9 };
  const pending = new Map();
  let seq = 0;
  let voice = null;

  function setSettings(s) { settings = Object.assign(settings, s); }

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, start, dur, type = 'sine', vol = 0.18, slideTo) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + start;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  const sfx = {
    pop() { tone(520, 0, 0.12, 'triangle', 0.2, 900); },
    tap() { tone(700, 0, 0.06, 'sine', 0.12); },
    correct() { tone(660, 0, 0.12, 'triangle'); tone(990, 0.08, 0.18, 'triangle'); },
    wrong() { tone(220, 0, 0.18, 'sawtooth', 0.08, 140); tone(180, 0.12, 0.2, 'sawtooth', 0.07, 120); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.2)); tone(1319, 0.5, 0.5, 'sine', 0.14); },
    star() { tone(1200, 0, 0.15, 'sine', 0.15, 1800); },
    unlock() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.25, 'square', 0.06)); },
    whoosh() { tone(300, 0, 0.25, 'sine', 0.08, 1200); },
  };

  // Recorded sound effects (assets/sfx): kids cheering on a spelled word, laughing on a new badge,
  // happy chatter when a world opens. Quieter than the voice so the guide can still be heard.
  const FILE_SFX = { win: ['cheer', 0.45], unlock: ['laugh', 0.4], chatter: ['chatter', 0.4] };
  const sfxCache = {};
  function playFile(name) {
    const [file, vol] = FILE_SFX[name];
    const base = sfxCache[file] || (sfxCache[file] = new Audio('assets/sfx/' + file + '.mp3'));
    const a = base.cloneNode(); a.volume = vol;
    const p = a.play(); if (p && p.catch) p.catch(() => { if (sfx[name]) try { sfx[name](); } catch (e) { /* ignore */ } });
  }

  function play(name) {
    if (!settings.sfx) return;
    if (FILE_SFX[name]) return playFile(name);
    if (sfx[name]) try { sfx[name](); } catch (e) { /* audio blocked */ }
  }

  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices();
    const pref = [/en-GB.*(female|libby|sonia|serena|kate)/i, /Samantha|Karen|Moira|Google UK English Female|Google US English/i, /^en[-_](US|GB|AU|IN)/i, /^en/i];
    for (const re of pref) { const v = vs.find(v => re.test(v.name + ' ' + v.lang)); if (v) return v; }
    return vs[0] || null;
  }
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); };

  // Called by the Android bridge when an utterance finishes.
  window.__ssTtsDone = function (id) { const r = pending.get(String(id)); if (r) { pending.delete(String(id)); r(); } };

  // ---- pre-recorded clips ----
  const clipBase = 'assets/voice/';
  let clip = null; // { audio, finish }
  const hasClips = (keys) => { const V = window.SS_VOICE; return !!(V && keys.length && keys.every(k => V[k])); };
  function stopClip() { if (clip) { const c = clip; clip = null; try { c.audio.pause(); } catch (e) { /* ignore */ } c.finish(); } }
  function playClips(keys, text, opts) {
    stopClip(); // a new line interrupts the previous one (fast letter taps)
    // "Slow, clear voice" setting slows clips down too (default rate 0.9 = normal speed)
    const speed = Math.min(1.25, Math.max(0.6, settings.rate / 0.9));
    const total = keys.reduce((n, k) => n + window.SS_VOICE[k], 0) / speed;
    return new Promise(resolve => {
      let done = false, i = 0;
      const me = { audio: null, finish: () => { if (!done) { done = true; if (clip === me) clip = null; resolve(); } } };
      setTimeout(me.finish, total + 1500 + keys.length * 250); // never hang on a lost 'ended' event
      const next = () => {
        if (done) return;
        if (i >= keys.length) return me.finish();
        const a = new Audio(clipBase + keys[i++] + '.mp3');
        a.preservesPitch = true; a.playbackRate = speed;
        me.audio = a;
        a.onended = next;
        // A broken first clip -> speak the whole line with TTS. A broken later clip -> skip just that
        // part (speaking the whole line again would repeat what was already heard).
        a.onerror = () => {
          if (done || me.audio !== a) return;
          if (i > 1) return next();
          done = true; if (clip === me) clip = null; tts(text, opts).then(resolve);
        };
        const p = a.play(); if (p && p.catch) p.catch(() => a.onerror());
      };
      clip = me; next();
    });
  }

  /** Speak a line; resolves when finished (or quickly if voice is off/unavailable).
   *  opts.clip = clip key or array of keys played in a row; used when every clip exists. */
  function say(text, opts = {}) {
    if (!settings.voice || !text) return Promise.resolve();
    const keys = opts.clip == null ? [] : [].concat(opts.clip);
    if (hasClips(keys)) return playClips(keys, text, opts);
    stopClip();
    return tts(text, opts);
  }

  function tts(text, opts = {}) {
    const rate = (opts.rate || 1) * settings.rate;
    const pitch = opts.pitch || 1.15;
    const fallbackMs = 400 + text.length * 70 / rate;
    return new Promise(resolve => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      setTimeout(finish, fallbackMs + 2500); // never hang the game on a lost callback
      if (window.AndroidTTS && window.AndroidTTS.speak) {
        const id = String(++seq);
        pending.set(id, finish);
        window.AndroidTTS.speak(text, rate, pitch, id);
      } else if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(text);
        voice = voice || pickVoice();
        if (voice) u.voice = voice;
        u.rate = rate; u.pitch = pitch; u.lang = (voice && voice.lang) || 'en-US';
        u.onend = finish; u.onerror = finish;
        speechSynthesis.speak(u);
      } else {
        setTimeout(finish, Math.min(fallbackMs, 1200));
      }
    });
  }

  function stop() {
    stopClip();
    pending.forEach(r => r()); pending.clear();
    if (window.AndroidTTS && window.AndroidTTS.stop) window.AndroidTTS.stop();
    else if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  return { play, say, stop, setSettings, unlock: ac };
})();
