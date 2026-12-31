const $ = i => document.getElementById(i), KEY = 'gard-list', LAST = 'gard-last', TRY = 'ear-try';
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫'), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
// rows: the list in the order he said it, [{ name, heard, unit, n, sum, price }]. names and also: names he typed, and what the phone hears for them.
let st = { rows: [], names: [], also: {}, dir: null, ...get(KEY) }, fix, book;
const save = () => put(KEY, st), learn = () => { // what he typed himself comes before the list in names.js
  const names = [...st.names, ...NAMES]; book = Match.book(names); fix = Listen.speller([...WORDS, ...new Set(NAMES.flatMap(n => n.split(' ')))], st.names, { ...NAMES.heard, ...st.also }, book); ear?.postMessage({ do: 'words', list: [...WORDS, ...Listen.words], names }); };
const miss = r => r.n == null || !r.name, red = r => miss(r) || r.odd; // odd: a word in the name isn't one it knows

// ---------- the list ----------
let mode = null, at = null, typed = '', fresh = true, naming = null, live = false, base = [], drawn = '';
const see = el => el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
function to(m) { mode = m; document.body.className = m || ''; if (m !== 'typing') at = null; if (m !== 'naming') naming = null; }
function draw() {
  const L = st.rows, box = v => `<input id="nm" value="${esc(v)}" maxlength="${naming === 'new' ? 400 : 60}" enterkeyhint="done" autocomplete="off" autocapitalize="off" ${naming === 'new' ? 'placeholder="٢٠ كيس شيبسي ملح"' : ''} aria-label="الصنف"><button class="ok" data-do="named">تمام</button>`;
  const html = L.map((r, i) => {
    if (naming === i) return `<div class="ln"><i>${ar(i + 1)}</i>${box(r.name)}</div><div id="near">${book.near(r.heard || r.name, .6, 5).filter(x => x.name !== r.name).slice(0, 4).map(x => `<button data-near="${esc(x.name)}">${esc(x.name)}</button>`).join('')}<button data-do="drop">شيله</button></div>`;
    const bad = live ? miss(r) : red(r), wait = live && i === L.length - 1 && bad, n = at === i ? ar(typed) : r.n == null ? (wait ? '' : '؟') : ar(r.n);
    return `<button class="ln${bad && !wait ? ' ask' : ''}${wait ? ' wait' : ''}${at === i || (live && i === L.length - 1) ? ' on' : ''}" data-i="${i}"><i>${ar(i + 1)}</i><span class="nm">${esc(r.name || 'صنف إيه؟')}${r.sum && at !== i ? `<small>${ar(r.sum)}</small>` : ''}</span><span class="q">${n}</span><span class="u">${esc(r.unit)}</span></button>`;
  }).join('') + (live ? '' : naming === 'new' ? `<div class="ln"><i>+</i>${box('')}</div>` : '<button class="ln add" data-do="add"><i>+</i>اكتب صنف</button>');
  if (html !== drawn) { drawn = html; $('lines').innerHTML = html; }
  const bad = L.filter(red).length;
  $('more').hidden = live || !bad; $('more').textContent = `راجع الأحمر (${ar(bad)})`; $('send').hidden = $('clear').hidden = live || !L.length; $('undo').hidden = live || L.length > 0 || !get(LAST)?.length;
}
function say(t, kind, undo) { $('said').className = kind || ''; $('said').innerHTML = '<span></span>'; const s = $('said').firstChild; s.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'رجّعه'; b.onclick = undo; $('said').append(b); } if (!kind && s.offsetWidth > $('said').clientWidth) $('said').classList.add('long'); }
const hint = () => say(st.rows.length || phase !== 'ready' ? '' : 'قول مثلاً: عشرين كيس شيبسي ملح');

