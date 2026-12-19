// Welcome / waiting-room screen: lobby photo, garden with swaying trees, animated space scene, animals wandering past,
// big title, background music (random start point, ~30% volume). Start fades everything into the game (music keeps going a few seconds, then fades out).
// The "Dee Why Gardens Bingo" button in the game comes back here.
(() => {
'use strict';
const CFG = window.BINGO_CONFIG || {}, AS = window.BINGO_ASSETS || { images: {}, sounds: {} };
const $ = s => document.querySelector(s), pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);
const W = $('#welcome'); if (!W) return;
const NAME = CFG.welcomeName || 'Dee Why Gardens', SUB = CFG.welcomeSub || 'Make yourself comfy - we will be starting shortly!';
const photo = ((AS.images || {}).welcome || [])[0], musicUrl = (((AS.sounds || {}).welcome) || [])[0];
let open = true, started = false, spaceRaf = 0, walkT = 0;

/* ---------- title ---------- */
// Name in outlined lettering (word by word, so it can never break mid-word); BINGO as five real bingo balls.
let li = 0; const words = NAME.split(' ').map(w => `<span class="w">${[...w].map(ch => `<span class="lt" style="--i:${li++}"><span class="lx" data-ch="${ch}">${ch}</span></span>`).join('')}</span>`).join(' ');
$('#wTitle').innerHTML = `<div class="wk">Welcome to</div><h1 aria-label="${NAME}">${words}</h1>` +
  `<h2 aria-label="Bingo">${[...'BINGO'].map((ch, i) => `<span class="wb" style="--i:${i}"><span class="ball" data-l="${ch}"><span class="disc"><span>${ch}</span></span></span></span>`).join('')}</h2><p>${SUB}</p>`;
if (photo) $('#wPhoto').style.backgroundImage = `url("${photo}")`;
const svg = (n, c = '') => `<svg class="ic ${c}"><use href="#i-${n}"/></svg>`;
$('#btnHome').innerHTML = svg('home') + '<span>' + NAME + ' Bingo</span>'; const startLabel = t => { $('#wStart').innerHTML = svg('play', 'solid') + '<span>' + t + '</span>'; }; $('#btnHome').title = 'Back to the welcome screen';
document.body.classList.add('welcoming');

/* ---------- music: random start point, fades in, loops, ~30% volume, slider bottom-right ---------- */
const M = { a: null, vol: 0.3, muted: false, level: 0, iv: 0, offT: 0 };
const master = () => (window.SFX && SFX.getMaster) ? SFX.getMaster() : 1;
const applyVol = () => { if (M.a) M.a.volume = Math.max(0, Math.min(1, M.level * (M.muted ? 0 : M.vol) * master())); };
function fadeTo(target, secs, done) {
  clearInterval(M.iv); const from = M.level, t0 = performance.now();
  M.iv = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / (secs * 1000)); M.level = from + (target - from) * k; applyVol();
    if (k >= 1) { clearInterval(M.iv); done && done(); }
  }, 40);
}
function seekRandom() {                                                   // a different part of the song every time
  const a = M.a, go = () => { const d = a.duration; if (isFinite(d) && d > 180) { try { a.currentTime = rnd(0, d - 120); } catch (e) {} } };
  if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, { once: true });
}
function startMusic() {
  if (!musicUrl) return;
  if (!M.a) { M.a = window.SFX && SFX.audio ? SFX.audio(musicUrl, true) : new Audio(musicUrl); M.a.loop = true; M.a.preload = 'auto'; }
  clearTimeout(M.offT); M.level = 0; applyVol(); seekRandom();
  const p = M.a.play(), ok = () => { $('#wHint').hidden = true; fadeTo(1, 4); };
  if (p && p.then) p.then(ok).catch(() => {                               // browsers block sound until the first click/key: wait for it
    $('#wHint').hidden = false;
    const ev = ['pointerdown', 'click', 'keydown'];                       // (an iPad only accepts the click)
    const go = () => { ev.forEach(n => removeEventListener(n, go)); if (open) startMusic(); };
    ev.forEach(n => addEventListener(n, go));
  }); else ok();
}
const icon = () => { $('#wMute').innerHTML = svg((M.muted || M.vol === 0) ? 'mute' : 'vol'); window.paintRange && paintRange($('#wVolSlider')); };
$('#wVolSlider').value = M.vol; icon();
$('#wVolSlider').oninput = e => { M.vol = +e.target.value; M.muted = M.vol === 0; icon(); applyVol(); };
$('#wMute').onclick = () => { M.muted = !M.muted; if (!M.muted && M.vol === 0) { M.vol = 0.3; $('#wVolSlider').value = 0.3; } icon(); applyVol(); };

