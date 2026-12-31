// The ear: fetched once, kept on the phone, needs no internet after that.
import * as ort from './ear/ort.mjs';
import './match.js';
import './listen.js';
import './ear.js';
const FILES = [['graph.bin', 21620620], ['ort.wasm', 14848852], ['vocab.json', 11918], ['w0.bin', 18400000], ['w1.bin', 18400000], ['w2.bin', 18400000], ['w3.bin', 18400000], ['w4.bin', 18400000], ['w5.bin', 18062340]], ALL = FILES.reduce((s, f) => s + f[1], 0), KEEP = 'ear-1';
const url = f => new URL('ear/' + f, self.location.href).href, tell = (is, o) => postMessage({ is, ...o });
const kept = async () => { const c = await caches.open(KEEP), have = await Promise.all(FILES.map(f => c.match(url(f[0])))); return { c, have }; };

async function have() { try { const { have } = await kept(); tell('have', { got: FILES.reduce((s, f, i) => s + (have[i] ? f[1] : 0), 0), all: ALL }); } catch { tell('have', { got: 0, all: ALL }); } }
async function get() { // a piece at a time: a cut-off download carries on from the last whole piece
  const { c, have } = await kept(); let got = FILES.reduce((s, f, i) => s + (have[i] ? f[1] : 0), 0); tell('progress', { got, all: ALL });
  for (let i = 0; i < FILES.length; i++) {
    if (have[i]) continue; const [f, size] = FILES[i];
    for (let go = 1; ; go++) {
      let n = 0, told = 0;
      try {
        const r = await fetch(url(f), { cache: 'no-store' }); if (!r.ok) throw Error(f + ' ' + r.status);
        const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (n - told > 4e5) { told = n; tell('progress', { got: got + n, all: ALL }); } }
        if (n !== size) throw Error(`${f} ${n} of ${size}`);
        await c.put(url(f), new Response(new Blob(parts))); got += size; tell('progress', { got, all: ALL }); break;
      } catch (e) { if (go === 4 || e.name === 'QuotaExceededError') return tell('nodownload', { why: String(e.message || e), full: e.name === 'QuotaExceededError' }); await new Promise(r => setTimeout(r, 1500 * go)); }
    }
  }
  tell('got');
}

let model = null, V = null, lex = null, loading = null, know = null; // know: his products, and the words one odd word may stand for
const counts = new Set(Listen.words.map(Match.flat)), stop = w => { const k = Match.flat(w); return counts.has(k) || (k[0] === 'و' && counts.has(k.slice(1))); };
function learn({ list, names }) { const words = names.flatMap(n => n.split(' ')); lex = Ear.lexicon([...list, ...words]); know = { book: Match.book(names, n => n.split(' ').some(Listen.counts)), single: Match.book([...list.map(x => x.split('=')[0]), ...words]), stop, lex }; }
function load() {
  return (loading ||= (async () => {
    const { c } = await kept(), buf = async f => { const r = await c.match(url(f)); if (!r) throw Error('missing ' + f); return r.arrayBuffer(); };
    V = JSON.parse(new TextDecoder().decode(await buf('vocab.json')));
    const ws = FILES.filter(f => /^w\d/.test(f[0])), w = new Uint8Array(ws.reduce((s, f) => s + f[1], 0)); let at = 0; for (const f of ws) { w.set(new Uint8Array(await buf(f[0])), at); at += f[1]; }
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = await buf('ort.wasm');
    model = await ort.InferenceSession.create(new Uint8Array(await buf('graph.bin')), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false, externalData: [{ path: 'w.bin', data: w }] });
    ort.env.wasm.wasmBinary = undefined; await run(new Float32Array(8000)); tell('ready'); next();
  })().catch(e => { loading = null; tell('broken', { why: String(e.message || e) }); }));
}
async function run(x, settle) {
  const f = Ear.features(x), a = new ort.Tensor('float32', f.data, [1, 80, f.T]), n = new ort.Tensor('int64', BigInt64Array.from([BigInt(f.T)]), [1]);
  const r = (await model.run({ audio_signal: a, length: n })).logprobs, T = r.dims[1]; let text = Ear.read(r.data, T, V, lex, { lean: .7, start: 2, odd: 1 }); if (settle) text = Ear.settle(r.data, T, V, text, know); r.dispose(); return text;
}

