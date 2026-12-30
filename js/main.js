(() => {
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const scene = $('#scene'), tree = $('#tree'), intro = $('#intro'), caption = $('#caption');
  const envelope = $('#envelope'), letter = $('#letter'), mute = $('#mute');
  const TREE_W = 600;

  // Случайность с постоянным зерном: ёлка всегда выглядит одинаково
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function svg(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }

  /* ---------- Рисуем лес и ёлку ---------- */

  let forest = 'M0 88H1200V200H0Z';
  for (let x = -6; x < 1200; x += 13 + rand() * 9) {
    const h = 26 + rand() * 30, w = h * 0.3, y = 92 - h;
    // Три яруса, каждый следующий шире
    for (const [a, b, k] of [[0, 0.42, 0.55], [0.22, 0.7, 0.8], [0.46, 1, 1]]) {
      forest += `M${x} ${y + a * h}L${x + w * k} ${y + b * h}H${x - w * k}Z`;
    }
  }
  $('#forestPath').setAttribute('d', forest);

  const TIERS = [
    { top: 60, base: 225, hw: 108, tips: 5 },
    { top: 130, base: 340, hw: 160, tips: 6 },
    { top: 220, base: 460, hw: 208, tips: 8 },
    { top: 320, base: 580, hw: 252, tips: 9 },
    { top: 430, base: 690, hw: 288, tips: 11 },
  ];

  // Точка правого края яруса, t от 0 (верхушка) до 1 (нижний угол)
  function edge({ top, base, hw }, t) {
    const h = base - top, q = 1 - t;
    const bez = (a, b, c, d) => q * q * q * a + 3 * q * q * t * b + 3 * q * t * t * c + t * t * t * d;
    return [bez(0, hw * 0.16, hw * 0.52, hw), bez(top, top + h * 0.45, base - h * 0.22, base)];
  }

  function halfWidth(y) {
    let w = 0;
    for (const T of TIERS) {
      if (y < T.top || y > T.base + 12) continue;
      let t = 0;
      while (t < 1 && edge(T, t)[1] < y) t += 0.04;
      w = Math.max(w, edge(T, Math.min(1, t))[0]);
    }
    return w;
  }

  const tiersG = $('#tiers');
  [...TIERS].reverse().forEach((T) => {
    const g = svg('g', {}, tiersG);
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push(edge(T, i / 20));
    const sag = 24;
    const tip = (i) => {
      const u = 1 - (2 * i) / T.tips;
      return [300 + u * T.hw, T.base + sag * (1 - u * u) + (i % 2 ? 5 : 0)];
    };
    let d = 'M' + pts.map(([x, y]) => `${300 + x} ${y}`).join('L');
    let hem = `M${tip(0).join(' ')}`;
    for (let i = 1; i <= T.tips; i++) {
      const [x0, y0] = tip(i - 1), [x, y] = tip(i);
      const q = `Q${(x0 + x) / 2} ${(y0 + y) / 2 - 24} ${x} ${y}`;
      d += q;
      hem += q;
    }
    d += 'L' + [...pts].reverse().map(([x, y]) => `${300 - x} ${y}`).join('L') + 'Z';
    svg('path', { d, transform: 'translate(0 14)', fill: '#0c2c30', opacity: 0.45 }, g);
    svg('path', { d, fill: 'url(#tg)', stroke: '#17483f', 'stroke-width': 4, 'stroke-linejoin': 'round' }, g);

    // Хвоя
    let light = '', dark = '';
    for (let i = 0; i < 64; i++) {
      const t = 0.3 + rand() * 0.66, [ew, y] = edge(T, t), u = (rand() * 2 - 1) * 0.86;
      const x = 300 + u * ew, l = 12 + rand() * 12;
      const s = `M${x} ${y}q${u * l * 0.6} ${l * 0.4} ${u * l} ${l}`;
      if (rand() > 0.5) light += s; else dark += s;
    }
    svg('path', { d: light, fill: 'none', stroke: '#6fbd93', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.45 }, g);
    svg('path', { d: dark, fill: 'none', stroke: '#0f3b36', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.45 }, g);
    svg('path', { d: hem, fill: 'none', stroke: '#b9dcd8', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.5 }, g);

    // Снег на плечах яруса
    for (const side of [-1, 1]) {
      const outer = [], inner = [], from = side < 0 ? 0.5 : 0.6;
      for (let i = 0; i <= 22; i++) {
        const s = i / 22, [x, y] = edge(T, from + (1 - from) * s);
        const thick = Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.06)) * T.hw * 0.13 + Math.sin(s * 17) * 3;
        outer.push(`${300 + side * (x + 2)} ${y - 3}`);
        inner.unshift(`${300 + side * (x - thick * 0.75)} ${y + thick * 0.55}`);
      }
      svg('path', { d: `M${outer.join('L')}L${inner.join('L')}Z`, fill: '#eef5ff', stroke: '#eef5ff', 'stroke-width': 5, 'stroke-linejoin': 'round' }, g);
    }
  });

  // Гирлянда
  const garland = $('#garland'), bulbs = [];
  const BULB_COLORS = ['#ffd166', '#ff7b6b', '#8fd3ff', '#ffb056', '#b5e48c'];
  const defs = tree.querySelector('defs');
  BULB_COLORS.forEach((c, i) => {
    const r = svg('radialGradient', { id: 'bulb' + i }, defs);
    svg('stop', { offset: 0, 'stop-color': c, 'stop-opacity': 0.95 }, r);
    svg('stop', { offset: 1, 'stop-color': c, 'stop-opacity': 0 }, r);
  });
  [[196, 5], [306, 6], [422, 8], [540, 10], [652, 12]].forEach(([y, n], row) => {
    const w = halfWidth(y) - 8, tilt = row % 2 ? 12 : -12;
    const at = (u) => [300 + u * w, y + tilt * u + 26 * (1 - u * u)];
    svg('path', {
      d: `M${at(-1).join(' ')}Q300 ${y + 52} ${at(1).join(' ')}`,
      fill: 'none', stroke: '#17332f', 'stroke-width': 3,
    }, garland);
    for (let i = 0; i < n; i++) {
      const [x, by] = at(-0.92 + (1.84 * i) / (n - 1)), c = (i + row * 2) % 5;
      const g = svg('g', { class: 'bulb', style: `--c:${BULB_COLORS[c]};--d:${-rand() * 5}s` }, garland);
      svg('circle', { class: 'halo', cx: x, cy: by + 7, r: 27, fill: `url(#bulb${c})` }, g);
      svg('ellipse', { class: 'glass', cx: x, cy: by + 8, rx: 6, ry: 8.5 }, g);
      bulbs.push({ g, x, y: by, warm: c === 0 || c === 3 });
    }
  });

  function lightBulbs(list, x, y, speed) {
    list.forEach((o) => setTimeout(() => o.g.classList.add('on'), Math.hypot(o.x - x, o.y - y) * speed));
  }

  /* ---------- Игрушки ---------- */

  const SIZE = { cassette: [160, 128], moon: [96, 120], heart: [96, 112] };
  const HOME = { cassette: [300, 500], moon: [250, 300], heart: [365, 360] };
  const toys = [...document.querySelectorAll('.toy')].map((el) => ({
    el, name: el.dataset.toy, w: SIZE[el.dataset.toy][0], h: SIZE[el.dataset.toy][1],
    slot: $(`[data-slot=${el.dataset.toy}]`), hung: null, x: 0, y: 0,
  }));
  const treeRect = () => tree.getBoundingClientRect();

  // x, y: верхняя середина игрушки на экране
  function moveTo(toy, x, y) {
    toy.x = x; toy.y = y;
    toy.el.style.transform = `translate3d(${x - toy.px / 2}px, ${y}px, 0)`;
  }

  function place(toy) {
    const r = treeRect(), k = r.width / TREE_W;
    toy.px = toy.w * k;
    toy.el.style.width = toy.px + 'px';
    if (toy.hung) moveTo(toy, r.left + toy.hung[0] * k, r.top + toy.hung[1] * k);
    else {
      const s = toy.slot.getBoundingClientRect();
      moveTo(toy, s.left + s.width / 2, s.top + (s.height - toy.h * k) / 2);
    }
  }
  function layout() {
    toys.forEach((t) => { t.el.classList.remove('settle'); if (t !== drag?.toy) place(t); });
  }

  // Ближайшее к точке место на ёлке, где игрушка помещается и не закрывает другие
  function bestSpot(toy, wx, wy) {
    let best = null, bestCost = Infinity;
    for (let y = 110; y + toy.h <= 705; y += 9) {
      for (let x = 60; x <= 540; x += 9) {
        const off = Math.abs(x - 300);
        if (off > halfWidth(y + 8) - 6 || off + toy.w * 0.36 > halfWidth(y + toy.h * 0.55)) continue;
        let cost = Math.hypot(x - wx, y - wy);
        for (const o of toys) {
          if (!o.hung || o === toy) continue;
          const ox = (toy.w + o.w) / 2 - Math.abs(x - o.hung[0]);
          const oy = Math.min(y + toy.h, o.hung[1] + o.h) - Math.max(y, o.hung[1]);
          if (ox > 0 && oy > 0) cost += 2000 + ox * oy;
        }
        if (cost < bestCost) { bestCost = cost; best = [x, y]; }
      }
    }
    return best;
  }

  let drag = null, started = false, hintTimer;

  toys.forEach((toy) => {
    const { el } = toy;
    el.addEventListener('pointerdown', (e) => {
      if (drag || !started) return;
      clearTimeout(hintTimer);
      if (toy.hung) return;
      el.setPointerCapture(e.pointerId);
      el.classList.remove('settle', 'nudge');
      drag = { toy, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: toy.x, y: toy.y, moved: false, lift: e.pointerType === 'touch' ? 26 : 0 };
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId || drag.toy !== toy) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 8) return;
        drag.moved = true;
        el.classList.add('held');
        scene.classList.add('dragging');
      }
      moveTo(toy, drag.x + dx, drag.y + dy - drag.lift);
    });
    const finish = (e) => {
      if (!drag || drag.id !== e.pointerId || drag.toy !== toy) return;
      const { moved } = drag;
      drag = null;
      el.classList.remove('held');
      scene.classList.remove('dragging');
      if (e.type === 'pointercancel') return goHome(toy);
      if (!moved) return hang(toy, ...HOME[toy.name]); // касание вместо перетаскивания
      const r = treeRect(), k = r.width / TREE_W;
      const x = (toy.x - r.left) / k, y = (toy.y - r.top) / k, cy = y + toy.h / 2;
      const near = cy > 50 && cy < 740 && Math.abs(x - 300) < Math.max(100, halfWidth(cy)) + 55;
      if (near) hang(toy, x, y); else goHome(toy);
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('click', (e) => {
      if (toy.hung) {
        if (performance.now() - toy.at < 700) return;
        ring(toy);
        if (toy.name === 'cassette' && window.LETTER.playlist) window.open(window.LETTER.playlist, '_blank', 'noopener');
      } else if (e.detail === 0 && started) hang(toy, ...HOME[toy.name]); // клавиатура, VoiceOver
    });
  });

  function goHome(toy) {
    toy.el.classList.add('settle');
    place(toy);
    armHint();
  }

  const center = (toy) => [toy.x, toy.y + (toy.px * toy.h) / toy.w / 2];

  function ring(toy) {
    toy.el.classList.remove('ring');
    void toy.el.offsetWidth;
    toy.el.classList.add('ring');
    Sound.chime({ cassette: 77, moon: 84, heart: 81 }[toy.name]);
    FX.sparkle(...center(toy), 14);
    if (toy.name === 'cassette') playNotes(toy, 5);
  }

  function playNotes(toy, n) {
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const [x, y] = center(toy);
        FX.note(x + (Math.random() - 0.5) * toy.px * 0.7, y - 12, Math.max(15, toy.px * 0.13));
      }, i * 280);
    }
  }

  function hang(toy, x, y) {
    toy.hung = bestSpot(toy, x, y);
    toy.at = performance.now();
    toy.el.classList.add('settle', 'hung');
    toy.el.setAttribute('aria-label', { cassette: 'Касета songs for crying', moon: 'Місяць', heart: 'Сердечко' }[toy.name]);
    place(toy);
    const count = toys.filter((t) => t.hung).length;
    Sound.setLayer(count);
    say(['', 'Залишилося дві', 'І остання', ''][count]);
    setTimeout(() => {
      ring(toy);
      FX.sparkle(...center(toy));
      scene.classList.add('has-' + toy.name);
      if (toy.name === 'cassette') {
        playNotes(toy, 9);
        setInterval(() => { if (!document.hidden) playNotes(toy, 2); }, 5000);
      }
      if (toy.name === 'moon') FX.stars();
      if (toy.name === 'heart') lightBulbs(bulbs.filter((o) => o.warm), toy.hung[0], toy.hung[1] + 66, 4);
    }, 480);
    if (count === toys.length) finale(); else armHint();
  }

  /* ---------- Подсказки ---------- */

  let sayTimer;
  function say(text) {
    caption.classList.remove('show');
    clearTimeout(sayTimer);
    if (text) sayTimer = setTimeout(() => { caption.textContent = text; caption.classList.add('show'); }, 500);
  }

  function armHint() {
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      const toy = toys.find((t) => !t.hung);
      if (!toy || drag) return;
      toy.el.classList.remove('nudge');
      void toy.el.offsetWidth;
      toy.el.classList.add('nudge');
      const [x, y] = center(toy), r = treeRect(), tx = r.left + r.width / 2, ty = r.top + r.height * 0.55;
      const at = (a, b, s) => `translate(${a}px, ${b}px) scale(${s})`;
      $('#hand').animate([
        { transform: at(x, y, 1.5), opacity: 0 },
        { transform: at(x, y, 1), opacity: 0.9, offset: 0.2 },
        { transform: at(tx, ty, 1), opacity: 0.9, offset: 0.8 },
        { transform: at(tx, ty, 1.5), opacity: 0 },
      ], { duration: 2200, easing: 'ease-in-out' });
      armHint();
    }, 6500);
  }

  /* ---------- Финал и письмо ---------- */

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function finale() {
    clearTimeout(hintTimer);
    scene.classList.add('all-hung');
    await wait(3000);
    Sound.duck(true);
    scene.classList.add('dark');
    bulbs.forEach((o) => o.g.classList.remove('on'));
    await wait(1700);
    scene.classList.remove('dark');
    scene.classList.add('lit');
    Sound.duck(false);
    Sound.chime(89);
    lightBulbs(bulbs, 300, 60, 2.2);
    const r = treeRect();
    FX.sparkle(r.left + r.width / 2, r.top + r.width * 0.1, 50);
    FX.fireworks(22000, true);
    await wait(5200);
    envelope.hidden = false;
    Sound.chime(77);
    say('Під ялинкою щось з’явилося');
  }

  window.LETTER.text.trim().split(/\n\s*\n/).forEach((t) => {
    const p = document.createElement('p');
    p.textContent = t.replace(/\s*\n\s*/g, ' ');
    $('#letterText').appendChild(p);
  });

  let openedAt = 0;
  envelope.addEventListener('click', () => {
    openedAt = performance.now();
    letter.hidden = false;
    $('.paper-scroll').scrollTop = 0;
    Sound.paper();
    say('');
    $('#closeLetter').focus({ preventScroll: true });
  });
  async function closeLetter() {
    // Второе касание сразу после открытия не должно закрывать письмо
    if (letter.hidden || letter.classList.contains('closing') || performance.now() - openedAt < 1200) return;
    letter.classList.add('closing');
    Sound.paper();
    await wait(350);
    letter.hidden = true;
    letter.classList.remove('closing');
    FX.fireworks(7000);
    envelope.focus({ preventScroll: true });
  }
  $('#closeLetter').addEventListener('click', closeLetter);
  letter.addEventListener('click', (e) => { if (e.target === letter) closeLetter(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLetter(); });

  /* ---------- Старт ---------- */

  intro.addEventListener('click', () => {
    if (started) return;
    started = true;
    Sound.start();
    intro.classList.add('gone');
    setTimeout(() => { intro.hidden = true; }, 1000);
    mute.hidden = false;
    scene.classList.add('started');
    layout();
    say('Перетягни іграшки на ялинку');
    armHint();
  });
  mute.addEventListener('click', () => {
    const off = Sound.toggle();
    mute.setAttribute('aria-pressed', off);
    mute.setAttribute('aria-label', off ? 'Увімкнути звук' : 'Вимкнути звук');
  });
  addEventListener('resize', layout);
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // щипок в Safari
  layout();
})();
