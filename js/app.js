(() => {
'use strict';
const CFG = window.BINGO_CONFIG || {};
const AS = window.BINGO_ASSETS || { images: {}, videos: {}, sounds: {} };
const IMG = AS.images || {}, VID = AS.videos || {};
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const LET = 'BINGO';
const letterOf = n => LET[Math.floor((n - 1) / 15)];
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const DEFAULTS = { sfx: 0.8, musicVol: 0.35, master: 1, voice: true, voiceSet: 'jenny', caption: true, machine: true, musicOn: false, voiceName: '', voiceRate: 0.75, autoSecs: 22, bgMedia: true, pattern: 'any-line' };
let ST = Object.assign({}, DEFAULTS);
try { Object.assign(ST, JSON.parse(localStorage.getItem('dwgbingo') || '{}')); } catch (e) {}
ST.autoSecs = Math.max(20, +ST.autoSecs || 22);  // machine 7s + ball reveal ~7s + voice, so each call needs ~20s
const save = () => { try { localStorage.setItem('dwgbingo', JSON.stringify(ST)); } catch (e) {} };

const G = { pool: [], called: [], calledSet: new Set(), current: null, won: false, autoTimer: null };
const patternNow = () => PATTERNS.find(p => p.id === ST.pattern) || PATTERNS[0];

/* ---------------- helpers ---------------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
const ballHTML = (n, cls = '') => n
  ? `<div class="ball ${cls}" data-l="${letterOf(n)}"><div class="disc"><span>${n}</span></div></div>`
  : `<div class="ball empty ${cls}"><div class="disc"><span>?</span></div></div>`;
// display lettering: each character is a dark extruded letter with a gradient face on top (see .lx in style.css)
const lxHTML = txt => [...txt].map(ch => ch === ' ' ? ' ' : `<span class="lx" data-ch="${escapeHTML(ch)}">${escapeHTML(ch)}</span>`).join('');
// sliders show a gold fill up to the handle
const paintRange = window.paintRange = el => el.style.setProperty('--p', (100 * (el.value - el.min) / (el.max - el.min)) + '%');
addEventListener('input', e => { if (e.target.type === 'range') paintRange(e.target); }, true);
function miniHTML(grid, free = true) {
  return grid.map((row, r) => row.map((on, c) => `<i class="${on ? 'on' : ''}${free && r === 2 && c === 2 && !on ? ' free' : ''}"></i>`).join('')).join('');
}
// "7 lucky.mp3" -> 7   (number-specific media)
function byNumber(list) {
  const map = {};
  (list || []).forEach(u => {
    const m = decodeURIComponent(u.split('/').pop()).match(/^(\d{1,2})(?!\d)/);
    if (m) (map[+m[1]] = map[+m[1]] || []).push(u);
  });
  return map;
}
const ballImgs = byNumber(IMG.ball), ballVids = byNumber(VID.ball), ballSnds = byNumber((AS.sounds || {}).ball);
// Recorded caller voices replace the computer voice. Files in Assets\Sound\voice\<setId>\<n>.wav belong to that voice choice;
// loose files directly in Assets\Sound\voice are used by any choice that has no recording of its own.
const VOICE_SETS = CFG.voiceSets || [{ id: 'voice1', label: 'Voice', match: null, pitch: 1 }];
const voiceFileSets = (() => {
  const per = {}, loose = [];
  ((AS.sounds || {}).voice || []).forEach(u => { const m = u.match(/\/voice\/([^/]+)\/[^/]+$/); if (m) (per[m[1].toLowerCase()] = per[m[1].toLowerCase()] || []).push(u); else loose.push(u); });
  const out = { '*': byNumber(loose) }; Object.keys(per).forEach(k => out[k] = byNumber(per[k])); return out;
})();
const voiceSetNow = () => VOICE_SETS.find(v => v.id === ST.voiceSet) || VOICE_SETS[0];
const recordedFor = n => (voiceFileSets[voiceSetNow().id] || {})[n] || voiceFileSets['*'][n];
const DIGIT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const digitWords = n => [...String(n)].map(d => DIGIT_WORDS[d]).join(' and ');
function announce(n) {
  if (!ST.voice) return false;
  const rec = recordedFor(n);
  if (rec) {   // recorded caller: keep the text up until the recording finishes
    const a = SFX.playUrl(pick(rec), true);
        return false;
  }
  // Script, 3 parts:  "54"  ...  the line  ...  "five and four.  54"
  const call = callFor(n), pause = CFG.pauseAfterNumber ?? 1200;
  const parts = [{ text: String(n), pause }];
  if (call) parts.push({ text: call, pause: Math.round(pause * 0.8) });
  parts.push({ text: n > 9 ? `${digitWords(n)}. ${n}` : String(n), pause: 0 });
  SFX.speakSeq(parts, +ST.voiceRate);
  return true;
}

/* ---------------- game state ---------------- */
function newGame() {
  stopAuto();
  G.pool = shuffle(Array.from({ length: 75 }, (_, i) => i + 1));
  G.called = []; G.calledSet = new Set(); G.current = null; G.won = false;
  cancelMachine(); clearTimeout(G.celTimer); stopDancers(); confettiBehindText(false);
  G.pool = shuffle(Array.from({ length: 75 }, (_, i) => i + 1));   // (cancelMachine may have put a ball back)
  SFX.stopClips(0.4); $('#overlay').hidden = true; stopOverlayMedia();
  buildBoard(); renderBall(); renderRecent(); renderStats();
}

/* ---------------- rendering ---------------- */
function buildBoard() {
  const b = $('#board'); b.innerHTML = '';
  for (let r = 0; r < 5; r++) {
    b.insertAdjacentHTML('beforeend', `<div class="rowhd" data-l="${LET[r]}">${LET[r]}</div>`);
    for (let i = 1; i <= 15; i++) { const n = r * 15 + i; b.insertAdjacentHTML('beforeend', `<div class="num" data-l="${LET[r]}" id="n${n}">${n}</div>`); }
  }
}
const callFor = n => (window.BINGO_CALLS || [])[n - 1] || '';
function renderBall(animate) {
  const wrap = $('#bigBall'); wrap.innerHTML = ballHTML(G.current);
  clearTimeout(renderBall.t); clearTimeout(renderBall.t2); clearTimeout(renderBall.t3); clearTimeout(renderBall.t4);
  if (renderBall.dim) renderBall.dim.cancel(); if (renderBall.fade) renderBall.fade.cancel(); $('#dim').hidden = true; $('#caption').hidden = true; $('#ballWrap').style.zIndex = '';
  if (G.current && animate) flyIn($('.ball', wrap));
  if (!G.current) setNow(null); else $('#now').classList.add('wait');   // the old rhyme fades back until the new one is read out
}
// Caller's panel: the rhyme stays up here after the caption has gone, so latecomers can still read it
function setNow(n) {
  const el = $('#now'); el.className = ''; void el.offsetWidth;
  if (n) { el.dataset.l = letterOf(n); el.innerHTML = `<i class="bar"></i><div class="say">${escapeHTML((ST.caption && callFor(n)) || 'Number ' + n)}</div>`; }
  else { delete el.dataset.l; el.innerHTML = '<i class="bar"></i><div><div class="say">Eyes down!</div><div class="sub">Cards ready? Call the first ball to begin.</div></div>'; }
  el.className = 'in';
  fitNow();
}
// long rhymes shrink until they sit inside their box; short ones keep the full size
function fitNow() {
  const box = $('#now'), say = box.querySelector('.say'); if (!say) return;
  say.style.fontSize = ''; const sub = box.querySelector('.sub');
  let size = parseFloat(getComputedStyle(say).fontSize);
  while (size > 14 && box.clientHeight && (say.offsetHeight + (sub ? sub.offsetHeight * 1.5 : 0) > box.clientHeight || say.scrollWidth > say.clientWidth + 1)) say.style.fontSize = (size -= 2) + 'px';
}
addEventListener('resize', fitNow);
// same for the caption under the huge ball: it must not grow up over the ball or off the screen
function fitCaption(cap) {
  cap.style.fontSize = ''; let size = parseFloat(getComputedStyle(cap).fontSize);
  while (size > 18 && cap.offsetHeight > innerHeight * 0.155) cap.style.fontSize = (size -= 2) + 'px';
}
const escapeHTML = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// New ball appears huge in the middle of the screen, holds, then glides slowly back into its spot.
// Timings (ms): grow in -> sit HUGE for ~3s with rings + sparkles -> glide home for ~3s.
const FLY = { intro: 700, hold: 3000, glide: 3000 };
function flyIn(b) {
  const r = b.getBoundingClientRect(); if (!r.width) return;       // caller view hidden
  const total = FLY.intro + FLY.hold + FLY.glide;
  // as large as fits inside the window, sitting a little high so the number/rhyme text has room underneath
  const big = Math.min(innerWidth * 0.86, innerHeight * 0.8), cy = innerHeight * 0.42;
  const s = big / r.width;
  const mv = `translate(${innerWidth / 2 - (r.left + r.width / 2)}px,${cy - (r.top + r.height / 2)}px)`;
  const dim = $('#dim');
  dim.innerHTML = '<div class="rays"></div>'; dim.dataset.l = letterOf(G.current);   // light rays in the ball's colour
  dim.hidden = false;
  $('#ballWrap').style.zIndex = 15;        // lift the whole ball above the dim layer so it stays bright
  b.style.zIndex = 15;
  const o = t => t / total, from = G.fromR ? G.fromR * 2 / r.width : s * .1;         // picks up exactly where the ball machine lifted the ball to
  const kf = [{ transform: `${mv} scale(${from}) rotate(${G.fromR ? 0 : -240}deg)`, opacity: G.fromR ? 1 : 0, offset: 0, easing: 'cubic-bezier(.2,1.25,.4,1)' },
              { transform: `${mv} scale(${s}) rotate(0deg)`, opacity: 1, offset: o(FLY.intro), easing: 'ease-in-out' }];
  G.fromR = 0;
  // slow breathing while it sits there
  for (let t = 1000, up = true; t < FLY.hold; t += 1000, up = !up)
    kf.push({ transform: `${mv} scale(${s * (up ? 1.03 : 1)}) rotate(0deg)`, opacity: 1, offset: o(FLY.intro + t), easing: 'ease-in-out' });
  kf.push({ transform: `${mv} scale(${s}) rotate(0deg)`, opacity: 1, offset: o(FLY.intro + FLY.hold), easing: 'cubic-bezier(.6,0,.15,1)' });
  kf.push({ transform: 'translate(0px,0px) scale(1) rotate(360deg)', opacity: 1, offset: 1 });   // glide home with a spin
  addIdleFx(b);   // rings + sparkles are children of the ball, so they move with it the whole way home
  b.animate(kf, { duration: total }).onfinish = () => { b.style.zIndex = ''; $('#ballWrap').style.zIndex = ''; addIdleFx(b, true); };
  renderBall.dim = dim.animate([
    { opacity: 0 }, { opacity: 1, offset: o(FLY.intro) }, { opacity: 1, offset: o(FLY.intro + FLY.hold) }, { opacity: 0 }
  ], { duration: total });
  renderBall.dim.onfinish = () => { dim.hidden = true; };
  confetti.burst(60);
  // the number + rhyme text and the voice come in later (see callBall / showCaption)
  renderBall.t = setTimeout(() => SFX.play('ballglide', FLY.glide / 1000), FLY.intro + FLY.hold);
  renderBall.t2 = setTimeout(fadeCaption, total + CAP_LINGER);
}
// ~2s after the ball has grown big: pop up the (large) number + rhyme text, and the voice says the same words
const CAP_AT = FLY.intro + 900;
const CAP_LINGER = 2000;   // ms the number + rhyme text stays up after the ball has landed back on the left
function fadeCaption() {
  const cap = $('#caption'); if (cap.hidden) return;
  renderBall.fade = cap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
  renderBall.t3 = setTimeout(() => { cap.hidden = true; renderBall.fade.cancel(); }, 620);
}
function showCaption(n) {
  const cap = $('#caption'), call = callFor(n);
  clearTimeout(renderBall.t3); setNow(n);
  if (!ST.caption || !call) { cap.hidden = true; return; }
  cap.dataset.l = letterOf(n); cap.innerHTML = `<b>${n}</b><span>${escapeHTML(call)}</span>`;
  cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = '';   // replay the pop
  cap.hidden = false;
  fitCaption(cap);
  // with no voice (or a recorded file) nothing reports when speech ends, so time it out
  if (!ST.voice) renderBall.t3 = setTimeout(() => { cap.hidden = true; }, 9000);
  else if (recordedFor(n)) renderBall.t3 = setTimeout(() => { cap.hidden = true; }, 14000);   // safety; normally hidden when the recording ends
}
// While the ball waits for the next call: pulsing rings, a sparkle ring that keeps orbiting, and a gentle bob.
function addIdleFx(b, bob) {
  if (!b.isConnected) return;
  if (bob) { b.classList.add('idle'); return; }
  const cols = ['#ffcf4a', '#ffffff', '#ff8fc4', '#ffcf4a', '#9fe0ff']; let dots = '';
  for (let i = 0; i < 15; i++) dots += `<i style="--s:${[6.5, 3, 4.4][i % 3]}cqw;--c:${cols[i % cols.length]};--d:${(-i * 0.37).toFixed(2)}s;transform:rotate(${i * 24}deg) translateY(-${[54, 57, 53][i % 3]}cqw)"></i>`;
  b.insertAdjacentHTML('beforeend', `<b class="fxring"></b><b class="fxring f2"></b><div class="fxorbit">${dots}</div>`);
}
function renderRecent() {
  const prev = G.called.slice(0, -1).slice(-8).reverse();
  $('#recent').innerHTML = prev.length ? prev.map(n => ballHTML(n)).join('') : `<div class="none">${'<i></i>'.repeat(8)}</div>`;
}
function renderStats() {
  const n = G.called.length;
  if (!$('#stats .track')) $('#stats').innerHTML = '<div><b></b>called</div><div class="track"><i></i></div><div><b></b>to go</div>';
  const [a, z] = $$('#stats b'); a.textContent = n; z.textContent = 75 - n; $('#stats .track i').style.transform = `scaleX(${n / 75})`;
  $$('.num.last').forEach(e => e.classList.remove('last'));
  G.called.forEach(n => $('#n' + n).classList.add('called'));
  if (G.current) $('#n' + G.current).classList.add('last');
}
function renderPattern() {
  const p = patternNow();
  $$('#gallery button').forEach(b => b.classList.toggle('sel', b.dataset.id === p.id));
}

/* ---------------- calling ---------------- */
function callBall() {
  SFX.unlock();
  if (G.busy) return;                                  // the ball machine is still turning
  if (G.won && !$('#overlay').hidden) return;
  if (!G.pool.length) { toast('All 75 balls have been called!'); stopAuto(); return; }
  const n = G.pool.pop();
  if (ST.machine !== false) { G.busy = true; G.pending = n; clearTimeout(renderBall.t4); $('#caption').hidden = true; runMachine(n, () => { G.busy = false; G.pending = null; revealBall(n); }); }
  else revealBall(n);
}
/* ---- bingo ball machine: balls tumble in a cage for ~7s with a rolling sound, then the ball is revealed ---- */
const MACH = { total: 7000, lead: 400, calm: 1800, fadeOut: 1000 };   // ms: sound starts first (lead), balls roll, then slow down for the last `calm` ms and pause; sound fades out after
const soundFile = re => (((window.BINGO_ASSETS || {}).sounds || {}).celebrate || []).find(u => re.test(u));
function cancelMachine() {
  const m = runMachine.cur; if (!m) return;
  cancelAnimationFrame(m.raf); clearTimeout(m.t); clearTimeout(m.t2); runMachine.cur = null;
  if (m.snd) m.snd.stop(0.4);
  $('#machine').classList.remove('on');
  if (G.pending) { G.pool.push(G.pending); G.pending = null; }
  G.busy = false;
}
function runMachine(n, done) {
  const wrap = $('#machine'), cv = $('#mcv'), dpr = Math.min(2, devicePixelRatio || 1, 2200 / innerWidth), W = innerWidth, H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const R = Math.min(W * 0.46, H * 0.36), cx = W / 2, cy = H * 0.45, r = R * 0.15;
  const css = getComputedStyle(document.documentElement), cols = ['B', 'I', 'N', 'G', 'O'].map(l => css.getPropertyValue('--' + l).trim() || '#ffd23f');
  const nums = shuffle(Array.from({ length: 75 }, (_, i) => i + 1).filter(x => x !== n)).slice(0, 21); nums.push(n);
  const balls = nums.map((num, i) => { const a = Math.random() * Math.PI, d = Math.random() * R * 0.5; return { num, x: cx + Math.cos(a) * d * 1.2, y: cy + R * 0.2 + Math.sin(a) * d * 0.6, vx: 0, vy: 0, rot: Math.random() * 6.28, mine: num === n }; });
  const url = soundFile(/bingoballs/i), m = { raf: 0, t: 0, snd: null };
  runMachine.cur = m;
  wrap.classList.add('on');
  if (url) m.snd = SFX.playClip(url, { gain: 0.65, fadeIn: 0.9, loop: true });
  const t0 = performance.now(); let last = t0, spin = 0;
  const FONT = getComputedStyle(document.body).fontFamily, LIFT = 550;   // LIFT: for the last moments the chosen ball rises out of the cage
  const tint = (hex, k) => { const v = parseInt(hex.slice(1), 16), m = k > 0 ? 255 : 0, q = Math.abs(k), p = [v >> 16, (v >> 8) & 255, v & 255].map(x => Math.round(x + (m - x) * q)); return `rgb(${p})`; };
  const lin = (x0, y0, x1, y1, ...st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
  const brass = (x0, x1) => lin(x0, 0, x1, 0, [0, '#8a4d0c'], [.22, '#ffd873'], [.4, '#fff6cf'], [.62, '#f0a52c'], [1, '#7a3f08']);
  function drawBall(b, x, y, rr, glow) {
    const col = colOf(b.num); c.save(); c.translate(x, y);
    if (glow) { c.shadowColor = '#ffd873'; c.shadowBlur = rr * 1.8 * glow; }
    let g = c.createRadialGradient(-rr * .34, -rr * .5, rr * .05, 0, 0, rr); g.addColorStop(0, tint(col, .65)); g.addColorStop(.4, col); g.addColorStop(1, tint(col, -.45));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr, 0, 7); c.fill(); c.shadowBlur = 0;
    c.save(); c.rotate(b.rot); c.fillStyle = '#fbf9ff'; c.beginPath(); c.arc(0, 0, rr * .68, 0, 7); c.fill(); c.lineWidth = rr * .05; c.strokeStyle = tint(col, -.3); c.stroke();
    c.fillStyle = '#170b38'; c.font = '700 ' + (rr * .88).toFixed(1) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.num, 0, rr * .06); c.restore();
    g = c.createRadialGradient(-rr * .3, -rr * .62, 0, -rr * .3, -rr * .62, rr * .55); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rr * .98, 0, 7); c.fill(); c.restore();
  }
  // the cage turns on a horizontal axle: each wire runs pole to pole; the far half is drawn behind the balls, the near half in front
  function wires(front) {
    c.lineCap = 'round';
    for (let k = 0; k < 14; k++) { const a = spin * .8 + k * Math.PI / 7, z = Math.cos(a), y = Math.sin(a); if ((z > 0) !== front) continue;
      c.lineWidth = R * (front ? .016 : .011); c.strokeStyle = front ? `rgba(255,226,150,${.35 + .5 * z})` : 'rgba(190,150,110,.35)';
      c.beginPath(); c.ellipse(cx, cy, R, Math.abs(y) * R, 0, y > 0 ? 0 : Math.PI, y > 0 ? Math.PI : 2 * Math.PI); c.stroke(); }
    [-.62, 0, .62].forEach(p => { const h = Math.sqrt(1 - p * p) * R; c.lineWidth = R * (front ? .02 : .012); c.strokeStyle = front ? 'rgba(255,214,120,.8)' : 'rgba(170,130,90,.4)';
      c.beginPath(); c.ellipse(cx + p * R, cy, R * .1, h, 0, front ? Math.PI / 2 : -Math.PI / 2, front ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); });
  }
  const colOf = num => cols[Math.min(4, Math.floor((num - 1) / 15))];
  function frame(now) {
    const t = now - t0; let dt = Math.min(0.033, (now - last) / 1000); last = now;
    // blower strength: off while the sound ramps up, full while rolling, easing off at the end so the balls settle
    const blow = t < MACH.lead ? 0 : Math.min(1, (t - MACH.lead) / 400) * (t > MACH.total - MACH.calm ? Math.max(0, (MACH.total - 700 - t) / (MACH.calm - 700)) : 1);
    spin += dt * (0.5 + 3 * blow);
    // slow down and pause: bleed off the balls' speed over the last stretch
    const brake = t > MACH.total - MACH.calm ? Math.min(1, (t - (MACH.total - MACH.calm)) / (MACH.calm - 500)) : 0;
    if (brake) for (const b of balls) { const k = Math.pow(1 - 0.9 * brake, dt * 6); b.vx *= k; b.vy *= k; }
    const g = R * 3.4;
    for (let k = 0; k < 2; k++) {                       // two sub-steps keep the balls from tunnelling
      const h = dt / 2;
      for (const b of balls) {
        b.vy += g * h;
        const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy) || 1;
        if (blow) {
          const low = Math.max(0, (dy / R + 0.2)) ;      // stronger near the bottom, like the air jet
          b.vy -= g * (1.9 + Math.random() * 1.2) * blow * low * h;
          b.vx += (-dy / d) * R * 2.6 * blow * h + (Math.random() - .5) * R * 4 * blow * h;
        }
        b.x += b.vx * h; b.y += b.vy * h; b.rot += b.vx * h / r;
        const dd = Math.hypot(b.x - cx, b.y - cy), lim = R - r;
        if (dd > lim) { const nx = (b.x - cx) / dd, ny = (b.y - cy) / dd; b.x = cx + nx * lim; b.y = cy + ny * lim;
          const vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny; } b.vx *= 0.995; }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < 2 * r) { const nx = dx / d, ny = dy / d, ov = (2 * r - d) / 2;
          a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn < 0) { const j2 = -0.95 * vn; a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny; } }
      }
    }
    // ---- draw ----
    c.clearRect(0, 0, W, H);
    const ax = R * 1.13, baseY = Math.min(H - R * .06, cy + R * 1.22), lift = Math.max(0, Math.min(1, (t - (MACH.total - LIFT)) / LIFT)), appear = Math.min(1, t / 350);
    // warm pool of light so the machine separates from the game behind it
    let g0 = c.createRadialGradient(cx, cy, R * .7, cx, cy, R * 1.75); g0.addColorStop(0, 'rgba(10,4,32,.62)'); g0.addColorStop(.55, 'rgba(10,4,32,.34)'); g0.addColorStop(1, 'rgba(10,4,32,0)'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    // stand: base plate, two brass posts, axle
    c.fillStyle = 'rgba(4,1,18,.45)'; c.beginPath(); c.ellipse(cx, baseY + R * .1, R * 1.34, R * .07, 0, 0, 7); c.fill();
    c.fillStyle = lin(0, baseY - R * .07, 0, baseY + R * .09, [0, '#8a3fa8'], [.2, '#5b2483'], [1, '#2a0f4c']); c.beginPath(); c.roundRect(cx - R * 1.28, baseY - R * .07, R * 2.56, R * .16, R * .05); c.fill();
    c.fillStyle = brass(cx - R * 1.28, cx + R * 1.28); c.fillRect(cx - R * 1.22, baseY - R * .07, R * 2.44, R * .022);
    [-1, 1].forEach(sd => { const px = cx + sd * ax; c.fillStyle = brass(px - R * .05, px + R * .05); c.beginPath(); c.roundRect(px - R * .042, cy - R * .02, R * .084, baseY - cy - R * .04, R * .03); c.fill();
      c.beginPath(); c.roundRect(px - R * .1, baseY - R * .13, R * .2, R * .07, R * .02); c.fill(); });
    // glass-dark interior
    let gi = c.createRadialGradient(cx - R * .3, cy - R * .35, R * .1, cx, cy, R); gi.addColorStop(0, 'rgba(92,60,160,.88)'); gi.addColorStop(.7, 'rgba(38,18,84,.92)'); gi.addColorStop(1, 'rgba(16,6,44,.95)');
    c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = gi; c.fill();
    wires(false);
    let mine = null;
    for (const b of balls) { if (b.mine) mine = b; if (!(b.mine && lift)) drawBall(b, b.x, b.y, r, b.mine ? Math.max(0, Math.min(1, (t - (MACH.total - 1250)) / 600)) : 0); }
    wires(true);
    // outer hoop, hubs and the crank (it turns with the cage)
    c.lineWidth = R * .045; c.strokeStyle = lin(cx - R, cy - R, cx + R, cy + R, [0, '#fff4c4'], [.3, '#ffc94f'], [.6, '#d9801a'], [.8, '#ffe08a'], [1, '#9a5409']); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    c.lineWidth = R * .03; c.strokeStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.arc(cx, cy, R * .91, Math.PI * 1.12, Math.PI * 1.42); c.stroke();
    [-1, 1].forEach(sd => { const px = cx + sd * R * 1.06; c.fillStyle = lin(0, cy - R * .07, 0, cy + R * .07, [0, '#fff0b8'], [.45, '#f2ab34'], [1, '#7a3f08']); c.beginPath(); c.roundRect(px - R * .1, cy - R * .055, R * .2, R * .11, R * .03); c.fill(); });
    { const hx = cx + ax + R * .1, a = spin * .8, ey = cy + Math.sin(a) * R * .3, ex = hx + Math.cos(a) * R * .07; c.lineCap = 'round'; c.lineWidth = R * .05; c.strokeStyle = '#d98f22'; c.beginPath(); c.moveTo(cx + ax, cy); c.lineTo(hx, cy); c.lineTo(ex, ey); c.stroke();
      c.lineWidth = R * .085; c.strokeStyle = '#e0303f'; c.beginPath(); c.moveTo(ex + R * .03, ey); c.lineTo(ex + R * .17, ey); c.stroke(); c.lineWidth = R * .02; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(ex + R * .04, ey - R * .02); c.lineTo(ex + R * .15, ey - R * .02); c.stroke(); }
    // the chosen ball rises out of the cage and hands over to the big reveal
    if (lift && mine) { const e = lift * lift * (3 - 2 * lift), full = Math.atan2(Math.sin(mine.rot), Math.cos(mine.rot)); if (m.rot0 === undefined) m.rot0 = full; mine.rot = m.rot0 * (1 - e);
      drawBall(mine, mine.x + (cx - mine.x) * e, mine.y + (H * .42 - mine.y) * e, r * (1 + e * 1.1), 1); }
    if (t < MACH.total) m.raf = requestAnimationFrame(frame);
  }
  m.raf = requestAnimationFrame(frame);
  m.t2 = setTimeout(() => { if (m.snd) m.snd.stop(MACH.fadeOut / 1000); }, MACH.total - MACH.fadeOut);   // fade-out ends exactly when the balls stop
  m.t = setTimeout(() => {
    runMachine.cur = null; cancelAnimationFrame(m.raf);
    G.fromR = r * 2.1; wrap.classList.remove('on'); done();
  }, MACH.total);
}
function revealBall(n) {
  G.called.push(n); G.calledSet.add(n); G.current = n;
  renderBall(true); renderRecent(); renderStats();
  if (!ballSnds[n]) SFX.play('ballcall');
  clearTimeout(renderBall.t4);
  SFX.stopSpeech && SFX.stopSpeech();
  renderBall.t4 = setTimeout(() => { showCaption(n); announce(n); }, CAP_AT);
  showCallout(n);
  if (!G.pool.length) stopAuto();
}
function showCallout(n) {
  const box = $('#callout'); clearTimeout(showCallout.t); box.hidden = true; box.innerHTML = '';
  const vids = ballVids[n], imgs = ballImgs[n], snds = ballSnds[n];
  if (snds) SFX.playUrl(pick(snds));
  let el = null;
  if (vids) { el = document.createElement('video'); el.src = pick(vids); el.autoplay = true; el.playsInline = true; el.onended = () => box.hidden = true; }
  else if (imgs) { el = document.createElement('img'); el.src = pick(imgs); }
  if (!el) return;
  el.onerror = () => box.hidden = true;
  box.appendChild(el); box.hidden = false;
  showCallout.t = setTimeout(() => box.hidden = true, (vids ? 15 : (CFG.calloutSeconds || 6)) * 1000);
}

