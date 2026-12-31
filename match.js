// How alike two names sound, and which names from his list a garbled one comes close to: "بيتساس يومي" is one breath away from "بيتزا صيامي".
(function (root) {
  const flat = s => String(s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, '');
  const AZ = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويء', at = {}; [...AZ].forEach((c, i) => (at[c] = i)); const Z = AZ.length, SWAP = new Float32Array((Z + 1) * (Z + 1)).fill(1), DROP = new Float32Array(Z + 1).fill(.9);
  const kin = (cost, ...sets) => sets.forEach(s => { for (const a of s) for (const b of s) { const i = at[a] * (Z + 1) + at[b]; SWAP[i] = Math.min(SWAP[i], cost); } });
  for (let i = 0; i < Z; i++) SWAP[i * (Z + 1) + i] = 0;
  kin(.25, 'سص', 'تط', 'دض', 'ذز', 'زظ', 'ثس'); kin(.4, 'صز', 'سز', 'ضط', 'دت', 'دط', 'قك', 'جق', 'جك', 'اه', 'اي', 'وي', 'او', 'اع', 'قا', 'قء', 'اء', 'حه', 'حخ', 'خغ', 'ضظ'); kin(.6, 'بف', 'بم', 'من', 'حع', 'شس', 'شج', 'لر', 'لن', 'غق', 'غج', 'فث', 'هع', 'بو', 'بد', 'نو');
  for (const c of 'اوي') DROP[at[c]] = .4; DROP[at.ه] = DROP[at.ء] = .5; DROP[at.ل] = DROP[at.ن] = .7;
  const code = s => Uint8Array.from(s, c => at[c] ?? Z);
  // edit distance where close sounds are cheap; Infinity past max
  let r0 = new Float32Array(200), r1 = new Float32Array(200), r2 = new Float32Array(200);
  function away(a, b, max = Infinity) {
    const m = b.length; if (m > 198 || a.length > 198) return Infinity; let p2 = r0, p = r1, c = r2; p[0] = 0; for (let j = 1; j <= m; j++) p[j] = p[j - 1] + DROP[b[j - 1]];
    for (let i = 1; i <= a.length; i++) {
      const x = a[i - 1], w = x * (Z + 1), drop = i > 1 && x === a[i - 2] ? .3 : DROP[x]; let low = c[0] = p[0] + drop;
      for (let j = 1; j <= m; j++) {
        const y = b[j - 1]; let v = p[j - 1] + SWAP[w + y], u = p[j] + drop; if (u < v) v = u; u = c[j - 1] + (j > 1 && y === b[j - 2] ? .3 : DROP[y]); if (u < v) v = u;
        if (i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) { u = p2[j - 2] + .7; if (u < v) v = u; } c[j] = v; if (v < low) low = v;
      }
      if (low > max) return Infinity; const t = p2; p2 = p; p = c; c = t;
    }
    return p[m];
  }
  // names: whole ones. near(said, share): [{ name, d }], nearest first, d as a share of the longer one's length
  function book(names, mixed = () => false) { // mixed(name): it has a pack type or a number inside
    const by = new Map(), whole = new Map(); for (const n of names) { const k = flat(n); if (k.length < 2 || whole.has(k)) continue; whole.set(k, n); if (!by.has(k.length)) by.set(k.length, []); by.get(k.length).push({ name: n, c: code(k), mixed: mixed(n) }); }
    const near = (said, share, most = 8, only = false) => {
      const k = flat(said), a = code(k), out = []; if (!k) return out;
      for (let l = Math.max(2, Math.floor(k.length * .6)); l <= Math.ceil(k.length * 1.6); l++) { const m = Math.max(l, k.length); for (const x of by.get(l) || []) { if (only && !x.mixed) continue; const d = away(a, x.c, share * m); if (d <= share * m) out.push({ name: x.name, d: d / m }); } }
      return out.sort((p, q) => p.d - q.d).slice(0, most);
    };
    return { whole, near, cost: (a, b) => away(code(flat(a)), code(flat(b))) };
  }
  const api = { flat, book, away: (a, b) => away(code(flat(a)), code(flat(b))) / Math.max(flat(a).length, flat(b).length, 1) };
  if (typeof module !== 'undefined') module.exports = api; else root.Match = api;
})(typeof self !== 'undefined' ? self : this);
