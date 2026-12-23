// Silnik gry: fizyka, piętra, przeszkody. Bez rysowania, więc da się go testować w Node.
// Oś y rośnie w górę. Piętro i leży na wysokości i * GAP.
const Game = (() => {
  const W = 400, H = 640, L = 24, R = 376, GAP = 64, HALF = 11, DT = 1 / 120, G = 1500;
  const FROM = { crumble: 10, move: 18, icicle: 25, spikes: 38, bird: 55, wind: 90 }; // od którego piętra
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function create(seed = Math.random() * 2 ** 32) {
    let a = seed >>> 0;
    const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
    const g = {
      t: 0, cam: -70, speed: 0, level: 0, clock: 0, floor: 0, dead: false, best: 0, combo: 0, comboT: 0, shield: false,
      p: { x: W / 2, y: 0, vx: 0, vy: 0, face: 1, on: 0, air: 0, stun: 0, safe: 0, spin: 0 },
      plats: [], icicles: [], birds: [], wind: 0, windT: 0, nextWind: 6, nextIce: 2, nextBird: 3, events: [],
    };
    const emit = (type, d = {}) => g.events.push({ type, x: g.p.x, y: g.p.y, ...d });

    function plat(i) {
      while (g.plats.length <= i) {
        const n = g.plats.length, prev = g.plats[n - 1];
        if (n % 50 === 0) { g.plats.push({ i: n, x: W / 2, x0: W / 2, w: R - L, type: 'full', dx: 0 }); continue; }
        let w = clamp(175 - n * .62, 82, 175) + (rnd() - .5) * 30, type = 'ice', spikes = 0;
        const r = rnd();
        if (n >= FROM.crumble && prev.type !== 'crumble' && r < .16) type = 'crumble';
        else if (n >= FROM.move && r < .34) type = 'move';
        else if (n > 6 && r > .95) type = 'spring';
        else if (n >= FROM.spikes && r > .74) { w = Math.max(w, 124); spikes = rnd() < .5 ? -1 : 1; }
        const swing = type === 'move' ? 30 + rnd() * 22 : 0, lo = L + w / 2 + swing, hi = R - w / 2 - swing;
        const from = prev.type === 'full' ? W / 2 : prev.x0, reach = prev.type === 'full' ? 150 : 135;
        const x = clamp(from + (rnd() * 2 - 1) * reach, lo, hi);
        g.plats.push({ i: n, x, x0: x, w, type, spikes, swing, ph: rnd() * 6.28, dx: 0, broke: 0, gone: false });
      }
      return g.plats[i];
    }
    g.plat = plat;

    function hit(kind, away) {
      const p = g.p;
      if (p.safe > 0) return;
      p.safe = 1.5; p.on = -1; p.air = 1;
      if (g.shield) { g.shield = false; if (kind === 'spikes') p.vy = 560; emit('shield'); return; }
      p.stun = .5; p.vx = away * 230; p.vy = kind === 'spikes' ? 330 : Math.min(p.vy, 0) - 60;
      g.combo = 0; emit('hit', { kind });
    }
    function endCombo() {
      if (g.combo >= 12) { const had = g.shield; g.shield = true; emit('combo', { n: g.combo, shield: !had }); }
      g.combo = 0;
    }
    function land(pl) {
      const p = g.p, from = p.last ?? 0, up = pl.i - from;
      p.on = pl.i; p.y = pl.i * GAP; p.vy = 0; p.air = 0; p.spin = 0; p.last = pl.i;
      if (up >= 2) { g.combo += up; g.comboT = 2.4; g.best = Math.max(g.best, g.combo); }
      else if (up) endCombo();
      if (pl.i > g.floor) { g.floor = pl.i; if (pl.i % 50 === 0) emit('zone', { n: pl.i }); }
      emit('land', { up });
      if (pl.spikes && (p.x - pl.x) * pl.spikes > pl.w / 2 - 38) return hit('spikes', -pl.spikes);
      if (pl.type === 'crumble' && !pl.broke) { pl.broke = .75; emit('crack'); }
      if (pl.type === 'spring') { p.vy = 960; p.on = -1; p.air = 1; p.spin = 1; emit('spring'); }
    }

    g.step = input => {
      if (g.dead) return;
      const p = g.p, dt = DT; g.t += dt;
      p.stun = Math.max(0, p.stun - dt); p.safe = Math.max(0, p.safe - dt);
      const dir = p.stun ? 0 : (input.r ? 1 : 0) - (input.l ? 1 : 0), ground = p.on >= 0;

      // ruch platform
      const lo = Math.max(0, Math.floor(g.cam / GAP) - 1), hi = Math.ceil((g.cam + H) / GAP) + 1;
      plat(hi + 4);
      for (let i = lo; i <= hi; i++) {
        const pl = g.plats[i];
        if (pl.type === 'move') { const x = pl.x0 + Math.sin(g.t * 1.5 + pl.ph) * pl.swing; pl.dx = x - pl.x; pl.x = x; }
        if (pl.broke > 0 && (pl.broke -= dt) <= 0) { pl.gone = true; emit('break', { x: pl.x, y: i * GAP, w: pl.w }); }
      }

      // poziomo: śliski lód, rozpęd zamienia się w wysokość skoku
      if (dir) { p.vx += dir * (p.vx * dir < 0 ? 2300 : ground ? 1250 : 1150) * dt; p.face = dir; }
      else { const f = (ground ? 850 : 260) * dt; p.vx = Math.abs(p.vx) < f ? 0 : p.vx - Math.sign(p.vx) * f; }
      if (g.wind && !ground) p.vx += g.wind * 420 * dt;
      p.vx = clamp(p.vx, -410, 410); p.x += p.vx * dt;
      if (ground) p.x += g.plats[p.on].dx;
      if (p.x < L + HALF || p.x > R - HALF) {
        p.x = clamp(p.x, L + HALF, R - HALF);
        if (Math.abs(p.vx) > 130) { p.vx *= -.9; emit('wall'); } else p.vx = 0;
      }

      // pionowo
      if (ground) {
        const pl = g.plats[p.on];
        p.y = p.on * GAP;
        if (pl.gone || Math.abs(p.x - pl.x) > pl.w / 2 + 7) { p.on = -1; p.air = 0; p.vy = 0; }
        else if (pl.spikes && (p.x - pl.x) * pl.spikes > pl.w / 2 - 38) hit('spikes', -pl.spikes);
      } else p.air += dt;
      if (input.jump && !p.stun && (p.on >= 0 || p.air < .07 && p.vy === 0 || p.air < .07 && p.vy < 0)) {
        const fast = Math.abs(p.vx);
        p.vy = 505 + fast * .92; p.on = -1; p.air = 1; p.spin = fast > 300 ? 1 : 0; emit('jump', { fast });
      }
      if (p.on < 0) {
        const y0 = p.y; p.vy = Math.max(-820, p.vy - G * dt); p.y += p.vy * dt;
        if (p.vy < 0) {
          const i = Math.floor(y0 / GAP + 1e-9), pl = i >= 0 && plat(i);
          if (pl && !pl.gone && p.y <= i * GAP && Math.abs(p.x - pl.x) <= pl.w / 2 + 7) land(pl);
        }
      }
      if (g.combo && (g.comboT -= dt) <= 0) endCombo();

      // ekran sam jedzie w górę, coraz szybciej
      if (g.floor >= 4) {
        g.clock += dt;
        const lv = Math.floor(g.clock / 22);
        if (lv > g.level) { g.level = lv; emit('faster'); }
        g.speed = Math.min(165, 34 + 11 * g.level);
        g.cam += g.speed * dt;
      }
      const top = p.y - H * .56;
      if (top > g.cam) g.cam += (top - g.cam) * Math.min(1, dt * 9);

      hazards(dt);
      if (p.y < g.cam - 46) { endCombo(); g.dead = true; emit('dead'); }
    };

    function hazards(dt) {
      const p = g.p, hard = clamp((g.floor - 25) / 200, 0, 1);
      if (g.floor >= FROM.icicle && (g.nextIce -= dt) <= 0) {
        g.nextIce = 4.6 - hard * 2.6 + rnd() * 1.5;
        g.icicles.push({ x: clamp(p.x + (rnd() - .5) * 170, L + 14, R - 14), y: 0, wait: 1, vy: -140 });
      }
      for (const c of g.icicles) {
        if (c.wait > 0) { c.wait -= dt; c.y = g.cam + H - 8; continue; } // najpierw ostrzeżenie
        c.vy = Math.max(-520, c.vy - 700 * dt); c.y += c.vy * dt;
        if (Math.abs(c.x - p.x) < 17 && c.y - 34 < p.y + 34 && c.y > p.y) { if (p.safe <= 0) { c.y = -1e9; hit('icicle', p.x < c.x ? -1 : 1); } }
      }
      g.icicles = g.icicles.filter(c => c.y > g.cam - 60);

      if (g.floor >= FROM.bird && (g.nextBird -= dt) <= 0) {
        g.nextBird = 6.5 - hard * 2.8 + rnd() * 2;
        const s = rnd() < .5 ? 1 : -1;
        g.birds.push({ x: s > 0 ? L - 12 : R + 12, y0: (Math.floor(p.y / GAP) + 2 + Math.floor(rnd() * 2)) * GAP + 30, y: 0, s, wait: 1, t: rnd() * 6 });
      }
      for (const b of g.birds) {
        b.t += dt; b.y = b.y0 + Math.sin(b.t * 3.2) * 12;
        if (b.wait > 0) { b.wait -= dt; continue; }
        b.x += b.s * (105 + hard * 60) * dt;
        if (Math.abs(b.x - p.x) < 22 && Math.abs(b.y - p.y - 17) < 25) hit('bird', b.s);
      }
      g.birds = g.birds.filter(b => b.x > L - 40 && b.x < R + 40 && b.y > g.cam - 60);

      if (g.floor >= FROM.wind) {
        if (g.wind) { if ((g.windT -= dt) <= 0) g.wind = 0; }
        else if ((g.nextWind -= dt) <= 0) { g.wind = rnd() < .5 ? -1 : 1; g.windT = 3; g.nextWind = 9 + rnd() * 5; emit('wind', { s: g.wind }); }
      }
    }
    plat(20);
    return g;
  }
  return { create, W, H, L, R, GAP, DT, FROM };
})();
if (typeof module !== 'undefined') module.exports = Game;