function autoLook(on) { const b = $('#btnAuto'); b.classList.toggle('on', on); b.style.setProperty('--as', ST.autoSecs + 's'); $('.lb', b).textContent = on ? 'Pause' : 'Auto'; $('use', b).setAttribute('href', on ? '#i-pause' : '#i-play'); }
function startAuto() {
  if (G.autoTimer) return;
  autoLook(true);
  callBall();
  G.autoTimer = setInterval(callBall, ST.autoSecs * 1000);
}
function stopAuto() {
  clearInterval(G.autoTimer); G.autoTimer = null;
  autoLook(false);
}
const toggleAuto = () => G.autoTimer ? stopAuto() : startAuto();

/* ---------------- bingo ---------------- */
function claim() {
  SFX.unlock();
  celebrate();   // the host has checked the player's card
}
function celebrate() {
  cancelMachine(); clearTimeout(G.celTimer);
  G.won = true; stopAuto();
  $('#ovTitle').innerHTML = [...'BINGO!'].map((ch, i) => `<span class="l" style="--i:${i}"><span class="lx" data-ch="${ch}">${ch}</span></span>`).join('');
  $('#ovSub').textContent = 'We have a winner!';
  $('#overlay').classList.add('party');
  const media = $('#ovMedia'); media.innerHTML = '';
  const wv = VID.win, ci = IMG.celebration;
  if (wv && wv.length) {
    const v = document.createElement('video'); v.src = pick(wv); v.autoplay = true; v.loop = true; v.playsInline = true;
    v.onerror = () => v.remove(); media.appendChild(v);
  } else if (ci && ci.length) {
    const im = document.createElement('img'); im.src = pick(ci); im.onerror = () => im.remove(); media.appendChild(im);
  }
  SFX.stopSpeech();
  // the "Bingo!" shout: a recording in Assets\Sound\bingoshout if there is one, otherwise the computer voice
  const shout = ((AS.sounds || {}).bingoshout || [])[0];
  if (ST.voice) { if (shout) SFX.playClip(shout, { kind: 'voice' }); else SFX.speak('Bingo!', 1); }
  // the user's own sounds (Assets\Sound\celebrate): cheers + the bingo tune straight away. The tune fades out slowly over 4s and Celebrate eases in just as it disappears (no silent gap, only a faint overlap).
  const cheers = soundFile(/\/cheers\.[^/]+$/i), tune = soundFile(/\/bingo-sound\.[^/]+$/i);
  if (cheers) SFX.playClip(cheers, { gain: 0.5, fadeIn: 1.3, secs: (CEL_AT - 1500) / 1000, fade: 2.4 });       // recorded loud; eased in so the "Bingo!" shout is heard first
  if (tune) SFX.playClip(tune, { gain: 1, secs: (CEL_AT - 2900) / 1000, fade: 4 });
  // the Celebrate mix (14s, fades itself in and out) fades in once the tune has faded out
  const mix = soundFile(/\/celebrate\.[^/]+$/i);
  if (mix) G.celTimer = setTimeout(() => { if (!$('#overlay').hidden) SFX.playClip(mix, { gain: 1, fadeIn: 2.5 }); }, CEL_AT);
  $('#overlay').hidden = false; confettiBehindText(true);
  stopDancers(); G.danceTimer = setTimeout(startDancers, CEL_AT);   // the crowd fades in together with the Celebrate music
  // whole-screen party: confetti from the sides + streamers raining from the top, in waves
  confetti.burst(220); confetti.streamers(40);
  [900, 1900, 3200, 4600].forEach((t, i) => setTimeout(() => { if ($('#overlay').hidden) return; confetti.burst(160); confetti.streamers(i % 2 ? 30 : 45); }, t));
}
/* ---- party crowd: 10 cartoon dancers around the screen (bottom, both sides, top), drawn on a canvas with jointed arms and legs.
   They fade in with the Celebrate music and keep dancing until "Keep playing" / "New Game". ---- */
