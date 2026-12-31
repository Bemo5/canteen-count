const $ = i => document.getElementById(i), KEY = 'gard-2';
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫'), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// counts and what he's on (listen.js), plus his own changes to the book: added lines and brands, new names, removed ones, and other words he uses
let st = { counts: {}, ask: [], at: null, gi: null, wait: null, stray: [], added: [], brands: [], names: {}, gone: [], also: {} }, B;
try {
  const s = JSON.parse(localStorage.getItem(KEY)), old = !s && JSON.parse(localStorage.getItem('gard-trial'));
  if (s) st = { ...st, ...s };
  else if (old) { const ids = BOOK.flatMap((g, k) => g.items.map((_, n) => k + '-' + n)); for (const k in old.counts) if (ids[k]) st.counts[ids[k]] = old.counts[k]; }
} catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
const newId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

function build() {
  const mine = (o, id) => ({ ...o, id, name: st.names[id] || o.name, also: [...(o.also || []), ...(st.names[id] ? [o.name] : []), ...(st.also[id] || [])] });
  B = Listen.prepare([...BOOK, ...st.brands].map((g, k) => { const gid = g.id ?? String(k); return { ...g, id: gid,
    items: [...(g.items || []).map((it, n) => mine(typeof it === 'string' ? { name: it } : it, gid + '-' + n)), ...st.added.filter(x => x.gi === gid).map(x => mine(x, x.id))].filter(x => !st.gone.includes(x.id)) }; }));
  for (const id of Object.keys(st.counts)) if (!B.byId[id] && !st.gone.includes(id)) delete st.counts[id];
}
let mode = null, typing = null, typed = '', fresh = true, asking = null, naming = null, lastOn = null; // mode: typing | settling | pick | naming
function lines() {
  const box = (gi, val, id) => naming && naming.gi === gi && naming.id === id ? `<div class="ln"><input id="nm" value="${esc(val)}" maxlength="40" enterkeyhint="done" autocomplete="off" aria-label="الاسم"><button class="ok" data-do="named">تمام</button></div>` : null;
  $('lines').innerHTML = B.groups.map(g => `<div class="ln brand">${g.price ? `<span class="pr"><u>جـ</u>${ar(g.price)}</span>` : ''}<b>${esc(g.name)}</b></div>`
    + g.items.map(x => box(g.id, x.name, x.id) || `<button class="ln" data-id="${x.id}">${esc(x.name)}<span class="q"></span></button>`).join('')
    + st.ask.map((a, i) => (a.gi === g.id ? `<button class="ln ask" data-ask="${i}">${esc(a.words)}<span class="q">${ar(a.n)}</span></button>` : '')).join('')
    + (box(g.id, naming?.val || '', 'new') || `<button class="ln add" data-add="${g.id}">صنف جديد</button>`)).join('')
    + (box('brand', '', 'new') || '<button class="ln add" data-add="brand">ماركة أو رف جديد</button>');
  drawn = {}; draw();
}
let drawn = {}, asks = '';
const total = () => B.items.filter(x => !st.counts[x.id]).length;
function draw(anim) {
  const now = JSON.stringify(st.ask); if (now !== asks) { asks = now; return lines(); }
  for (const x of B.items) {
    const el = $('lines').querySelector(`[data-id="${x.id}"]`); if (!el) continue;
    const c = st.counts[x.id], on = typing === x.id || (!mode && live && st.at === x.id);
    const h = typing === x.id ? ar(typed) : c ? (c.sum ? `<small>${ar(c.sum)} =</small>` : '') + ar(c.n) : '';
    if (drawn[x.id] !== h) { el.lastElementChild.innerHTML = h; el.classList.toggle('new', !!anim && !!c); if (anim && c) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); } drawn[x.id] = h; }
    el.classList.toggle('on', on); if (on && lastOn !== x.id) { lastOn = x.id; see(el); }
  }
  const left = total(), some = left < B.items.length;
  $('more').className = st.ask.length ? 'red' : '';
  $('more').textContent = live ? '' : st.ask.length ? `شوف ${ar(st.ask.length)} مش متأكد منهم` : some ? (left ? `لسه ناقص ${ar(left)}` : 'كله اتعد') : '';
  $('send').hidden = live || (!some && !st.ask.length);
}
const see = el => el.scrollIntoView({ block: 'center', behavior: 'smooth' });
function to(m) { mode = m; document.body.className = { typing: 'typing', settling: 'settling', pick: 'settling pick', naming: 'naming' }[m] || ''; if (m !== 'typing') { typing = null; typed = ''; } if (m !== 'settling' && m !== 'pick') asking = null; if (m !== 'naming') naming = null; }

