// Cat and dog visits: the cat / dog buttons beside BINGO bring in that animal; Enter picks one at random.
// It pops out of a random edge of the screen, makes its sound, looks around for exactly as long as the sound lasts, then ducks away.
// Sounds: Assets\Sound\critters\meow.* and woof.* (built-in synthesised ones are used if the files are missing).
(() => {
'use strict';
const AS = window.BINGO_ASSETS || { sounds: {} }, $ = s => document.querySelector(s), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const files = (AS.sounds || {}).critters || [], fileFor = re => { const f = files.filter(u => re.test(u.split('/').pop())); return f.length ? pick(f) : null; };
let ctx = null, busy = false;
const vol = () => 0.55 * ((window.SFX && SFX.getMaster) ? SFX.getMaster() : 1);

/* ---------- sounds ---------- */
function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; }
function noise(c, secs) { const b = c.createBuffer(1, Math.round(c.sampleRate * secs), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; }
function synthMeow() {
  const c = ac(); if (!c) return; const t = c.currentTime, v = vol(), o = c.createOscillator(), g = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(820, t + 0.22); o.frequency.linearRampToValueAtTime(700, t + 0.5); o.frequency.exponentialRampToValueAtTime(380, t + 0.95);
  lfo.frequency.value = 7; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
  f1.type = 'bandpass'; f1.Q.value = 5; f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1500, t + 0.3); f1.frequency.linearRampToValueAtTime(800, t + 0.95);
  f2.type = 'bandpass'; f2.Q.value = 6; f2.frequency.value = 2600;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9 * v, t + 0.1); g.gain.linearRampToValueAtTime(0.7 * v, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
  const mix = c.createGain(); o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(g); g.connect(c.destination);
  o.start(t); lfo.start(t); o.stop(t + 1.05); lfo.stop(t + 1.05);
}
function synthWoof() {
  const c = ac(); if (!c) return; const v = vol();
  [0, 0.42].forEach((dt, i) => {
    const t = c.currentTime + dt, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), n = noise(c, 0.25), ng = c.createGain(), nf = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(i ? 200 : 250, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.2);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.2);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1.0 * v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8; ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(0.5 * v, t + 0.01); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(lp); lp.connect(g); g.connect(c.destination); n.connect(nf); nf.connect(ng); ng.connect(c.destination);
    o.start(t); o.stop(t + 0.26); n.start(t); n.stop(t + 0.2);
  });
}
// Plays the animal's sound; returns a function that says whether it is still going.
function speak(kind) {
  const f = fileFor(kind === 'cat' ? /meow|miaow|cat/i : /woof|bark|dog/i);
  if (f && window.SFX) { const h = SFX.playClip(f, { kind: 'voice', gain: 0.85 }); speak.stop = () => h.stop(0.3); return () => !h.a.paused; }
  (kind === 'cat' ? synthMeow : synthWoof)(); const end = performance.now() + 3500; speak.stop = () => {}; return () => performance.now() < end;
}
// when each call happens inside the sound files (seconds), so the mouth and speech bubble match. [start, length]
const CALLS = { cat: [[0, .8], [3, .8]], dog: [[1.25, .35], [1.8, .45], [3, .35]] };