const DANCE_BPM = 122;   // measured tempo of Celebrate.wav
const lerp = (a, b, k) => a + (b - a) * k, sm = x => x * x * (3 - 2 * x);
function dancePose(style, b) {
  // angles are measured from "straight down", positive = outward (to the dancer's own side); arms/legs are [upper, lower(absolute)]
  const kb = (1 + Math.cos(b)) / 2, s2 = Math.sin(b / 2), P = { x: 0, up: 0, lean: 0, tilt: Math.sin(b) * 0.12, aL: [0.2, 0.3], aR: [0.2, 0.3], lL: [0.1, 0.1], lR: [0.1, 0.1] };
  const knees = k => { P.lL = [0.12 + 0.3 * k, 0.03]; P.lR = [0.12 + 0.3 * k, 0.03]; };   // knees pushed out when k grows -> hip drops
  switch (style) {
    case 0: { // disco point: one arm up, the other on the hip, swapping every 2 beats; hips swaying
      const m = sm((s2 + 1) / 2); knees(kb * 0.8); P.x = s2 * 9; P.lean = s2 * 0.12;
      P.aR = [lerp(0.3, 2.75, m), lerp(0.2, 2.75, m)]; P.aL = [lerp(2.75, 0.3, m), lerp(2.75, 0.2, m)];
      if (m < 0.1) P.aR = [0.7, -0.2]; if (m > 0.9) P.aL = [0.7, -0.2]; break; }
    case 1: { // pump: both fists pumping, opposite phase, bouncing knees
      knees(kb); P.x = Math.sin(b / 2) * 6;
      P.aR = [2.0 + 0.7 * Math.sin(b), 2.5 + 1.0 * Math.sin(b)]; P.aL = [2.0 - 0.7 * Math.sin(b), 2.5 - 1.0 * Math.sin(b)]; P.tilt = Math.sin(b) * 0.2; break; }
    case 2: { // jumping jacks
      const o = (1 + Math.sin(b)) / 2; P.lL = [0.05 + 0.5 * o, 0.05 + 0.5 * o]; P.lR = P.lL;
      P.aR = [lerp(0.25, 2.9, o), lerp(0.25, 2.9, o)]; P.aL = P.aR; P.up = o * 16; break; }
    case 3: { // twist: swivelling hips, arms swinging low
      knees(0.3 + kb * 0.5); P.x = s2 * 16; P.lean = -s2 * 0.28; P.tilt = s2 * 0.2;
      P.aR = [0.9 + 0.55 * Math.sin(b / 2 + 1), 1.6 + 0.6 * Math.sin(b / 2 + 1)]; P.aL = [0.9 - 0.55 * Math.sin(b / 2 + 1), 1.6 - 0.6 * Math.sin(b / 2 + 1)]; break; }
    case 4: { // step-touch, hands waving overhead
      const a = Math.max(0, Math.sin(b)), c2 = Math.max(0, -Math.sin(b)); P.lL = [0.08 + 0.5 * a, 0.08 + 0.5 * a]; P.lR = [0.08 + 0.5 * c2, 0.08 + 0.5 * c2];
      P.x = (c2 - a) * 12; P.aR = [2.5 + 0.25 * Math.sin(b * 2), 2.5 + 0.7 * Math.sin(b * 2 + 1)]; P.aL = [2.5 + 0.25 * Math.sin(b * 2 + 2), 2.5 + 0.7 * Math.sin(b * 2 + 3)]; break; }
    default: { // raise the roof: palms pushed up, big knee bounce, head nodding
      knees(kb * 1.1); P.tilt = Math.sin(b * 2) * 0.1; P.lean = Math.sin(b) * 0.08;
      P.aR = [1.0 + 0.2 * Math.sin(b), 2.9 - 0.9 * (1 - Math.sin(b)) / 2]; P.aL = P.aR; P.aR = [P.aR[0], P.aR[1]]; break; }
  }
  return P;
}
function drawDancer(c, d, t) {
  const u = d.h / 178, b = t * DANCE_BPM / 60 * Math.PI * 2 + d.ph, P = dancePose(d.style, b), TH = 36, SH = 36, TOR = 46, UA = 27, FA = 25, dk = '#2a1244';
  const mir = d.face < 0; if (mir) { [P.aL, P.aR] = [P.aR, P.aL]; [P.lL, P.lR] = [P.lR, P.lL]; P.x = -P.x; P.lean = -P.lean; P.tilt = -P.tilt; }   // mirrored dancers swap sides
  const go = (p, a, l) => [p[0] + Math.sin(a) * l * u, p[1] + Math.cos(a) * l * u];        // angle from straight down
  const seg = (pts, col, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w * u; c.stroke(); };
  const reach = l => TH * Math.cos(l[0]) + SH * Math.cos(l[1]);
  const hipUp = Math.max(reach(P.lL), reach(P.lR)) + P.up + 5, hx = d.x + P.x * u, hy = d.y - hipUp * u, fade = c.globalAlpha;
  c.save(); c.lineCap = c.lineJoin = 'round';
  // light pool / floating stage under the feet
  if (d.plat) { c.globalAlpha = fade * .9; const g = c.createLinearGradient(0, d.y, 0, d.y + 16 * u); g.addColorStop(0, '#fff3c4'); g.addColorStop(.35, d.shirt); g.addColorStop(1, 'rgba(20,6,50,.2)');
    c.fillStyle = g; c.beginPath(); c.ellipse(d.x, d.y + 7 * u, 52 * u, 12 * u, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(d.x, d.y + 4 * u, 44 * u, 8 * u, 0, 0, 7); c.fill(); c.globalAlpha = fade; }
  c.fillStyle = 'rgba(20,6,44,.4)'; c.beginPath(); c.ellipse(hx, d.y + 3 * u, (34 - P.up * .6) * u, 6 * u, 0, 0, 7); c.fill();
  const lean = P.lean, sh = [hx + Math.sin(lean) * TOR * u, hy - Math.cos(lean) * TOR * u], ha = lean + P.tilt, hc = [sh[0] + Math.sin(ha) * 31 * u, sh[1] - Math.cos(ha) * 31 * u], R = 20 * u;
  if (d.hat === 2) { c.save(); c.translate(hc[0], hc[1]); c.rotate(ha - Math.sin(b) * .12); c.fillStyle = d.hair; c.beginPath(); c.roundRect(-R * 1.12, -R * .6, R * 2.24, R * 2.3, R * .8); c.fill(); c.restore(); }   // long hair swings behind
  // legs + shoes
  [[-8, P.lL, -1], [8, P.lR, 1]].forEach(([off, l, sg]) => { const h = [hx + off * u, hy], k = go(h, sg * l[0], TH), ft = go(k, sg * l[1], SH);
    seg([h, k, ft], dk, 18); seg([h, k, ft], d.pants, 14.5); seg([[h[0] - 3 * u, h[1]], [k[0] - 3 * u, k[1]], [ft[0] - 3 * u, ft[1] - 4 * u]], 'rgba(255,255,255,.13)', 4);
    c.save(); c.translate(ft[0] + sg * 5 * u, ft[1] + 1 * u); c.fillStyle = d.shoe; c.strokeStyle = dk; c.lineWidth = 2 * u; c.beginPath(); c.ellipse(0, 0, 13 * u, 7 * u, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-13 * u, -1 * u, 26 * u, 4.5 * u, 2 * u); c.fill(); c.restore(); });
  // neck + shirt (shoulders wider than the waist), softly lit from the left
  seg([sh, [sh[0] + Math.sin(ha) * 14 * u, sh[1] - Math.cos(ha) * 14 * u]], d.skin, 12);
  c.save(); c.translate(hx, hy); c.rotate(lean); const T = TOR * u;
  c.beginPath(); c.moveTo(-15 * u, 5 * u); c.quadraticCurveTo(-13 * u, -T * .45, -21 * u, -T * .82); c.quadraticCurveTo(-20 * u, -T * 1.07, -8 * u, -T * 1.07); c.lineTo(8 * u, -T * 1.07); c.quadraticCurveTo(20 * u, -T * 1.07, 21 * u, -T * .82); c.quadraticCurveTo(13 * u, -T * .45, 15 * u, 5 * u); c.closePath();
  c.fillStyle = d.shirt; c.fill(); c.save(); c.clip();
  if (d.motif === 1) { c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 3; i++) c.fillRect(-30 * u, (-T * .9 + i * 15 * u), 60 * u, 5 * u); }
  else if (d.motif === 2) { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = (i % 2 ? 4.4 : 10) * u; c.lineTo(Math.cos(a) * q, -T * .55 + Math.sin(a) * q); } c.fill(); }
  else if (d.motif === 3) { c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc((-16 + (i % 4) * 11 + (Math.floor(i / 4) % 2) * 5) * u, (-T * .88 + Math.floor(i / 4) * 14 * u), 2.6 * u, 0, 7); c.fill(); } }
  const sg = c.createLinearGradient(-22 * u, 0, 22 * u, 0); sg.addColorStop(0, 'rgba(255,255,255,.28)'); sg.addColorStop(.45, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(26,8,56,.34)'); c.fillStyle = sg; c.fillRect(-30 * u, -T * 1.2, 60 * u, T * 1.5);
  c.fillStyle = dk; c.fillRect(-20 * u, 0, 40 * u, 6 * u); c.restore(); c.strokeStyle = dk; c.lineWidth = 2 * u; c.stroke(); c.restore();
  // arms: coloured sleeve to the elbow, bare forearm, hand
  [[-1, P.aL], [1, P.aR]].forEach(([sg2, a]) => { const s0 = [sh[0] + sg2 * 16 * u * Math.cos(lean), sh[1] + sg2 * 16 * u * Math.sin(lean) + 2 * u], e = go(s0, sg2 * a[0], UA), w = go(e, sg2 * a[1], FA);
    seg([s0, e, w], dk, 14); c.fillStyle = dk; c.beginPath(); c.arc(w[0], w[1], 9 * u, 0, 7); c.fill(); seg([e, w], d.skin, 10); seg([s0, e], d.shirt, 11.5); c.fillStyle = d.skin; c.beginPath(); c.arc(w[0], w[1], 7.4 * u, 0, 7); c.fill(); });
  // head
  c.save(); c.translate(hc[0], hc[1]); c.rotate(ha); c.lineWidth = 2 * u; c.strokeStyle = dk;
  [-1, 1].forEach(q => { c.fillStyle = d.skin; c.beginPath(); c.arc(q * R * .98, R * .05, R * .2, 0, 7); c.fill(); c.stroke(); });
  const hg = c.createRadialGradient(-R * .35, -R * .4, R * .1, 0, 0, R * 1.1); hg.addColorStop(0, 'rgba(255,255,255,.3)'); hg.addColorStop(.5, 'rgba(255,255,255,0)'); hg.addColorStop(1, 'rgba(60,10,50,.22)');
  c.beginPath(); c.ellipse(0, 0, R * .97, R * 1.04, 0, 0, 7); c.fillStyle = d.skin; c.fill(); c.fillStyle = hg; c.fill(); c.stroke();
  c.fillStyle = d.hair;
  const fringe = () => { c.beginPath(); c.moveTo(-R * 1.04, R * .02); c.bezierCurveTo(-R * 1.2, -R * 1.35, R * 1.2, -R * 1.35, R * 1.04, R * .02); c.quadraticCurveTo(R * .8, -R * .5, R * .25, -R * .52); c.quadraticCurveTo(-R * .5, -R * .5, -R * .7, -R * .3); c.quadraticCurveTo(-R * .95, -R * .2, -R * 1.04, R * .02); c.fill(); c.stroke(); };
  if (d.hat === 1) { c.beginPath(); c.arc(0, -R * 1.2, R * .46, 0, 7); c.fill(); c.stroke(); }
  fringe();
  if (d.hat === 3) { const hh = c.createLinearGradient(-R * .6, 0, R * .6, 0); hh.addColorStop(0, '#fff0a8'); hh.addColorStop(.5, '#ffb52e'); hh.addColorStop(1, '#e0701a'); c.fillStyle = hh; c.beginPath(); c.moveTo(-R * .62, -R * .78); c.lineTo(R * .06, -R * 2.1); c.lineTo(R * .66, -R * .74); c.quadraticCurveTo(0, -R * .5, -R * .62, -R * .78); c.fill(); c.stroke(); c.fillStyle = '#ff4fa3'; c.beginPath(); c.arc(R * .06, -R * 2.12, R * .24, 0, 7); c.fill(); }
  // face: blinking or happy-closed eyes, brows that bounce, open smile
  const beat = .5 + .5 * Math.sin(b * 2), shut = Math.sin(b / 4 + d.ph) > .55; c.strokeStyle = '#1b0b36'; c.fillStyle = '#1b0b36'; c.lineWidth = 2.6 * u;
  [-1, 1].forEach(q => { if (shut) { c.beginPath(); c.arc(q * R * .38, R * .06, R * .17, Math.PI, 0); c.stroke(); } else { c.beginPath(); c.ellipse(q * R * .38, 0, R * .125, R * .17, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(q * R * .38 - R * .04, -R * .06, R * .05, 0, 7); c.fill(); c.fillStyle = '#1b0b36'; } });
  c.fillStyle = 'rgba(255,90,110,.4)'; [-1, 1].forEach(q => { c.beginPath(); c.ellipse(q * R * .64, R * .34, R * .18, R * .12, 0, 0, 7); c.fill(); });
  const mw = R * .4, mh = R * (.26 + .2 * beat); c.beginPath(); c.moveTo(-mw, R * .36); c.quadraticCurveTo(0, R * .44, mw, R * .36); c.quadraticCurveTo(mw * .75, R * .38 + mh, 0, R * .4 + mh); c.quadraticCurveTo(-mw * .75, R * .38 + mh, -mw, R * .36); c.fillStyle = '#7c1030'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(-mw, R * .3, mw * 2, R * .17); c.fillStyle = '#ff7a90'; c.beginPath(); c.arc(0, R * .5 + mh, R * .22, 0, 7); c.fill(); c.restore();
  c.restore(); c.restore();
}
function startDancers() {
  stopDancers();
  const cv = $('#dancers'), dpr = Math.min(2, devicePixelRatio || 1, 2200 / innerWidth), W = innerWidth, H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const skins = ['#ffd9b3', '#f1c27d', '#d9a066', '#a8714a', '#7a4a2b', '#ffe0c7'], shirts = ['#ff4fa3', '#34d98b', '#6fd3ff', '#ffd23f', '#b388ff', '#ff7a1c', '#ff5c5c', '#4fa3ff'],
    pants = ['#3b4bb0', '#1f8068', '#7c3a94', '#4a5472', '#b5532a'], hairs = ['#2a1a10', '#7a4a1c', '#e8c25a', '#c0392b', '#444', '#1f3a8a'];
  // [x%, feet y%, height % of screen, floats on a glowing tile?]: 4 along the bottom, 2 down each side, 2 across the top
  const slots = [[14, 98, 33, 0], [31, 98, 29, 0], [69, 98, 29, 0], [86, 98, 33, 0], [6, 63, 24, 1], [10, 31, 22, 1], [94, 63, 24, 1], [90, 31, 22, 1], [33, 26, 20, 1], [67, 26, 20, 1]];
  const D = shuffle(slots).map((s, i) => ({ x: s[0] / 100 * W, y: s[1] / 100 * H, h: s[3] ? s[2] / 100 * H : s[2] / 100 * H, plat: s[3], style: i % 6, face: i % 2 ? 1 : -1, ph: Math.random() * 6.28,
    skin: pick(skins), shirt: shirts[i % shirts.length], pants: pick(pants), hair: pick(hairs), hat: (i * 3 + Math.floor(i / 4)) % 4, motif: i % 4, shoe: pick(['#f03a4e', '#fff6dc', '#2f7bff', '#ffcf4a', '#3a2a66']) })).map((d, i) => (d.style = i % 6, d));
  const t0 = performance.now();
  const frame = now => {
    const t = (now - t0) / 1000; c.clearRect(0, 0, W, H);
    c.globalAlpha = Math.min(1, t / 1.5);                                          // fades in with the Celebrate music
    D.forEach(d => drawDancer(c, d, t)); c.globalAlpha = 1;
    G.danceRaf = requestAnimationFrame(frame);
  };
  G.danceRaf = requestAnimationFrame(frame);
}
function stopDancers() { clearTimeout(G.danceTimer); cancelAnimationFrame(G.danceRaf); const cv = $('#dancers'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); }
function stopOverlayMedia() { $$('#ovMedia video').forEach(v => v.pause()); $('#ovMedia').innerHTML = ''; }
const CEL_AT = 4900;   // ms after BINGO: the tune fades slowly 2s-6s; when it is nearly gone, Celebrate (and the dancers) fade in
// streamers fall behind BINGO! during the party, and on top of everything the rest of the time
function confettiBehindText(on) { if (on) $('#overlay').insertBefore($('#confetti'), $('#ovText')); else document.body.appendChild($('#confetti')); }
function closeOverlay() { confettiBehindText(false); clearTimeout(G.celTimer); stopDancers(); SFX.stopClips(0.8); $('#overlay').hidden = true; $('#overlay').classList.remove('party'); stopOverlayMedia(); G.won = false; }

/* ---------------- confetti (lots of shapes) ---------------- */
const confetti = (() => {
  const cv = $('#confetti'), cx = cv.getContext('2d'); let parts = [], run = false;
  const colors = ['#ffd23f', '#ff4fa3', '#6fd3ff', '#34d98b', '#ff7a1c', '#b388ff', '#ffffff'];
  const resize = () => { const k = Math.min(1, 2200 / innerWidth); cv.width = innerWidth * k; cv.height = innerHeight * k; }; resize(); addEventListener('resize', resize);
  const shapes = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond', 'ribbon'];
  function path(s, r) {
    cx.beginPath();
    switch (s) {
      case 'circle': cx.arc(0, 0, r, 0, 7); break;
      case 'square': cx.rect(-r, -r, 2 * r, 2 * r); break;
      case 'ribbon': cx.rect(-r * 1.6, -r * .4, r * 3.2, r * .8); break;
      case 'triangle': cx.moveTo(0, -r); cx.lineTo(r, r); cx.lineTo(-r, r); cx.closePath(); break;
      case 'diamond': cx.moveTo(0, -r * 1.3); cx.lineTo(r, 0); cx.lineTo(0, r * 1.3); cx.lineTo(-r, 0); cx.closePath(); break;
      case 'star': for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * .45 : r * 1.2; cx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } cx.closePath(); break;
      case 'heart': cx.moveTo(0, r); cx.bezierCurveTo(-r * 1.8, -r * .2, -r * .7, -r * 1.5, 0, -r * .5); cx.bezierCurveTo(r * .7, -r * 1.5, r * 1.8, -r * .2, 0, r); break;
    }
  }
  let last = 0;
  function frame(now) {   // motion is timed, so it falls at the same speed on any screen
    const steps = Math.max(1, Math.min(90, Math.round((now - last) / 16.7))); last = now;
    cx.clearRect(0, 0, cv.width, cv.height);
    for (let k = 1; k < steps; k++) parts.forEach(p => {
      if (p.streamer) { p.t += .09; p.y += p.vy; p.x = p.x0 + Math.sin(p.t + p.ph) * p.sway; p.trail.push([p.x, p.y]); if (p.trail.length > p.len) p.trail.shift(); }
      else { p.vy += .12; p.vx *= .995; p.x += p.vx; p.y += p.vy; p.rot += p.vr; }
      p.life--;
    });
    parts.forEach(p => {
      if (p.streamer) {   // long wavy ribbon: remember where the head has been and draw the trail
        p.t += .09; p.y += p.vy; p.x = p.x0 + Math.sin(p.t + p.ph) * p.sway; p.life--;
        p.trail.push([p.x, p.y]); if (p.trail.length > p.len) p.trail.shift();
        cx.save(); cx.strokeStyle = p.color; cx.lineWidth = p.w; cx.lineCap = 'round'; cx.globalAlpha = Math.min(1, p.life / 40);
        cx.beginPath(); p.trail.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.stroke(); cx.restore();
        return;
      }
      p.vy += .12; p.vx *= .995; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.abs(Math.cos(p.rot * 1.3)) * .7 + .3);
      cx.fillStyle = p.color; cx.globalAlpha = Math.min(1, p.life / 40); path(p.shape, p.size); cx.fill(); cx.restore();
    });
    parts = parts.filter(p => p.life > 0 && (p.streamer ? p.trail[0] && p.trail[0][1] < cv.height + 40 : p.y < cv.height + 40));
    if (parts.length) requestAnimationFrame(frame); else { run = false; cx.clearRect(0, 0, cv.width, cv.height); }
  }
  return { streamers(n) {   // party streamers falling from the top of the screen
    const s = Math.min(cv.width, cv.height) / 900;
    for (let i = 0; i < n; i++) {
      const x0 = Math.random() * cv.width;
      parts.push({ streamer: true, x0, x: x0, y: -10 - Math.random() * 200 * s, vy: (3 + Math.random() * 4) * s, t: 0, ph: Math.random() * 6, sway: (20 + Math.random() * 50) * s,
        trail: [], len: Math.round(40 + Math.random() * 50), w: (4 + Math.random() * 5) * s, color: pick(colors), life: 400 + Math.random() * 150 });
    }
    if (!run) { run = true; last = performance.now(); requestAnimationFrame(frame); }
  }, burst(n) {
    const s = Math.min(cv.width, cv.height) / 900;
    for (let i = 0; i < n; i++) {
      const fromSide = Math.random() < .5, left = Math.random() < .5;
      parts.push({
        x: fromSide ? (left ? 0 : cv.width) : Math.random() * cv.width, y: fromSide ? cv.height * (.5 + Math.random() * .4) : -20,
        vx: fromSide ? (left ? 1 : -1) * (6 + Math.random() * 10) * s : (Math.random() - .5) * 6 * s,
        vy: fromSide ? -(10 + Math.random() * 14) * s : (2 + Math.random() * 4) * s,
        size: (6 + Math.random() * 10) * s, rot: Math.random() * 6, vr: (Math.random() - .5) * .3,
        color: pick(colors), shape: pick(shapes), life: 220 + Math.random() * 160
      });
    }
    if (!run) { run = true; last = performance.now(); requestAnimationFrame(frame); }
  } };
})();

