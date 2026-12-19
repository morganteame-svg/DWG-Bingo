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
/* ---------- Gaz: a jointed cut-out puppet made from his photo ---------- */
// The photo itself is untouched; it is shown in pieces (head, body, two sleeves) and cartoon forearms and legs are added.
// Everything is in the photo's own pixels (680 x 737). One clock drives all the joints, so arms and legs stay in step.
const GARRY = 'Assets/Pictures/people/garry.webp';
const HEAD = 'M262 318L262 298C250 285 240 272 234 258C224 250 218 228 216 205Q216 192 224 190C220 165 224 145 232 130C248 92 282 66 320 65C358 65 390 92 405 128Q413 148 414 170Q426 158 430 175Q434 205 424 232Q430 245 420 250L410 254C408 270 404 285 408 296L409 312Q372 344 335 349Q298 343 262 318Z';
const BODY = 'M140 428C155 405 175 378 195 366L240 338L266 316Q335 345 408 298L430 314L452 338C500 348 560 368 598 395C575 430 550 490 540 560C532 640 540 690 550 740L155 740C150 690 122 640 118 580C112 520 122 465 140 428Z';
const SLEEVE = [   // [left, right] as seen on screen
  'M195 366C165 385 130 400 110 422C92 452 78 500 66 540C52 590 40 640 34 690L60 712L62 737L165 740C150 690 122 640 118 580C112 520 122 465 140 428C160 398 185 385 195 366Z',
  'M560 372C575 378 590 383 600 390C622 402 634 420 640 445C655 500 672 580 682 630L682 700L662 706L668 737L545 740C540 690 532 640 540 560C550 490 575 430 598 395Z'];