// ---------- the ear: fetched once, then it lives on the phone ----------
let ear = null, phase = 'look', part = 0, size = 147; // look | need | getting | loading | ready | broken
const words = { look: ['ثواني…'], need: ['جهّزه للشغل من غير نت'], getting: ['بيجهّز…'], loading: ['اتكلم'], ready: ['اتكلم'], broken: ['جرّب تاني'] };
function mic() {
  const b = $('mic'), ending = live === 'ending'; b.className = live ? (ending ? 'ending' : 'live') : phase; b.disabled = ending || phase === 'look';
  $('lab').textContent = ending ? 'ثواني…' : live ? 'وقف' : words[phase][0]; $('sub').textContent = live ? '' : phase === 'need' ? `مرة واحدة بس، ${ar(size)} ميجا` : phase === 'getting' ? `${ar(Math.floor(part * 100))}٪، سيب الصفحة مفتوحة` : '';
  b.style.setProperty('--got', phase === 'getting' ? part * 100 + '%' : '0%');
}
const set = p => { phase = p; mic(); };
function wake() { try { ear = new Worker('ear-worker.js', { type: 'module' }); } catch { return no(); } ear.onerror = e => { e.preventDefault?.(); no(); }; ear.onmessage = ({ data: m }) => on[m.is]?.(m); learn(); ear.postMessage({ do: 'have' }); }
const no = () => { if (live) quit(); set('broken'); say('الكلام مش شغال على التليفون ده. دوس «اكتب صنف» واكتب، أو اتكلم من ميكروفون الكيبورد', 'err'); };
const on = {
  have(m) {
    size = Math.round(m.all / 1e6); part = m.got / m.all;
    if (m.got < m.all) return set('need');
    if (get(TRY) >= 2) { put(TRY, null); return no(); } // the page died twice while starting it: don't fall in the same hole by itself
    start();
  },
  progress(m) { part = m.got / m.all; if (phase === 'getting') mic(); },
  got() { lock(false); start(); },
  nodownload(m) { lock(false); set('need'); say(m.full ? 'مفيش مساحة كفاية على التليفون' : 'النت قطع. دوس تاني وهيكمّل من مكانه', 'err'); },
  ready() { put(TRY, null); set('ready'); if (!live && !$('said').className) hint(); },
  broken() { put(TRY, null); no(); },
  level(m) { $('mic').style.setProperty('--v', Math.min(1, m.v * 9).toFixed(2)); },
  text(m) { if (!live) return; heard[m.id] = m; hear(); },
  done() { if (live === 'ending') quit(); },
};
function start() { put(TRY, (get(TRY) || 0) + 1); set('loading'); ear.postMessage({ do: 'load' }); }
let held = null; async function lock(yes) { try { if (yes) held ||= await navigator.wakeLock?.request('screen'); else { await held?.release(); held = null; } } catch {} }

// ---------- talking ----------
let heard = {}, tap = null;
function hear() {
  const text = Object.values(heard).sort((a, b) => a.id - b.id).filter(x => x.text).map(x => (x.joined ? ' ' : ' | ') + x.text).join('').replace(/^[ |]+/, '');
  const r = Listen.hear(text, { fix, habit: st.dir }), n = st.rows.length; st.rows = [...base, ...r.rows]; st.next = r.dir;
  say(text.replace(/ ?\| ?/g, '، ')); draw(); save(); if (st.rows.length !== n) see($('lines').querySelector('.on'));
}
async function talk() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, autoGainControl: true, echoCancellation: false } });
    const ctx = new (window.AudioContext || window.webkitAudioContext)(); tap = { stream, ctx }; await ctx.resume(); await ctx.audioWorklet.addModule('mic.js');
    const node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 1, outputChannelCount: [1] }); tap.node = node; if (!live) return hush();
    ear.postMessage({ do: 'on', rate: ctx.sampleRate }); node.port.onmessage = e => ear.postMessage({ do: 'sound', x: e.data }, [e.data.buffer]);
    ctx.createMediaStreamSource(stream).connect(node); node.connect(ctx.destination); say(phase === 'ready' ? 'سامعك' : 'سامعك، الكتابة هتظهر بعد ثواني');
  } catch (e) { hush(); live = false; lock(false); mic(); draw(); say(e.name === 'NotAllowedError' ? 'اسمح للصفحة بالميكروفون وجرّب تاني' : 'الميكروفون مش شغال، دوس «اكتب صنف»', 'err'); }
}
const hush = () => { const t = tap; tap = null; if (!t) return; t.node && (t.node.port.onmessage = null); t.stream?.getTracks().forEach(x => x.stop()); t.ctx?.close().catch(() => {}); };
const stop = () => { if (live !== true) return; live = 'ending'; hush(); ear.postMessage({ do: 'off' }); mic(); }; // the last words are still being read
function quit() { hush(); live = false; lock(false); if (st.next) { st.dir = st.next; delete st.next; } st.rows = st.rows.filter(r => r.name || r.n != null); $('mic').style.removeProperty('--v'); mic(); draw(); save(); hint(); }
$('mic').onclick = () => {
  if (live) return stop();
  if (phase === 'need') { set('getting'); say(''); lock(true); navigator.storage?.persist?.().catch(() => {}); return ear.postMessage({ do: 'get' }); }
  if (phase === 'broken') { say(''); if (!ear) return wake(); return start(); }
  if (phase !== 'ready' && phase !== 'loading') return;
  live = true; heard = {}; base = st.rows.slice(); lock(true); mic(); draw(); say('ثواني…'); talk();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) put(TRY, null); // closed by him, not a crash
  if (document.hidden && live) stop(); if (!document.hidden && phase === 'getting') { held = null; lock(true); } });