/* ---------- animals walking / hopping past ---------- */
const FUR = [['#f2a65a', '#d9823a'], ['#6b6b78', '#4a4a56'], ['#f4ead7', '#d8c9aa'], ['#3a3340', '#262029'], ['#c9885a', '#a96a40'], ['#ffd9a0', '#e8b878']];
const L = (tag, at, fill, g = 'gBody') => `<${tag} ${at} fill="${fill}"/><${tag} ${at} fill="url(#${g})"/>`;      // a shape plus its light-and-shade overlay
const eye = (x, y, r = 3.6) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.25}" fill="#1b1040"/><circle cx="${x + r * .35}" cy="${y - r * .45}" r="${r * .38}" fill="#fff"/>`;
const ground = (x, w, y) => `<ellipse class="gs" cx="${x}" cy="${y}" rx="${w}" ry="4.5" fill="#0a0420" opacity=".35"/>`;
const legs = (xs, c, y = 54) => xs.map(([x, cls, h]) => `<g class="lg ${cls}"><rect x="${x}" y="${y}" width="11" height="${h}" rx="5.5" fill="${c}"/></g>`).join('');
function catSVG(c1, c2) {
  return `<svg viewBox="0 0 140 96">${ground(70, 50, 84)}<g class="tail"><path d="M34 46C6 44 4 18 20 12" stroke="${c1}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M14 22Q12 15 20 12" stroke="${c2}" stroke-width="9" fill="none" stroke-linecap="round"/></g>
  ${legs([[38, 'la', 30], [50, 'lb', 30]], c2)}${L('path', 'd="M32 50C30 30 48 27 68 29C88 27 106 30 106 48C106 64 92 67 68 67C46 67 34 66 32 50z"', c1)}<path d="M50 30q4 9 0 17M63 29q4 11 0 20M76 29q4 11 0 20" stroke="${c2}" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".75"/>
  ${legs([[84, 'lb', 30], [96, 'la', 30]], c1)}
  <path d="M97 27L98 4L113 18zM128 27L127 4L112 18z" fill="${c1}" stroke="${c1}" stroke-width="2" stroke-linejoin="round"/><path d="M101 20L101.500 10L108.500 18zM124 20L123.500 10L116.500 18z" fill="#ffb1b8"/>${L('ellipse', 'cx="112.500" cy="34" rx="19" ry="17"', c1, 'gHead')}
  <path d="M112.500 18v7M107 19.500l1.500 5M118 19.500l-1.500 5" stroke="${c2}" stroke-width="2.600" stroke-linecap="round"/><ellipse cx="113" cy="43" rx="8.500" ry="6" fill="#fff" opacity=".7"/>
  ${eye(105.5, 33)}${eye(120, 33)}<path d="M110 39.500h5.500l-2.700 3.200z" fill="#ff7f95"/><path d="M112.800 42.500q-3 4-6 2M112.800 42.500q3 4 6 2" stroke="#1b1040" stroke-width="1.500" fill="none" stroke-linecap="round"/>
  <path d="M98 40l-13-3M98 43.500l-13 2M128 40l13-3M128 43.500l13 2" stroke="#fff" stroke-width="1.100" opacity=".8" stroke-linecap="round"/><path d="M98 49q12 8 27 1" stroke="#f03a4e" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="112" cy="55" r="4" fill="#ffcf4a"/></svg>`;
}
function dogSVG(c1, c2) {
  return `<svg viewBox="0 0 150 100">${ground(74, 54, 90)}<g class="tail"><path d="M32 42C16 36 12 24 18 14" stroke="${c1}" stroke-width="10" fill="none" stroke-linecap="round"/></g>
  ${legs([[38, 'la', 36], [52, 'lb', 36]], c2)}${L('path', 'd="M29 48C28 30 46 27 66 28C88 26 112 26 110 48C109 66 94 70 68 69C44 70 30 66 29 48z"', c1)}<path d="M48 28C62 25 76 27 78 36C72 48 52 46 48 28z" fill="${c2}" opacity=".8"/>
  ${legs([[88, 'lb', 36], [102, 'la', 36]], c1)}
  ${L('ellipse', 'cx="118" cy="30" rx="19" ry="18"', c1, 'gHead')}${L('ellipse', 'cx="134" cy="38" rx="14" ry="9.500"', c1)}<ellipse cx="135" cy="40" rx="11" ry="6.500" fill="#fff" opacity=".4"/>
  <path d="M106 14C94 14 92 34 98 46C104 50 111 42 111 30C112 22 111 16 106 14z" fill="${c2}"/>
  <ellipse cx="145" cy="34" rx="5" ry="4.200" fill="#1b1040"/><ellipse cx="144" cy="32.500" rx="1.600" ry="1" fill="#fff" opacity=".8"/>${eye(123, 26, 3.8)}<path d="M118 18q5-3 9 0" stroke="${c2}" stroke-width="2.400" fill="none" stroke-linecap="round"/>
  <path d="M133 46q4 11 8 0z" fill="#ff7a8a"/><path d="M128 44q7 5 14 0" stroke="#1b1040" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M101 49q12 8 24-1" stroke="#2f7bff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="114" cy="56" r="4.300" fill="#ffcf4a"/></svg>`;
}
function possumSVG() {
  const c1 = pick(['#a3a1b0', '#988f88', '#b3aaa0']), c2 = '#6e6a78', pk = '#f2a7b5';
  return `<svg viewBox="0 0 160 90">${ground(76, 52, 86)}<g class="tail"><path d="M34 46C10 46 2 20 18 10C28 4 36 12 30 20" stroke="${c2}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M14 14C22 4 36 10 30 20" stroke="${pk}" stroke-width="7" fill="none" stroke-linecap="round"/></g>
  ${legs([[40, 'la', 28], [52, 'lb', 28]], c2, 56)}${L('path', 'd="M34 50C32 30 52 25 74 27C96 24 112 32 111 50C109 68 92 69 72 69C50 69 36 66 34 50z"', c1)}<path d="M50 62C62 69 88 69 100 61C90 56 62 56 50 62z" fill="#f3eeea" opacity=".85"/>
  ${legs([[88, 'lb', 28], [100, 'la', 28]], c1, 56)}
  <path d="M106 13C98 0 88 8 98 24zM124 13C130 -2 142 6 130 22z" fill="${c1}"/><path d="M105 14C100 6 94 10 100 21zM125 14C129 5 136 9 128 19z" fill="${pk}"/>
  ${L('path', 'd="M98 32C98 12 124 8 134 22C141 30 151 35 152 40C151 47 138 51 122 51C106 51 98 44 98 32z"', '#f1ebe6', 'gHead')}<path d="M100 26C104 12 124 10 131 20C120 22 112 26 100 26z" fill="${c1}"/>
  ${eye(112, 31, 4.6)}${eye(129, 30, 4.6)}<ellipse cx="151" cy="39.500" rx="4.600" ry="3.800" fill="${pk}"/><path d="M132 45q8 2 14-2" stroke="#6b4a5c" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M138 40l15 7M138 42l11 9" stroke="#fff" stroke-width="1" opacity=".75"/></svg>`;
}
function frogSVG() {
  const g = pick(['#58c84c', '#41b88c', '#86cf3f']), d = '#23803a';
  return `<svg viewBox="0 0 110 76">${L('ellipse', 'cx="32" cy="55" rx="24" ry="12" transform="rotate(-16 32 55)"', d)}<path d="M18 64q14 8 30 2" stroke="${d}" stroke-width="7" fill="none" stroke-linecap="round"/>${L('path', 'd="M18 52C22 26 50 18 72 26C92 30 100 44 94 56C84 68 34 70 18 52z"', g)}<path d="M48 62C62 68 84 66 93 55C84 48 60 50 48 62z" fill="#f0f7bd"/>
  <ellipse cx="40" cy="36" rx="6" ry="4" fill="${d}" opacity=".6"/><ellipse cx="54" cy="29" rx="5" ry="3.200" fill="${d}" opacity=".6"/><ellipse cx="33" cy="46" rx="4" ry="3" fill="${d}" opacity=".6"/>
  ${[78, 95].map(x => `${L('circle', `cx="${x}" cy="23" r="10"`, g, 'gHead')}<circle cx="${x + 1}" cy="22" r="7" fill="#fff"/><circle cx="${x + 2.500}" cy="22.500" r="4" fill="#1b1040"/><circle cx="${x + 4}" cy="20.500" r="1.400" fill="#fff"/>`).join('')}
  <path d="M74 42q14 10 28-1" stroke="#145228" stroke-width="2.500" fill="none" stroke-linecap="round"/><ellipse cx="76" cy="40" rx="3.500" ry="2.200" fill="#ff8a8a" opacity=".6"/><path d="M66 56L64 68M86 56L90 68" stroke="${d}" stroke-width="7" stroke-linecap="round"/><ellipse cx="66" cy="69" rx="9" ry="4" fill="${d}"/><ellipse cx="93" cy="69" rx="9" ry="4" fill="${d}"/></svg>`;
}
const TYPES = [['cat', 3], ['dog', 3], ['possum', 2], ['frog', 2]].flatMap(([k, n]) => Array(n).fill(k));
const walkers = () => $('#wWalkers').children.length;
function spawnWalker(kind) {
  if (!open) return;
  if (walkers() < 7) {
    kind = kind || pick(TYPES); const [c1, c2] = pick(FUR), h = innerHeight, frog = kind === 'frog';
    const w = Math.round(h * (frog ? rnd(0.1, 0.17) : rnd(0.17, 0.3))), dir = Math.random() < 0.5 ? 1 : -1, speed = frog ? rnd(60, 110) : rnd(70, 150);   // px/s
    const dist = innerWidth + w * 2 + 40, dur = dist / speed, el = document.createElement('div');
    el.className = 'walker ' + kind;
    el.style.cssText = `--w:${w}px;--b:${rnd(9, 19).toFixed(1)}vh;--dur:${dur.toFixed(1)}s;--dir:${dir};--x0:${dir > 0 ? -w - 20 : innerWidth + 20}px;--x1:${dir > 0 ? innerWidth + 20 : -w - 20}px`;
    el.innerHTML = `<div class="flip">${kind === 'cat' ? catSVG(c1, c2) : kind === 'dog' ? dogSVG(c1, c2) : kind === 'possum' ? possumSVG() : frogSVG()}</div>`;
    el.addEventListener('animationend', e => { if (e.target === el) el.remove(); });
    $('#wWalkers').appendChild(el);
  }
  clearTimeout(walkT); walkT = setTimeout(spawnWalker, rnd(2000, 5000));
}