// Puppet mouth: the chin block drops over a dark gap, in time with his recording (deliberately cartoon-like, not a real lip-sync).
const JAW = 'M294 268Q328 287 365 264L372 292Q362 326 332 343Q302 332 290 298Z';
// loudness of the recording every 0.06s (0-9), starting TALK_AT seconds in - re-measure if garry.m4a is replaced
const TALK_AT = 1.56, TALK = '16723564100000000000443225441699973422111', DROP = 22;
const SHOULDER = [[165, 420], [575, 420]], CUFF = [[100, 708], [615, 708]];
const HIP = [[262, 845], [448, 845]], THIGH = 150, SHIN = 150;
let cuts = 0;
function photo(d, id, blur = 1.2) {
  return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="680" height="740"><path d="${d}" fill="#fff" style="filter:blur(${blur}px)"/></mask></defs><image href="${GARRY}" width="680" height="737" mask="url(#${id})"/>`;
}
function headArt(id) {
  return `${photo(HEAD, id + 'h')}<defs><clipPath id="${id}j"><path d="${JAW}"/></clipPath></defs><g class="talk" style="display:none"><path d="${JAW}" fill="#3a0d12"/><g class="chin"><image href="${GARRY}" width="680" height="737" clip-path="url(#${id}j)"/></g></g>`;
}
function puppetSVG() {
  const id = 'gz' + (++cuts), ink = 'stroke="#3b2418" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const soft = 'stroke="#5b321f" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  const star = (x, y, r) => `<path d="M${x} ${y - r}L${x + r * .29} ${y - r * .3}L${x + r} ${y - r * .3}L${x + r * .45} ${y + r * .18}L${x + r * .63} ${y + r * .85}L${x} ${y + r * .45}L${x - r * .63} ${y + r * .85}L${x - r * .45} ${y + r * .18}L${x - r} ${y - r * .3}L${x - r * .29} ${y - r * .3}Z"/>`;
  const forearm = i => `<g class="fore" data-i="${i}">
    <path d="M-38 -20C-56 26 -46 78 -30 122C-24 140 -22 152 -22 164L22 164C22 148 26 134 32 116C46 74 52 24 40 -20Z" fill="url(#${id}skin)" ${soft}/>
    <g fill="#2d4b5e" opacity=".55">${star(-14, 34, 16)}${star(14, 70, 12)}${star(-10, 100, 9)}<path d="M4 14q26 8 20 34q-6 -18 -24 -18zM-34 58q22 4 22 26t-14 26q8 -24 -8 -52z"/></g>
    <path d="M18 4C34 40 30 82 16 126" fill="none" stroke="#f0bb97" stroke-width="7" stroke-linecap="round" opacity=".35"/>
    <path d="M-22 160C-38 170 -44 190 -40 210L-38 236Q-33 250 -25 238L-23 214L-21 248Q-14 262 -7 248L-7 216L-3 252Q5 265 12 250L11 214L17 242Q25 252 30 238L30 196C34 182 30 168 22 160Z" fill="url(#${id}skin)" ${soft}/>
    <path d="M24 170C44 172 58 190 54 208Q48 220 40 208Q38 194 24 194Z" fill="url(#${id}skin)" ${soft}/>
    <path d="M-22 164Q0 172 22 164M-30 200q26 8 54 -2" fill="none" ${soft} opacity=".45"/></g>`;
  const arm = i => `<g class="arm" data-i="${i}">${forearm(i)}${photo(SLEEVE[i], id + 's' + i)}</g>`;
  const leg = i => `<g class="thigh" data-i="${i}"><g class="shin" data-i="${i}">
      <path d="M-40 -14C-48 24 -52 54 -40 84C-30 110 -22 126 -22 156L22 156C22 126 28 112 34 90C46 52 44 22 40 -14Z" fill="url(#${id}skin)" ${soft}/>
      <path d="M-22 6q22 14 44 0" fill="none" ${soft} opacity=".35"/><path d="M14 30C28 58 22 92 12 118" fill="none" stroke="#f0bb97" stroke-width="8" stroke-linecap="round" opacity=".3"/>
      <path d="M-27 100Q0 108 27 100L26 160H-26Z" fill="#d9d2c0" ${soft}/><path d="M-27 114Q0 122 27 114M-26 126Q0 134 26 126" fill="none" stroke="#8f8470" stroke-width="4"/>
      <g class="boot" data-i="${i}">
        <path d="M-40 140Q-4 130 34 140L40 170C58 184 92 182 112 194Q126 204 120 220H-44C-52 196 -46 162 -40 140Z" fill="url(#${id}boot)" ${soft}/>
        <path d="M74 185C96 186 118 194 122 208Q124 216 120 220H78Q68 200 74 185Z" fill="#6e4420" opacity=".75"/>
        <path d="M-42 148Q-4 138 36 148L37 160Q-4 150 -43 160Z" fill="#4a2f17"/>
        <path d="M2 158l34 6M6 170l36 4M12 182l36 2" stroke="#3a2412" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M2 158l34 6M6 170l36 4M12 182l36 2" stroke="#f3dcae" stroke-width="2.5" stroke-linecap="round" fill="none"/>
        <path d="M-40 208Q30 200 118 208" fill="none" stroke="#f3dcae" stroke-width="2.5" stroke-dasharray="7 6" opacity=".8"/>
        <path d="M-48 216H122Q128 236 112 240H96V232H82V240H62V232H48V240H26V232H8V240H-40Q-54 236 -48 216Z" fill="#2b1d12" ${soft}/></g></g>
    <path d="M-86 -28C-40 -40 40 -40 86 -28C82 30 74 90 66 150Q0 166 -66 150C-74 90 -82 30 -86 -28Z" fill="url(#${id}short)" ${soft}/>
    <path d="M-66 132Q0 148 66 132" fill="none" stroke="#1c2334" stroke-width="3"/><path d="M-66 140Q0 156 66 140" fill="none" stroke="#8b96b0" stroke-width="2" stroke-dasharray="6 5" opacity=".7"/>
    <path d="M${i ? 20 : -68} 44h48l-3 56q-21 12 -42 0z" fill="#333c54" ${soft}/><path d="M${i ? 18 : -70} 40h52v18l-26 10l-26 -10z" fill="#404a66" ${soft}/><circle cx="${i ? 44 : -44}" cy="56" r="4" fill="#c9a24a"/>
    <path d="M${i ? -30 : 30} 0q${i ? 10 : -10} 50 0 96" fill="none" stroke="#1c2334" stroke-width="3" opacity=".5"/></g>`;
  return `<svg viewBox="-260 -40 1200 1260">
  <defs><linearGradient id="${id}skin" x1="0" x2="1"><stop offset="0" stop-color="#dd9e7a"/><stop offset=".45" stop-color="#c2805d"/><stop offset="1" stop-color="#85503a"/></linearGradient>
    <linearGradient id="${id}short" x1="0" x2="1"><stop offset="0" stop-color="#48526a"/><stop offset=".5" stop-color="#39425a"/><stop offset="1" stop-color="#252c40"/></linearGradient>
    <linearGradient id="${id}boot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c08a4c"/><stop offset="1" stop-color="#7c4f26"/></linearGradient></defs>
  <ellipse class="shade" cx="355" cy="1180" rx="260" ry="24" fill="#05010f" opacity=".4"/>
  <g class="dust" fill="#efe6d2" opacity="0">${[0, 1, 2, 3, 4, 5].map(i => `<circle data-i="${i}" r="30"/>`).join('')}</g>
  <g class="rig">
    ${leg(0)}${leg(1)}
    <path d="M172 410Q200 370 260 340H450Q530 362 565 400C540 480 528 600 548 740H160C142 650 130 500 172 410Z" fill="#cdb597"/>
    <path d="M156 712H552C562 760 566 800 556 838Q520 884 448 884Q386 882 355 836Q324 882 262 884Q190 884 154 838C142 796 146 756 156 712Z" fill="url(#${id}short)" ${ink}/><path d="M355 756V838M355 756q34 4 32 56M190 770q10 44 56 52M520 770q-10 44 -56 52" fill="none" stroke="#1c2334" stroke-width="4" opacity=".75"/>
    ${photo(BODY, id + 'b')}
    <path d="M152 716Q355 734 554 716L556 760Q355 778 150 760Z" fill="#3a271a" ${ink}/><path d="M156 726Q355 744 550 726M156 750Q355 768 550 750" fill="none" stroke="#b98d5a" stroke-width="2.5" stroke-dasharray="9 7" opacity=".7"/><path d="M208 718v50M290 724v50M420 724v50M502 718v50" stroke="#303a52" stroke-width="16"/><rect x="320" y="722" width="72" height="52" rx="9" fill="#d9ab3c" ${ink}/><rect x="336" y="735" width="40" height="26" rx="4" fill="#3a271a"/><path d="M356 735v26" stroke="#f4d77c" stroke-width="6"/>
    ${arm(0)}${arm(1)}
    <g class="head"><path d="M288 250H388L392 345H285Z" fill="#a8694c"/>${headArt(id)}</g>
  </g></svg>`;
}
const iconSVG = () => `<svg viewBox="195 60 260 260">${photo(BODY, 'gzib')}${headArt('gzi')}</svg>`;

/* sound effects, made on the spot */
function fx(kind, loud = 1) {
  const c = ac(); if (!c) return; const v = vol() * loud, t = c.currentTime;
  const osc = (type, gain, dur) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05); return o; };
  const hiss = (freq, q, gain, dur, to) => { const n = noise(c, dur), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(gain * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(f); f.connect(g); g.connect(c.destination); n.start(t); };
  if (kind === 'step') { const o = osc('sine', 0.55, 0.12); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.11); hiss(1800, 1, 0.12, 0.05); }
  if (kind === 'skid') hiss(2600, 6, 0.5, 0.35, 900);
  if (kind === 'boing') {                                                   // springy: a rising note with a fast wobble that dies away
    const o = osc('triangle', 0.7, 1.1), l = c.createOscillator(), lg = c.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.5);
    l.frequency.setValueAtTime(22, t); l.frequency.linearRampToValueAtTime(11, t + 1.1); lg.gain.setValueAtTime(90, t); lg.gain.exponentialRampToValueAtTime(8, t + 1.1);
    l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 1.15);
  }
}

/* choreography: run in, skid, talk with his hands, stroll a few steps, crouch, BOING off the screen */
const RUN = 1.5, WALK = 4.25, CROUCH = 5.6, JUMP = 5.95, END = 6.9;
const lerp = (a, b, k) => a + (b - a) * k, clamp = v => Math.max(0, Math.min(1, v));
// pose numbers: thigh and knee angles, arm (out from the side) and elbow angles for left/right, head tilt, lean, lift, squash
function pose(t, dir, loud) {
  const p = { th: [0, 0], kn: [0, 0], ar: [4, 4], el: [8, 8], head: 0, lean: 0, lift: 0, sq: 1, phase: null };
  const stride = (phase, leg, knee, arm, elbow, bounce) => {
    const s = Math.sin(phase);
    [s, -s].forEach((q, i) => {
      p.th[i] = -dir * q * leg;                                             // this leg forward...
      p.kn[i] = dir * knee * Math.max(0, Math.cos(phase) * (i ? -1 : 1));   // ...knee folds as the foot comes through
      p.ar[i] = arm * (0.55 - 0.45 * q);                                    // ...while the arm on the SAME side drops and the other one flies up
      p.el[i] = elbow * (0.6 - 0.4 * q);
    });
    p.lift = Math.abs(Math.cos(phase)) * bounce; p.head = s * 5; p.phase = phase;
  };
  if (t < RUN) { stride(t * Math.PI * 4.6, 46, 95, 70, 120, 55); p.lean = dir * 11; }
  else if (t < TALK_AT + 0.15) { const k = clamp((t - RUN) / 0.21); p.lean = -dir * 14 * (1 - k); p.sq = 1 - 0.09 * Math.sin(k * Math.PI); p.th = [14, -14]; p.ar = [55, 55]; p.el = [60, 60]; }
  else if (t < WALK) {
    const u = t - TALK_AT, beat = Math.sin(u * 7.5);
    p.sq = 1 + 0.012 * Math.sin(u * 5) + loud * 0.025; p.head = Math.sin(u * 3.4) * 4 + loud * 5 * beat; p.lean = Math.sin(u * 2.1) * 2.5;
    p.th = [5, -5]; p.lift = loud * 14;
    if (u < 0.85) { p.ar = [6, 48]; p.el = [12, 118 + 28 * Math.sin(u * 17)]; }               // big wave
    else if (u < 1.75) { p.ar = [42 + 6 * beat, 42 + 6 * beat]; p.el = [72, 72]; }               // open arms: "well, how about it!"
    else if (u < 2.55) { p.ar = [8, 52 + 5 * beat]; p.el = [20, 150 + loud * 20]; p.head += 5; }  // hand up, making a point
    else { p.ar = [20, 20]; p.el = [40, 40]; }
  }
  else if (t < CROUCH) { stride((t - WALK) * Math.PI * 2.2, 24, 55, 34, 46, 22); p.lean = dir * 4; }
  else if (t < JUMP) { const k = clamp((t - CROUCH) / (JUMP - CROUCH)); p.sq = 1 - 0.2 * k; p.th = [34 * k, -34 * k]; p.kn = [-62 * k, 62 * k]; p.ar = [10 + 15 * k, 10 + 15 * k]; p.el = [-20 * k, -20 * k]; p.lean = -dir * 5 * k; p.head = -dir * 6 * k; }
  else { const k = clamp((t - JUMP) / 0.16); p.sq = 1 + 0.16 * (1 - clamp((t - JUMP - 0.1) / 0.5)) * k; p.th = [20, -20]; p.kn = [-50, 50]; p.ar = [58, 58]; p.el = [118, 118]; p.lean = dir * (10 + (t - JUMP) * 22); p.head = dir * 8; }
  return p;
}
// where he is across the screen (px from the middle) and how high he has leapt
function place(t, dir, far, H) {
  const step = innerWidth * 0.09, out = x => 1 - Math.pow(1 - x, 2.2);
  if (t < RUN) return { x: -dir * far * (1 - out(t / RUN)), y: 0 };
  if (t < WALK) return { x: 0, y: 0 };
  if (t < CROUCH) return { x: dir * step * (t - WALK) / (CROUCH - WALK), y: 0 };
  if (t < JUMP) return { x: dir * step, y: 0 };
  const u = (t - JUMP) / (END - JUMP);
  return { x: dir * (step + (far - step) * u * u * 0.4 + (far - step) * u * 0.6), y: H * (-2.3 * u + 0.9 * u * u) };
}
// [stiffness, damping] per joint: legs and arms match so they stay in step; elbows, head and body wobble a bit
const SPRING = { th: [900, 42], kn: [900, 42], ar: [900, 42], el: [320, 13], head: [260, 12], lean: [300, 20], lift: [900, 45], sq: [420, 13] };
// puts a pose on the puppet
function apply(el, p) {
  const all = (q, fn) => el.querySelectorAll(q).forEach(n => fn(n, +n.dataset.i));
  const set = (n, v) => n.setAttribute('transform', v), side = i => i ? -1 : 1;
  const bend = i => THIGH * Math.cos(p.th[i] / 57.3) + SHIN * Math.cos((p.th[i] + p.kn[i]) / 57.3);
  const drop = THIGH + SHIN - Math.max(bend(0), bend(1));                   // bent legs lower the body so a foot stays on the floor
  set(el.querySelector('.rig'), `translate(0 ${drop - p.lift}) translate(355 1180) rotate(${p.lean}) scale(${1 + (1 - p.sq) * 0.7} ${p.sq}) translate(-355 -1180)`);
  all('.thigh', (n, i) => set(n, `translate(${HIP[i][0]} ${HIP[i][1]}) rotate(${p.th[i]})`));
  all('.shin', (n, i) => set(n, `translate(0 ${THIGH}) rotate(${p.kn[i]}) translate(0 -12)`));
  all('.boot', (n, i) => set(n, p.dir < 0 ? 'scale(-1 1)' : 'scale(1 1)'));
  all('.arm', (n, i) => set(n, `rotate(${side(i) * Math.min(44, p.ar[i] * 0.85)} ${SHOULDER[i][0]} ${SHOULDER[i][1]})`));
  all('.fore', (n, i) => set(n, `translate(${CUFF[i][0]} ${CUFF[i][1]}) rotate(${side(i) * p.el[i]}) scale(${side(i)} 1)`));
  set(el.querySelector('.head'), `rotate(${p.head} 335 320)`);
}
function jumpIn() {
  if (busy) return; busy = true; document.body.classList.add('visiting');
  const dir = Math.random() < 0.5 ? 1 : -1, H = Math.round(innerHeight * 0.86), W = Math.round(H * 1200 / 1260);
  const el = document.createElement('div'); el.className = 'critter person';
  el.style.cssText = `width:${W}px;height:${H}px;bottom:0;left:${Math.round((innerWidth - W) / 2)}px`;
  el.innerHTML = puppetSVG();
  document.body.appendChild(el);
  const f = fileFor(/garry/i), clip = f && window.SFX ? SFX.playClip(f, { kind: 'voice', gain: 0.85 }) : null;
  const far = (innerWidth + W) / 2, talk = el.querySelector('.talk'), chin = el.querySelector('.chin'), t0 = performance.now();
  const vel = {};
  let raf = 0, last = t0, cur = null,steps = 0, skid = false, sprung = false, boing = false, dustAt = -9, dustX = 355;
  const done = () => { if (!leaveNow) return; leaveNow = null; cancelAnimationFrame(raf); el.remove(); busy = false; document.body.classList.remove('visiting'); };
  leaveNow = () => { clip && clip.stop(0.3); done(); };
  const frame = now => {
    const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (t > END) return done();
    const ct = clip ? clip.a.currentTime : t, loud = (+TALK[Math.floor((ct - TALK_AT) / 0.06)] || 0) / 9;
    const want = pose(t, dir, loud);
    if (!cur) cur = want;
    // every joint chases its target on a spring, so moves overshoot and settle; loose joints trail behind (follow-through)
    for (let n = 0; n < 4; n++) for (const key in SPRING) {
      const [stiff, damp] = SPRING[key], pair = Array.isArray(cur[key]), h = dt / 4;
      for (let i = 0; i < (pair ? 2 : 1); i++) {
        const x = pair ? cur[key][i] : cur[key], goal = pair ? want[key][i] : want[key], id = key + i;
        vel[id] = (vel[id] || 0) + ((goal - x) * stiff - (vel[id] || 0) * damp) * h;
        if (pair) cur[key][i] = x + vel[id] * h; else cur[key] = x + vel[id] * h;
      }
    }
    cur.dir = dir; apply(el, cur);
    talk.style.display = loud > 0.05 ? '' : 'none'; chin.setAttribute('transform', `translate(0 ${(loud * DROP).toFixed(1)})`);
    const at = place(t, dir, far, H); el.style.transform = `translate(${at.x}px,${at.y}px)`;
    el.querySelector('.shade').style.opacity = t < JUMP ? 0.4 : 0;
    // a footfall every half stride, a skid when he stops, and the spring when he leaves
    if (want.phase !== null) { const n = Math.floor(want.phase / Math.PI + 0.5) + (t > WALK ? 100 : 0); if (n !== steps) { steps = n; fx('step', t > WALK ? 0.6 : 1); } }
    if (!skid && t >= RUN - 0.08) { skid = true; fx('skid'); dustAt = t; dustX = 355 + dir * 180; }
    if (!sprung && t >= JUMP - 0.41) { sprung = true; const b = fileFor(/boing/i); if (b && window.SFX) SFX.playClip(b, { kind: 'voice', gain: 0.9 }); else setTimeout(() => fx('boing'), 410); }   // the recording starts with 0.41s of quiet
    if (!boing && t >= JUMP) { boing = true; dustAt = t; dustX = 355; }
    const age = (t - dustAt) / 0.55, dust = el.querySelector('.dust');
    dust.style.opacity = age < 1 ? 0.85 * (1 - age) : 0;
    if (age < 1) [...dust.children].forEach((c, i) => { const s = i % 2 ? 1 : -1; c.setAttribute('cx', dustX + s * (60 + 70 * (i >> 1)) * (0.4 + age)); c.setAttribute('cy', 1165 - (i >> 1) * 22 - age * 70); c.setAttribute('r', 22 + 30 * age - (i >> 1) * 4); });
    raf = requestAnimationFrame(frame);
  };
  frame(t0);
  window.dwgGazPose = s => { cancelAnimationFrame(raf); const p = pose(s, dir, s > TALK_AT && s < 4 ? 0.7 : 0); p.dir = dir; apply(el, p); const a = place(s, dir, far, H); el.style.transform = `translate(${a.x}px,${a.y}px)`; };   // test helper: freeze at a moment
}
{ const b = $('#btnGarry'); if (b) { b.innerHTML = iconSVG(); b.onclick = jumpIn; } }

/* ---------- Gaz the eagle: his head on an eagle that swoops down across the screen and up again ---------- */
function eagleSVG(dir = 1) {
  const id = 'eg' + (++cuts), ink = 'stroke="#2a170a" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
  // side on, drawn facing right; flying the other way mirrors the bird (but not his face)
  const flip = dir > 0 ? '' : 'translate(1100 0) scale(-1 1)';
  // a raised wing, swept back, with finger feathers at the tip; flapping squashes it up and down about the shoulder
  const wing = fill => `<path d="M660 430C650 330 560 200 430 110C360 62 290 40 200 28C230 60 260 78 292 90C236 82 186 86 140 98C186 118 236 130 280 138C228 144 188 160 154 184C208 188 262 192 306 196C262 214 232 236 208 268C262 260 314 256 352 256C320 280 300 304 286 338C336 322 384 312 420 312C398 336 388 360 384 388C420 372 448 362 472 366C462 390 462 412 470 436Z" fill="${fill}" ${ink}/>
    <path d="M292 92C420 140 540 240 620 390M284 140C390 180 490 270 560 400M308 198C390 232 460 300 510 405M354 258C412 296 444 340 468 405" fill="none" stroke="#2a170a" stroke-width="5" opacity=".5"/>
    <path d="M655 420C640 340 590 270 520 215C560 300 560 370 540 430Z" fill="#8a5628" opacity=".85"/>`;
  return `<svg viewBox="0 0 1100 800">
  <defs><radialGradient id="${id}body" cx=".55" cy=".3" r=".75"><stop offset="0" stop-color="#7c4a21"/><stop offset="1" stop-color="#38200d"/></radialGradient></defs>
  <g transform="${flip}">
    <g class="wing far"><g transform="translate(70 -14)">${wing('#2b180a')}</g></g>
    <path d="M350 430L130 372Q158 412 122 424Q160 446 126 472Q168 478 146 520Q200 504 204 544Q260 500 370 510Z" fill="#f6f1e6" ${ink}/>
    <path d="M150 420L320 455M160 475L320 478M200 525L330 495" fill="none" stroke="#b9b0a0" stroke-width="5"/>
    <g fill="#f0b429" ${ink}><path d="M470 530L420 582L372 590Q396 600 420 598Q400 612 402 630Q424 604 444 606Q444 626 462 638Q456 608 470 596L510 548Z"/><path d="M560 544L520 596L478 610Q502 618 524 612Q510 630 514 646Q532 618 550 618Q554 638 574 646Q564 618 574 606L600 556Z"/></g>
    <path d="M300 470C320 390 430 366 560 372C660 376 740 370 800 400C820 470 760 540 660 564C540 592 380 568 300 470Z" fill="url(#${id}body)" ${ink}/>
    <path d="M430 520q22 22 44 0q22 22 44 0q22 22 44 0M520 552q20 16 38 -2q20 16 40 -4" fill="none" stroke="#a06a35" stroke-width="7" stroke-linecap="round" opacity=".7"/>
    <path d="M700 392Q760 350 850 392Q880 440 850 500L832 478L820 524L794 492L766 536L750 494L712 522L712 476L676 490L700 450Z" fill="#f8f4ea" ${ink}/>
    <g class="wing near">${wing('#5a3417')}</g>
  </g>
  <g transform="translate(${dir > 0 ? 815 : 285} 322) scale(1.02) translate(-325 -207)"><g class="head">${headArt(id)}</g></g></svg>`;
}
// a bird of prey's cry: a high whistle that wavers and slides down
function screech(len = 0.9) {
  const c = ac(); if (!c) return; const v = vol(), t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(), bp = c.createBiquadFilter();
  o.type = 'sawtooth'; o2.type = 'square';
  [[o, 1], [o2, 1.01]].forEach(([x, m]) => { x.frequency.setValueAtTime(2300 * m, t); x.frequency.linearRampToValueAtTime(3300 * m, t + 0.09); x.frequency.exponentialRampToValueAtTime(1700 * m, t + len); });
  l.frequency.value = 38; lg.gain.value = 130; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 2.2;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55 * v, t + 0.05); g.gain.setValueAtTime(0.5 * v, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(bp); o2.connect(bp); bp.connect(g); g.connect(c.destination); [o, o2, l].forEach(x => { x.start(t); x.stop(t + len + 0.05); });
}
const CRY_AT = 1.85, CRY = '2555677789986776566444432';   // re-measure CRY if eagle.wav is replaced
// how far along the flight he is at time t: fast in, eases right down in the middle for the screech, then speeds off
function progress(t) {
  const hermite = (s, p0, p1, m0, m1) => { const s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * m1; };
  if (t < 1.7) return hermite(t / 1.7, 0, 0.47, 0.77, 0.058);
  if (t < 3.45) return 0.47 + 0.06 * (t - 1.7) / 1.75;
  return hermite(Math.min(1, (t - 3.45) / 1.75), 0.53, 1, 0.06, 0.77);
}
let eagleDir = -1;                                             // flips each press: first left to right, then right to left
function swoop() {
  if (busy) return; busy = true; document.body.classList.add('visiting');
  const dir = eagleDir = -eagleDir, W = Math.round(Math.min(innerWidth * 0.62, innerHeight * 0.95)), H = Math.round(W * 800 / 1100), T = 5.2;
  const el = document.createElement('div'); el.className = 'critter person';
  el.style.cssText = `width:${W}px;height:${H}px;top:0;left:${Math.round((innerWidth - W) / 2)}px`;
  el.innerHTML = eagleSVG(dir); document.body.appendChild(el);
  el.querySelector('svg').style.filter = 'drop-shadow(0 0 1.2vmin rgba(255,226,150,.95)) drop-shadow(0 0 4vmin rgba(255,190,70,.6))';   // glow so he stands out in the dark
  // lights down just before he arrives, up again once he has gone
  const LEAD = 0.8, shade = document.createElement('div'); shade.style.cssText = 'position:fixed;inset:0;z-index:44;pointer-events:none;background:rgba(3,0,14,.8);opacity:0;transition:opacity .7s ease';
  document.body.appendChild(shade); void shade.offsetWidth; shade.style.opacity = 1;
  const lightsUp = () => { shade.style.opacity = 0; setTimeout(() => shade.remove(), 800); };
  const file = fileFor(/eagle|screech|hawk/i), clips = [], far = (innerWidth + W) / 2 + 60, t0 = performance.now();
  const q = s => el.querySelector(s), near = q('.wing.near'), far2 = q('.wing.far'), talk = q('.talk'), chin = q('.chin');
  let raf = 0, cries = 0, phase = 0, last = t0;
  const done = () => { if (!leaveNow) return; leaveNow = null; cancelAnimationFrame(raf); el.remove(); lightsUp(); busy = false; document.body.classList.remove('visiting'); };
  leaveNow = () => { clips.forEach(h => h.stop(0.3)); done(); };
  const at = (u, dt) => {
    const arc = Math.sin(Math.PI * u), glide = 0.7 * Math.max(0, 1 - Math.abs(u - 0.5) * 5);      // wings held out at the bottom of the dive
    const x = dir * far * (2 * (u - 0.45 * Math.sin(2 * Math.PI * u) / (2 * Math.PI)) - 1);
    const y = -H * 0.35 + (innerHeight * 0.55 - H * 0.2) * Math.pow(arc, 1.6);
    phase += dt * 2 * Math.PI * 2.4;
    const flap = Math.cos(phase) * (1 - glide) + 0.45 * glide;                      // 1 = wing right up, -0.7 = swept down
    [[near, 0], [far2, 0.25]].forEach(([w, lag]) => { const s = flap * (1 - lag * 0.3); w.setAttribute('transform', `translate(0 420) scale(1 ${(s > 0 ? s : s * 0.75).toFixed(3)}) translate(0 -420)`); });
    el.style.transform = `translate(${x}px,${y - Math.sin(phase) * H * 0.04 * (1 - glide)}px) rotate(${dir * Math.cos(Math.PI * u) * 16}deg) scale(${0.6 + 0.55 * arc})`;
  };
  const frame = now => {
    const t = (now - t0) / 1000 - LEAD, dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (t > T) return done();
    const cryAt = [CRY_AT][cries];                              // one screech, as he reaches the middle
    if (cryAt !== undefined && t >= cryAt) { cries++; if (!file) screech(cries === 2 ? 1.2 : 0.7); else if (window.SFX) clips.push(SFX.playClip(file, { kind: 'voice', gain: 0.9 })); }
    // beak-flap in time with the screech: loudness of the recording every 0.06s
    const ct = clips[0] ? clips[0].a.currentTime : t - CRY_AT, loud = t < CRY_AT ? 0 : (+CRY[Math.floor(ct / 0.06)] || 0) / 9;
    talk.style.display = loud > 0.05 ? '' : 'none'; chin.setAttribute('transform', `translate(0 ${(loud * (DROP + 4) + loud * 3 * Math.sin(t * 55)).toFixed(1)})`);
    at(progress(Math.max(0, t)), dt);
    raf = requestAnimationFrame(frame);
  };
  frame(t0);
  window.dwgEaglePose = u => { cancelAnimationFrame(raf); at(u, 0.08); };   // test helper: freeze part way (0-1)
}
{ const b = $('#btnEagle'); if (b) { b.innerHTML = eagleSVG(1).replace('viewBox="0 0 1100 800"', 'viewBox="540 120 520 520"'); b.onclick = swoop; } }

document.addEventListener('welcome:open',() => { if (leaveNow) { speak.stop && speak.stop(); leaveNow(); } });
[['cat', '#f2a65a'], ['dog', '#c9885a']].forEach(([k, col]) => { const b = $(k === 'cat' ? '#btnCat' : '#btnDog'); if (!b) return; b.innerHTML = headSVG(k, col).replace('viewBox="0 0 200 190"', 'viewBox="20 8 160 160"').replace(/<g class="body">.*?<\/g>/s, '').replace(/<\/g>\s*<ellipse cx="62" cy="178"[\s\S]*$/, '</g></svg>'); b.onclick = () => visit(k); });
window.dwgCritter = kind => visit(kind);
})();