// ---------- one line: the count, how it's packed, the name ----------
$('pad').innerHTML = ['1', '2', '3', '⌫', '4', '5', '6', '+', '7', '8', '9', 'go', '×', '0', '.'].map(k => `<button data-k="${k}" class="${k === 'go' ? 'go' : /\d/.test(k) ? '' : 'op'}" ${k === '⌫' ? 'aria-label="امسح"' : ''}>${k === 'go' ? 'تمام' : k === '.' ? '٫' : ar(k)}</button>`).join('');
const SHOW = ['كيس', 'كرتونة', 'علبة', 'برطمان', 'باكت', 'إزازة', 'كانز', 'كيلو', 'قطعة', ''];
const chips = () => { const u = st.rows[at].unit; $('units').innerHTML = (SHOW.includes(u) ? SHOW : [u, ...SHOW.slice(1)]).map(x => `<button data-u="${x}" class="${x === u ? 'yes' : ''}">${x || 'من غير'}</button>`).join(''); };
function keep() { if (at == null) return; const r = st.rows[at], n = typed && Listen.number(typed.replace(/[+×.]$/, '')); if (n) { r.n = n.n; r.sum = n.sum; } else if (!typed) { r.n = null; r.sum = null; } save(); }
function open(i) {
  keep(); if (i == null || !st.rows[i]) { to(null); draw(); return hint(); }
  to('typing'); at = i; const r = st.rows[i]; typed = r.n == null ? '' : String(r.sum || r.n).replace(/ /g, ''); fresh = true; $('head').firstElementChild.textContent = r.name || 'صنف إيه؟'; chips(); draw(); see($('lines').querySelector('.on'));
}
$('pad').onclick = e => {
  const k = e.target.closest('button')?.dataset.k; if (!k) return; if (k === 'go') return open(null);
  if (k === '⌫') typed = fresh ? '' : typed.slice(0, -1); else if (/\d/.test(k)) typed = (fresh ? '' : typed) + k; else if (typed && !/[+×.]$/.test(typed)) typed += k;
  fresh = false; draw();
};
$('units').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.rows[at].unit = b.dataset.u; save(); chips(); draw(); };
$('head').onclick = e => {
  const what = e.target.dataset.do, i = at; if (!what) return; keep(); if (what === 'rename') return name(i);
  drop(i);
};
function drop(i) { const r = st.rows.splice(i, 1)[0]; to(null); draw(); save(); say('اتشال: ' + (r.name || ar(r.n)), 'note', () => { st.rows.splice(i, 0, r); draw(); save(); hint(); }); }
function name(i) { to('naming'); naming = i; draw(); const x = $('nm'); if (!st.rows[i]?.odd) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } see(x); x.onkeydown = e => { if (e.key === 'Enter') named(); }; }
function named() {
  const v = $('nm').value.trim().replace(/\s+/g, ' '), i = naming;
  if (i !== 'new') {
    to(null); const r = st.rows[i]; if (v && (v !== r.name || r.odd)) { if (r.heard && r.heard !== v) st.also[r.heard] = v; r.name = v; delete r.odd; for (const x of st.rows) if (x.odd && x.heard === r.heard) { x.name = v; delete x.odd; } st.names = [...new Set([v, ...st.names])].slice(0, 600); learn(); save(); }
    draw(); return red(r) && r.name ? open(i) : hint();
  }
  if (!v) { to(null); draw(); return hint(); }
  // typed, or spoken into the keyboard's own microphone: read the same way as his voice, but his spelling stays
  const rows = Listen.hear(v, { fix: s => s, habit: st.dir }).rows; if (!rows.length) rows.push({ name: v, heard: v, unit: '', n: null, sum: null });
  st.rows.push(...rows); st.names = [...new Set([...rows.map(r => r.name).filter(Boolean), ...st.names])].slice(0, 600); learn(); save();
  if (rows.length === 1 && red(rows[0]) && rows[0].name) return open(st.rows.length - 1);
  name('new');
}
$('lines').onclick = e => {
  const what = e.target.closest('[data-do]')?.dataset.do, near = e.target.closest('[data-near]')?.dataset.near; if (near) { $('nm').value = near; return named(); } if (what === 'drop') return drop(naming); if (what === 'named') return named(); if (e.target.id === 'nm' || live) return;
  const el = e.target.closest('button'); if (naming != null) { if (!$('nm').value.trim() || naming !== 'new') { to(null); draw(); } else return named(); if (!el) return; }
  if (what === 'add') { keep(); return name('new'); }
  if (!el) return; const i = +el.dataset.i, r = st.rows[i]; if (i === at) return open(null); if (!r.name || (r.odd && r.n != null)) { keep(); return name(i); } open(i);
};
$('more').onclick = () => { const i = st.rows.findIndex(red); if (i < 0) return; miss(st.rows[i]) && st.rows[i].name ? open(i) : name(i); };

