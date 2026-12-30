// The sound in the browser, both halves. On the sound's own thread: the synth of the game (web/audio.rs), so a slow picture never cuts it.
// On the page: opens the sound with the first click or key, which is when browsers allow it, and passes the orders on.
if (globalThis.registerProcessor) registerProcessor('selva', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.x = new WebAssembly.Instance(new WebAssembly.Module(o.processorOptions.synth), {}).exports; this.port.onmessage = e => { this.calla = false; const b = e.data, p = this.x.site(b.length); /* first: asking for room may move the memory */ new Float32Array(this.x.memory.buffer, p, b.length).set(b); this.x.receives(); }; }
  process(_, [[l, r]]) { if (this.calla) return true; const p = this.x.fills(); if (!p) { this.calla = true; return true; } const b = new Float32Array(this.x.memory.buffer, p, 256); for (let i = 0; i < l.length; i++) { l[i] = b[i * 2]; r[i] = b[i * 2 + 1]; } return true; }
});
/** `guion`: address of this file; `sinte`: address of the synth. Without sound the game goes on in silence. */
export function speaker(script, synth, world = globalThis) {
  const bytes = world.fetch(synth).then(r => { if (!r.ok) throw new Error(synth); return r.arrayBuffer(); }); bytes.catch(() => {}); let c = null, node = null, opens = false; const doc = world.document;
  const touches = async () => {
    if (c?.state === 'running' && node) return; if (c) { if (!doc.hidden) c.resume().catch(() => {}); return; } if (opens) return; opens = true;
    try { c = new world.AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); const a = c.resume(); await c.audioWorklet.addModule(script); const n = new world.AudioWorkletNode(c, 'selva', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { synth: await bytes } }); n.connect(c.destination); node = n; await a; } catch (e) { world.console.warn('no sound:', e); }
  };
  for (const e of ['pointerdown', 'keydown']) world.addEventListener(e, touches, true); // before the game sees it
  doc.addEventListener('visibilitychange', () => { if (c && node) (doc.hidden ? c.suspend() : c.resume()).catch(() => {}); }); // nobody hears a hidden page
  return { sounds: b => { if (node && c.state === 'running') node.port.postMessage(b); }, get context() { return c; }, get node() { return node; } };
}
