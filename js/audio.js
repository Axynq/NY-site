// Музыкальная шкатулка: вальс и звуки синтезируются в браузере, аудиофайлов нет.
const Sound = (() => {
  const BEAT = 60 / 92;
  // Такт: бас, два звука аккорда, мелодия по долям (MIDI-ноты, 0 = пауза)
  const SONG = [
    [41, 57, 60, [81, 84, 89]], [38, 57, 62, [88, 86, 81]],
    [46, 58, 62, [86, 89, 86]], [48, 58, 64, [84, 0, 79]],
    [41, 57, 60, [81, 84, 93]], [45, 60, 64, [91, 88, 84]],
    [46, 58, 62, [86, 84, 82]], [48, 58, 64, [79, 82, 0]],
    [38, 57, 65, [81, 86, 89]], [45, 60, 64, [88, 84, 81]],
    [46, 62, 65, [82, 86, 91]], [41, 57, 60, [89, 0, 84]],
    [43, 58, 62, [86, 82, 79]], [48, 58, 64, [84, 88, 91]],
    [41, 57, 60, [89, 0, 0]], [41, 57, 60, [0, 77, 79]],
  ];
  const MUSIC_VOLUME = 0.6; // громкость мелодии: 0 тишина, 1 максимум
  let ctx, master, music, sfx, wet, noise, timer, nextTime = 0, step = 0, muted = false, layer = 0;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);

  function start() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    music = ctx.createGain();
    music.gain.value = MUSIC_VOLUME;
    music.connect(master);
    sfx = ctx.createGain();
    sfx.connect(master);

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    const len = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    const rev = ctx.createConvolver();
    rev.buffer = ir;
    wet = ctx.createGain();
    wet.gain.value = 0.28;
    music.connect(wet).connect(rev).connect(master);
    sfx.connect(wet);

    resume();
    nextTime = ctx.currentTime + 0.4;
    timer = setInterval(schedule, 100);
  }

  function resume() {
    if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  }

  function pluck(note, t, vol, decay = 1.6, out = music) {
    for (const [mult, amp, d] of [[1, 1, 1], [2, 0.22, 0.6], [4.02, 0.12, 0.25]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz(note) * mult;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * d);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + decay * d + 0.05);
    }
  }

  function schedule() {
    if (ctx.state !== 'running') return;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.35) {
      const [bass, a, b, tune] = SONG[Math.floor(step / 3) % SONG.length];
      const beat = step % 3, t = nextTime;
      if (tune[beat]) pluck(tune[beat], t, 0.13, 2);
      if (beat === 0) pluck(bass + 12, t, 0.1, 1.8);
      else { pluck(a, t, 0.045); pluck(b, t, 0.045); }
      // С каждой повешенной игрушкой музыка становится чуть богаче
      if (layer >= 1 && beat > 0) pluck(a + 12, t + BEAT / 2, 0.035);
      if (layer >= 2) pluck(b + 12, t + BEAT / 2, 0.035);
      if (layer >= 3 && tune[beat]) pluck(tune[beat] - 12, t, 0.06, 2);
      nextTime += BEAT;
      step++;
    }
  }

  function chime(root = 84) {
    if (!ctx) return;
    [0, 4, 7, 12].forEach((n, i) => pluck(root + n, ctx.currentTime + i * 0.07, 0.12, 2.2, sfx));
  }

  function sweep(from, to, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(sfx);
    o.start(t);
    o.stop(t + dur);
  }

  function crack(type, freq, t, dur, vol, attack = 0.001) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (type === 'lowpass') f.frequency.exponentialRampToValueAtTime(freq / 8, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfx);
    s.start(t, Math.random());
    s.stop(t + dur);
  }

  const ready = () => ctx && ctx.state === 'running';

  // Свист взлетающей ракеты; k — громкость от 0 до 1
  function whistle(k) {
    if (ready()) sweep(600, 1900, ctx.currentTime, 0.9, 0.035 * k);
  }

  // Далёкий залп: мягкий раскат и треск искр, без резкого удара
  function boom(k) {
    if (!ready()) return;
    const t = ctx.currentTime;
    crack('lowpass', 2600, t, 2.2, 0.24 * k, 0.05);
    for (let i = 0; i < 26; i++) crack('highpass', 2500, t + 0.3 + Math.random() * 1.4, 0.04, 0.11 * k * Math.random());
  }

  function hiss(freq, vol, dur) {
    if (!ctx || ctx.state !== 'running') return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(freq / 5, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random());
    s.stop(t + dur);
  }

  function duck(low) {
    if (ctx) music.gain.setTargetAtTime(low ? 0.0001 : MUSIC_VOLUME, ctx.currentTime, low ? 0.2 : 0.1);
  }

  function toggle() {
    muted = !muted;
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    return muted;
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else resume();
  });
  // iOS может прервать звук звонком: оживляем его при следующем касании
  document.addEventListener('pointerup', resume);

  return {
    start, chime, duck, toggle,
    setLayer: (n) => { layer = n; },
    boom, whistle,
    paper: () => hiss(5000, 0.07, 0.45),
  };
})();
