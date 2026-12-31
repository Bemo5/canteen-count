// Sound to words, all on the phone: 16 kHz samples -> 80 mel bands -> the Arabic model (in ear-worker.js) -> text.
(function (root) {
  const N = 512, HOP = 160, WIN = 400, BANDS = 80;
  const win = new Float32Array(N); for (let i = 0; i < WIN; i++) win[56 + i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WIN - 1));
  const cos = new Float32Array(N / 2), sin = new Float32Array(N / 2), rev = new Uint16Array(N);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / N); sin[i] = -Math.sin((2 * Math.PI * i) / N); }
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); rev[i] = r; }
  const bank = (() => { // Slaney mel filters, 0 to 8000 Hz
    const mel = f => (f < 1000 ? f / (200 / 3) : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27)), hz = m => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp((Math.log(6.4) / 27) * (m - 15)));
    const p = [...Array(BANDS + 2)].map((_, i) => hz((mel(8000) * i) / (BANDS + 1))), out = [];
    for (let b = 0; b < BANDS; b++) { const w = []; let from = -1; for (let k = 0; k <= N / 2; k++) { const f = (k * 16000) / N, v = Math.max(0, Math.min((f - p[b]) / (p[b + 1] - p[b]), (p[b + 2] - f) / (p[b + 2] - p[b + 1]))) * (2 / (p[b + 2] - p[b])); if (v > 0) { if (from < 0) from = k; w.push(v); } } out.push({ from, w: Float32Array.from(w) }); }
    return out;
  })();
  function features(x) {
    const T = Math.floor(x.length / HOP) + 1, out = new Float32Array(BANDS * T), re = new Float32Array(N), im = new Float32Array(N), pw = new Float32Array(N / 2 + 1);
    for (let t = 0; t < T; t++) {
      const at = t * HOP - N / 2;
      for (let i = 0; i < N; i++) { const j = at + i, v = j < 0 || j >= x.length ? 0 : x[j] - (j ? 0.97 * x[j - 1] : 0); re[rev[i]] = v * win[i]; }
      im.fill(0);
      for (let size = 2; size <= N; size <<= 1) { const h = size >> 1, st = N / size; for (let a = 0; a < N; a += size) for (let k = 0, q = 0; k < h; k++, q += st) { const i = a + k, j = i + h, tr = re[j] * cos[q] - im[j] * sin[q], ti = re[j] * sin[q] + im[j] * cos[q]; re[j] = re[i] - tr; im[j] = im[i] - ti; re[i] += tr; im[i] += ti; } }
      for (let k = 0; k <= N / 2; k++) pw[k] = re[k] * re[k] + im[k] * im[k];
      for (let b = 0; b < BANDS; b++) { const { from, w } = bank[b]; let s = 0; for (let k = 0; k < w.length; k++) s += w[k] * pw[from + k]; out[b * T + t] = Math.log(s + 5.960464477539063e-8); }
    }
    for (let b = 0; b < BANDS; b++) { let m = 0, d = 0; for (let t = 0; t < T; t++) m += out[b * T + t]; m /= T; for (let t = 0; t < T; t++) d += (out[b * T + t] - m) ** 2; d = Math.sqrt(d / Math.max(1, T - 1)) + 1e-5; for (let t = 0; t < T; t++) out[b * T + t] = (out[b * T + t] - m) / d; }
    return { data: out, T };
  }

  // ---------- the model's guesses -> text, leaning towards words he's likely to say ----------
  const letters = s => s.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[\u064B-\u065F\u0670\u0640.،؟!؛]/g, '');
  function lexicon(list) { const full = new Set(), part = new Set(); for (const raw of list) for (const w of letters(raw).split('=')) { if (w.length < 2) continue; full.add(w); for (let i = 1; i <= w.length; i++) part.add(w.slice(0, i)); } return { full, part }; }
  const add = (a, b) => (a === -Infinity ? b : b === -Infinity ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));
  function plain(lp, T, V) { const K = V.length; let s = '', prev = -1; for (let t = 0; t < T; t++) { let best = 0, v = -Infinity; for (let k = 0; k < K; k++) if (lp[t * K + k] > v) { v = lp[t * K + k]; best = k; } if (best !== prev && best !== K - 1 && best) s += V[best]; prev = best; } return s.replace(/▁/g, ' ').trim(); }
  function read(lp, T, V, lex, { lean = 1, start = 1, odd = 0, width = 16, near = 9 } = {}) {
    const K = V.length, BLANK = K - 1, norm = V.map(letters); let beams = [{ s: '', last: -1, b: 0, nb: -Infinity, word: '', won: 0 }];
    const worth = w => (w && lex.part.has(w) ? lean * w.length : w ? -odd : 0), done = w => (w && (lex.full.has(w) || (/^(وال|ال|و|ب)/.test(w) && lex.full.has(w.replace(/^(وال|ال|و|ب)/, '')))) ? lean * w.length : w ? -odd : 0);
    for (let t = 0; t < T; t++) {
      const row = t * K; let top = -Infinity; for (let k = 0; k < K; k++) if (lp[row + k] > top) top = lp[row + k];
      const cand = []; for (let k = 1; k < K; k++) if (k !== BLANK && lp[row + k] > top - near) cand.push(k);
      if (cand.length > 24) { cand.sort((a, b) => lp[row + b] - lp[row + a]); cand.length = 24; }
      const next = new Map(), put = (s, last, word, won) => { const id = s + '\n' + last; let x = next.get(id); if (!x) next.set(id, (x = { s, last, b: -Infinity, nb: -Infinity, word, won })); return x; };
      for (const q of beams) {
        const all = add(q.b, q.nb), same = put(q.s, q.last, q.word, q.won); same.b = add(same.b, all + lp[row + BLANK]);
        if (q.last >= 0 && lp[row + q.last] > top - near - 6) same.nb = add(same.nb, q.nb + lp[row + q.last]);
        for (const k of cand) {
          const from = k === q.last ? q.b : all; if (from === -Infinity) continue;
          let word = q.word, won = q.won; if (V[k][0] === '▁') { won += done(word) - start; word = norm[k].slice(1); } else word += norm[k];
          const x = put(q.s + V[k], k, word, won); x.nb = add(x.nb, from + lp[row + k]);
        }
      }
      beams = [...next.values()].map(x => ((x.v = add(x.b, x.nb) + x.won + worth(x.word)), x)).sort((a, b) => b.v - a.v).slice(0, width);
    }
    for (const x of beams) x.v = add(x.b, x.nb) + x.won + done(x.word);
    return beams.sort((a, b) => b.v - a.v)[0].s.replace(/[\u064B-\u065F]/g, '').replace(/▁/g, ' ').replace(/ +/g, ' ').trim();
  }
  // ---------- garbled words -> the product they come closest to, checked against the sound itself ----------
  // How well the sound fits a text, however the model would spell it out. The sum of all the ways, as the model itself counts.
  function fitter(lp, T, V) {
    const K = V.length, BLANK = K - 1, norm = V.map(s => (s[0] === '▁' ? '▁' + letters(s.slice(1)) : letters(s))), by = new Map(), mute = []; norm.forEach((s, k) => { if (k === BLANK || !k) return; if (!s) return mute.push(k); if (!by.has(s[0])) by.set(s[0], []); by.get(s[0]).push([k, s]); });
    const quiet = new Float64Array(T); for (let t = 0; t < T; t++) { let v = lp[t * K + BLANK]; for (const k of mute) if (lp[t * K + k] > v - 8) v = add(v, lp[t * K + k]); quiet[t] = v; }
    const kept = new Map();
    return words => {
      const c = words.map(w => '▁' + letters(w)).join(''); if (kept.has(c)) return kept.get(c);
      const n = c.length, E = []; for (let p = 0; p < n; p++) for (const [k, s] of by.get(c[p]) || []) if (c.startsWith(s, p)) E.push({ p, q: p + s.length, k, twin: -1 });
      E.sort((a, b) => a.p - b.p); E.forEach(e => { e.twin = E.findIndex(f => f.q === e.p && f.k === e.k); });
      let A = new Float64Array(E.length).fill(-Infinity), A2 = A.slice(), end = new Float64Array(n + 1).fill(-Infinity), end2 = end.slice(), B = end.slice(), B2 = end.slice(); B[0] = 0; let top = 0; // ways this far behind the best one are dropped
      for (let t = 0; t < T; t++) {
        const row = t * K, floor = top - 25; top = -Infinity; end2.fill(-Infinity);
        for (let i = 0; i < E.length; i++) {
          const e = E[i]; if (A[i] < floor && B[e.p] < floor && end[e.p] < floor) { A2[i] = -Infinity; continue; } let v = add(A[i], B[e.p]); if (e.twin < 0) v = add(v, end[e.p]); else for (let j = 0; j < E.length; j++) if (E[j].q === e.p && E[j].k !== e.k) v = add(v, A[j]);
          if (v > -Infinity) { v += lp[row + e.k]; end2[e.q] = add(end2[e.q], v); if (v > top) top = v; } A2[i] = v;
        }
        for (let p = 0; p <= n; p++) { const v = add(B[p], end[p]); B2[p] = v < floor ? -Infinity : v + quiet[t]; if (B2[p] > top) top = B2[p]; }
        [A, A2] = [A2, A]; [end, end2] = [end2, end]; [B, B2] = [B2, B];
      }
      const v = add(B[n], end[n]); kept.set(c, v); return v;
    };
  }
  // book: his products (match.js). stop(word): a number or a pack type, never part of a name. single: words worth trying for one odd word.
  function settle(lp, T, V, text, { book, single, stop, lex, lean = .7, start = 2, odd = 1, name = .8, trust = .4, far = 1, hold = 1, few = 5, share = .42, lone = .36, most = 14, fit = fitter(lp, T, V) }) { // few: a short name takes more proof, كشري is not كاري. trust: the model is far too sure of itself, so its word counts for less than half
    let w = text.split(' ').filter(Boolean); if (!w.length) return text; const L = s => letters(s).replace(/ /g, '').length;
    const known = x => { const k = letters(x); return lex.full.has(k) || ['وال', 'ال', 'و', 'ب'].some(p => k.startsWith(p) && k.length > p.length + (p === 'ب' ? 3 : 1) && lex.full.has(k.slice(p.length))); };
    const worth = x => (known(x) ? lean * L(x) : -odd) - start; let done = [];
    const all = w => { // the best way to cover the words with whole names
      const best = [0]; for (let j = 1; j <= w.length; j++) { best[j] = best[j - 1]; for (let i = Math.max(0, j - 6); i < j; i++) { const s = w.slice(i, j).join(''); if (book.whole.has(Match_.flat(s))) best[j] = Math.max(best[j], best[i] + name * L(s)); } }
      return best[w.length] + w.reduce((s, x) => s + worth(x), 0);
    };
    let now = trust * fit(w) + all(w);
    for (let round = 0; round < 6; round++) {
      const tries = [];
      for (let i = 0; i < w.length; i++) for (let n = 1; n <= 6 && i + n <= w.length; n++) {
        if (done[i + n - 1]) break; const count = w.slice(i, i + n).some(stop); if (count && n < 2) continue; const said = w.slice(i, i + n).join(' '); if (book.whole.has(Match_.flat(said))) continue; const sure = w.slice(i, i + n).every(known);
        for (const x of book.near(said, share, 6, count)) tries.push({ i, n, to: x.name, d: x.d, sure }); if (n === 1 && !count && !known(w[i])) for (const x of single.near(said, lone, 4)) tries.push({ i, n, to: x.name, d: x.d });
      }
      tries.sort((a, b) => a.d - b.d); let best = null; const seen = new Set();
      for (const x of tries) { const y = [...w.slice(0, x.i), ...x.to.split(' '), ...w.slice(x.i + x.n)], id = letters(y.join(' ')); if (seen.has(id)) continue; seen.add(id); if (seen.size > most) break; const v = trust * fit(y) + all(y) - far * x.d * L(x.to) - (x.sure ? hold : 0) - (stop(x.to) ? 0 : few * Math.max(0, 1 - (L(x.to) - 3) / 6)); if (v > now + 1e-6 && (!best || v > best.v)) best = { ...x, v, y }; }
      if (!best) break; w = best.y; now = best.v; const m = best.to.split(' ').length; done = [...done.slice(0, best.i), ...Array(m).fill(true), ...done.slice(best.i + best.n)]; done.length = w.length;
    }
    return w.join(' ');
  }
  const Match_ = typeof module !== 'undefined' ? require('./match.js') : root.Match;
  const api = { features, read, plain, lexicon, fitter, settle };
  if (typeof module !== 'undefined') module.exports = api; else root.Ear = api;
})(typeof self !== 'undefined' ? self : this);