/* ---------- the peeking animal ---------- */
function headSVG(kind, colour) {
  const cat = kind === 'cat', fur = colour || pick(cat ? ['#f2a65a', '#6b6b78', '#f4ead7', '#3a3340', '#c9885a'] : ['#c9885a', '#f4ead7', '#8a6a4a', '#3a3340', '#e8b878']), dark = cat ? 'rgba(0,0,0,.2)' : '#7a4f2e';
  const ears = cat ? `<path d="M52 70L56 14L100 52zM148 70L144 14L100 52z" fill="${fur}"/><path d="M60 58L62 30L84 50zM140 58L138 30L116 50z" fill="#ffb1b8"/>`
    : `<ellipse cx="46" cy="92" rx="22" ry="44" fill="${dark}" transform="rotate(14 46 92)"/><ellipse cx="154" cy="92" rx="22" ry="44" fill="${dark}" transform="rotate(-14 154 92)"/>`;
  return `<svg viewBox="0 0 200 190" style="overflow:visible">
  <g class="body"><ellipse cx="100" cy="190" rx="62" ry="50" fill="${fur}"/><ellipse cx="100" cy="190" rx="62" ry="50" fill="#1a0838" opacity=".22"/></g>
  <g class="head">${ears}<ellipse cx="100" cy="100" rx="64" ry="58" fill="${fur}"/><ellipse cx="100" cy="100" rx="64" ry="58" fill="url(#gHead)"/>${cat ? '' : `<ellipse cx="100" cy="124" rx="34" ry="26" fill="#fff" opacity=".35"/>`}
    <g class="eyes"><ellipse cx="76" cy="92" rx="15" ry="17" fill="#fff"/><ellipse cx="124" cy="92" rx="15" ry="17" fill="#fff"/>
      <g class="pup"><circle cx="76" cy="94" r="8.5" fill="#1b1040"/><circle cx="124" cy="94" r="8.5" fill="#1b1040"/><circle cx="73" cy="90" r="2.6" fill="#fff"/><circle cx="121" cy="90" r="2.6" fill="#fff"/></g></g>
    ${cat ? `<path d="M93 112l7 8 7-8z" fill="#ff8da1"/>` : `<ellipse cx="100" cy="114" rx="12" ry="8" fill="#1b1040"/>`}
    <g class="mouth"><path d="M100 120v6" stroke="#1b1040" stroke-width="3" fill="none"/><ellipse cx="100" cy="136" rx="${cat ? 13 : 16}" ry="${cat ? 11 : 14}" fill="#7a1620"/><ellipse cx="100" cy="143" rx="9" ry="5" fill="#ff7a8a"/></g>
    ${cat ? `<path d="M64 114l-34-6M64 122l-36 6M136 114l34-6M136 122l36 6" stroke="#fff" stroke-width="2.4" opacity=".85"/>` : ''}</g>
  <ellipse cx="62" cy="178" rx="22" ry="15" fill="${fur}"/><ellipse cx="138" cy="178" rx="22" ry="15" fill="${fur}"/><ellipse cx="62" cy="178" rx="22" ry="15" fill="url(#gBody)"/><ellipse cx="138" cy="178" rx="22" ry="15" fill="url(#gBody)"/>
  <path d="M52 176v8M62 174v10M72 176v8M128 176v8M138 174v10M148 176v8" stroke="${dark}" stroke-width="2.2" opacity=".6"/></svg>`;
}
let lastEdge = '', leaveNow = null;
function visit(kind) {
  if (busy) return; busy = true; document.body.classList.add('visiting'); kind = kind || (Math.random() < 0.5 ? 'cat' : 'dog');
  const S = Math.round(Math.min(innerWidth, innerHeight) * rnd(0.54, 0.66)), edge = lastEdge = pick(['bottom', 'left', 'right', 'top'].filter(e => e !== lastEdge));   // a different edge each time
  const rot = { bottom: 0, left: 90, right: -90, top: 180 }[edge], along = rnd(0.03, 0.97), flat = edge === 'bottom' || edge === 'top';
  const el = document.createElement('div'); el.className = 'critter ' + kind;
  el.style.cssText = `width:${S}px;height:${S}px;${edge}:0;${flat ? 'left' : 'top'}:${Math.round(along * ((flat ? innerWidth : innerHeight) - S))}px;transform:rotate(${rot}deg)`;
  const inward = (along < .5) === (edge === 'bottom' || edge === 'left') ? 'left' : 'right';                    // the bubble sits on whichever side has room
  el.innerHTML = `<div class="slide">${headSVG(kind)}<div class="bubble" style="${inward}:64%"></div></div>`;
  document.body.appendChild(el);
  const part = q => el.querySelector(q), slide = part('.slide'), head = part('.head'), mouth = part('.mouth'), bub = part('.bubble'), IN = 800, HIDE = 'translateY(116%)', OUT = 'translateY(5%)', timers = [];
  mouth.style.opacity = 0; mouth.style.transformOrigin = '100px 126px'; head.style.transformOrigin = '100px 150px';
  slide.animate([{ transform: HIDE }, { transform: OUT }], { duration: IN, easing: 'cubic-bezier(.2,1.25,.4,1)', fill: 'forwards' });
  head.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)', offset: .3 }, { transform: 'rotate(7deg)', offset: .7 }, { transform: 'rotate(0)' }], { duration: 3000, iterations: Infinity, easing: 'ease-in-out' });
  part('.pup').animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-7px,-1px)', offset: .2 }, { transform: 'translate(-7px,-1px)', offset: .4 }, { transform: 'translate(7px,1px)', offset: .6 }, { transform: 'translate(7px,1px)', offset: .8 }, { transform: 'translate(0,0)' }], { duration: 3000, iterations: Infinity });
  const call = len => {                                                                                      // one meow / woof: mouth opens, bubble pops
    mouth.animate([{ opacity: 1, transform: 'scaleY(.2)' }, { opacity: 1, transform: 'scaleY(1.15)', offset: .3 }, { opacity: 1, transform: 'scaleY(1)', offset: .7 }, { opacity: 0, transform: 'scaleY(.2)' }], { duration: len * 1000 });
    bub.textContent = kind === 'cat' ? pick(['Meow!', 'Meeow!', 'Mrrow!']) : pick(['Woof!', 'Ruff!', 'Woof!']); const r = `rotate(${-rot}deg)`;
    bub.animate([{ opacity: 0, transform: r + ' scale(.3)' }, { opacity: 1, transform: r + ' scale(1.12)', offset: .15 }, { opacity: 1, transform: r + ' scale(1)', offset: .8 }, { opacity: 0, transform: r + ' scale(.9)' }], { duration: Math.max(700, len * 1500) });
  };
  const leave = () => {
    if (!leaveNow) return; leaveNow = null; timers.forEach(clearTimeout); clearInterval(poll);
    slide.animate([{ transform: OUT }, { transform: HIDE }], { duration: 700, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    setTimeout(() => { el.remove(); busy = false; document.body.classList.remove('visiting'); }, 720);
  };
  leaveNow = leave; let poll = 0;
  timers.push(setTimeout(() => {                                             // the woof recording opens with a second of quiet, so it starts during the dog's entrance
    const going = speak(kind), t0 = performance.now();
    CALLS[kind].forEach(([at, len]) => timers.push(setTimeout(() => call(len), at * 1000)));
    poll = setInterval(() => { if (!going() || performance.now() - t0 > 15000) leave(); }, 80);             // stay out exactly as long as the sound
  }, kind === 'cat' ? IN : 50));
}
document.addEventListener('welcome:open', () => { if (leaveNow) { speak.stop && speak.stop(); leaveNow(); } });
[['cat', '#f2a65a'], ['dog', '#c9885a']].forEach(([k, col]) => { const b = $(k === 'cat' ? '#btnCat' : '#btnDog'); if (!b) return; b.innerHTML = headSVG(k, col).replace('viewBox="0 0 200 190"', 'viewBox="20 8 160 160"').replace(/<g class="body">.*?<\/g>/s, '').replace(/<\/g>\s*<ellipse cx="62" cy="178"[\s\S]*$/, '</g></svg>'); b.onclick = () => visit(k); });
window.dwgCritter = kind => visit(kind);
})();