// ---------- sending and starting over ----------
const ask = (t, b) => { to('asking'); draw(); $('ask').innerHTML = `<p>${t}</p>` + b.map(([k, w, main]) => `<button data-do="${k}" class="${main ? 'main' : ''}">${w}</button>`).join(''); };
$('send').onclick = () => { const bad = st.rows.filter(red).length; ask(`${ar(st.rows.length)} صنف${bad ? `، ${ar(bad)} منهم محتاجين مراجعة` : ''}`, [['xlsx', 'Excel', 1], ['txt', 'نص (txt)'], ['back', 'رجوع']]); };
$('clear').onclick = () => ask('تمسح القايمة كلها وتبدأ من الأول؟', [['wipe', 'امسح وابدأ من الأول', 1], ['back', 'رجوع']]);
$('undo').onclick = () => { st.rows = get(LAST) || []; put(LAST, null); draw(); save(); hint(); };
$('ask').onclick = e => {
  const what = e.target.dataset.do; if (!what) return; if (what === 'xlsx' || what === 'txt') return give(what);
  if (what === 'here') { put('gard-here', 1); to(null); draw(); return wake(); }
  if (what === 'wipe') { put(LAST, st.rows); st.rows = []; save(); } to(null); draw(); hint();
};
async function give(kind) {
  const d = new Date(), name = `جرد ${Export.day(d)}.${kind}`, f = kind === 'xlsx' ? new File([Export.xlsx(st.rows, d)], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) : new File(['\ufeff' + Export.text(st.rows, d)], name, { type: 'text/plain' });
  to(null); draw(); hint();
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } // he closed the menu; anything else: save the file instead
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('اتحفظ: ' + name, 'note');
}

draw(); mic(); learn();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
// An iPhone wipes what an ordinary Safari page keeps after a week without a visit; from the home screen it stays.
if (navigator.standalone === false && !get('gard-here')) {
  ask('حطّها على الشاشة الرئيسية الأول، عشان تفضل شغالة من غير نت', [['here', 'كمّل من هنا']]);
  $('ask').firstChild.insertAdjacentHTML('afterend', '<ol><li>دوس زرار المشاركة <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 9H5.5v11.5h13V9H16M12 14.5V3M8.5 6.2 12 2.8l3.5 3.4"/></svg></li><li>اختار «إضافة إلى الشاشة الرئيسية»<small dir="ltr">Add to Home Screen</small></li><li>افتح «الجرد» من الأيقونة الجديدة</li></ol>');
} else wake();
