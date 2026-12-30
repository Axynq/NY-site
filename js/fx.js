// Два холста: задний (звёзды, салют) и передний (снег, искры, ноты).
const FX = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const back = document.getElementById('fxBack'), front = document.getElementById('fxFront');
  const b = back.getContext('2d'), f = front.getContext('2d');
  const rnd = (a, z) => a + Math.random() * (z - a);
  const COLORS = ['#ffd166', '#ff8f70', '#ff6f91', '#9fd8ff', '#c8f2b0', '#fff1c9'];
  let W = 0, H = 0, last = 0, starTarget = 0.12, starLevel = 0.12, showUntil = 0, nextRocket = 0, showStart = 0;

  // Первые секунды салют звучит громко, потом уходит в фон, чтобы не мешать читать письмо
  const loudness = () => Math.max(0.12, Math.min(1, 1 - (performance.now() - showStart - 5000) / 2500));

  const stars = Array.from({ length: 130 }, () => ({
    x: Math.random(), y: Math.random() ** 1.3 * 0.62, r: rnd(0.6, 1.9), p: rnd(0, 6.3), late: Math.random(),
  }));
  const flakes = Array.from({ length: calm ? 25 : 95 }, () => {
    const z = Math.random();
    return { x: Math.random(), y: Math.random(), r: 1 + z * 2.6, v: 16 + z * 38, p: rnd(0, 6.3), a: 0.35 + z * 0.5 };
  });
  let rockets = [], sparks = [], dust = [], notes = [];

  function resize() {
    W = innerWidth; H = innerHeight;
    notes = []; dust = []; // после поворота экрана старые координаты неверны
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    for (const [c, g] of [[back, b], [front, f]]) {
      c.width = W * dpr; c.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  addEventListener('resize', resize);
  resize();

  function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 6.284); g.fill(); }

  function drawStars(t) {
    b.fillStyle = '#fff6da';
    for (const s of stars) {
      const on = Math.min(1, Math.max(0, starLevel * 1.8 - s.late * 0.8));
      const a = Math.max(0.12, on) * (0.7 + 0.3 * Math.sin(t * 1.4 + s.p));
      const x = s.x * W, y = s.y * H, r = s.r * (0.8 + on * 0.5);
      b.globalAlpha = a;
      dot(b, x, y, r);
      if (s.r > 1.6 && on > 0.4) {
        const l = r * 4;
        b.beginPath();
        b.moveTo(x, y - l); b.quadraticCurveTo(x, y, x + l, y); b.quadraticCurveTo(x, y, x, y + l);
        b.quadraticCurveTo(x, y, x - l, y); b.quadraticCurveTo(x, y, x, y - l);
        b.fill();
      }
    }
    b.globalAlpha = 1;
  }

  function burst(x, y) {
    const c = COLORS[Math.floor(rnd(0, COLORS.length))], c2 = COLORS[Math.floor(rnd(0, COLORS.length))];
    const n = calm ? 18 : 64, power = Math.min(W, H) * rnd(0.26, 0.4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.284 + rnd(-0.05, 0.05), v = power * (i % 3 ? rnd(0.85, 1) : rnd(0.4, 0.6));
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, k: rnd(0.45, 0.7), c: i % 3 ? c : c2 });
    }
    Sound.boom(loudness());
  }

  function drawFireworks(dt, now) {
    if (now < showUntil && now > nextRocket) {
      nextRocket = now + (calm ? 2500 : rnd(420, 1050));
      rockets.push({ x: W * rnd(0.08, 0.92), y: H * 0.72, ty: H * rnd(0.08, 0.36) });
      Sound.whistle(loudness());
    }
    b.fillStyle = '#ffe9b0';
    rockets = rockets.filter((r) => {
      r.y -= (r.y - r.ty) * 2.6 * dt + 40 * dt;
      dot(b, r.x, r.y, 2.4);
      if (r.y > r.ty + 6) return true;
      burst(r.x, r.y);
      return false;
    });
    b.lineWidth = 2.4;
    b.lineCap = 'round';
    sparks = sparks.filter((s) => {
      const drag = Math.exp(-1.7 * dt);
      s.vx *= drag; s.vy = s.vy * drag + 46 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.life -= s.k * dt;
      if (s.life <= 0) return false;
      b.globalAlpha = Math.min(1, s.life * 1.6);
      b.strokeStyle = s.c;
      b.beginPath(); b.moveTo(s.x, s.y); b.lineTo(s.x - s.vx * 0.07, s.y - s.vy * 0.07); b.stroke();
      return true;
    });
    b.globalAlpha = 1;
  }

  function drawFront(dt, t) {
    f.fillStyle = '#fff';
    for (const s of flakes) {
      s.y += (s.v * dt) / H;
      if (s.y > 1.02) { s.y = -0.02; s.x = Math.random(); }
      f.globalAlpha = s.a;
      dot(f, s.x * W + Math.sin(t * 0.7 + s.p) * 14, s.y * H, s.r);
    }
    dust = dust.filter((s) => {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 70 * dt; s.life -= dt * 0.9;
      if (s.life <= 0) return false;
      f.globalAlpha = s.life; f.fillStyle = s.c;
      dot(f, s.x, s.y, 3 * s.life + 0.5);
      return true;
    });
    notes = notes.filter((n) => {
      n.t += dt;
      if (n.t > 3.4) return false;
      const s = n.s;
      f.save();
      f.globalAlpha = Math.min(1, n.t * 4, (3.4 - n.t) * 0.8);
      f.translate(n.x + n.dx * n.t + Math.sin(n.t * 3 + n.p) * 10, n.y - n.t * 52);
      f.rotate(Math.sin(n.t * 2 + n.p) * 0.25);
      f.fillStyle = f.strokeStyle = n.c;
      f.lineWidth = s * 0.16;
      f.beginPath(); f.ellipse(0, 0, s * 0.38, s * 0.28, -0.4, 0, 6.284); f.fill();
      f.beginPath(); f.moveTo(s * 0.32, -s * 0.05); f.lineTo(s * 0.32, -s * 1.2);
      f.quadraticCurveTo(s * 0.4, -s * 0.85, s * 0.8, -s * 0.7); f.stroke();
      f.restore();
      return true;
    });
    f.globalAlpha = 1;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    starLevel += (starTarget - starLevel) * Math.min(1, dt * 0.9);
    b.clearRect(0, 0, W, H);
    f.clearRect(0, 0, W, H);
    drawStars(now / 1000);
    drawFireworks(dt, now);
    drawFront(dt, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    stars: () => { starTarget = 1; },
    sparkle(x, y, n = 26) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.284), v = rnd(30, 150);
        dust.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rnd(0.6, 1), c: COLORS[i % COLORS.length] });
      }
    },
    note(x, y, size) {
      notes.push({ x, y, s: size, dx: rnd(-22, 22), p: rnd(0, 6.3), t: 0, c: COLORS[Math.floor(rnd(0, COLORS.length))] });
    },
    fireworks(ms, loud) {
      showStart = loud ? performance.now() : -1e6;
      showUntil = performance.now() + ms; nextRocket = 0; },
  };
})();