/* ---------------- background ---------------- */
function buildFloaters() {
  const clips = ['circle(50%)', 'polygon(50% 0,100% 100%,0 100%)', 'polygon(50% 0,100% 50%,50% 100%,0 50%)', 'polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)',
    'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', 'polygon(35% 0,65% 0,65% 35%,100% 35%,100% 65%,65% 65%,65% 100%,35% 100%,35% 65%,0 65%,0 35%,35% 35%)', 'inset(0 round 18%)', 'polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)'];
  const cols = ['#ffd23f', '#ff4fa3', '#6fd3ff', '#34d98b', '#ff7a1c', '#b388ff'];
  const f = $('#floaters');
  for (let i = 0; i < 26; i++) {
    const d = document.createElement('div'); d.className = 'floater';
    const s = 3 + Math.random() * 9;
    d.style.cssText = `left:${Math.random() * 100}%;width:${s}vmin;height:${s}vmin;background:${pick(cols)};clip-path:${pick(clips)};animation-duration:${22 + Math.random() * 30}s;animation-delay:-${Math.random() * 50}s`;
    f.appendChild(d);
  }
}
function startBackground() {
  const items = shuffle([...(IMG.background || []).map(u => ({ t: 'img', u })), ...(VID.background || []).map(u => ({ t: 'vid', u }))]);
  if (!items.length) return;
  const layers = [$('#layerA'), $('#layerB')]; let idx = 0, cur = 0, timer;
  function show() {
    const item = items[idx++ % items.length];
    const L = layers[cur ^= 1], img = $('img', L), vid = $('video', L);
    img.style.display = vid.style.display = 'none'; vid.pause();
    const done = () => { L.classList.add('show'); layers[cur ^ 1].classList.remove('show'); };
    clearTimeout(timer);
    if (item.t === 'img') { img.onload = done; img.onerror = () => { timer = setTimeout(show, 100); }; img.src = item.u; img.style.display = 'block'; if (items.length > 1) timer = setTimeout(show, 14000); }
    else { vid.src = item.u; vid.loop = items.length === 1; vid.style.display = 'block'; vid.onerror = () => { timer = setTimeout(show, 100); }; vid.onended = show;
      vid.play().then(done).catch(() => {}); timer = setTimeout(show, 45000); }
  }
  show();
}

