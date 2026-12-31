// Turns what he says into counts: "طماطم خمسة، فلفل حلو اتناشر، تايجر، طماطم تسعة" (Egyptian Arabic, digits or words).
// The whole transcript is read again on every change and only ever SETS a count, so hearing a phrase twice does no harm.
(function (root) {
  const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');
  // clean keeps his spelling, letters makes spellings alike; both give the same words in the same order
  const letters = s => s.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  const clean = s => digits(String(s).toLowerCase()).replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/(\d)[,٬](?=\d{3}(\D|$))/g, '$1').replace(/([+×*])/g, ' $1 ').replace(/[^\p{L}\p{N}.+×*]+/gu, ' ').replace(/\.(?!\d)/g, ' ').replace(/(\d)(\p{L})/gu, '$1 $2').replace(/(\p{L})(\d)/gu, '$1 $2')
    .replace(/(^| )و (?=\S)/g, '$1و').trim();

  const norm = s => letters(clean(s));

  const N = {}; // word -> value
  const put = (v, words) => words.split(' ').forEach(w => (N[w] = v));
  put(0, 'صفر مفيش مافيش خلصان خلصانه'); put(1, 'واحد واحده وحده'); put(2, 'اتنين اثنين اتنان اثنان تنين'); put(3, 'تلاته ثلاثه تلات ثلاث تلت تلته'); put(4, 'اربعه اربع'); put(5, 'خمسه خمس'); put(6, 'سته ست');
  put(7, 'سبعه سبع'); put(8, 'تمانيه ثمانيه تمنيه تمن تمان ثمان ثماني'); put(9, 'تسعه تسع'); put(10, 'عشره عشر');
  put(11, 'حداشر احداشر حداشير'); put(12, 'اتناشر اثناشر اطناشر'); put(13, 'تلتاشر تلاتاشر تلطاشر ثلاثتاشر'); put(14, 'اربعتاشر اربعطاشر'); put(15, 'خمستاشر خمسطاشر خمساشر'); put(16, 'ستاشر سطاشر'); put(17, 'سبعتاشر سبعطاشر');
  put(18, 'تمنتاشر تمانتاشر تمنطاشر ثمنتاشر'); put(19, 'تسعتاشر تسعطاشر');
  [['عشرين عشرون', 20], ['تلاتين ثلاثين ثلاثون', 30], ['اربعين اربعون', 40], ['خمسين خمسون', 50], ['ستين ستون', 60], ['سبعين سبعون', 70], ['تمانين ثمانين ثمانون', 80], ['تسعين تسعون', 90]].forEach(([w, v]) => put(v, w));
  put(100, 'ميه مايه مييه'); put(200, 'ميتين مايتين'); put(300, 'تلتميه تلاتميه ثلاثميه ثلاثمايه'); put(400, 'ربعميه اربعميه اربعمايه'); put(500, 'خمسميه خمسمايه'); put(600, 'ستميه ستمايه'); put(700, 'سبعميه سبعمايه'); put(800, 'تمنميه تمانميه ثمانميه ثمانمايه'); put(900, 'تسعميه تسعمايه');
  put(1000, 'الف'); put(2000, 'الفين');
  const FR = { نص: .5, نصف: .5, ربع: .25 };
  const UNIT = new Set('كيس اكياس كياس علبه علب حته حتت قطعه قطع ظرف ظروف كرتونه كراتين كرتونتين كوبايه كوبايات باكت باكو بواكي حبه حبات واحدات فيهم منهم'.split(' '));
  const PLUS = new Set(['+', 'زايد', 'زاىد', 'وكمان', 'كمان', 'بلس']), TIMES = new Set(['×', '*', 'x', 'في', 'ضرب']);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // one plain number starting at i: 25, "خمسه وعشرين", "ميه وتمانيه وتلاتين", "اتنين ونص"
  function plain(t, i) {
    const first = w => (/^\d+(\.\d+)?$/.test(w) ? +w : has(N, w) ? N[w] : has(FR, w) ? FR[w] : null);
    let w = t[i]; if (w == null) return null;
    let v = first(w); if (v == null && w[0] === 'و') v = first(w.slice(1));
    if (v == null) return null;
    i++;
    if (v < 1 && v > 0) return { v, i };
    const isDigit = /^\d/.test(w);
    let total = 0, last = v; // last: the part that may still grow
    if (!isDigit && v >= 3 && v <= 9 && has(N, t[i]) && N[t[i]] === 100) { last = v * 100; i++; }
    if (last < 1000 && last >= 3 && /^(الاف|تلاف|الف)$/.test(t[i] || '')) { last *= 1000; i++; }
    total = last;
    while (i < t.length && t[i][0] === 'و' && !has(N, t[i])) {
      const x = t[i].slice(1);
      if (has(FR, x)) { total += FR[x]; i++; break; }
      if (isDigit && !has(N, x)) break;
      if (!has(N, x)) break;
      let n = N[x], step = 1;
      if (n >= 3 && n <= 9 && has(N, t[i + 1]) && N[t[i + 1]] === 100) { n *= 100; step = 2; }
      const ok = last >= 1000 ? n < 1000 && n > 0 : last >= 100 ? n < 100 && n > 0 : last <= 9 && last > 0 ? n >= 20 && n < 100 && n % 10 === 0 : false;
      if (!ok || isDigit) break;
      total += n; i += step; last = n;
    }
    return { v: total, i };
  }
  // a number or a sum the way he writes them: 82 + 100, 5 × 24 + 22
  function number(t, i) {
    let a = plain(t, i); if (!a) return null;
    let sum = 0, cur = a.v, text = String(a.v), k = a.i, ops = 0;
    for (;;) {
      let j = k; while (UNIT.has(t[j])) j++;
      const op = PLUS.has(t[j]) ? '+' : TIMES.has(t[j]) ? '×' : null, n = op && plain(t, j + 1);
      if (!n) { if (j > k) k = j; break; }
      if (op === '×') cur *= n.v; else { sum += cur; cur = n.v; }
      text += ' ' + op + ' ' + n.v; ops++; k = n.i;
    }
    return { n: Math.round((sum + cur) * 1000) / 1000, sum: ops ? text : null, i: k };
  }

  function dist(a, b, max) { // edit distance with swaps, given up past max
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2, p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        low = Math.min(low, c[j]);
      }
      if (low > max) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  }
  const squash = s => s.replace(/ /g, ''), slack = n => (n <= 3 ? 0 : n <= 6 ? 1 : 2);

  // book: [{ id, name, also, price, items: [{ id, name, also }] }] -> the same in page order, with what to listen for
  const spoken = x => [x.name, ...(x.also || [])].map(s => squash(norm(s))).filter(Boolean);
  function prepare(book) {
    const items = [], groups = book.map((g, k) => {
      const o = { ...g, id: g.id ?? String(k), say: spoken(g) };
      o.items = g.items.map((it, n) => { const x = { ...(typeof it === 'string' ? { name: it } : it), gi: o.id }; x.id ??= o.id + '-' + n; x.pos = items.length; x.say = spoken(x); items.push(x); return x; });
      return o;
    });
    return { groups, items, byId: Object.fromEntries(items.map(x => [x.id, x])) };
  }
  // the best name starting at i: longest run of words, then the closest spelling, then the brand he's on
  function name(t, i, B, gi) {
    let best = null;
    for (let len = Math.min(4, t.length - i); len >= 1; len--) {
      if (t.slice(i, i + len).some(x => /^\d/.test(x) || (len > 1 && has(N, x)))) continue; // a count is never part of a name
      const w = t.slice(i, i + len).join('');
      const alt = [w, len === 1 && w[0] === 'و' ? w.slice(1) : null, w.startsWith('ال') ? w.slice(2) : null].filter(Boolean);
      const look = (x, kind) => { for (const s of x.say) for (const a of alt) { const m = slack(Math.min(s.length, a.length)), d = dist(a, s, m); if (d <= m) {
        const score = len * 10 - d * 6 + (kind === 'item' && x.gi === gi ? 3 : 0) + (d === 0 ? 2 : 0); if (!best || score > best.score) best = { kind, x, score, i: i + len }; } } };
      B.groups.forEach(g => look(g, 'group')); B.items.forEach(x => look(x, 'item'));
    }
    return best;
  }

  const FILL = new Set('عندي عندنا عنده فيه فيها فيهم حوالي تقريبا يعني كده كدا طيب بص يا دي ده دول هنا موجود باقي بس اه ايوه لا العدد عدد منها منه اهو اهي خلاص ثواني طب نقول قول حط اكتب جنب من علي'.split(' '));
  // start: { counts: {id: {n, sum}}, ask: [{ words, n, sum, gi }], at, gi, wait } -> the same shape after hearing text.
  // A number after words that aren't a known product is never guessed onto a line: it goes in ask, for him to settle.
  function hear(B, start, text) {
    const raw = clean(text).split(' ').filter(Boolean), t = raw.map(letters), out = { ...start, counts: { ...start.counts }, ask: [...(start.ask || [])] };
    let wait = B.byId[start.wait] ? start.wait : null, stray = [...(start.stray || [])], i = 0; // wait: named, its number not heard yet
    const next = from => { const L = B.items; for (let k = 0; k < L.length; k++) { const x = L[(from + k) % L.length]; if (!out.counts[x.id]) return x; } return null; };
    while (i < t.length) {
      const num = number(t, i), nm = name(t, i, B, out.gi);
      if (nm && !(num && has(N, t[i]))) {
        i = nm.i; stray = [];
        if (nm.kind === 'group') { out.gi = nm.x.id; wait = null; out.at = nm.x.items[0]?.id ?? out.at; }
        else { wait = nm.x.id; out.gi = nm.x.gi; out.at = wait; }
        continue;
      }
      if (num) {
        i = num.i;
        if (/^(جنيه|ج|جنيهات)$/.test(t[i] || '')) { i++; continue; } // a price, not a count
        if (stray.length) {
          const words = [wait != null ? B.byId[wait].name : '', ...stray].filter(Boolean).slice(-5).join(' '), a = { words, n: num.n, sum: num.sum, gi: out.gi ?? B.groups[0]?.id };
          const same = out.ask.findIndex(q => q.gi === a.gi && norm(q.words) === norm(words));
          if (same < 0) out.ask.push(a); else out.ask[same] = a;
          stray = []; wait = null; continue;
        }
        const x = wait != null ? B.byId[wait] : next(B.byId[out.at]?.pos ?? 0); // only numbers: down the page in order
        if (x) { out.counts[x.id] = { n: num.n, sum: num.sum }; out.gi = x.gi; out.at = (next((x.pos + 1) % B.items.length) || x).id; }
        wait = null; continue;
      }
      if (!UNIT.has(t[i]) && !FILL.has(t[i]) && t[i].length > 2) stray.push(raw[i]);
      i++;
    }
    out.wait = wait; out.stray = stray; return out;
  }
  const api = { prepare, hear, number: s => number(norm(s).split(' '), 0), norm };
  if (typeof module !== 'undefined') module.exports = api; else root.Listen = api;
})(typeof self !== 'undefined' ? self : this);
