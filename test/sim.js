// Prosty bot wspina się po wieży: sprawdza, że każde piętro da się pokonać, i mierzy trudność.
const G = require('../game.js'), N = +process.argv[2] || 150, god = process.argv[3] === 'god';
const res = [], hits = {}; let stuck = 0;
for (let s = 0; s < N; s++) {
  const g = G.create(s * 7919 + 1); let last = 0, lastT = 0;
  while (!g.dead && g.t < 600 && g.floor < 400) {
    const p = g.p, base = p.on >= 0 ? p.on : Math.max(0, Math.floor(p.y / G.GAP + (p.vy > 0 ? p.vy * p.vy / 3000 / G.GAP : 0)));
    let tgt = g.plat(p.on >= 0 ? base + 1 : base); if (tgt.gone) tgt = g.plat(tgt.i + (p.on >= 0 ? 1 : -1) || 0);
    const tx = tgt.x - (tgt.spikes || 0) * 22, dx = tx - p.x - p.vx * .16;
    const jump = p.on >= 0 && Math.abs(tx - p.x) < 150;
    g.step({ l: dx < -9, r: dx > 9, jump });
    if (god) g.p.safe = Math.max(g.p.safe, 0), g.clock = 0;
    for (const e of g.events) if (e.type === 'hit') hits[e.kind] = (hits[e.kind] || 0) + 1;
    g.events.length = 0;
    if (!isFinite(p.x + p.y + g.cam)) throw Error('NaN, wieża ' + s);
    if (g.floor > last) { last = g.floor; lastT = g.t; }
    if (g.t - lastT > 40) { stuck++; break; }
  }
  res.push(g.floor);
}
res.sort((a, b) => a - b);
console.log({ wieze: N, min: res[0], mediana: res[N >> 1], p90: res[Math.floor(N * .9)], max: res[N - 1], stuck, hits });
// osiągalność: skok z miejsca sięga ok. 145 px w bok (ruchome platformy liczone w środku toru)
let bad = 0, total = 0;
for (let s = 0; s < 400; s++) { const g = G.create(s); g.plat(400); for (let i = 1; i <= 400; i++) { const a = g.plats[i - 1], b = g.plats[i]; total++;
  const gap = Math.abs(a.x0 - b.x0) - a.w / 2 - b.w / 2; if (gap > 110) bad++; if (b.x0 - b.w / 2 - (b.swing || 0) < G.L - .01 || b.x0 + b.w / 2 + (b.swing || 0) > G.R + .01) bad++; } }
console.log({ pietra: total, nieosiagalne: bad }); if (bad || stuck) process.exit(1);