/* ---------------- views / settings ---------------- */
function applySettings() {
  SFX.setVolume(+ST.sfx); SFX.setMusicVolume(+ST.musicVol); SFX.setMaster(+ST.master);
  $$('video').forEach(v => v.volume = +ST.master);
  document.body.classList.toggle('nobg', !ST.bgMedia);
  $('#btnVoice').classList.toggle('on', !!ST.voice);
  $('#btnText').classList.toggle('on', !!ST.caption);
  if (!ST.voice) SFX.stopSpeech();
  if (!ST.caption) $('#caption').hidden = true;
}
function toggleVoice() { ST.voice = !ST.voice; $('#voice').checked = ST.voice; save(); applySettings(); toast('Voice ' + (ST.voice ? 'on' : 'off')); }
function toggleText() { ST.caption = !ST.caption; $('#caption_on').checked = ST.caption; save(); applySettings(); toast('Bottom text ' + (ST.caption ? 'on' : 'off')); }
function buildSettings() {
  const bind = (id, key, type = 'value', after) => {
    const el = $('#' + id); if (type === 'checked') el.checked = !!ST[key]; else el.value = ST[key];
    el.oninput = el.onchange = () => {
      ST[key] = type === 'checked' ? el.checked : el.value; save(); applySettings(); after && after();
    };
  };
  bind('autoSecs', 'autoSecs', 'value', () => { $('#o_autoSecs').value = ST.autoSecs; if (G.autoTimer) { stopAuto(); startAuto(); } });
  $('#o_autoSecs').value = ST.autoSecs;
  bind('master', 'master', 'value', () => { $('#master').title = 'Volume ' + Math.round(ST.master * 100) + '%'; SFX.play('click'); });
  bind('sfx', 'sfx', 'value', () => SFX.play('click'));
  bind('musicVol', 'musicVol');
  bind('voice', 'voice', 'checked');
  bind('caption_on', 'caption', 'checked');
  bind('machine_on', 'machine', 'checked');
  bind('voiceRate', 'voiceRate', 'value', () => testVoice());
  const fillVoices = () => {
    const vs = SFX.voices(); if (!vs.length) return;
    const en = vs.filter(v => /^en/i.test(v.lang)), rest = vs.filter(v => !/^en/i.test(v.lang));
    const label = v => v.name.replace(/^Microsoft /, '') + (/natural|online/i.test(v.name) ? '  ★ natural' : '');
    $('#voiceName').innerHTML = '<option value="">Default voice</option>' + [...en, ...rest].map(v => `<option value="${escapeHTML(v.name)}">${escapeHTML(label(v))} (${v.lang})</option>`).join('');
    $('#voiceName').value = ST.voiceName; applyVoiceSet();
  };
  fillVoices(); if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fillVoices;
  $('#voiceName').onchange = () => { ST.voiceName = $('#voiceName').value; ST.voiceSet = VOICE_SETS[VOICE_SETS.length - 1].id; $('#voiceSet').value = ST.voiceSet; save(); applyVoiceSet(); testVoice(); };
  $('#voiceSet').innerHTML = VOICE_SETS.map(v => `<option value="${v.id}">${escapeHTML(v.label)}</option>`).join('');
  $('#voiceSet').value = voiceSetNow().id; applyVoiceSet();
  $('#voiceSet').onchange = () => { ST.voiceSet = $('#voiceSet').value; save(); applyVoiceSet(); if (!ST.voice) { ST.voice = true; $('#voice').checked = true; save(); applySettings(); } testVoice(); };
  bind('musicOn', 'musicOn', 'checked', () => { if (!SFX.music(ST.musicOn) && ST.musicOn) toast('Add music files to Assets\\Sound\\music'); });
  bind('bgMedia', 'bgMedia', 'checked');
  const rows = [['Background pictures', IMG.background], ['Celebration pictures', IMG.celebration], ['Background videos', VID.background], ['Win videos', VID.win],
    ['Recorded caller voices', AS.sounds.voice], ['Ball-call sounds', AS.sounds.ballcall], ['Win sounds', AS.sounds.win], ['Miss sounds', AS.sounds.miss], ['Daub sounds', AS.sounds.daub], ['Music tracks', AS.sounds.music],
    ['Numbers with their own media', Object.keys({ ...ballImgs, ...ballVids, ...ballSnds })]];
  $('#assetStatus').innerHTML = rows.map(([l, a]) => `<span class="${a && a.length ? '' : 'zero'}">${l}</span><b class="${a && a.length ? '' : 'zero'}">${a ? a.length : 0}</b>`).join('');
}
// Pick the computer voice (and pitch) for the chosen voice slot. The last slot uses the voice picked in Settings.
function applyVoiceSet() {
  const set = voiceSetNow(), vs = SFX.voices();
  let name = '', pitch = set.pitch || 1;
  if (set === VOICE_SETS[VOICE_SETS.length - 1]) name = ST.voiceName;
  else {
    const hit = set.match && vs.find(v => set.match.test(v.name + ' ' + v.lang));
    if (hit) name = hit.name;
    else {   // nothing installed matches: use an English voice, pitch-shifted so the choices still sound different
      const en = vs.find(v => /^en-AU/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
      name = en ? en.name : ''; pitch = set.fallbackPitch || pitch;
    }
  }
  SFX.setVoice(name); SFX.setPitch(pitch);
}
function testVoice() {
  clearTimeout(testVoice.t);
  testVoice.t = setTimeout(() => { SFX.stopSpeech(); const rec = recordedFor(44); if (rec) SFX.playUrl(pick(rec), true); else SFX.speakSeq([{ text: '44', pause: 1200 }, { text: 'Droopy drawers' }], +ST.voiceRate); }, 400);
}
function toggleSettings(force) { const s = $('#settings'); s.hidden = force === undefined ? !s.hidden : !force; }
const toggleFull = () => { const d = document, e = d.documentElement; try { const p = (d.fullscreenElement || d.webkitFullscreenElement) ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e); p && p.catch && p.catch(() => {}); } catch (x) {} };