/* ---------- garden: layered grass, flower beds that dip in the middle to frame the Start button, shaded trees, fireflies ---------- */
function buildGarden() {
  const n1 = v => v.toFixed(1); let html = '';
  const grass = (n, grad, hMin, hMax, cls, dur) => {
    let p = ''; for (let i = 0; i < n; i++) { const x = i * 1000 / n + rnd(-4, 4), h = rnd(hMin, hMax), bw = rnd(5, 10), bend = rnd(-16, 16); p += `M${n1(x)} 100Q${n1(x + bend * .2)} ${n1(100 - h * .6)} ${n1(x + bend)} ${n1(100 - h)}Q${n1(x + bw + bend * .3)} ${n1(100 - h * .5)} ${n1(x + bw)} 100z`; }
    return `<svg class="grass ${cls}" style="--sd:${dur}s" viewBox="0 0 1000 100" preserveAspectRatio="none"><path fill="url(#${grad})" d="M0 100V88H1000V100z${p}"/></svg>`;
  };
  // canopy = dark, middle and light leaf clusters, each layer shifted towards the moonlight (upper left) and swaying on its own rhythm
  const tree = (side, cols, blossom) => {
    const puff = (n, cx, cy, rx, ry, r0, r1, col) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, q = Math.sqrt((i + .5) / n); return `<circle cx="${n1(cx + Math.cos(a) * rx * q)}" cy="${n1(cy + Math.sin(a) * ry * q)}" r="${n1(rnd(r0, r1))}" fill="${col}"/>`; }).join('');
    const leaves = (n, rx, ry, dx, dy, cs) => Array.from({ length: n }, () => { const a = rnd(0, 6.28), q = Math.sqrt(Math.random()), x = 160 + dx + Math.cos(a) * rx * q, y = 150 + dy + Math.sin(a) * ry * q; return `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="7" ry="3.200" fill="${pick(cs)}" transform="rotate(${rnd(-60, 60).toFixed(0)} ${n1(x)} ${n1(y)})"/>`; }).join('');
    const bloom = blossom ? Array.from({ length: 46 }, () => { const a = rnd(0, 6.28), q = Math.sqrt(Math.random()), x = 160 + Math.cos(a) * 128 * q, y = 145 + Math.sin(a) * 108 * q, r = rnd(3.4, 5.6), col = pick(['#ffd3e2', '#fff', '#ff9fc0']); return [0, 72, 144, 216, 288].map(t => `<circle cx="${n1(x + Math.cos(t / 57.3) * r)}" cy="${n1(y + Math.sin(t / 57.3) * r)}" r="${n1(r * .72)}" fill="${col}"/>`).join('') + `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r * .5)}" fill="#ffc94f"/>`; }).join('') : '';
    return `<svg class="tree ${side}" viewBox="0 0 320 480"><path d="M134 480C148 452 146 380 142 330C138 290 118 262 92 238L104 230C126 248 140 262 150 282C152 252 150 232 146 200L170 200C170 236 172 254 176 274C188 250 204 236 226 222L236 232C206 256 188 288 184 330C180 384 182 452 200 480C176 472 158 472 134 480z" fill="url(#gBark)"/><path d="M158 460C162 400 160 350 160 300M170 440C172 390 170 350 174 310" stroke="#2c1812" stroke-width="3" opacity=".4" fill="none"/>
      <g class="leafSway">${puff(20, 160, 158, 116, 96, 36, 48, cols[0])}</g><g class="leafSway s2">${puff(20, 152, 144, 100, 82, 26, 38, cols[1])}</g><g class="leafSway s3">${puff(18, 140, 122, 84, 60, 15, 26, cols[2])}${leaves(70, 128, 108, 0, 0, [cols[1], cols[2], cols[3]])}${leaves(34, 84, 60, -24, -34, [cols[3]])}${bloom}</g></svg>`;
  };
  const stem = '#2f9a4c', stemD = '#1c6b3a';
  const petals = (n, rx, ry, dist, col, cy, off = 0) => Array.from({ length: n }, (_, i) => `<ellipse cx="50" cy="${cy - dist}" rx="${rx}" ry="${ry}" fill="${col}" transform="rotate(${n1(i * 360 / n + off)} 50 ${cy})"/>`).join('');
  const core = (r, a, b, cy) => `<circle cx="50" cy="${cy}" r="${r}" fill="${a}"/><circle cx="${50 - r * .22}" cy="${cy - r * .25}" r="${r * .6}" fill="${b}"/>`;
  const flower = (kind, x, h) => {
    const c = pick([['#ff4f9a', '#ff8fc0'], ['#ff6b4a', '#ffa07f'], ['#f03a4e', '#ff7784'], ['#a47bff', '#cbb2ff'], ['#4fb4ff', '#a3dbff']]);
    const head = kind === 'daisy' ? petals(12, 5, 13, 17, '#d9dcf2', 34, 15) + petals(12, 5, 13, 16, '#fff', 34) + core(9.5, '#f0981a', '#ffd451', 34)
      : kind === 'tulip' ? `<path d="M33 36C29 18 35 8 40 5C44 10 47 13 50 16C53 13 56 10 60 5C65 8 71 18 67 36C64 48 36 48 33 36z" fill="${c[0]}"/><path d="M42 40C37 26 43 12 50 5C57 12 63 26 58 40C55 45 45 45 42 40z" fill="${c[1]}"/>`
      : kind === 'sun' ? petals(16, 5.5, 14, 21, '#f0930f', 36, 11) + petals(16, 5, 13, 20, '#ffc928', 36) + core(13.5, '#4a2410', '#7d4620', 36)
      : petals(6, 10.5, 12, 12, c[0], 32, 30) + petals(6, 8, 9.5, 9, c[1], 32) + core(6.5, '#e8920f', '#ffe07a', 32);
    return `<svg class="plant" style="left:${n1(x)}%;height:${n1(h)}vh;--sd:${n1(rnd(2.6, 4.6))}s;--sl:${n1(-rnd(0, 4))}s" viewBox="0 0 100 170"><path d="M50 172C47 130 54 90 50 40" stroke="${stemD}" stroke-width="6" fill="none"/><path d="M49 172C46 130 53 90 49 40" stroke="${stem}" stroke-width="3.400" fill="none"/><path d="M50 138Q22 130 14 98Q44 104 50 138z" fill="${stemD}"/><path d="M50 138Q26 124 14 98Q42 108 50 138z" fill="${stem}"/><path d="M51 116Q78 108 86 78Q58 84 51 116z" fill="${stemD}"/><path d="M51 116Q74 102 86 78Q60 88 51 116z" fill="${stem}"/><g class="nod">${head}</g></svg>`;
  };
  const shrub = (x, h) => { const b = (n, dx, dy, r0, r1, col) => Array.from({ length: n }, (_, i) => `<circle cx="${n1(70 + dx + Math.cos(i * 2.4) * 46 * Math.sqrt(i / n))}" cy="${n1(58 + dy + Math.sin(i * 2.4) * 24 * Math.sqrt(i / n))}" r="${n1(rnd(r0, r1))}" fill="${col}"/>`).join(''), f = pick(['#ff8fc0', '#fff', '#ffd451']);
    return `<svg class="plant slow" style="left:${n1(x)}%;height:${n1(h)}vh;--sd:${n1(rnd(4, 6))}s;--sl:${n1(-rnd(0, 4))}s" viewBox="0 0 140 100">${b(12, 0, 6, 20, 26, '#14532f')}${b(12, -3, -2, 14, 20, '#23804a')}${b(10, -9, -12, 7, 12, '#49ab5c')}${Array.from({ length: 10 }, (_, i) => `<circle cx="${n1(rnd(28, 112))}" cy="${n1(rnd(30, 76))}" r="4" fill="${f}"/>`).join('')}</svg>`; };
  const fern = (x, h) => { const fr = [-64, -42, -20, 4, 26, 46, 66].map(a => { let lv = ''; for (let k = 2; k < 11; k++) { const y = 100 - k * 8.4, w = (12 - k) * 1.5 + 3; lv += `M60 ${y}q${w} -3 ${w * 1.3} -${w * .8}q-${w} -1 -${w * 1.3} ${w * .8}M60 ${y}q-${w} -3 -${w * 1.3} -${w * .8}q${w} -1 ${w * 1.3} ${w * .8}`; } return `<g transform="rotate(${a} 60 100)"><path d="M60 100V14" stroke="#1c6b3a" stroke-width="2"/><path d="${lv}" fill="${a % 4 ? '#3aa055' : '#2a8548'}"/></g>`; }).join('');
    return `<svg class="plant slow" style="left:${n1(x)}%;height:${n1(h)}vh;--sd:${n1(rnd(3.4, 5))}s;--sl:${n1(-rnd(0, 4))}s" viewBox="0 0 120 104">${fr}</svg>`; };
  html += tree('l', ['#14512f', '#237a43', '#44a455', '#8ed162'], false) + tree('r', ['#1a5540', '#2a7f58', '#4dab70', '#9fdc8a'], true) + grass(120, 'gGrassA', 30, 78, 'g1', 5.5);
  // height profile: tall at the edges, low in the centre where the Start button sits
  const prof = x => .5 + .5 * Math.pow(Math.abs(x - 50) / 50, .8);
  [4, 20, 31, 68, 80, 95].forEach(x => { html += shrub(x + rnd(-2, 2), 13 * prof(x) + 3); }); [13, 26, 73, 87].forEach(x => { html += fern(x + rnd(-2, 2), 19 * prof(x)); });
  const kinds = ['daisy', 'tulip', 'sun', 'cosmos', 'daisy', 'tulip', 'cosmos'];
  for (let i = 0; i < 30; i++) { const x = 1.5 + i * 3.35 + rnd(-.9, .9); html += flower(kinds[i % 7], x, (kinds[i % 7] === 'sun' ? 29 : rnd(17, 25)) * prof(x)); }
  html += grass(130, 'gGrassB', 30, 80, 'g2', 4.2) + grass(170, 'gGrassC', 30, 85, 'g3', 3.4);
  $('#wGarden').innerHTML = html;
  $('#wFlies').innerHTML = Array.from({ length: 22 }, () => `<i style="left:${n1(rnd(2, 98))}%;top:${n1(rnd(52, 94))}%;--x:${n1(rnd(-9, 9))}vw;--y:${n1(rnd(-14, 4))}vh;--t:${n1(rnd(7, 14))}s;--d:${n1(-rnd(0, 14))}s;--b:${n1(rnd(1.6, 3.4))}s"></i>`).join('');
}

