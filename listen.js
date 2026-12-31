// Turns what he says into lines, in the order he says them: "عدد عشرين برطمان مربى" and "مربى عشرين برطمان" both give مربى، ٢٠ برطمان.
// The whole of what he said since he pressed the button is read again each time, so a late word can still settle an earlier one.
(function (root) {
  const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');
  const letters = s => s.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  // | marks a pause: his own silence, a comma or a new line
  const clean = s => digits(String(s).toLowerCase()).replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/(\d)[,٬](?=\d{3}(\D|$))/g, '$1').replace(/[،,؛;\n|:]+|\.(?!\d)/g, ' | ').replace(/([+×*])/g, ' $1 ').replace(/[^\p{L}\p{N}.+×*|]+/gu, ' ').replace(/(\d)(\p{L})/gu, '$1 $2').replace(/(\p{L})(\d)/gu, '$1 $2')
    .replace(/(^| )و (?=\S)/g, '$1و').trim();
  const norm = s => letters(clean(s)).replace(/ ?\| ?/g, ' ').trim(), squash = s => norm(s).replace(/ /g, '');
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  const N = {}, put = (v, words) => words.split(' ').forEach(w => (N[w] = v));
  put(0, 'صفر مفيش مافيش خلصان خلصانه'); put(1, 'واحد واحده وحده'); put(2, 'اتنين اثنين اتنان اثنان تنين'); put(3, 'تلاته ثلاثه تلات ثلاث تلت تلته'); put(4, 'اربعه اربع'); put(5, 'خمسه خمس'); put(6, 'سته ست');
  put(7, 'سبعه سبع'); put(8, 'تمانيه ثمانيه تمنيه تمن تمان ثمان ثماني'); put(9, 'تسعه تسع'); put(10, 'عشره عشر');
  put(11, 'حداشر احداشر حداشير'); put(12, 'اتناشر اثناشر اطناشر تناشر اتنعشر'); put(13, 'تلتاشر تلاتاشر تلطاشر ثلاثتاشر تلتعشر'); put(14, 'اربعتاشر اربعطاشر'); put(15, 'خمستاشر خمسطاشر خمساشر'); put(16, 'ستاشر سطاشر'); put(17, 'سبعتاشر سبعطاشر');
  put(18, 'تمنتاشر تمانتاشر تمنطاشر ثمنتاشر'); put(19, 'تسعتاشر تسعطاشر');
  [['عشرين عشرون', 20], ['تلاتين ثلاثين ثلاثون', 30], ['اربعين اربعون', 40], ['خمسين خمسون', 50], ['ستين ستون', 60], ['سبعين سبعون', 70], ['تمانين ثمانين ثمانون', 80], ['تسعين تسعون', 90]].forEach(([w, v]) => put(v, w));
  put(100, 'ميه مايه مييه'); put(200, 'ميتين مايتين ميتان مايتان'); put(300, 'تلتميه تلاتميه ثلاثميه ثلاثمايه'); put(400, 'ربعميه اربعميه اربعمايه'); put(500, 'خمسميه خمسمايه'); put(600, 'ستميه ستمايه'); put(700, 'سبعميه سبعمايه'); put(800, 'تمنميه تمانميه ثمانميه ثمانمايه'); put(900, 'تسعميه تسعمايه');
  put(1000, 'الف'); put(2000, 'الفين الفان');
  const TEEN = { احد: 11, احدي: 11, حد: 11, اثنا: 12, اثني: 12, اثنتا: 12, اثنتي: 12, اتنا: 12, اتني: 12 }, TEN = /^عشر[ه]?$/;
  const FR = { نص: .5, نصف: .5, ربع: .25 };

  // how it's packed: [what's shown, one, several, two]
  const UNITS = [['كيس', 'كيس', 'اكياس كياس اكيس', 'كيسين'], ['كرتونة', 'كرتونه كرتون', 'كراتين كرتونات كرتين', 'كرتونتين كرتونتان'], ['علبة', 'علبه', 'علب', 'علبتين علبتان'], ['برطمان', 'برطمان بطرمان برتمان', 'برطمانات بطرمانات', 'برطمانين بطرمانين'],
    ['باكت', 'باكت باكو باكيت بكت بت', 'باكتات بواكي', 'باكتين باكوين'], ['إزازة', 'ازازه قزازه زجاجه', 'ازايز قزايز زجاجات', 'ازازتين قزازتين زجاجتين'], ['كانز', 'كانز كانزايه كنز كنس كانس', 'كانزات كنزات', 'كانزين'], ['قطعة', 'قطعه حته حبه حبايه', 'قطع حتت حبات واحدات', 'قطعتين حتتين حبتين'],
    ['كيلو', 'كيلو كيلوا كيل', 'كيلوهات', ''], ['صندوق', 'صندوق', 'صناديق', 'صندوقين'], ['دستة', 'دسته', 'دست', 'دستتين'], ['شيكارة', 'شيكاره شكاره', 'شكاير', 'شيكارتين'], ['ظرف', 'ظرف', 'ظروف', 'ظرفين'], ['شريط', 'شريط', 'شرايط', 'شريطين'],
    ['طبق', 'طبق', 'اطباق طباق اضباء اطباء اضباق اطباقا', 'طبقين'], ['لفة', 'لفه', 'لفات لفف', 'لفتين'], ['رغيف', 'رغيف', 'ارغفه رغفان', 'رغيفين'], ['صينية', 'صينيه', 'صواني', 'صينيتين'], ['ربطة', 'ربطه', 'ربط', 'ربطتين']];
  const U = {}; for (const [u, one, many, two] of UNITS) { one.split(' ').forEach(w => (U[w] = { u })); many.split(' ').forEach(w => (U[w] = { u, many: true })); two.split(' ').forEach(w => w && (U[w] = { u, two: true })); }
  const SIZE = new Set('جم جرام جرامات غرام مل ملي مللي لتر سم'.split(' ')), MONEY = /^(جنيه|جنيهات|جنيها|ج)$/;
  const PLUS = new Set(['+', 'زايد', 'وكمان', 'كمان', 'بلس']), TIMES = new Set(['×', '*', 'x', 'في', 'ضرب']);
  const WET = /^(معدنيه|ساقعه|غازيه|شرب|طبيعيه|نستله|دساني|بركه|اكوافينا|حياه|صغيره|كبيره)$/;
  const FILL = new Set('عندي عندنا عنده فيه فيها فيهم حوالي تقريبا يعني كده كدا طيب بص يا دي ده دول هنا موجود باقي بس اه ايوه لا العدد منها منه اهو اهي خلاص خلصت خلص ثواني طب نقول قول حط اكتب جنب من علي و لسه بعد بعدين وبعدين بعديها قصدي السعر بسعر'.split(' '));

  const unitOf = w => (w == null ? null : has(U, w) ? U[w] : w[0] === 'و' && has(U, w.slice(1)) ? U[w.slice(1)] : w.startsWith('ال') && has(U, w.slice(2)) ? U[w.slice(2)] : null);

  // "تنلتشر" is still a number: the nearest of the eleven-to-nineteen words, if only one is near
  const near = w => { if (w.length < 4 || !/ا?ش[ي]?ر$/.test(w) || has(N, w)) return null; let best = 3, v = null; for (const x in N) if (N[x] > 10 && N[x] < 20) { const d = dist(w, x, 2); if (d < best) { best = d; v = N[x]; } else if (d === best && v !== N[x]) v = null; } return best < 3 ? v : null; };
  // one plain number starting at i: 25, "خمسه وعشرين", "ميه واربعه عشر", "اتنين ونص"
  function plain(t, i) {
    const first = w => (/^\d+(\.\d+)?$/.test(w) ? +w : has(N, w) ? N[w] : has(FR, w) ? FR[w] : null), many = w => !!unitOf(w)?.many;
    const teen = k => TEN.test(t[k] || '') && !many(t[k + 1]); // "خمسه عشر كيس" is 15, "خمسه، عشر اكياس" is 5 and then 10: only 3 to 10 take the plural
    let w = t[i]; if (w == null) return null;
    let v = first(w), bare = w; if (v == null && w[0] === 'و') v = first((bare = w.slice(1))); if (v == null && /^و?ال../.test(w)) { v = first((bare = w.replace(/^و?ال/, ''))); if (v > 99 || v < (unitOf(t[i - 1]) ? 1 : 2)) v = null; } // "التلتاشر", "علبة الواحدة" // "زبادي توت التلتاشر"
    if (v == null && has(TEEN, bare) && TEN.test(t[i + 1] || '')) return { v: TEEN[bare], i: i + 2 };
    if (v == null) v = near(w); if (v == null) return null;
    i++;
    if (v < 1 && v > 0) return { v, i };
    const isDigit = /^\d/.test(w);
    if (!isDigit && v >= 1 && v <= 9 && teen(i)) return { v: 10 + v, i: i + 1 };
    let total = 0, last = v; // last: the part that may still grow
    if (!isDigit && v >= 3 && v <= 9 && has(N, t[i]) && N[t[i]] === 100) { last = v * 100; i++; }
    if (last < 1000 && last >= 3 && /^(الاف|تلاف|الف)$/.test(t[i] || '')) { last *= 1000; i++; }
    total = last;
    while (i < t.length && t[i][0] === 'و' && !has(N, t[i])) {
      const x = t[i].slice(1);
      if (has(FR, x)) { total += FR[x]; i++; break; }
      if (isDigit) break;
      if (last >= 100 && has(TEEN, x) && TEN.test(t[i + 1] || '')) { total += TEEN[x]; i += 2; break; }
      if (!has(N, x)) break;
      let n = N[x], step = 1;
      if (n >= 3 && n <= 9 && has(N, t[i + 1]) && N[t[i + 1]] === 100) { n *= 100; step = 2; }
      else if (last >= 100 && n >= 1 && n <= 9 && teen(i + 1)) { n += 10; step = 2; }
      if (last > 0 && last <= 9 && n >= 3 && n <= 9 && has(N, t[i + 1]) && N[t[i + 1]] === n * 10) { n *= 10; step = 2; } // "سبعة وثلاث ثلاثون": a stutter
      const ok = last >= 1000 ? n < 1000 && n > 0 : last >= 100 ? n < 100 && n > 0 : last <= 9 && last > 0 ? n >= 20 && n < 100 && n % 10 === 0 : false;
      if (!ok) break;
      total += n; i += step; last = n;
    }
    return { v: total, i };
  }
  // a number or a sum the way he writes them: 82 + 100, 5 × 24 + 22, "خمس علب في 24"
  function number(t, i) {
    const a = plain(t, i); if (!a) return null;
    let sum = 0, cur = a.v, text = String(a.v), k = a.i, ops = 0, unit = null;
    for (;;) {
      let j = k, u = null; while (unitOf(t[j])) u = unitOf(t[j++]);
      const op = PLUS.has(t[j]) ? '+' : TIMES.has(t[j]) ? '×' : null, n = op && plain(t, j + 1);
      if (!n) break;
      if (op === '×') { cur *= n.v; unit = null; } else { sum += cur; cur = n.v; unit = u || unit; }
      text += ' ' + op + ' ' + n.v; ops++; k = n.i;
    }
    return { n: Math.round((sum + cur) * 1000) / 1000, sum: ops ? text : null, i: k, u: unit?.u };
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

  // ---------- spelling: words from words.js and names he already has ----------
  const slack = n => (n <= 3 ? 0 : n <= 5 ? 1 : 2);
  // book (match.js): everything the canteen sells. A garbled name becomes the one it sounds like, if one is clearly the nearest.
  function speller(words, names, also, book) { // also: { heard: the name he gave it }. A word can bring what it's often heard as: شيبسي=شبسي=شكسي
    const W = new Map(); for (const x of words) if (x.includes('=')) { const [w, ...as] = x.split('='); as.forEach(a => W.set(norm(a), w)); } words = words.map(x => x.split('=')[0]); for (const w of [...words, ...names.flatMap(x => x.split(/\s+/))]) { const k = norm(w); if (k && !W.has(k)) W.set(k, w); }
    const sure = w => { const k = norm(w); return W.has(k) || ['ال', 'و', 'ب', 'بال'].some(p => k.startsWith(p) && W.has(k.slice(p.length))); };
    const list = [...W], mine = new Map(names.map(n => [squash(n), n])), given = new Map(Object.entries(also || {}).map(([k, v]) => [squash(k), v]));
    const word = w => {
      const k = norm(w); if (!k || W.has(k)) return W.get(k) || w;
      for (const p of ['ال', 'و', 'ب']) if (k.startsWith(p) && W.has(k.slice(p.length))) return (p === 'ال' ? '' : p) + W.get(k.slice(p.length));
      let best = null, d1 = 9, two = false; const m = slack(k.length), close = book ? (k.length < 6 ? .55 : 1.05) : 9; // كيوي is not a badly heard كيري
      if (m) for (const [x, s] of list) if (x[0] === k[0] && x.length > 2) { const d = dist(k, x, m); if (d <= m && book && book.cost(k, x) > close) continue; if (d < d1) { d1 = d; best = s; two = false; } else if (d === d1 && d <= m) two = true; }
      return best && d1 <= m && !two ? best : w;
    };
    const out = s => {
      const q = squash(s); if (given.has(q)) return given.get(q); if (mine.has(q)) return mine.get(q);
      if (book) { if (book.whole.has(q)) return book.whole.get(q); const odd = s.split(' ').some(w => !/\d/.test(w) && !sure(w)), [a, b] = /\d/.test(s) ? [] : book.near(s, odd ? (q.length < 8 ? .12 : .17) : .1, 2); if (a && (a.d <= .06 || !b || b.d - a.d >= .05)) return a.name; }
      const fixed = s.split(' ').map(word).join(' '), f = squash(fixed); if (given.has(f)) return given.get(f); if (mine.has(f)) return mine.get(f);
      let best = null, d1 = 9; const m = f.length < 7 ? 1 : 2; if (f.length > 4) for (const [x, n] of mine) { const d = dist(f, x, m); if (d <= m && d < d1) { d1 = d; best = n; } }
      return best || fixed;
    };
    if (book) { out.hold = held(book.whole.values()); out.sure = s => book.whole.has(squash(s)) || mine.has(squash(s)) || s.split(' ').every(w => /\d/.test(w) || sure(w)); } return out;
  }

  // ---------- words -> pieces: N a number, U a unit, W a word of a name ----------
  // held: names with a pack type or a number inside them, "عسل حبة البركة", "كولد ستون": read as names
  const counts = w => !!unitOf(w) || has(N, w) || has(FR, w), held = names => { const m = new Map(); for (const n of names) { const w = norm(n).split(' '); if (w.length < 2 || !w.some(counts) || counts(w[0]) && !has(N, w[0])) continue; if (!m.has(w[0])) m.set(w[0], []); m.get(w[0]).push(w); } for (const l of m.values()) l.sort((a, b) => b.length - a.length); return m; };
  function pieces(text, hold) {
    const raw = clean(text).replace(/(^| )كيلو(?!هات|جرام)(?=\p{L}{3})/gu, '$1كيلو ').split(' ').filter(Boolean), t = raw.map(letters), out = []; let gap = true, mark = false, i = 0;
    const add = o => { out.push({ ...o, gap, mark }); gap = mark = false; };
    const water = k => /^و?(ال)?ميه$/.test(t[k]) && !/ئ/.test(raw[k]) && (WET.test(t[k + 1] || '') || (out.length && !gap && (out[out.length - 1].t === 'N' || (out[out.length - 1].t === 'U' && out[out.length - 2]?.t === 'N')) && !(t[k + 1]?.[0] === 'و' && has(N, t[k + 1].slice(1)))));
    while (i < t.length) {
      if (t[i] === '|') { gap = true; i++; continue; }
      const whole = hold?.get(t[i])?.find(w => w.every((x, k) => t[i + k] === x)); if (whole) { for (const _ of whole) add({ t: 'W', w: raw[i++] }); continue; }
      if (water(i)) { add({ t: 'W', w: raw[i] }); i++; continue; } // مية معدنية is water, not a hundred
      if (/^و?(ال)?عدد$/.test(t[i])) { mark = true; i++; continue; }
      const u = unitOf(t[i]), num = u ? null : number(t, i);
      if (num) {
        if (MONEY.test(t[num.i] || '')) { i = num.i + 1; if (out.length) out[out.length - 1].price = num.n; continue; }
        if (SIZE.has(t[num.i] || '')) { add({ t: 'W', w: `${num.n} ${raw[num.i]}`, size: true }); i = num.i + 1; continue; }
        // "معالق شاي ... وخمسين" with nothing after it: the hundred before it was lost, so he's asked instead of writing 50
        const half = /^و/.test(t[i]) && !has(N, t[i]) && !gap && out.length && out[out.length - 1].t === 'W' && num.n < 100 && num.i === i + 1 && (num.i >= t.length || t[num.i] === '|');
        add({ t: 'N', n: half ? null : num.n, sum: num.sum, u: num.u }); if (num.u) add({ t: 'U', u: num.u }); i = num.i; continue;
      }
      if (u) { if (u.two) add({ t: 'N', n: 2, sum: null }); add({ t: 'U', u: u.u, many: !!u.many }); i++; continue; }
      if (!FILL.has(t[i]) && !(t[i].length < 2)) add({ t: 'W', w: raw[i] });
      i++;
    }
    return out;
  }

  // ---------- pieces -> lines. Every way of cutting them up has a price; the cheapest wins ----------
  const GIVE = 6, TAIL = 1.5; // a name without a number or a number without a name; less at the very end, where he may not have finished
  function cost(p, i, j) {
    const s = p.slice(i, j), k = s.map(x => x.t).join(''), end = j === p.length, us = s.filter(x => x.t === 'U'), same = us.every(x => x.u === us[0].u); let c, dir = null, m;
    if ((k.match(/N/g) || []).length > 1) return null; const alone = s[0].gap && (end || p[j].gap); // said by itself, between two pauses
    if (/^N(UN?)?W[WU]*$/.test(k)) { c = 0; dir = 'F'; }
    else if (/^W[WU]*NU?$/.test(k)) { c = 0; dir = 'B'; }
    else if (/^UW[WU]*NU?$/.test(k)) { c = 0; dir = 'B'; if (s[s.length - 1].t === 'U' && !same) c = 3; }
    else if ((m = /^UN(U?)W[WU]*$/.exec(k))) { c = m[1] ? (s[0].u === s[2].u ? .3 : 3) : 1; dir = 'F'; }
    else if (/^UW[WU]*$/.test(k)) c = s[0].many ? 3 : 1.5; // "كرتونة شيبسي" is one carton
    else if (/^[WU]+$/.test(k)) c = k.includes('W') ? (end ? TAIL : alone ? 2.5 : GIVE) : end ? 1.5 : 3;
    else if (/^U?NU?$/.test(k)) c = end ? TAIL : alone ? 3 : GIVE;
    else return null;
    const inner = k.replace(/^U?N?U?/, '').replace(/N?U?$/, ''); c += 2 * (inner.match(/U/g) || []).length; // a unit in the middle of a name
    const names = s.filter(x => x.t === 'W').length; if (names > 4) c += .4 * (names - 4);
    for (let q = 1; q < s.length; q++) if (s[q].gap) c += s[q].t === 'W' && s[q - 1].t === 'W' ? 3 : 1.2; // what he says in one breath belongs together
    const few = x => x.n >= 3 && x.n <= 10; // تلات كراتين but عشرين كرتونة: the grammar tells which unit goes with which number
    if (j < p.length && p[j - 1].t === 'N' && p[j].t === 'U' && !p[j].gap && few(p[j - 1]) === !!p[j].many) c += 2.2;
    if (j < p.length && p[j - 1].t === 'W' && p[j].t === 'W' && !p[j].gap) c += 3; // never cut a name in two without a pause
    if (j < p.length && j > 1 && p[j - 2].t === 'N' && p[j - 1].t === 'U' && p[j].t === 'W' && !p[j].gap) c += .3; // so does "عشرين برطمان مربى"
    for (let q = 1; q < s.length; q++) if (s[q].t === 'U' && s[q - 1].t === 'N' && s[q].many != null && few(s[q - 1]) !== s[q].many) c += .6;
    return { c: c + (j < p.length && !p[j].gap ? .05 : 0), dir };
  }
  function cut(p, habit) {
    const best = [{ '': { c: 0, at: null } }];
    for (let j = 1; j <= p.length; j++) {
      best[j] = {};
      for (let i = Math.max(0, j - 12); i < j; i++) {
        const x = cost(p, i, j); if (!x) continue;
        for (const d in best[i]) {
          const to = x.dir || d, c = best[i][d].c + x.c + (x.dir && d && x.dir !== d ? .5 : 0) + (x.dir && habit && x.dir !== habit ? .15 : 0);
          if (!best[j][to] || c < best[j][to].c - 1e-9) best[j][to] = { c, at: i, from: d, dir: x.dir };
        }
      }
    }
    const spans = []; let j = p.length, d = Object.keys(best[j]).sort((a, b) => best[j][a].c - best[j][b].c)[0];
    while (j > 0) { const b = best[j][d]; spans.unshift([b.at, j, b.dir]); j = b.at; d = b.from; }
    return spans;
  }

  // text -> { rows: [{ name, heard, unit, n, sum, price }], dir }. n null: he gave no number. name '': a number on its own.
  function hear(text, { fix = s => s, habit = null } = {}) {
    const p = pieces(text, fix.hold), rows = [], dirs = { F: 0, B: 0 };
    for (const [i, j, dir] of cut(p, habit)) {
      const s = p.slice(i, j), num = s.find(x => x.t === 'N'), lead = s.findIndex(x => x.t === 'W'), tail = s.length - 1 - [...s].reverse().findIndex(x => x.t === 'W');
      const words = lead < 0 ? [] : s.slice(lead, tail + 1).filter(x => x.t !== 'N').map(x => x.w || x.u), packs = s.filter((x, q) => x.t === 'U' && (lead < 0 || q < lead || q > tail));
      if (dir) dirs[dir]++;
      if (!words.length && !num) continue; // a unit alone says nothing
      const heard = words.join(' '), price = s.find(x => x.price != null)?.price;
      const r = { name: heard && fix(heard), heard, unit: (packs.find(x => s.indexOf(x) > s.indexOf(num)) || packs[0])?.u || '', n: num ? num.n ?? null : packs.length && !packs[0].many ? 1 : null, sum: num?.sum || null, ...(price != null ? { price } : {}) }; if (r.name && fix.sure && !fix.sure(r.name)) r.odd = true; // a word that isn't one: he's asked
      const last = rows[rows.length - 1]; // the same thing twice in a row: he's correcting himself
      if (last && r.name && r.n != null && norm(last.name) === norm(r.name) && (last.unit === r.unit || last.n == null)) rows[rows.length - 1] = r; else rows.push(r);
    }
    // a name said again with no number, right after its line: he was only repeating it
    for (let i = rows.length - 1; i > 0; i--) if (rows[i].name && rows[i].n == null && !rows[i].unit && rows.slice(Math.max(0, i - 3), i).some(x => x.n != null && norm(x.name) === norm(rows[i].name))) rows.splice(i, 1);
    return { rows, dir: dirs.F === dirs.B ? habit : dirs.F > dirs.B ? 'F' : 'B' };
  }

  const words = [...Object.keys(N), ...Object.keys(TEEN), ...Object.keys(U), ...'عدد جنيه زائد كمان جرام لتر نص ربع وكمان'.split(' ')]; // for the ear
  const api = { counts: w => counts(norm(w)), hear, speller, number: s => number(norm(s).split(' '), 0), norm, squash, words, units: UNITS.map(x => x[0]) };
  if (typeof module !== 'undefined') module.exports = api; else root.Listen = api;
})(typeof self !== 'undefined' ? self : this);