/* ---------------- wiring ---------------- */
function confirmNew() { if (!G.called.length) newGame(); else if (!$('#ask').open) $('#ask').showModal(); }
$('#askNo').onclick = () => $('#ask').close();
$('#askYes').onclick = () => { $('#ask').close(); newGame(); };
$('#btnCall').onclick = callBall;
$('#btnAuto').onclick = () => { SFX.unlock(); toggleAuto(); };
$('#btnBingo').onclick = claim;
$('#btnNew').onclick = confirmNew;
$('#btnVoice').onclick = toggleVoice;
$('#btnText').onclick = toggleText;
$('#btnSettings').onclick = () => toggleSettings();
$('#btnCloseSettings').onclick = () => toggleSettings(false);
$('#btnFull').onclick = toggleFull;
$('#ovContinue').onclick = closeOverlay;
$('#ovNew').onclick = confirmNew;
// coming back to the welcome screen pauses the game (auto-call, ball machine, celebration)
document.addEventListener('welcome:open', () => { stopAuto(); cancelMachine(); if (!$('#overlay').hidden) closeOverlay(); });
addEventListener('keydown', e => {
  if ($('#ask').open) return;                                  // let the dialog handle its own keys
  if (document.body.matches('.welcoming,.arriving')) return;   // welcome screen is up: only Start works
  if (e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); callBall(); }
  else if (k === 'a') toggleAuto();
  else if (k === 'b') claim();
  else if (k === 'v') toggleVoice();
  else if (k === 't') toggleText();
  else if (k === 's') toggleSettings();
  else if (k === 'f') toggleFull();
  else if (k === 'm') { ST.musicOn = !ST.musicOn; $('#musicOn').checked = ST.musicOn; save(); if (!SFX.music(ST.musicOn) && ST.musicOn) toast('Add music files to Assets\\Sound\\music'); else toast('Music ' + (ST.musicOn ? 'on' : 'off')); }
  else if (k === 'backspace') { e.preventDefault(); confirmNew(); }
  else if (k === 'enter') { e.preventDefault(); if (!e.repeat && window.dwgCritter) dwgCritter(); }   // a cat or dog pops in (preventDefault: Enter must not also press the last-clicked button)
  else if (k === 'escape') { if (!$('#overlay').hidden) closeOverlay(); else toggleSettings(false); }
});
// after using a dropdown, tick box or slider with the mouse, hand the keyboard back to the shortcuts
addEventListener('change', e => { if (e.target.matches('select,input[type=checkbox]')) e.target.blur(); });
addEventListener('pointerup', e => { if (e.target.matches('input[type=range]')) e.target.blur(); });
// hide the mouse pointer on the TV after a few idle seconds
let idleT; addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add('idle'), 3500); });