// ---------- talking ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition, LANGS = ['ar-EG', 'ar-SA', 'ar'];
let live = false, rec = null, lang = 0, base = null, quick = 0, lock = null;
function say(t, kind, undo) {
  $('said').className = kind || ''; $('said').innerHTML = '<span></span>'; const s = $('said').firstChild; s.textContent = t;
  if (undo) { const b = document.createElement('button'); b.textContent = 'رجّعه'; b.style.cssText = 'margin-right:14px;color:var(--pen);text-decoration:underline;font-weight:700'; b.onclick = undo; $('said').append(b); }
  if (!kind && s.offsetWidth > $('said').clientWidth) $('said').classList.add('long');
}
const mic = () => { $('mic').className = live ? 'live' : ''; $('mic').lastElementChild.textContent = live ? 'وقف' : 'اتكلم'; };
const hint = () => say(Object.keys(st.counts).length ? '' : 'قول مثلاً: طماطم خمسة، فلفل حلو اتناشر');
function listen() {
  const r = (rec = new SR()), began = Date.now(); base = structuredClone(st);
  r.lang = LANGS[lang]; r.continuous = true; r.interimResults = true;
  r.onresult = e => {
    if (r !== rec) return;
    const text = [...e.results].map(x => x[0].transcript).join(' ');
    st = Listen.hear(B, base, text); say(text); draw(true); save();
  };
  r.onerror = e => {
    if (r !== rec) return;
    if (e.error === 'language-not-supported' && lang < LANGS.length - 1) { lang++; return; }
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    stop(); say({ 'not-allowed': 'افتح إذن الميكروفون من إعدادات التليفون', 'service-not-allowed': 'شغّل الإملاء (Dictation) من إعدادات لوحة المفاتيح', network: 'مفيش نت، دوس على الصنف واكتب العدد', 'audio-capture': 'الميكروفون مش شغال، دوس على الصنف واكتب العدد' }[e.error] || 'الكلام مش شغال هنا، دوس على الصنف واكتب العدد', 'err');
  };
  r.onend = () => { // the phone stops by itself after a silence: carry on from here
    if (r !== rec || !live) return;
    quick = Date.now() - began < 700 ? quick + 1 : 0;
    if (quick > 4) { stop(); say('الميكروفون بيقفل لوحده، جرّب تاني', 'err'); return; }
    setTimeout(() => { if (live && r === rec) listen(); }, 120);
  };
  try { r.start(); } catch { stop(); say('الكلام مش شغال هنا، دوس على الصنف واكتب العدد', 'err'); }
}
function stop() { live = false; const r = rec; rec = null; try { r?.stop(); } catch {} lock?.release?.().catch(() => {}); lock = null; st.wait = null; st.stray = []; mic(); draw(); save(); }
$('mic').onclick = async () => {
  if (live) { stop(); hint(); return; }
  if (!SR) { say('افتح الصفحة من Safari أو Chrome', 'err'); return; }
  live = true; quick = 0; lastOn = null; st.at = B.byId[st.at] ? st.at : B.items[0]?.id;
  mic(); say('سامعك، قول اسم الصنف والعدد'); draw(); listen();
  try { lock = await navigator.wakeLock?.request('screen'); } catch {}
};
document.addEventListener('visibilitychange', () => { if (document.hidden && live) { stop(); hint(); } });

// ---------- typing a count ----------
$('pad').innerHTML = ['1', '2', '3', '⌫', '4', '5', '6', '+', '7', '8', '9', 'go', '×', '0', '.'].map(k => `<button data-k="${k}" class="${k === 'go' ? 'go' : /\d/.test(k) ? '' : 'op'}" ${k === '⌫' ? 'aria-label="امسح"' : ''}>${k === 'go' ? 'اللي<br>بعده' : k === '.' ? '٫' : ar(k)}</button>`).join('');
function keep() { if (typing == null) return; const n = typed && Listen.number(typed); if (n) st.counts[typing] = { n: n.n, sum: n.sum }; else if (!typed) delete st.counts[typing]; save(); }
function type(id) {
  if (live) stop(); keep(); to(id ? 'typing' : null);
  if (id) { typing = id; const c = st.counts[id]; typed = c ? String(c.sum || c.n).replace(/ /g, '') : ''; fresh = true; st.at = id; st.gi = B.byId[id].gi; $('head').firstElementChild.textContent = B.byId[id].name; } else hint();
  lastOn = null; draw();
}
$('pad').onclick = e => {
  const k = e.target.closest('button')?.dataset.k; if (!k) return;
  if (k === 'go') return type(B.items[B.byId[typing].pos + 1]?.id);
  if (k === '⌫') typed = fresh ? '' : typed.slice(0, -1); else if (/\d/.test(k)) typed = (fresh ? '' : typed) + k; else if (typed && !/[+×.]$/.test(typed)) typed += k;
  fresh = false; draw();
};
$('head').onclick = e => {
  const what = e.target.dataset.do, id = typing; if (!what) return; keep();
  if (what === 'rename') return name(B.byId[id].gi, id);
  const it = B.byId[id]; st.gone.push(id); to(null); build(); lines(); save();
  say('اتشال: ' + it.name, 'note', () => { st.gone = st.gone.filter(x => x !== id); build(); lines(); save(); hint(); });
};

