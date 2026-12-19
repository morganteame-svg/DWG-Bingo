/* The flower transition between the welcome screen and the game: flowers grow out from the centre, pause, then
   shrink back into it as the next screen fades in. window.bouquet.play({ delay, dim, onPeak }) / .stop()
   dim = darken the screen behind them (going back); onPeak = swap screens while they are at the front. */
(() => {
  const IN = 1.8, HOVER = 1, OUT = 2, TAU = Math.PI * 2;
  let cv, g, raf = 0, W = 0, H = 0, blooms = [], sprites;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // each flower is drawn once onto its own little canvas, then stamped many times
  function sprite(draw) {
    const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d');
    x.translate(160, 160); x.shadowColor = 'rgba(20,0,30,.35)'; x.shadowBlur = 10; draw(x); return c;
  }
  function ring(x, n, len, wid, inner, outer, turn = 0) {
    for (let i = 0; i < n; i++) {
      x.save(); x.rotate(i / n * TAU + turn); const gr = x.createLinearGradient(0, 0, 0, -len); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
      x.fillStyle = gr; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-wid, -len * 0.35, -wid * 0.85, -len * 1.08, 0, -len * 0.94); x.bezierCurveTo(wid * 0.85, -len * 1.08, wid, -len * 0.35, 0, 0); x.fill();
      x.restore();
    }
  }
  function centre(x, r, a, b) {
    const gr = x.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r); gr.addColorStop(0, a); gr.addColorStop(1, b); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
    x.shadowBlur = 0; x.fillStyle = 'rgba(120,50,0,.55)'; for (let i = 1; i < 34; i++) { const d = Math.sqrt(i / 34) * r * 0.85, q = i * 2.4; x.beginPath(); x.arc(Math.cos(q) * d, Math.sin(q) * d, r * 0.07, 0, TAU); x.fill(); }
  }
  function rose(x, dark, mid, light) {
    ring(x, 7, 145, 85, dark, mid); ring(x, 6, 112, 70, dark, light, 0.45); ring(x, 5, 82, 56, dark, mid, 0.2); ring(x, 4, 56, 42, dark, light, 0.9); ring(x, 3, 34, 28, dark, mid, 0.3);
  }
  const daisy = (x, a, b, c1, c2) => { ring(x, 14, 148, 30, a, b); ring(x, 12, 112, 26, a, b, 0.22); centre(x, 38, c1, c2); };
  const blossom = (x, a, b) => { ring(x, 5, 140, 96, a, b); centre(x, 28, '#fff3a0', '#f2a516'); };
  function makeSprites() {
    return [
      sprite(x => rose(x, '#8e0f3c', '#ec2f66', '#ff86a8')),
      sprite(x => rose(x, '#c4356f', '#ff8ab8', '#ffd3e4')),
      sprite(x => rose(x, '#c2500f', '#ff9a3c', '#ffd28a')),
      sprite(x => daisy(x, '#e9dcff', '#ffffff', '#ffe566', '#ee9a00')),
      sprite(x => daisy(x, '#ffa600', '#ffe14d', '#8a4a12', '#3d1c05')),
      sprite(x => daisy(x, '#8b2fc9', '#e3a0ff', '#fff0a0', '#e89400')),
      sprite(x => blossom(x, '#4a63d8', '#a8c4ff')),
      sprite(x => blossom(x, '#ff5d8f', '#fff0f5')),
      sprite(x => { [-0.5, 0.5, 0].forEach(a => { x.save(); x.rotate(a); ring(x, 1, 150, 48, '#06401f', '#57c56b'); x.restore(); }); })   // leaves
    ];
  }
  // Vines spiral out of the very centre like one plant growing towards you, each carrying a flower on its tip.
  // Perspective makes it feel 3D: things are tiny and dim deep in the middle, big and bright as they come near.
  const TWIST = 2.8;                                                    // how far round (radians) each vine curls
  function arrange() {
    const R = Math.hypot(W, H) * 0.47, U = Math.min(W, H), N = 60, list = [];
    for (let i = 0; i < N; i++) {
      const d = Math.sqrt((i + 0.6) / N);
      list.push({ s: (i * 3 + (i >> 3)) % 8, d, a: i * 2.39996, R: d * R, r: U * (0.028 + 0.085 * d) * rnd(0.88, 1.12), turn: rnd(0, TAU), spin: (i % 2 ? 1 : -1) * rnd(1.2, 2), phase: rnd(0, TAU) });
    }
    return list;
  }
  function stop() { cancelAnimationFrame(raf); if (cv) cv.remove(); cv = null; }
  function play({ delay = 0, dim = false, onPeak } = {}) {
    stop(); sprites = sprites || makeSprites();
    const dpr = Math.min(1.5, devicePixelRatio || 1, 2200 / innerWidth); W = innerWidth; H = innerHeight;
    cv = document.createElement('canvas'); cv.id = 'bouquet'; cv.width = W * dpr; cv.height = H * dpr; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:72;pointer-events:' + (dim ? 'auto' : 'none');
    document.body.appendChild(cv); g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); blooms = arrange();
    const t0 = performance.now() + delay * 1000; let peaked = false;
    const ease = v => v * v * (3 - 2 * v), clamp = v => Math.max(0, Math.min(1, v));
    const frame = now => {
      const t = (now - t0) / 1000;
      if (t > IN + HOVER + OUT) return stop();
      raf = requestAnimationFrame(frame); g.clearRect(0, 0, W, H);
      if (t < 0) return;
      if (!peaked && t >= IN + 0.1) { peaked = true; if (onPeak) onPeak(); }
      if (dim) { const a = t < IN ? Math.min(1, t / (IN * 0.85)) : t < IN + HOVER ? 1 : Math.max(0, 1 - (t - IN - HOVER) / OUT); g.fillStyle = `rgba(6,2,20,${a})`; g.fillRect(0, 0, W, H); }
      // grown: 0 = nothing, 1 = fully out. It rises, hovers, then runs the same growth backwards into the centre
      const grown = t < IN ? t / IN : t < IN + HOVER ? 1 : 1 - (t - IN - HOVER) / OUT;
      // where a vine is, u of the way along it; the swirl keeps turning and each vine ripples, so it is never still
      const at = (b, u) => {
        const q = b.a + TWIST * u + t * 0.22 + 0.09 * Math.sin(t * 2.4 + b.phase - u * 4) * u, m = b.R * Math.pow(u, 1.15);
        return [W / 2 + Math.cos(q) * m * 1.05, H / 2 + Math.sin(q) * m * 0.9];
      };
      const shown = blooms.map(b => ({ b, v: ease(clamp((grown - b.d * 0.3) / 0.7)) }));
      g.lineCap = 'round';
      shown.forEach(({ b, v }) => {                        // stems: thin and dark at the root, thick and bright at the tip
        if (v < 0.01) return;
        let from = at(b, 0);
        for (let n = 1; n <= 16; n++) {
          const f = n / 16, to = at(b, v * f);
          g.strokeStyle = `hsl(${b.s % 2 ? 138 : 122},55%,${14 + 36 * f * v}%)`; g.lineWidth = 1 + b.r * 0.13 * f * v;
          g.beginPath(); g.moveTo(from[0], from[1]); g.lineTo(to[0], to[1]); g.stroke(); from = to;
        }
        if (v > 0.35) [0.45, 0.72].forEach((f, n) => {     // a pair of leaves along the way
          const [x, y] = at(b, v * f), size = b.r * 1.3 * f * v;
          g.save(); g.translate(x, y); g.rotate(b.a + TWIST * v * f + (n ? -1 : 1) * (1 + 0.2 * Math.sin(t * 3 + b.phase))); g.drawImage(sprites[8], -size / 2, -size, size, size); g.restore();
        });
      });
      const stamp = (img, x, y, size, rot, squash) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, squash); g.drawImage(img, -size / 2, -size / 2, size, size); g.restore(); };
      shown.forEach(({ b, v }) => {
        if (v < 0.01) return;
        const [x, y] = at(b, v), breathe = 1 + 0.07 * Math.sin(t * 3.1 + b.phase), k = (0.12 + 0.88 * v * v) * breathe,
          rot = b.turn + b.spin * (1 - v) * 3 + t * 0.35 * b.spin, tip = 0.84 + 0.16 * Math.sin(t * 1.9 + b.phase);   // heads turn and nod
        g.globalAlpha = Math.min(1, 0.35 + v);
        stamp(sprites[8], x, y, b.r * 3.1 * k, rot, tip);
        stamp(sprites[b.s], x, y, b.r * 2.25 * k, rot, tip);
        g.globalAlpha = 1;
      });
    };
    raf = requestAnimationFrame(frame);
  }
  window.bouquet = { play, stop, get busy() { return !!cv; } };
})();
