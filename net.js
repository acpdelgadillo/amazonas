// The browser's lines to friends: what src/net.rs does in the program, with the browser's own WebRTC. Both follow the same agreement:
// the service of PeerJS introduces them under `amazonas-r-CODE`; long messages go as `#n` and then n pieces of 14 000 letters.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }, ROOM = 6, CHUNK = 14000, S = 1000;
const hexa = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => x.toString(16).padStart(2, '0')).join('');
const envelope = (type, sdp, who) => ({ sdp: { type, sdp }, type: 'data', connectionId: `dc_${who}`, label: 'selva', reliable: true, serialization: 'json', browser: 'chrome' });
/** Waits until the browser knows by which ways it can be found. */
const withRoutes = pc => new Promise(ok => { const t = setTimeout(ok, 2500), looks = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; pc.addEventListener('icegatheringstatechange', looks); looks(); });
/** Who introduces them. `senal`: the port of a program of this same computer, only for the tests. */
function introducer(id, signal, onArrival, onState) {
  const token = hexa(6); let w, late, was_born, calm = 3, ended = false;
  const open = () => {
    was_born = performance.now();    w = new WebSocket(`${signal ? `ws://127.0.0.1:${signal}/` : 'wss://0.peerjs.com/peerjs'}?key=peerjs&id=${id}&token=${token}&version=1.5.4`);
    w.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch { return; } if (ended) return; if (d.type === 'OPEN') onState('abierto'); else if (d.type === 'ID-TAKEN') { ended = true; w.close(); onState('ocupado'); } else if (d.type === 'EXPIRE') onState('nadie'); else if (d.src && d.payload) onArrival(d.src, d.payload); };
    w.onopen = () => { late = setInterval(() => w.readyState === 1 && w.send('{"type":"HEARTBEAT"}'), 5 * S); };
    w.onclose = () => { clearInterval(late); if (!ended) { onState('caido'); if (performance.now() - was_born > 60 * S) calm = 3; setTimeout(() => ended || open(), calm * S); calm = Math.min(60, calm * 2); } };
  };
  open(); return { tell: (type, dst, payload) => w.readyState === 1 && w.send(JSON.stringify({ type, dst, payload })), stop() { ended = true; clearInterval(late); w.close(); } };
}
const nets = new Map(); let nextId = 0;
/** Opens the jungle `codigo`, or goes to it when `quien` says who is coming. What happens waits in `oido` until the game asks. */
export function opens(code, who, signal) {
  const listener = [], lines = new Map(), outside = new Set(), el = `amazonas-r-${code}`; let P, n = 0, ended = false;
  const removes = (id, calla) => { const l = lines.get(id); if (!l) return; lines.delete(id); clearTimeout(l.waits); clearTimeout(l.cut); l.dc?.close(); setTimeout(() => l.pc.close(), 150); if (!calla && !l.denies) listener.push(`C|${id}`); };
  const sends = (l, s) => { const dc = l.dc; if (l.goodbye || dc?.readyState !== 'open') return; try { if (s.length < CHUNK + S) return dc.send(s); dc.send(`#${Math.ceil(s.length / CHUNK)}`); for (let i = 0; i < s.length; i += CHUNK) dc.send(s.slice(i, i + CHUNK)); } catch { removes(l.id); } };
  /** What was already said leaves first. */
  const closes = l => { if (l.goodbye) return; l.goodbye = true; const t = performance.now(), looks = () => l.dc?.bufferedAmount && performance.now() - t < 330 ? setTimeout(looks, 20) : setTimeout(() => removes(l.id), 100); looks(); };
  function line(who, cap_at, denies) {
    const pc = new RTCPeerConnection(ICE), l = { id: ++n, pc, who, denies, dc: null }; lines.set(l.id, l); l.waits = setTimeout(() => removes(l.id), 25 * S); let joining = null;
    l.data_channel = dc => {
      if (l.dc) return dc.close(); l.dc = dc; const opened = () => { clearTimeout(l.waits); if (denies) { sends(l, JSON.stringify({ t: denies })); closes(l); } else listener.push(`L|${l.id}|${l.who}`); }; if (dc.readyState === 'open') opened(); else dc.onopen = opened; dc.onclose = () => removes(l.id);
      dc.onmessage = m => { let s = m.data; if (typeof s !== 'string' || denies) return; if (joining) { joining.l += s.length; if (joining.l > cap_at) return removes(l.id); joining.L.push(s); if (joining.L.length < joining.n) return; s = joining.L.join(''); joining = null; } else if (s[0] === '#') { const k = +s.slice(1); if (!(k > 0 && k <= cap_at / CHUNK + 1)) return removes(l.id); joining = { n: k, L: [], l: 0 }; return; } listener.push(`M|${l.id}|${s}`); };
    };
    // whoever switches the computer off says no goodbye
    pc.onconnectionstatechange = () => { clearTimeout(l.cut); if (['failed', 'closed'].includes(pc.connectionState)) removes(l.id); else if (pc.connectionState === 'disconnected') l.cut = setTimeout(() => removes(l.id), 8 * S); }; return l;
  }
  async function receives(from, o) {
    const sdp = o.sdp?.sdp, q = String(o.connectionId ?? '').slice(3, 39); if (ended || typeof sdp !== 'string' || sdp.length > 20000 || lines.size > ROOM + 2) return; for (const l of [...lines.values()]) if (l.who === q) removes(l.id);
    const denies = outside.has(q) ? 'fuera' : [...lines.values()].filter(l => !l.denies && !l.goodbye).length >= ROOM - 1 ? 'llena' : '', l = line(q, 3e5, denies); l.pc.ondatachannel = e => l.data_channel(e.channel);
    try { await l.pc.setRemoteDescription({ type: 'offer', sdp }); await l.pc.setLocalDescription(await l.pc.createAnswer()); await withRoutes(l.pc); P.tell('ANSWER', from, envelope('answer', l.pc.localDescription.sdp, q)); } catch { removes(l.id); }
  }
  async function searches() {
    const l = line('anfitrion', 9e6, ''); clearTimeout(l.waits); l.data_channel(l.pc.createDataChannel('selva')); let t; const fails = k => { clearTimeout(t); P?.stop(); if (ended || !lines.has(l.id)) return; removes(l.id, true); listener.push(`F|${k}`); };
    try { await l.pc.setLocalDescription(await l.pc.createOffer()); await withRoutes(l.pc); if (ended) return; t = setTimeout(fails, 20 * S, 'nadie'); const offer = envelope('offer', l.pc.localDescription.sdp, who);
      P = introducer(`amazonas-v-${hexa(8)}`, signal, (from, o) => { if (from !== el) return; clearTimeout(t); P.stop(); l.waits = setTimeout(fails, 25 * S, 'red'); l.pc.setRemoteDescription({ type: 'answer', sdp: String(o.sdp?.sdp) }).catch(() => fails('red')); }, e => { if (e === 'abierto') P.tell('OFFER', el, offer); else if (e === 'nadie') fails('nadie'); }); if (ended) P.stop(); } catch { fails('red'); }
  }
  if (who) searches(); else P = introducer(el, signal, receives, e => listener.push(`E|${e}`));
  nets.set(++nextId, { hears: () => listener.shift(), sends: (id, s) => { const l = lines.get(id); if (l) sends(l, s); }, closes: id => { const l = lines.get(id); if (l) closes(l); }, outside: q => outside.add(q), ends() { ended = true; P?.stop(); for (const l of [...lines.values()]) closes(l); } }); return nextId;
}
export const net = k => nets.get(k), forget = k => { nets.get(k)?.ends(); nets.delete(k); };
