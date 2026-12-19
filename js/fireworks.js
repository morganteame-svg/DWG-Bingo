/* BINGO screen light show: sweeping lasers, fireworks and twinkling sparkle behind the dancers and words.
   Starts by itself a few seconds after the BINGO overlay opens (as the dancers and Celebrate music come in). */
(() => {
  const ov = document.getElementById('overlay'), cv = document.getElementById('fireworks'), g = cv.getContext('2d');
  const START = 4600, BEAT = 60 / 122, HUES = [45, 320, 195, 130, 275, 15];
  let raf = 0, t0 = 0, last = 0, next = 0, sparks = [], rockets = [], stars = [], W = 0, H = 0, on = false;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function size() {
    const dpr = Math.min(1.5, devicePixelRatio || 1, 2200 / innerWidth);
    W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: 110 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(3, 11), p: rnd(0, 7), s: rnd(2, 6) }));
  }
  function burst(x, y) {
    const hue = HUES[Math.random() * HUES.length | 0], n = 70, v = Math.min(W, H) * rnd(0.3, 0.5);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(-0.06, 0.06), s = v * (i % 3 ? rnd(0.85, 1) : rnd(0.35, 0.6)); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, fade: rnd(0.55, 0.85), hue }); }
  }
  function lasers(t, a) {
    [[0, 1.02, -0.95], [W * 0.22, 1.02, -1.35], [W * 0.78, 1.02, -1.8], [W, 1.02, -2.2]].forEach(([x, fy, base], i) => {
      for (let k = 0; k < 2; k++) {
        const ang = base + Math.sin(t * (0.9 + i * 0.17) + i * 2 + k * 2.4) * 0.45, hue = (t * 40 + i * 80 + k * 140) % 360, len = Math.hypot(W, H);
        const ex = x + Math.cos(ang) * len, ey = H * fy + Math.sin(ang) * len, grad = g.createLinearGradient(x, H * fy, ex, ey);
        grad.addColorStop(0, `hsla(${hue},100%,72%,${0.8 * a})`); grad.addColorStop(1, `hsla(${hue},100%,60%,0)`);
        g.strokeStyle = grad; g.lineCap = 'round';
        [[W * 0.022, 0.25], [W * 0.007, 0.6], [2, 1]].forEach(([w, al]) => { g.globalAlpha = al; g.lineWidth = w; g.beginPath(); g.moveTo(x, H * fy); g.lineTo(ex, ey); g.stroke(); });
        g.globalAlpha = 1;
      }
    });
  }
  function frame(now) {
    if (!on) return;
    raf = requestAnimationFrame(frame);
    const t = (now - t0) / 1000 - START / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (t < 0) return;
    const a = Math.min(1, t / 1.2), beat = Math.pow(1 - (t / BEAT) % 1, 3);
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    // a warm glow in the middle that pulses with the music, to brighten the whole backdrop
    const glow = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.65);
    glow.addColorStop(0, `rgba(255,190,110,${(0.2 + 0.12 * beat) * a})`); glow.addColorStop(1, 'rgba(120,70,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    lasers(t, a);
    if (t >= next) { next = t + BEAT * (Math.random() < 0.3 ? 1 : 2); rockets.push({ x: rnd(W * 0.08, W * 0.92), y: H, ty: rnd(H * 0.1, H * 0.55) }); }
    rockets = rockets.filter(r => {
      const py = r.y; r.y -= H * 1.5 * dt;
      g.strokeStyle = 'rgba(255,230,170,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(r.x, py + H * 0.04); g.lineTo(r.x, r.y); g.stroke();
      if (r.y > r.ty) return true; burst(r.x, r.ty); return false;
    });
    sparks = sparks.filter(p => {
      const px = p.x, py = p.y, drag = Math.pow(0.22, dt);
      p.vx *= drag; p.vy = p.vy * drag + H * 0.16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.fade * dt;
      if (p.life <= 0) return false;
      g.strokeStyle = `hsla(${p.hue},100%,${62 + 25 * p.life}%,${p.life})`; g.lineWidth = 1.5 + 2.5 * p.life;
      g.beginPath(); g.moveTo(px - p.vx * 0.05, py - p.vy * 0.05); g.lineTo(p.x, p.y); g.stroke(); return true;
    });
    stars.forEach(s => {                                   // four-point twinkles drifting upwards
      s.y -= 18 * dt; if (s.y < 0) s.y += H;
      const tw = Math.pow(Math.max(0, Math.sin(t * s.s + s.p)), 4); if (tw < 0.03) return;
      const r = s.r * (0.4 + tw); g.fillStyle = `rgba(255,246,205,${tw * a})`;
      g.beginPath(); g.moveTo(s.x, s.y - r); g.quadraticCurveTo(s.x, s.y, s.x + r, s.y); g.quadraticCurveTo(s.x, s.y, s.x, s.y + r); g.quadraticCurveTo(s.x, s.y, s.x - r, s.y); g.quadraticCurveTo(s.x, s.y, s.x, s.y - r); g.fill();
    });
    g.globalCompositeOperation = 'source-over';
  }
  function sync() {
    const want = !ov.hidden; if (want === on) return; on = want;
    cancelAnimationFrame(raf); sparks = []; rockets = []; next = 0; g.clearRect(0, 0, W, H);
    if (on) { size(); t0 = last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  new MutationObserver(sync).observe(ov, { attributes: true, attributeFilter: ['hidden'] });
  addEventListener('resize', () => { if (on) size(); });
})();