// ---------- microphone rate -> 16 kHz ----------
let rate = 48000, tail = new Float32Array(0), pos = 0;
function down(x) {
  const step = rate / 16000, wide = Math.ceil(12 * Math.max(1, step)), cut = Math.min(1, 1 / step) * .92, all = new Float32Array(tail.length + x.length), out = []; all.set(tail); all.set(x, tail.length);
  for (; pos + wide < all.length; pos += step) {
    const c = Math.round(pos); let s = 0, g = 0;
    for (let j = Math.max(0, c - wide); j <= c + wide; j++) { const d = j - pos, u = d / (wide + 1); if (Math.abs(u) >= 1) continue; const h = (d === 0 ? cut : Math.sin(Math.PI * cut * d) / (Math.PI * d)) * (.5 + .5 * Math.cos(Math.PI * u)); s += all[j] * h; g += h; }
    out.push(s / g);
  }
  const drop = Math.max(0, Math.floor(pos) - wide - 1); tail = all.slice(drop); pos -= drop; return out;
}

// ---------- cutting at his pauses ----------
const F = 320; // 20 ms
let on = false, frame = [], pre = [], cur = null, seg = 0, recent = [], run2 = 0, jobs = [], busy = false, took = 0, closing = false, still = 99; // still: how long he's been silent, in frames
const fresh = () => { frame = []; pre = []; cur = null; recent = []; run2 = 0; tail = new Float32Array(0); pos = 0; still = 99; };
function sound(x) {
  if (!on) return; if (rate === 16000) frame.push(...x); else for (const v of down(x)) frame.push(v);
  let loud = 0; while (frame.length >= F) { const f = Float32Array.from(frame.splice(0, F)); loud = Math.max(loud, one(f)); } tell('level', { v: loud });
}
function one(f) {
  let e = 0; for (const v of f) e += v * v; e = Math.sqrt(e / F); recent.push(e); if (recent.length > 200) recent.shift();
  const low = [...recent].sort((a, b) => a - b)[Math.floor(recent.length * .1)], talk = e > Math.max(low * 2.2, .0035);
  if (!cur) {
    still++;
    pre.push(f); if (pre.length > 18) pre.shift(); run2 = talk ? run2 + 1 : Math.max(0, run2 - 1);
    if (run2 >= 3) { cur = { id: seg++, fr: pre, en: pre.map(() => 1), quiet: 0, asked: 0, loud: 3, joined: still < 28 }; pre = []; run2 = 0; }
    return e;
  }
  cur.fr.push(f); cur.en.push(e); cur.quiet = talk ? 0 : cur.quiet + 1; if (talk) cur.loud++;
  const len = cur.fr.length; // the longer he talks without stopping, the shorter a pause is enough to cut at
  if (cur.quiet >= 32 || (cur.quiet >= 16 && len > 200) || (cur.quiet >= 9 && len > 350)) end(len - Math.max(0, cur.quiet - 14));
  else if (len >= 600) { let k = 0, best = Infinity; for (let i = len - 300; i < len - 8; i++) { let s = 0; for (let j = i - 5; j <= i + 5; j++) s += cur.en[j]; if (s < best) { best = s; k = i; } } const rest = cur.fr.slice(k), re = cur.en.slice(k); end(k); cur = { id: seg++, fr: rest, en: re, quiet: 0, asked: 0, loud: 20, joined: true }; }
  else if (cur.fr.length - cur.asked >= 45 && cur.loud > 10 && !busy && !jobs.length && took < 1100 && model) { cur.asked = cur.fr.length; jobs.push({ id: cur.id, fr: cur.fr.slice(), joined: cur.joined }); next(); }
  return e;
}
function end(n) { still = cur.loud < 11 ? 99 : cur.quiet; if (cur.loud < 11) { cur = null; return; } // under a fifth of a second is a knock, not a word
  jobs = jobs.filter(j => j.final); jobs.push({ id: cur.id, fr: cur.fr.slice(0, n), joined: cur.joined, final: true }); cur = null; next(); }
async function next() {
  if (busy || !model) return; const j = jobs.shift(); if (!j) { if (closing) { closing = false; tell('done'); } return; } busy = true;
  try { const x = new Float32Array(j.fr.length * F + 6400); j.fr.forEach((f, i) => x.set(f, 3200 + i * F)); const t = performance.now(), text = await run(x, j.final); took = performance.now() - t; tell('text', { id: j.id, text, final: !!j.final, joined: j.joined, ms: Math.round(took), sec: x.length / 16000 }); } catch (e) { tell('broken', { why: String(e.message || e) }); }
  busy = false; next();
}
onmessage = ({ data: m }) => {
  if (m.do === 'have') have(); else if (m.do === 'get') get().catch(e => tell('nodownload', { why: String(e.message || e) })); else if (m.do === 'words') learn(m); else if (m.do === 'load') load();
  else if (m.do === 'on') { rate = m.rate; seg = 0; jobs = []; closing = false; fresh(); on = true; } else if (m.do === 'sound') sound(m.x);
  else if (m.do === 'off') { on = false; if (cur) end(cur.fr.length); closing = true; fresh(); next(); }
};