/* ---------- space scene (top half): stars, planets, moon, shooting stars, rocket, UFO ---------- */
function startSpace() {
  cancelAnimationFrame(spaceRaf);
  const cv = $('#wSpace'), dpr = Math.min(2, devicePixelRatio || 1, 2200 / innerWidth); let w = innerWidth, h = innerHeight;
  const size = () => { w = innerWidth; h = innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); };
  size(); const c = cv.getContext('2d'), stars = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.pow(Math.random(), 1.3) * 0.56, r: rnd(0.5, 2.1), p: rnd(0, 6.28), s: rnd(0.8, 3), v: rnd(0.002, 0.012) }));
  let shoot = [], nextShoot = 1.5, rocket = null, nextRocket = 4, trail = [];
  const t0 = performance.now(), ring = (rx, ry, a, b) => { c.beginPath(); c.ellipse(0, 0, rx, ry, 0, a, b); c.stroke(); };
  function frame(now) {
    const t = (now - t0) / 1000; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); const U = Math.min(w, h);
    [[0.2, 0.2, 0xff4fa3, 0.12], [0.72, 0.3, 0x6fd3ff, 0.1], [0.5, 0.08, 0xb388ff, 0.12]].forEach(([x, y, col, a], i) => {
      const cx = (x + Math.sin(t * 0.05 + i) * 0.04) * w, cy = (y + Math.cos(t * 0.06 + i) * 0.03) * h, g = c.createRadialGradient(cx, cy, 0, cx, cy, U * 0.55);
      g.addColorStop(0, `rgba(${col >> 16},${(col >> 8) & 255},${col & 255},${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h * 0.75); });
    stars.forEach(s => { s.x -= s.v * 0.01; if (s.x < 0) s.x += 1; const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.s + s.p))) * Math.max(0, 1 - s.y / 0.58); c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * w, s.y * h, s.r * (U / 700), 0, 7); c.fill(); }); c.globalAlpha = 1;
    c.save(); c.translate(w * 0.915 + Math.sin(t * 0.08) * w * 0.008, h * 0.15 + Math.cos(t * 0.1) * h * 0.008); c.rotate(-0.38); const pr = U * 0.072;
    c.lineWidth = pr * 0.16; c.strokeStyle = 'rgba(255,214,150,.75)'; ring(pr * 1.9, pr * 0.5, Math.PI, 7);
    let g = c.createRadialGradient(-pr * 0.35, -pr * 0.35, pr * 0.1, 0, 0, pr); g.addColorStop(0, '#ffd79a'); g.addColorStop(0.55, '#ff9a5c'); g.addColorStop(1, '#a43b6a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, pr, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,40,70,.28)'; c.lineWidth = pr * 0.1; [-0.35, 0.05, 0.4].forEach(y => { c.beginPath(); c.moveTo(-Math.sqrt(1 - y * y) * pr, y * pr); c.lineTo(Math.sqrt(1 - y * y) * pr, y * pr); c.stroke(); });
    c.strokeStyle = 'rgba(255,214,150,.9)'; c.lineWidth = pr * 0.16; ring(pr * 1.9, pr * 0.5, 0, Math.PI); c.restore();
    c.save(); c.translate(w * 0.79, h * 0.07 + Math.sin(t * 0.2) * 5); const br = U * 0.022; g = c.createRadialGradient(-br * 0.3, -br * 0.3, 1, 0, 0, br); g.addColorStop(0, '#bfeaff'); g.addColorStop(1, '#2b5fe0'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, br, 0, 7); c.fill(); c.restore();
    c.save(); c.translate(w * 0.085, h * 0.14); const mr = U * 0.05; g = c.createRadialGradient(0, 0, mr, 0, 0, mr * 2.6); g.addColorStop(0, 'rgba(255,248,200,.35)'); g.addColorStop(1, 'rgba(255,248,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, mr * 2.6, 0, 7); c.fill();
    c.fillStyle = '#fff6cf'; c.beginPath(); c.arc(0, 0, mr, 0, 7); c.fill(); c.fillStyle = 'rgba(190,175,120,.45)'; [[-.3, -.2, .2], [.25, .15, .27], [-.1, .45, .13], [.4, -.35, .12]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x * mr, y * mr, r * mr, 0, 7); c.fill(); }); c.restore();
    if (t > nextShoot) { nextShoot = t + rnd(1.6, 4.5); shoot.push({ x: rnd(0.2, 1) * w, y: rnd(0.02, 0.3) * h, vx: -rnd(500, 800), vy: rnd(160, 320), l: 0 }); }
    shoot = shoot.filter(s => s.l < 1.1); shoot.forEach(s => { s.l += 0.016; s.x += s.vx * 0.016; s.y += s.vy * 0.016; const gr = c.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = gr; c.lineWidth = 2.5; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12); c.stroke(); });
    if (!rocket && t > nextRocket) rocket = { t0: t, dir: Math.random() < 0.5 ? 1 : -1, y: rnd(0.12, 0.32) };
    if (rocket) { const k = (t - rocket.t0) / 9; if (k > 1) { rocket = null; nextRocket = t + rnd(8, 15); } else {
      const x = (rocket.dir > 0 ? -0.1 + 1.2 * k : 1.1 - 1.2 * k) * w, y = (rocket.y + Math.sin(k * 6) * 0.03 - k * 0.05) * h, ang = Math.atan2((Math.cos(k * 6) * 0.18 - 0.05) * h, rocket.dir * 1.2 * w);
      trail.push({ x, y, a: 1 }); const rs = U * 0.075;
      c.save(); c.translate(x, y); c.rotate(ang);
      const fl = 0.7 + 0.3 * Math.sin(t * 40); c.fillStyle = '#ffb52e'; c.beginPath(); c.moveTo(-rs * 0.5, 0); c.lineTo(-rs * (0.9 + 0.5 * fl), -rs * 0.12); c.lineTo(-rs * (0.9 + 0.5 * fl), rs * 0.12); c.closePath(); c.fill();
      c.fillStyle = '#ff5c5c'; c.beginPath(); c.moveTo(-rs * 0.3, -rs * 0.18); c.lineTo(-rs * 0.55, -rs * 0.42); c.lineTo(-rs * 0.1, -rs * 0.18); c.closePath(); c.moveTo(-rs * 0.3, rs * 0.18); c.lineTo(-rs * 0.55, rs * 0.42); c.lineTo(-rs * 0.1, rs * 0.18); c.closePath(); c.fill();
      c.fillStyle = '#f4f4ff'; c.beginPath(); c.moveTo(rs * 0.6, 0); c.quadraticCurveTo(rs * 0.2, -rs * 0.22, -rs * 0.45, -rs * 0.17); c.lineTo(-rs * 0.45, rs * 0.17); c.quadraticCurveTo(rs * 0.2, rs * 0.22, rs * 0.6, 0); c.fill();
      c.fillStyle = '#ff5c5c'; c.beginPath(); c.moveTo(rs * 0.6, 0); c.quadraticCurveTo(rs * 0.42, -rs * 0.15, rs * 0.3, -rs * 0.19); c.lineTo(rs * 0.3, rs * 0.19); c.quadraticCurveTo(rs * 0.42, rs * 0.15, rs * 0.6, 0); c.fill();
      c.fillStyle = '#6fd3ff'; c.strokeStyle = '#8890b8'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, rs * 0.1, 0, 7); c.fill(); c.stroke(); c.restore(); } }
    trail = trail.filter(p => p.a > 0.02); trail.forEach(p => { p.a *= 0.94; c.globalAlpha = p.a * 0.6; c.fillStyle = '#ffd27a'; c.beginPath(); c.arc(p.x, p.y, 4 * p.a + 1, 0, 7); c.fill(); }); c.globalAlpha = 1;
    const ux = w * (0.5 + 0.36 * Math.sin(t * 0.12)), uy = h * 0.06 + Math.sin(t * 1.4) * 7, us = U * 0.05;
    c.save(); c.translate(ux, uy); c.rotate(Math.sin(t * 1.4) * 0.06);
    const beam = 0.5 + 0.5 * Math.sin(t * 0.8); if (beam > 0.35) { g = c.createLinearGradient(0, us * 0.3, 0, us * 3.2); g.addColorStop(0, `rgba(160,255,200,${0.35 * beam})`); g.addColorStop(1, 'rgba(160,255,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-us * 0.35, us * 0.3); c.lineTo(us * 0.35, us * 0.3); c.lineTo(us * 1.1, us * 3.2); c.lineTo(-us * 1.1, us * 3.2); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(150,230,255,.8)'; c.beginPath(); c.ellipse(0, -us * 0.12, us * 0.42, us * 0.4, 0, Math.PI, 0); c.fill();
    g = c.createLinearGradient(0, -us * 0.2, 0, us * 0.3); g.addColorStop(0, '#d8dcf5'); g.addColorStop(1, '#6a70a0'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, us, us * 0.28, 0, 0, 7); c.fill();
    for (let i = -2; i <= 2; i++) { c.fillStyle = (Math.floor(t * 4) + i) % 2 ? '#ffd23f' : '#ff4fa3'; c.beginPath(); c.arc(i * us * 0.38, us * 0.04, us * 0.07, 0, 7); c.fill(); } c.restore();
    spaceRaf = requestAnimationFrame(frame);
  }
  onresize = size; spaceRaf = requestAnimationFrame(frame);
}

/* ---------- open / close ---------- */
function openWelcome() {
  open = true; W.classList.remove('leaving'); W.hidden = false; document.body.classList.add('welcoming');
  startLabel(started ? 'Back to the game' : 'Start');
  clearTimeout(M.offT); startMusic(); startSpace(); clearTimeout(walkT); $('#wWalkers').innerHTML = ''; spawnWalker(); setTimeout(spawnWalker, 900);
  document.dispatchEvent(new Event('welcome:open'));
}
// The hand-over, in ms after pressing Start. Garden and title drift away -> fade to black -> the clubhouse picture fades up from black ->
// the game arrives piece by piece (the piece timings are the --at values in welcome.css) -> music fades last.
const ARRIVE = { gone: 3900, dress: 6800, numbers: 10800, done: 15100, music: 10500, musicFade: 5 };
let steps = [], arriveT0 = 0;
function enterGame() {
  if (!open) return;
  if (!started && window.SFX) { SFX.play('start'); if (M.a && !M.a.paused) fadeTo(0.4, 1.2); }   // soothing chime, music dips so it can be heard
  open = false; started = true; arriveT0 = performance.now();
  { const bg = $('#bg'); bg.classList.remove('zoom'); void bg.offsetWidth; bg.classList.add('zoom'); }   // restart the background's slow zoom
  const app = $('#app'), b = document.body, at = (ms, fn) => steps.push(setTimeout(fn, ms));
  clearTimeout(walkT); W.classList.add('leaving'); app.classList.add('enter'); b.classList.add('arriving', 'bare'); b.classList.remove('welcoming');
  document.querySelectorAll('.num').forEach((e, i) => { e.style.animation = `numIn .7s cubic-bezier(.2,1.25,.4,1) ${ARRIVE.numbers + (i % 15) * 55 + Math.floor(i / 15) * 190}ms both`; });
  at(ARRIVE.gone, () => { W.hidden = true; W.classList.remove('leaving'); cancelAnimationFrame(spaceRaf); $('#wWalkers').innerHTML = ''; });
  at(ARRIVE.dress, () => b.classList.remove('bare'));                       // the picture softens so the game can sit on top of it
  at(ARRIVE.done, finishArrival);
  clearTimeout(M.offT); if (M.a && !M.a.paused) M.offT = setTimeout(() => fadeTo(0, ARRIVE.musicFade, () => M.a.pause()), ARRIVE.music);
  if (window.bouquet) bouquet.play({ delay: 2.4 });      // flowers grow as the last of the welcome leaves, and shrink back as the clubhouse fades up
  document.dispatchEvent(new Event('welcome:start'));
}
function finishArrival() {
  steps.forEach(clearTimeout); steps = []; if (window.bouquet) bouquet.stop(); W.hidden = true; W.classList.remove('leaving'); cancelAnimationFrame(spaceRaf); $('#wWalkers').innerHTML = '';
  document.body.classList.remove('arriving', 'bare'); $('#app').classList.remove('enter'); document.querySelectorAll('.num').forEach(e => e.style.animation = '');
}
// in a hurry? any key or tap during the arrival jumps straight to the finished game
const hurry = e => { if (document.body.classList.contains('arriving') && !e.repeat && performance.now() - arriveT0 > 700) { e.preventDefault(); finishArrival(); } };
addEventListener('keydown', hurry); addEventListener('pointerdown', hurry);
$('#wStart').onclick = enterGame;
$('#btnHome').onclick = () => { if (!window.bouquet) openWelcome(); else if (!bouquet.busy) bouquet.play({ dim: true, onPeak: openWelcome }); };
addEventListener('keydown', e => { if (open && (e.key === 'Enter' || e.key === ' ') && !e.target.matches('input')) { e.preventDefault(); enterGame(); } });
addEventListener('beforeunload', () => { try { M.a && M.a.pause(); } catch (e) {} });
// first visit
buildGarden(); startLabel('Start'); startSpace(); setTimeout(spawnWalker, 2500); setTimeout(spawnWalker, 6000); startMusic();
})();