// ---------- a new line, brand or name ----------
function name(gi, id, val) {
  if (live) stop(); const from = asking; to('naming'); naming = { gi, id, val, from }; lines();
  const i = $('nm'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); see(i); i.onkeydown = e => { if (e.key === 'Enter') named(); };
}
function named() {
  const v = $('nm').value.trim().replace(/\s+/g, ' '), { gi, id, from } = naming; let open = null; to(null);
  if (v && gi === 'brand') { const b = { id: newId(), name: v }; st.brands.push(b); build(); save(); return name(b.id, 'new'); }
  if (v && id !== 'new') st.names[id] = v;
  else if (v) { const x = { id: newId(), gi, name: v }; st.added.push(x); const a = from != null && st.ask[from]; if (a) { st.counts[x.id] = { n: a.n, sum: a.sum }; if (a.words !== v) st.also[x.id] = [a.words]; st.ask.splice(from, 1); } else open = x.id; }
  build(); asks = JSON.stringify(st.ask); lines(); save(); open ? type(open) : hint();
}

// ---------- something he said that isn't in the book ----------
function settle(i) {
  if (live) stop(); keep(); to('settling'); asking = i; const a = st.ask[i];
  $('settle').innerHTML = `<p>سمعت: ${esc(a.words)}، ${ar(a.n)}</p><button class="main" data-do="new">ده صنف جديد</button><button data-do="pick">ده صنف موجود</button><button data-do="drop">امسحه</button>`; draw(); see($('lines').querySelector(`[data-ask="${i}"]`));
}
$('settle').onclick = e => {
  const what = e.target.dataset.do, a = st.ask[asking]; if (!what) return;
  if (what === 'xlsx' || what === 'txt') return give(what);
  if (what === 'close') { to(null); draw(); return hint(); }
  if (what === 'new') return name(a.gi, 'new', a.words);
  if (what === 'pick') { const i = asking; to('pick'); asking = i; $('settle').innerHTML = `<p>دوس على الصنف الصح</p><button data-do="back">رجوع</button>`; return; }
  if (what === 'back') return settle(asking);
  st.ask.splice(asking, 1); to(null); draw(); save(); hint();
};

$('lines').onclick = e => {
  if (e.target.closest('[data-do=named]')) return named();
  const el = e.target.closest('button'); if (!el) return; const { id, ask, add } = el.dataset;
  if (mode === 'naming' && $('nm') && !$('nm').value.trim()) { to(null); lines(); return; }
  if (mode === 'naming') return named();
  if (mode === 'pick' && id) { const a = st.ask[asking]; st.counts[id] = { n: a.n, sum: a.sum }; (st.also[id] ||= []).push(a.words); st.ask.splice(asking, 1); to(null); build(); lines(); save(); hint(); return; }
  if (add) { keep(); return name(add, 'new'); }
  if (ask != null) return settle(+ask);
  if (id) type(typing === id ? null : id);
};
$('more').onclick = () => { if (st.ask.length) return settle(0); const x = B.items.find(y => !st.counts[y.id]); if (x) type(x.id); };

// ---------- sending the count: Excel or text, through the phone's share menu (WhatsApp, mail, Files) ----------
$('send').onclick = () => {
  to('settling'); const left = total(), un = st.ask.length;
  const note = [left ? `لسه ناقص ${ar(left)}` : '', un ? `${ar(un)} مش متأكد منهم` : ''].filter(Boolean).join('، ');
  $('settle').innerHTML = `<p>${note || 'كله اتعد'}</p><button class="main" data-do="xlsx">Excel</button><button data-do="txt">نص (txt)</button><button data-do="close">رجوع</button>`; draw();
};
async function give(kind) {
  const d = new Date(), rows = Export.makeRows(B.groups, st.counts, st.ask), name = `جرد ${Export.day(d)}.${kind}`;
  const f = kind === 'xlsx' ? new File([Export.xlsx(rows, d)], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) : new File(['\ufeff' + Export.text(rows, d)], name, { type: 'text/plain' });
  to(null); draw(); hint();
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } // he closed the menu; anything else: save the file instead
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('اتحفظ: ' + name, 'note');
}

build(); asks = JSON.stringify(st.ask); mic(); lines(); hint();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
