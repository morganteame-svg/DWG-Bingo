// Sound: plays files from Assets/Sound/<category> when present, otherwise built-in synthesised effects.
window.SFX = (function () {
  const AS = (window.BINGO_ASSETS && window.BINGO_ASSETS.sounds) || {};
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // vol / musicVol are the EFFECTIVE levels (slider value x master volume)
  let ctx = null, vol = 0.8, musicVol = 0.35, sfxBase = 0.8, musicBase = 0.35, master = 1;
  const recalc = () => { vol = sfxBase * master; musicVol = musicBase * master; if (musicEl) musicEl.volume = musicVol; };
  let musicEl = null, musicQueue = [], musicOn = false;
  let voiceName = '', speakToken = 0, pitch = 1, voiceEl = null;
  const clips = new Set();
  const findVoice = () => ('speechSynthesis' in window && voiceName) ? speechSynthesis.getVoices().find(v => v.name === voiceName) : null;

  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // iPads/iPhones ignore an audio file's volume and refuse to start files on a timer. There, short sounds are decoded and played
  // through the sound engine instead, and long music is routed through it, so volume, fades and delayed calls all still work.
  const needsEngine = (() => { const t = new Audio(); t.volume = 0.5; return Math.abs(t.volume - 0.5) > 0.01; })();
  function engineClip(url) {
    const c = ac(), g = c.createGain(), on = {}; let src = null, stopped = false, v = 1; g.connect(c.destination);
    const a = { loop: false, currentTime: 0, paused: true, onended: null, onerror: null,
      get volume() { return v; }, set volume(x) { v = x; g.gain.value = x; },
      addEventListener(n, fn) { (on[n] = on[n] || []).push(fn); },
      play() { a.paused = false; stopped = false;
        return fetch(url).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => c.decodeAudioData(b, ok, no))).then(buf => { if (stopped) return;
          (on.loadedmetadata || []).forEach(fn => fn()); src = c.createBufferSource(); src.buffer = buf; src.loop = a.loop; src.connect(g); src.onended = () => { if (!stopped) { a.paused = true; a.onended && a.onended(); } }; src.start(0, a.currentTime); }); },
      pause() { stopped = true; a.paused = true; if (src) { try { src.stop(); } catch (e) {} src = null; } } };
    return a;
  }
  function makeAudio(url, long) {
    if (!needsEngine || !ac()) return new Audio(url);
    if (!long) return engineClip(url);
    const a = new Audio(url), g = ctx.createGain(); ctx.createMediaElementSource(a).connect(g); g.connect(ctx.destination);
    Object.defineProperty(a, 'volume', { get: () => g.gain.value, set: x => { g.gain.value = x; } }); return a;
  }
  if (needsEngine) {   // first tap wakes the sound engine and the speaking voice
    const wake = () => { ac(); if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance('')); removeEventListener('click', wake, true); }; addEventListener('click', wake, true);
  }

  function tone(freq, start, dur, type = 'sine', gain = 0.3, slideTo = null) {
    const c = ac(); if (!c || vol <= 0) return;
    const t0 = c.currentTime + start;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain * vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  // every button in the game clicks: one listener, so new buttons get it automatically
  const BUTTONS = 'button, [role=button], input[type=checkbox], input[type=radio]';
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest(BUTTONS)) window.SFX.play('click'); }, true);
  document.addEventListener('change', e => { if (e.target.tagName === 'SELECT') window.SFX.play('click'); }, true);

  const synth = {
    // bright "ta-da" chime as the ball pops up
    ballcall() {
      tone(300, 0, 0.35, 'sine', 0.3, 900);
      [784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.18 + i * 0.09, 0.5, 'triangle', 0.26));
      tone(2093, 0.55, 0.7, 'sine', 0.12);
    },
    win() {
      const notes = [523, 659, 784, 1047, 1319, 1568];
      for (let k = 0; k < 6; k++) notes.forEach((f, i) => tone(f * (k % 2 ? 1.122 : 1), k * 0.62 + i * 0.07, 0.35, 'triangle', 0.28));
      [523, 659, 784, 1047].forEach(f => tone(f, 3.8, 1.2, 'sawtooth', 0.12));
    },
    // crowd clapping: lots of tiny band-passed noise "claps" that build up, hold, then die away (add real files to Assets\Sound\applause to replace it)
    applause(secs = 6) {
      const c = ac(); if (!c || vol <= 0) return;
      const len = Math.ceil(c.sampleRate * 0.12), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);   // one sharp clap
      const t0 = c.currentTime, n = Math.round(secs * 55);
      for (let i = 0; i < n; i++) {
        const t = Math.random() * secs, env = Math.min(1, t / 0.8) * Math.min(1, (secs - t) / 1.2);   // fade in, fade out
        if (Math.random() > env) continue;
        const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = 0.8 + Math.random() * 0.6;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200 + Math.random() * 2600; f.Q.value = 0.7;
        const g = c.createGain(); g.gain.value = (0.25 + Math.random() * 0.5) * vol * 0.8;
        s.connect(f).connect(g).connect(c.destination); s.start(t0 + t);
      }
    },
    // Start button: a slow, warm chord that swells and fades, with soft wind-chime notes over it (about 7s).
    // Add a sound file to Assets\Sound\start to use that instead.
    start() {
      const c = ac(); if (!c || vol <= 0) return;
      const t0 = c.currentTime;
      const soft = (freq, at, attack, dur, gain) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0 + at);
        g.gain.linearRampToValueAtTime(gain * vol, t0 + at + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        o.connect(g).connect(c.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
      };
      [261.6, 329.6, 392, 493.9].forEach(f => { soft(f, 0, 1.8, 7, 0.09); soft(f * 1.003, 0, 2.2, 7, 0.05); });   // the two close pitches give a gentle shimmer
      [784, 987.8, 1174.7, 1318.5, 1568].forEach((f, i) => soft(f, 0.3 + i * 0.45, 0.04, 3.5, 0.1));
    },
    miss() { tone(220,0, 0.35, 'sawtooth', 0.3, 80); tone(165, 0.25, 0.4, 'sawtooth', 0.3, 60); },
    // soft "whoosh" as the ball glides back: band-passed noise sweeping up then down
    ballglide(secs = 3.5) {
      const c = ac(); if (!c || vol <= 0) return;
      const len = Math.ceil(c.sampleRate * secs), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5;
      const t0 = c.currentTime;
      f.frequency.setValueAtTime(250, t0); f.frequency.exponentialRampToValueAtTime(1800, t0 + secs * 0.45); f.frequency.exponentialRampToValueAtTime(300, t0 + secs);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5 * vol, t0 + secs * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t0 + secs);
      src.connect(f).connect(g).connect(c.destination); src.start(t0);
      tone(180, 0, secs, 'sine', 0.12, 90);
    },
    daub() { tone(900, 0, 0.06, 'square', 0.12, 600); },
    // a soft, bright 'pop-tick' for button presses (files in Assets\Sound\click replace it)
    click() { tone(520, 0, 0.09, 'sine', 0.34, 880); tone(1760, 0.012, 0.06, 'triangle', 0.1); }
  };

  function playFile(url, volume, onFail, maxSecs) {
    const a = makeAudio(url);
    a.volume = Math.min(1, volume);
    a.onerror = () => onFail && onFail();
    a.play().catch(() => onFail && onFail());
    if (maxSecs) {   // cut the clip off after maxSecs with a 1s fade-out
      const fadeAt = Math.max(0, maxSecs - 1) * 1000, start = a.volume;
      setTimeout(() => {
        const steps = 10, iv = setInterval(() => { a.volume = Math.max(0, a.volume - start / steps); }, 100);
        setTimeout(() => { clearInterval(iv); a.pause(); }, 1050);
      }, fadeAt);
    }
    return a;
  }

  function nextMusic() {
    const list = AS.music || [];
    if (!list.length || !musicOn) return;
    if (!musicQueue.length) musicQueue = list.slice().sort(() => Math.random() - 0.5);
    const url = musicQueue.pop();
    if (musicEl) { musicEl.onended = null; musicEl.pause(); }
    musicEl = makeAudio(url, true);
    musicEl.volume = musicVol;
    musicEl.onended = nextMusic;
    musicEl.onerror = () => setTimeout(nextMusic, 500);
    musicEl.play().catch(() => {});
  }

  return {
    unlock: ac,
    audio: makeAudio,
    setVolume(v) { sfxBase = v; recalc(); },
    setMusicVolume(v) { musicBase = v; recalc(); },
    setMaster(v) { master = Math.max(0, Math.min(1, +v)); recalc(); },
    getMaster() { return master; },
    hasFiles(cat) { return !!(AS[cat] && AS[cat].length); },
    // Plays a category. Returns true if a file was used.
    play(cat, maxSecs) {
      const files = AS[cat];
      if (files && files.length) { playFile(pick(files), vol, () => synth[cat] && synth[cat](maxSecs), maxSecs); return true; }
      if (synth[cat]) synth[cat](maxSecs);
      return false;
    },
    // Plays a clip with options { kind:'voice'|'fx', gain, start (secs into the file), secs (max length), fade (secs) }.
    // Returns { stop(fadeSecs) }. Used for the BINGO celebration layers (shout + crowd + music).
    playClip(url, o = {}) {
      const a = makeAudio(url), base = o.kind === 'voice' ? master * Math.min(1, sfxBase + 0.2) : vol, g = Math.min(1, base * (o.gain == null ? 1 : o.gain));
      a.volume = o.fadeIn ? 0 : g; if (o.loop) a.loop = true;
      if (o.fadeIn) { const t0 = performance.now(), iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / (o.fadeIn * 1000)); if (!fading) a.volume = g * k * k * (3 - 2 * k); if (k >= 1) clearInterval(iv); }, 30); }
      if (o.start) a.addEventListener('loadedmetadata', () => { try { a.currentTime = o.start; } catch (e) {} }, { once: true });
      a.play().catch(() => {});
      let fading = false;
      const h = { a, stop(fade = 1) {
        if (fading) return; fading = true;
        const v0 = a.volume, t0 = performance.now(), iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / (fade * 1000)); a.volume = v0 * (1 - k * k * (3 - 2 * k)); }, 25);   // smooth, even curve down to silence
        setTimeout(() => { clearInterval(iv); a.volume = 0; a.pause(); clips.delete(h); }, fade * 1000 + 60);
      } };
      clips.add(h);
      if (o.secs) setTimeout(() => h.stop(o.fade || 1.5), o.secs * 1000);
      return h;
    },
    stopClips(fade = 0.6) { [...clips].forEach(h => h.stop(fade)); },
    playUrl(url, asVoice) {   // returns the Audio element; a recorded caller voice replaces/stops the previous one
      const a = playFile(url, asVoice ? master * Math.min(1, sfxBase + 0.2) : vol);
      if (asVoice) { if (voiceEl) voiceEl.pause(); voiceEl = a; }
      return a;
    },
    music(on) {
      musicOn = on;
      if (!on) { if (musicEl) musicEl.pause(); return true; }
      if (!(AS.music || []).length) return false;
      if (musicEl && musicEl.src && !musicEl.ended) musicEl.play().catch(() => {}); else nextMusic();
      return true;
    },
    setVoice(name) { voiceName = name || ''; },
    setPitch(p) { pitch = +p || 1; },
    stopSpeech() { if (voiceEl) { voiceEl.pause(); voiceEl = null; } speakToken++; if ('speechSynthesis' in window) speechSynthesis.cancel(); },
    voices() { return ('speechSynthesis' in window) ? speechSynthesis.getVoices() : []; },
    // Speak several parts in order with a pause (ms) after each, e.g. the number, a long pause, then the nickname.
    speakSeq(parts, rate, onEnd) {
      if (!('speechSynthesis' in window)) { onEnd && onEnd(); return; }
      speechSynthesis.cancel();
      const tok = ++speakToken; let i = 0;
      const next = () => {
        if (tok !== speakToken) return;                       // a newer call has taken over
        if (i >= parts.length) { onEnd && onEnd(); return; }
        const p = parts[i++], u = new SpeechSynthesisUtterance(p.text), v = findVoice();
        if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = rate || 0.75; u.pitch = pitch; u.volume = master * Math.min(1, sfxBase + 0.2);
        let done = false;
        const fin = () => { if (done) return; done = true; setTimeout(next, p.pause || 0); };
        u.onend = fin; u.onerror = fin;
        speechSynthesis.speak(u);
      };
      next();
    },
    speak(text, rate) {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = rate || 0.9; u.volume = master * Math.min(1, sfxBase + 0.2);
      speechSynthesis.speak(u);
    }
  };
})();
