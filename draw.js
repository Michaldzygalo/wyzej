// Grafika: wieża, strefy co 50 pięter, pingwin, przeszkody, chorągiewki z rekordami znajomych.
const Draw = (() => {
  const { W, H, L, R, GAP } = Game;
  const ZONES = [
    { name: 'Zamarznięta brama', sky: ['#1b7fa6', '#a5dcea'], wall: '#2b6f8f', line: '#205a76', ice: '#c9f1fb', edge: '#5fb4d0' },
    { name: 'Różowy świt', sky: ['#a63a5c', '#f7b08e'], wall: '#8c3b56', line: '#722c45', ice: '#ffe3dc', edge: '#dd7f86' },
    { name: 'Burzowe piętra', sky: ['#1f2d36', '#5f7a86'], wall: '#34444e', line: '#26343d', ice: '#d5e2e8', edge: '#7e99a6' },
    { name: 'Zorza', sky: ['#04201d', '#0f5b4c'], wall: '#0f3f38', line: '#0a302a', ice: '#c6ffe4', edge: '#3fb98f' },
    { name: 'Nad chmurami', sky: ['#3f8fd6', '#f4f8fb'], wall: '#b9cfde', line: '#9bb6c9', ice: '#ffffff', edge: '#6fa3c8' },
    { name: 'Kosmos', sky: ['#050508', '#22222c'], wall: '#23232c', line: '#17171e', ice: '#f3efe4', edge: '#9a958a' },
  ];
  const zone = f => ZONES[Math.min(ZONES.length - 1, Math.floor(Math.max(0, f) / 50))];
  const FONT = '"Baloo 2",system-ui,sans-serif', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let bits = [], words = [], shake = 0;
  const snow = Array.from({ length: 46 }, (_, i) => ({ x: i * 97 % W, y: i * 211 % H, r: 1 + i % 3 * .7, v: 22 + i % 5 * 9 }));
  const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  const say = (text, x, y, big) => words.push({ text, x: Math.max(90, Math.min(W - 90, x)), y, t: big ? 1.7 : 1, big });
  const burst = (x, y, n, color, v = 130) => { for (let i = 0; i < n; i++) bits.push({ x, y, vx: (Math.random() - .5) * 2 * v, vy: Math.random() * v, t: .5 + Math.random() * .4, color, r: 1.5 + Math.random() * 2.5 }); };

  function event(e) {
    if (e.type === 'land' && e.up) burst(e.x, e.y, 5, '#fff', 60);
    if (e.type === 'jump' && e.fast > 300) burst(e.x, e.y, 8, '#fff', 90);
    if (e.type === 'hit') { shake = .3; burst(e.x, e.y + 18, 14, '#ff6a55'); say('Au!', e.x, e.y + 60); }
    if (e.type === 'shield') { burst(e.x, e.y + 18, 18, '#aef0ff'); say('Tarcza pękła', e.x, e.y + 60); }
    if (e.type === 'break') burst(e.x, e.y, 12, '#cdeffa');
    if (e.type === 'combo') { say(e.n >= 50 ? 'Kosmiczne combo ' + e.n + '!' : e.n >= 25 ? 'Szalone combo ' + e.n + '!' : 'Combo ' + e.n + '!', W / 2, e.y + 90, 1); if (e.shield) say('Masz tarczę', W / 2, e.y + 58); }
    if (e.type === 'faster') say('Szybciej!', W / 2, e.y + 130, 1);
    if (e.type === 'wind') say(e.s > 0 ? 'Wiatr w prawo' : 'Wiatr w lewo', W / 2, e.y + 110);
    if (e.type === 'zone') say(zone(e.n).name, W / 2, e.y + 120, 1);
  }

  function penguin(c, g) {
    const p = g.p, t = g.t, run = p.on >= 0 && Math.abs(p.vx) > 25;
    c.save(); c.translate(p.x, p.y * -1);
    if (p.safe > 0 && Math.floor(p.safe * 14) % 2 && !p.stun) c.globalAlpha = .45;
    if (g.shield) { c.fillStyle = '#aef0ff44'; c.strokeStyle = '#dffaff'; c.lineWidth = 2; c.beginPath(); c.arc(0, -19, 29, 0, 7); c.fill(); c.stroke(); }
    c.translate(0, -18);
    if (p.on < 0 && p.spin) c.rotate(p.air * 11 * p.face); else if (p.stun) c.rotate(Math.sin(t * 30) * .3); else c.rotate(run ? Math.sin(t * 18) * .1 + p.vx * .0004 : 0);
    c.scale(p.face, 1); c.translate(0, 18);
    const step = run ? Math.sin(t * 18) * 5 : 0;
    // szalik powiewa za pingwinem
    c.strokeStyle = '#e8412f'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, -22);
    const v = Math.min(1, Math.abs(p.vx) / 300), w = Math.sin(t * 14) * 3; c.quadraticCurveTo(-14 - v * 6, -20 + w + p.vy * .012, -17 - v * 12, -15 - v * 6 - w + p.vy * .02); c.stroke();
    c.fillStyle = '#f59a23'; c.beginPath(); c.ellipse(-5 + step, -2, 6, 3, 0, 0, 7); c.ellipse(6 - step, -2, 6, 3, 0, 0, 7); c.fill();
    c.fillStyle = '#16232e'; c.beginPath(); c.ellipse(0, -18, 13, 17, 0, 0, 7); c.fill();
    const flap = p.on < 0 ? -1 - Math.sin(t * 26) * .4 : .25;
    c.save(); c.translate(-9, -21); c.rotate(flap * -1 + .2); c.beginPath(); c.ellipse(-3, 6, 4, 10, .3, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(3, -14, 9, 12, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(5, -27, 7, 6, 0, 0, 7); c.fill();
    c.fillStyle = '#16232e'; if (p.stun) { c.strokeStyle = '#16232e'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(3, -30); c.lineTo(7, -26); c.moveTo(7, -30); c.lineTo(3, -26); c.stroke(); } else { c.beginPath(); c.arc(6, -28, 2, 0, 7); c.fill(); }
    c.fillStyle = '#f59a23'; c.beginPath(); c.moveTo(9, -28); c.lineTo(18, -25); c.lineTo(9, -23); c.fill();
    c.strokeStyle = '#e8412f'; c.lineWidth = 5; c.beginPath(); c.moveTo(-8, -21); c.quadraticCurveTo(2, -16, 11, -21); c.stroke();
    c.fillStyle = '#e8412f'; c.beginPath(); c.moveTo(-11, -30); c.quadraticCurveTo(-8, -46, 3, -43); c.quadraticCurveTo(11, -41, 11, -32); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-13, -34, 26, 6, 3); c.fill(); c.beginPath(); c.arc(-2, -45, 4.5, 0, 7); c.fill();
    c.restore();
  }

  function platform(c, g, pl, z) {
    if (pl.gone) return;
    const y = -pl.i * GAP, x = pl.x - pl.w / 2 + (pl.broke ? Math.sin(g.t * 70) * 1.6 : 0), w = pl.w, crumb = pl.type === 'crumble';
    c.fillStyle = z.edge; c.beginPath(); c.roundRect(x, y, w, 14, [3, 3, 7, 7]); c.fill();
    if (pl.type !== 'full') for (let k = 0; k * 15 + 12 < w; k++) { const l = 5 + hash(pl.i * 31 + k) * 11; c.beginPath(); c.moveTo(x + 5 + k * 15, y + 12); c.lineTo(x + 9 + k * 15, y + 13 + l); c.lineTo(x + 13 + k * 15, y + 12); c.fill(); }
    c.fillStyle = crumb ? '#ffffff66' : z.ice; c.beginPath(); c.roundRect(x - 2, y - 1, w + 4, 8, 4); c.fill();
    if (crumb) { c.strokeStyle = '#0a2c3bbb'; c.lineWidth = 1.6; c.beginPath(); for (let k = 0; k < 3; k++) { const u = x + w * (k + .7) / 3.4; c.moveTo(u, y); c.lineTo(u + 5, y + 5); c.lineTo(u - 1, y + 9); c.lineTo(u + 4, y + 14); } c.stroke(); }
    if (pl.type === 'move') { c.fillStyle = '#0a2c3b99'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(pl.x + s * 17, y + 10); c.lineTo(pl.x + s * 9, y + 6.5); c.lineTo(pl.x + s * 9, y + 13.5); c.fill(); } }
    if (pl.type === 'spring') { c.strokeStyle = '#e8412f'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k <= 8; k++) c.lineTo(pl.x + (k % 2 ? 9 : -9), y - 1 - k * 1.2); c.stroke(); c.fillStyle = '#e8412f'; c.beginPath(); c.roundRect(pl.x - 16, y - 15, 32, 5, 2.5); c.fill(); }
    if (pl.spikes) for (let k = 0; k < 4; k++) { const u = pl.x + pl.spikes * (w / 2 - 4 - k * 9); c.fillStyle = '#e8412f'; c.beginPath(); c.moveTo(u - 5, y); c.lineTo(u, y - 15); c.lineTo(u + 5, y); c.fill(); c.fillStyle = '#ffd7d0'; c.beginPath(); c.moveTo(u - 1.6, y - 10); c.lineTo(u, y - 15); c.lineTo(u + 1.6, y - 10); c.fill(); }
    if (pl.i && pl.i % 10 === 0) { c.fillStyle = '#7a4a2a'; c.beginPath(); c.roundRect(pl.x - 20, y + 9, 40, 22, 5); c.fill(); c.fillStyle = '#fff'; c.font = '800 16px ' + FONT; c.textAlign = 'center'; c.fillText(pl.i, pl.x, y + 26); }
  }

  function frame(c, g, scale, dt, flags, me) {
    const z = zone(Math.floor((g.cam + H / 2) / GAP)), cam = g.cam;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, z.sky[0]); sky.addColorStop(1, z.sky[1]); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.save(); shake = Math.max(0, shake - dt); if (shake && !calm) c.translate(Math.sin(shake * 90) * 5 * shake / .3, 0);

    // tylna ściana wieży z oknami, przesuwa się wolniej niż piętra
    const back = cam * .5, bh = 40, r0 = Math.floor(back / bh);
    c.fillStyle = z.wall; c.globalAlpha = .82;
    c.beginPath(); c.rect(0, 0, W, H);
    for (let k = Math.floor(back / 330) - 1; k <= (back + H) / 330 + 1; k++) { const x = hash(k) < .5 ? 96 : 238, y = H - (k * 330 + 60 - back); c.moveTo(x, y); c.lineTo(x, y - 82); c.arc(x + 33, y - 82, 33, Math.PI, 0); c.lineTo(x + 66, y); c.closePath(); }
    c.fill('evenodd'); c.globalAlpha = .55; c.strokeStyle = z.line; c.lineWidth = 2; c.beginPath();
    for (let r = r0; r <= r0 + H / bh + 1; r++) { const y = H - (r * bh - back); for (let k = 0; k < 6; k++) { const u = hash(r * 13 + k); if (u > .45) { const x = k * 76 + (r % 2 ? 38 : 0) - 10; c.moveTo(x, y); c.lineTo(x + 26 + u * 24, y); c.moveTo(x, y); c.lineTo(x, y - 16); } } }
    c.stroke(); c.globalAlpha = 1;
    for (let k = Math.floor(back / 330) - 1; k <= (back + H) / 330 + 1; k++) { const x = hash(k) < .5 ? 96 : 238, y = H - (k * 330 + 60 - back); c.strokeStyle = z.line; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 82); c.arc(x + 33, y - 82, 33, Math.PI, 0); c.lineTo(x + 66, y); c.stroke(); c.fillStyle = z.line; c.fillRect(x - 5, y - 3, 76, 7); }

    c.translate(0, H + cam); // odtąd y świata = -wysokość
    // boczne mury
    for (const s of [0, 1]) { const x = s ? R : 0; c.fillStyle = z.line; c.fillRect(x, -cam - H, 24, H); c.fillStyle = z.edge; for (let r = Math.floor(cam / 32); r <= (cam + H) / 32 + 1; r++) { c.beginPath(); c.roundRect(x + 2, -r * 32 + 2, 20, 28, 4); c.fill(); } c.fillStyle = z.ice; c.fillRect(s ? R : L - 3, -cam - H, 3, H); }
    const lo = Math.max(0, Math.floor(cam / GAP) - 1), hi = Math.ceil((cam + H) / GAP) + 1;
    c.textBaseline = 'alphabetic';
    if (cam < 0) { c.fillStyle = z.ice; c.fillRect(0, 0, W, 90); }
    // chorągiewki: tu doszli znajomi
    for (const [f, names] of flags) if (f >= lo && f <= hi) {
      const y = -f * GAP - 4, mine = names.includes(me), text = (mine ? me : names[0]) + (names.length > 1 ? ' +' + (names.length - 1) : '');
      c.font = '700 13px ' + FONT; const w = c.measureText(text).width + 24; c.fillStyle = mine ? '#e8412f' : '#fff'; c.globalAlpha = .92;
      c.beginPath(); c.moveTo(L, y - 32); c.lineTo(L + w, y - 32); c.lineTo(L + w - 9, y - 21); c.lineTo(L + w, y - 10); c.lineTo(L, y - 10); c.fill(); c.globalAlpha = 1; c.fillStyle = mine ? '#fff' : '#0a2c3b'; c.textAlign = 'left'; c.fillText(text, L + 6, y - 16.5);
    }
    for (let i = lo; i <= hi; i++) platform(c, g, g.plat(i), z);
    for (const k of g.icicles) { const j = k.wait > 0 ? Math.sin(g.t * 60) * 2.5 : 0; if (k.wait > 0) { c.fillStyle = '#e8412f'; c.beginPath(); c.arc(k.x, -cam - H + 66, 13, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 19px ' + FONT; c.textAlign = 'center'; c.fillText('!', k.x, -cam - H + 73); } c.fillStyle = '#eafcff'; c.strokeStyle = '#2f86a6'; c.lineWidth = 2; c.beginPath(); c.moveTo(k.x + j - 10, -k.y - 6); c.lineTo(k.x + j + 10, -k.y - 6); c.lineTo(k.x + j, -k.y + 34); c.closePath(); c.fill(); c.stroke(); }
    for (const b of g.birds) {
      const y = -b.y;
      if (b.wait > 0) { const x = b.s > 0 ? L + 16 : R - 16; c.fillStyle = '#e8412f'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '800 19px ' + FONT; c.textAlign = 'center'; c.fillText('!', x, y + 7); continue; }
      const f = Math.sin(b.t * 13); c.save(); c.translate(b.x, y); c.scale(b.s, 1); c.fillStyle = '#12161c'; c.strokeStyle = '#ffffff88'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, 14, 8, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(12, -5, 6.5, 0, 7); c.fill(); c.beginPath(); c.moveTo(-11, 0); c.lineTo(-24, -5); c.lineTo(-22, 5); c.fill(); c.beginPath(); c.moveTo(6, -3); c.lineTo(-5, -3 - f * 23); c.lineTo(-13, -1 - f * 14); c.lineTo(-7, 1); c.fill(); c.stroke(); c.fillStyle = '#f59a23'; c.beginPath(); c.moveTo(17, -8); c.lineTo(26, -4); c.lineTo(17, -2); c.fill(); c.fillStyle = '#ff4b38'; c.beginPath(); c.arc(14, -6, 1.8, 0, 7); c.fill(); c.restore();
    }
    penguin(c, g);
    for (const b of bits) { b.t -= dt; b.vy -= 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = Math.max(0, Math.min(1, b.t * 2)); c.fillStyle = b.color; c.beginPath(); c.arc(b.x, -b.y, b.r, 0, 7); c.fill(); }
    bits = bits.filter(b => b.t > 0); c.globalAlpha = 1;
    c.restore();

    // śnieg, przy wietrze leci w bok
    c.fillStyle = '#ffffffb0'; for (const s of snow) { s.y += s.v * dt; s.x += ((g.wind || 0) * 330 + 8) * dt; const y = ((s.y + cam * .7) % H + H) % H, x = (s.x % W + W) % W; c.beginPath(); c.arc(x, y, s.r, 0, 7); c.fill(); }
    let used = [];
    for (const w of words) { w.t -= dt; w.y += 26 * dt; let y = Math.max(96, Math.min(H - 60, H + cam - w.y)); while (used.some(u => Math.abs(u - y) < 32)) y += 32; used.push(y); c.globalAlpha = Math.max(0, Math.min(1, w.t * 3)); c.font = '800 ' + (w.big ? 32 : 21) + 'px ' + FONT; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#0a2c3b'; c.strokeText(w.text, W / 2 * .5 + w.x * .5, y); c.fillStyle = '#fff'; c.fillText(w.text, W / 2 * .5 + w.x * .5, y); }
    words = words.filter(w => w.t > 0); c.globalAlpha = 1;
  }

  function hud(c, g, next) {
    c.textAlign = 'left'; c.lineJoin = 'round'; c.strokeStyle = '#0a2c3b'; c.fillStyle = '#fff'; c.lineWidth = 8;
    c.font = '800 50px ' + FONT; c.strokeText(g.floor, 34, 52); c.fillText(g.floor, 34, 52);
    if (next) { c.font = '700 15px ' + FONT; c.lineWidth = 5; const s = next.n + ': jeszcze ' + (next.f - g.floor + 1); c.strokeText(s, 34, 73); c.fillText(s, 34, 73); }
    if (g.combo > 1) { const k = g.comboT / 2.4; c.fillStyle = '#0a2c3bcc'; c.beginPath(); c.roundRect(34, 86, 104, 26, 8); c.fill(); c.fillStyle = '#e8412f'; c.beginPath(); c.roundRect(34, 86, Math.max(8, 104 * k), 26, 8); c.fill(); c.fillStyle = '#fff'; c.font = '800 16px ' + FONT; c.fillText('Combo ' + g.combo, 42, 105); }
  }
  return { frame, hud, event, zone, reset: () => { bits = []; words = []; shake = 0; } };
})();
