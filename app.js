{
  const $ = i => document.getElementById(i), { W, H, DT } = Game, cv = $('cv'), ctx = cv.getContext('2d');
  const store = { get: k => { try { return localStorage.getItem('wyzej-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('wyzej-' + k, v); } catch {} } };
  let device = store.get('id'); if (!device) store.set('id', device = Math.random().toString(36).slice(2, 12));
  let nick = Rank.clean(store.get('nick') || ''), muted = store.get('mute') === '1';
  let g = Game.create(7), mode = 'start', acc = 0, last = 0, flags = new Map(), scale = 1, endAt = 0, lastResult = null;
  const input = { l: false, r: false, jump: false }, body = document.body;
  if (matchMedia('(pointer:coarse)').matches) body.classList.add('touch');

  // ---- dźwięk ----
  let ac;
  const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} };
  const tone = (f, to, len, type = 'square', vol = .05, at = 0) => { if (muted || !ac || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len); };
  const tune = (ns, type) => ns.forEach((n, i) => tone(n, n, .16, type || 'triangle', .1, i * .08));
  const sound = e => ({
    jump: () => tone(260 + e.fast * .5, 520 + e.fast, .14), spring: () => tone(200, 1300, .3, 'sine', .13), wall: () => tone(170, 120, .06, 'triangle', .08),
    crack: () => tone(900, 200, .12, 'sawtooth', .04), break: () => tone(300, 60, .2, 'sawtooth', .05), hit: () => tone(320, 70, .3, 'sawtooth', .09), shield: () => tone(1200, 400, .25, 'sine', .1),
    combo: () => tune([523, 659, 784, 1047]), zone: () => tune([392, 523, 659, 784, 1047]), faster: () => tune([440, 440, 587], 'square'), wind: () => tone(500, 180, .7, 'sine', .06), dead: () => tone(420, 50, .8, 'triangle', .13),
  })[e.type]?.();
  const showMute = () => { $('mute').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>' + (muted ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M17 9c1.5 2 1.5 4 0 6"/>') + '</svg>'; $('mute').setAttribute('aria-pressed', muted); };
  $('mute').onclick = () => { muted = !muted; store.set('mute', muted ? 1 : 0); showMute(); };
  showMute();

  // ---- ranking ----
  const same = (a, b) => Rank.clean(a).toLowerCase() === Rank.clean(b).toLowerCase();
  const line = (v, place) => { const li = document.createElement('li'), a = document.createElement('b'), n = document.createElement('span'), f = document.createElement('b'); a.textContent = place; n.textContent = v.n; f.textContent = v.f; f.title = 'Piętro ' + v.f + ', najlepsze combo ' + v.c; if (same(v.n, nick)) li.className = 'me'; li.append(a, n, f); return li; };
  function ranking() {
    const all = Rank.list(), at = nick ? Rank.place(nick) : 0;
    document.querySelectorAll('.list').forEach(ol => {
      const rows = all.slice(0, 20).map((v, i) => line(v, i + 1));
      if (at > 20) { const gap = document.createElement('li'); gap.className = 'gap'; rows.push(gap, line(all[at - 1], at)); }
      if (!rows.length) { const d = document.createElement('div'); d.className = 'empty'; d.textContent = Rank.ready ? 'Nikt jeszcze nie wszedł. Bądź pierwszą osobą!' : 'Wczytuję wyniki…'; rows.push(d); }
      const y = ol.scrollTop; ol.replaceChildren(...rows); ol.scrollTop = y;
    });
    document.querySelectorAll('.net').forEach(n => n.textContent = Rank.online() ? 'na żywo' : 'łączę…');
    flags = new Map(); for (const v of all.slice(0, 60)) flags.set(v.f, [...flags.get(v.f) || [], v.n]);
    if (mode === 'over') where();
    checkNick();
  }
  let toastT; const toast = s => { $('toast').textContent = s; $('toast').style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => $('toast').style.opacity = 0, 3000); };
  function checkNick() {
    const v = Rank.get($('nick').value), taken = v && v.d !== device;
    $('warn').hidden = !taken; if (taken) $('warn').textContent = 'Ten nick jest już w rankingu (piętro ' + v.f + '). Jeśli to nie ty, wybierz inny.';
  }
  $('nick').oninput = checkNick;
  function where() {
    const at = Rank.place(nick), all = Rank.list(), up = all[at - 2];
    $('where').textContent = !at ? '' : at === 1 ? 'Prowadzisz w rankingu!' : 'Jesteś na ' + at + '. miejscu. Wyżej: ' + up.n + ', piętro ' + up.f + '.';
  }

  // ---- przebieg gry ----
  const show = m => { mode = m; $('start').hidden = m !== 'start'; $('over').hidden = m !== 'over'; $('paused').hidden = m !== 'paused'; $('pause').hidden = m !== 'play'; body.classList.toggle('play', m === 'play' || m === 'paused'); input.l = input.r = input.jump = false; keys.clear(); fit(); };
  const keys = new Set();
  function play() { wake(); g = Game.create(); Draw.reset(); acc = 0; document.activeElement?.blur(); show('play'); }
  function finish() {
    const record = Rank.submit(nick, g.floor, g.best, device), mine = Rank.get(nick);
    lastResult = g.floor; $('score').textContent = g.floor; $('sub').textContent = 'piętro' + (g.best ? ', najlepsze combo ' + g.best : '') + (!record && mine ? '. Twój rekord: ' + mine.f : '');
    $('new').hidden = !record; endAt = performance.now(); show('over'); ranking(); document.querySelectorAll('#over .list .me').forEach(e => e.parentNode.scrollTop = e.offsetTop - e.parentNode.offsetTop - 60);
  }
  $('nick').value = nick;
  $('form').onsubmit = e => { e.preventDefault(); const n = Rank.clean($('nick').value); if (!n) { $('nick').value = ''; $('nick').focus(); return; } nick = n; store.set('nick', n); ranking(); play(); };
  $('again').onclick = play;
  $('change').onclick = () => { show('start'); ranking(); $('nick').focus(); $('nick').select(); };
  const pause = () => { if (mode === 'play') show('paused'); };
  $('pause').onclick = pause; $('resume').onclick = () => { wake(); show('play'); }; $('quit').onclick = finish;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', pause);
  document.querySelectorAll('.share').forEach(b => b.onclick = async () => {
    const url = location.origin + location.pathname, text = mode === 'over' ? 'Mój wynik w grze Wyżej!: piętro ' + lastResult + '. Przebijesz?' : 'Kto wejdzie wyżej? Zagraj ze mną w Wyżej!';
    if (navigator.share && body.classList.contains('touch')) { try { await navigator.share({ title: 'Wyżej!', text, url }); } catch {} return; }
    try { await navigator.clipboard.writeText(text + ' ' + url); toast('Skopiowano link'); } catch { toast(url); }
  });

  $('invite').onclick = () => { $('qr').hidden = false; $('qrx').focus({ preventScroll: true }); };
  const closeQr = () => { $('qr').hidden = true; $('invite').focus({ preventScroll: true }); };
  $('qrx').onclick = closeQr; $('qr').onclick = e => { if (e.target === $('qr')) closeQr(); };
  addEventListener('keydown', e => { if (e.code === 'Escape' && !$('qr').hidden) closeQr(); });

  // ---- sterowanie ----
  const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
  const sync = () => { for (const k of ['l', 'r', 'jump']) input[k] = [...keys].some(c => map[c] === k); };
  addEventListener('keydown', e => {
    if (mode === 'play' && map[e.code]) { e.preventDefault(); keys.add(e.code); sync(); }
    else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && e.target !== $('nick')) mode === 'play' ? pause() : mode === 'paused' && $('resume').click();
    else if (mode === 'over' && !e.repeat && (e.code === 'Space' || e.code === 'Enter') && e.target === body && performance.now() - endAt > 450) { e.preventDefault(); play(); }
  });
  addEventListener('keyup', e => { if (keys.delete(e.code)) sync(); });
  // palec można przesuwać między strzałkami bez odrywania
  const lit = () => { $('kl').classList.toggle('on', input.l); $('kr').classList.toggle('on', input.r); $('jump').classList.toggle('on', input.jump); };
  let finger = null, thumb = null;
  const steer = e => { const b = $('dir').getBoundingClientRect(), left = e.clientX < b.left + b.width / 2; input.l = left; input.r = !left; lit(); };
  const hold = (el, down, move, up) => { el.onpointerdown = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} down(e); }; el.onpointermove = move; el.onpointerup = el.onpointercancel = el.onlostpointercapture = up; };
  hold($('dir'), e => { finger = e.pointerId; steer(e); }, e => { if (e.pointerId === finger) steer(e); }, e => { if (e.pointerId === finger) { finger = null; input.l = input.r = false; lit(); } });
  hold($('jump'), e => { thumb = e.pointerId; input.jump = true; lit(); }, null, e => { if (e.pointerId === thumb) { thumb = null; input.jump = false; lit(); } });
  addEventListener('pointerdown', e => { wake(); if (e.pointerType === 'touch' && !body.classList.contains('touch')) { body.classList.add('touch'); fit(); } }, true);
  document.addEventListener('contextmenu', e => { if (e.target !== $('nick')) e.preventDefault(); });
  document.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });

  // ---- obraz ----
  function fit() {
    const b = $('stage').getBoundingClientRect(), k = Math.min(b.width / W, b.height / H), d = Math.min(3, devicePixelRatio || 1);
    cv.style.width = W * k + 'px'; cv.style.height = H * k + 'px'; const w = Math.round(W * k * d), h = Math.round(H * k * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } scale = w / W;
  }
  new ResizeObserver(fit).observe($('stage'));
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (mode === 'play') {
      acc += dt;
      while (acc >= DT && !g.dead) { acc -= DT; g.step(input); }
      for (const e of g.events) { Draw.event(e); sound(e); } g.events.length = 0;
    }
    Draw.frame(ctx, g, scale, mode === 'paused' ? 0 : dt, flags, Rank.get(nick)?.n);
    if (mode === 'play') { let next = null; for (const v of Rank.list()) if (v.f >= g.floor && !same(v.n, nick)) next = v; Draw.hud(ctx, g, next); if (g.dead) finish(); }
    requestAnimationFrame(loop);
  }
  $('how').textContent = body.classList.contains('touch') ? 'Przytrzymaj „Skok”, żeby skakać bez przerwy. Kilka pięter naraz to combo, a combo 12 daje tarczę.' : 'Strzałki lub A i D: ruch. Spacja: skok. Kilka pięter naraz to combo, a combo 12 daje tarczę.';
  Rank.start(news => { if (news?.live && !same(news.entry.n, nick)) toast(news.entry.n + ' ma nowy rekord: ' + news.entry.f); ranking(); });
  ranking(); fit(); requestAnimationFrame(loop);
  window.__test = { get g() { return g; }, set g(v) { g = v; }, get mode() { return mode; }, input, finish };
}