/* ---------------- start ---------------- */
document.title = CFG.title || 'Bingo';
{ const [first, ...rest] = (CFG.title || 'Bingo').split(' ');
  $('#title').setAttribute('aria-label', CFG.title || 'Bingo');
  $('#title').innerHTML = `<span class="dwg">${lxHTML(first)}</span>` + (rest.length ? `<span class="rest" aria-hidden="true">${[...rest.join('').toUpperCase()].map((ch, i) => `<b class="tb" style="--i:${i};--c:var(--${'BINGO'[i % 5]})"><i>${escapeHTML(ch)}</i></b>`).join('')}</span>` : ''); }
// header height, so the big ball can rise into the empty top-left corner beside the title
function setHH() {
  const hh = $('#top').offsetHeight, st = document.documentElement.style;
  st.setProperty('--hh', hh + 'px');
  // big ball = tallest circle that fits from the top of the screen down to the board, but never wider than 32% of the screen (keeps clear of the title)
  st.setProperty('--bs', Math.max(120, Math.min(innerWidth * 0.32, $('#stage').offsetHeight + hh - 4)) + 'px');
}
setHH(); addEventListener('resize', setHH); if (document.fonts) document.fonts.ready.then(setHH);
buildFloaters(); startBackground(); buildSettings(); applySettings(); $$('input[type=range]').forEach(paintRange);
renderPattern(); newGame();
})();
