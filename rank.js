// Wspólny ranking bez kont i bez własnego serwera.
// Najlepszy wynik każdego nicku leży jako "zapamiętana" wiadomość na trzech publicznych serwerach MQTT.
// Każdy gracz ma też kopię całej tabeli u siebie i po połączeniu uzupełnia serwery o to, czego im brakuje,
// więc gdy serwer wyczyści pamięć, ranking wraca przy następnym wejściu kogokolwiek z graczy.
const Rank = (() => {
  const ROOM = window.RANK_ROOM || 'wyzej-wieza-7k2q/v1/', KEY = 'wyzej-ranking', MAX = 300;
  const BROKERS = window.MQTT_URLS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const clean = n => String(n).normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
  const id = n => clean(n).toLowerCase();
  const topic = k => ROOM + [...enc.encode(k)].map(b => b.toString(16).padStart(2, '0')).join('');
  const better = (a, b) => !b || a.f > b.f || a.f === b.f && a.t < b.t;
  const valid = d => { // dane z sieci: przepuszczamy tylko sensowne pola
    if (!d || typeof d !== 'object' || typeof d.n !== 'string' || d.n.length > 60) return null;
    const n = clean(d.n);
    if (!n || !Number.isInteger(d.f) || d.f < 1 || d.f > 5000 || !Number.isFinite(d.t) || d.t < 1.7e12) return null;
    return { n, f: d.f, c: Number.isInteger(d.c) && d.c >= 0 && d.c <= 5000 ? d.c : 0, t: Math.min(d.t, Date.now()), d: typeof d.d === 'string' ? d.d.slice(0, 16) : '' };
  };
  const table = new Map(), links = [];
  let onChange = () => {}, timer;
  try { for (const d of JSON.parse(localStorage.getItem(KEY)) || []) { const v = valid(d); if (v) table.set(id(v.n), v); } } catch {}
  const list = () => [...table.values()].sort((a, b) => b.f - a.f || a.t - b.t);
  const changed = news => {
    clearTimeout(timer);
    timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(list().slice(0, MAX))); } catch {} }, 300);
    onChange(news);
  };

  // Najmniejszy klient MQTT 3.1.1 (QoS 0), sam wznawia połączenie.
  function mqtt(address) {
    let ws, up = false, buf = new Uint8Array(), heard = 0, wait = 2000, seen = new Map(), settle;
    const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const packet = (type, body) => { const len = []; let n = body.length; do { len.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return new Uint8Array([type, ...len, ...body]); };
    const put = (k, v) => { if (!up || ws.readyState !== 1) return; seen.set(k, v); ws.send(packet(0x31, [...str(topic(k)), ...enc.encode(JSON.stringify(v))])); };
    const heal = () => { if (up) for (const v of list().slice(0, MAX)) { const k = id(v.n); if (better(v, seen.get(k))) put(k, v); } };
    const got = body => {
      const at = 2 + (body[0] << 8 | body[1]);
      let v; try { v = valid(JSON.parse(dec.decode(body.subarray(at)))); } catch {}
      if (!v || dec.decode(body.subarray(2, at)) !== topic(id(v.n))) return;
      const k = id(v.n), old = table.get(k);
      seen.set(k, v);
      if (better(v, old)) { table.set(k, v); changed({ entry: v, live: api.ready }); }
      else if (up && api.ready && better(old, v)) put(k, old); // ktoś nadpisał gorszym wynikiem
    };
    const read = () => {
      for (;;) {
        let len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i]; len += (b & 127) * 128 ** (i - 1); i++; } while (b & 128 && i < 5);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.slice(i, i + len); buf = buf.slice(i + len);
        if (type === 2) { if (body[1]) return ws.close(); ws.send(packet(0x82, [0, 1, ...str(ROOM + '+'), 0])); }
        if (type === 9) { if (body[2] === 128) return ws.close(); up = true; wait = 2000; clearTimeout(settle); settle = setTimeout(() => { api.ready = true; heal(); changed(); }, 2500); changed(); }
        if (type === 3) got(body);
      }
    };
    const open = () => {
      let me; try { me = ws = new WebSocket(address, 'mqtt'); } catch { return; }
      me.binaryType = 'arraybuffer'; buf = new Uint8Array(); heard = Date.now(); seen = new Map();
      me.onopen = () => me.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('wz' + Math.random().toString(36).slice(2, 14))]));
      me.onmessage = e => { if (me !== ws) return; heard = Date.now(); const d = new Uint8Array(e.data), n = new Uint8Array(buf.length + d.length); n.set(buf); n.set(d, buf.length); buf = n; read(); };
      me.onclose = () => { if (me !== ws) return; up = false; clearTimeout(settle); changed(); setTimeout(open, wait); wait = Math.min(30000, wait * 2); };
    };
    const restart = () => { up = false; clearTimeout(settle); const old = ws; ws = null; try { old?.close(); } catch {} open(); };
    setInterval(() => { if (Date.now() - heard > 45000) restart(); else if (up && ws.readyState === 1) ws.send(packet(0xC0, [])); }, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - heard > 30000) restart(); });
    open();
    return { put, up: () => up };
  }

  const api = {
    ready: false, clean, list,
    get: n => table.get(id(n)),
    place: n => list().findIndex(v => id(v.n) === id(n)) + 1,
    online: () => links.some(l => l.up()),
    // zapis wyniku: zwraca true, gdy to nowy rekord tego nicku
    submit(n, f, c, d) {
      const v = valid({ n, f, c, d, t: Date.now() }), k = v && id(v.n);
      if (!v || !better(v, table.get(k))) return false;
      table.set(k, v); links.forEach(l => l.put(k, v)); changed();
      return true;
    },
    start(cb) { onChange = cb; for (const b of BROKERS) links.push(mqtt(b)); },
  };
  return api;
})();
