// The count as an Excel sheet or plain text. makeRows is shared by both; the .xlsx is written here, no library.
(function (root) {
  const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫'), round = n => Math.round(n * 1000) / 1000;
  // groups: [{ id, name, price, items: [{ id, name }] }]; counts and ask as in listen.js
  function makeRows(groups, counts, ask) {
    return groups.map(g => ({ name: g.name, price: g.price ?? null,
      items: [...g.items.map(x => ({ name: x.name, n: counts[x.id]?.n ?? null, sum: counts[x.id]?.sum || '' })), ...ask.filter(a => a.gi === g.id).map(a => ({ name: a.words, n: a.n, sum: a.sum || '', unsure: true }))] })).filter(g => g.items.length);
  }
  const worth = rows => round(rows.reduce((s, g) => s + (g.price ? g.items.reduce((a, x) => a + (x.unsure ? 0 : x.n || 0), 0) * g.price : 0), 0));
  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function text(rows, d) {
    const out = ['الجرد ' + ar(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`), ''], left = [];
    for (const g of rows) {
      const has = g.items.filter(x => x.n != null); g.items.filter(x => x.n == null).forEach(x => left.push(`${g.name}: ${x.name}`));
      if (!has.length) continue;
      out.push(g.name + (g.price ? ` (${ar(g.price)} جنيه)` : '')); has.forEach(x => out.push(`${x.name}: ${ar(x.n)}${x.unsure ? ' (مش متأكد)' : ''}`)); out.push('');
    }
    out.push(`إجمالي الأصناف اللي ليها سعر: ${ar(worth(rows))} جنيه`);
    if (left.length) out.push('', 'لسه ما اتعدش:', ...left);
    return out.join('\r\n') + '\r\n';
  }

  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  function sheet(rows, d) {
    const S = (c, r, v, s) => `<c r="${c}${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`, V = (c, r, v, s) => `<c r="${c}${r}" s="${s}">${v == null ? '' : `<v>${v}</v>`}</c>`;
    let r = 1; const xml = [`<row r="1" ht="24" customHeight="1">${S('A', 1, 'الجرد', 1)}${S('B', 1, `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`, 1)}</row>`];
    r = 2; xml.push(`<row r="2" ht="22" customHeight="1">${['الماركة', 'الصنف', 'العدد', 'السعر', 'الإجمالي', 'ملاحظات'].map((h, i) => S('ABCDEF'[i], 2, h, 2)).join('')}</row>`);
    for (const g of rows) for (const x of g.items) {
      r++; const s = x.unsure ? 5 : x.n == null ? 4 : 3, note = x.unsure ? 'مش متأكد' : x.n == null ? 'لسه ما اتعدش' : x.sum, money = !x.unsure && g.price && x.n != null;
      xml.push(`<row r="${r}">${S('A', r, g.name, s)}${S('B', r, x.name, s)}${V('C', r, x.n, s)}${V('D', r, g.price, s)}${money ? `<c r="E${r}" s="${s}"><f>C${r}*D${r}</f><v>${round(x.n * g.price)}</v></c>` : V('E', r, null, s)}${S('F', r, note, s)}</row>`);
    }
    const last = r; r++;
    xml.push(`<row r="${r}" ht="22" customHeight="1">${S('A', r, 'إجمالي الأصناف اللي ليها سعر', 2)}${['B', 'C', 'D'].map(c => V(c, r, null, 2)).join('')}<c r="E${r}" s="2"><f>SUM(E3:E${last})</f><v>${worth(rows)}</v></c>${V('F', r, null, 2)}</row>`);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19" customHeight="1"/><cols><col min="1" max="1" width="27" customWidth="1"/><col min="2" max="2" width="26" customWidth="1"/><col min="3" max="5" width="11" customWidth="1"/><col min="6" max="6" width="20" customWidth="1"/></cols><sheetData>${xml.join('')}</sheetData><autoFilter ref="A2:F${last}"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  }
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`, xf = (font, f, b) => `<xf numFmtId="0" fontId="${font}" fillId="${f}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`;
  const FIXED = {
    '[Content_Types].xml': `${X}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets><sheet name="الجرد" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    // 1 title, 2 header and total, 3 a line, 4 not counted, 5 not sure
    'xl/styles.xml': `${X}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="5"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="15"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="12"/><color rgb="FF8A8A8A"/><name val="Arial"/></font><font><sz val="12"/><color rgb="FF9C1C12"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('1D3F8F')}${fill('FFE1DC')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFBDD0E4"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0, 0, 0)}${xf(1, 0, 0)}${xf(2, 2, 0)}${xf(0, 0, 1)}${xf(3, 0, 1)}${xf(4, 3, 1)}</cellXfs></styleSheet>`,
  };
  const T = [...Array(256)].map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(files) { // stored, not squeezed: the sheet is a few KB
    const te = new TextEncoder(), parts = [], dir = []; let at = 0;
    const head = (sig, pre, name, data, post) => { const u = [], w = (n, v) => { for (let i = 0; i < n; i++) u.push((v >>> (8 * i)) & 255); }; w(4, sig); pre.forEach(v => w(2, v)); w(2, 0x800); w(2, 0); w(2, 0); w(2, 0x21); w(4, crc(data)); w(4, data.length); w(4, data.length); w(2, name.length); w(2, 0); post.forEach(([n, v]) => w(n, v)); return Uint8Array.from([...u, ...name]); };
    for (const [n, s] of Object.entries(files)) { const name = te.encode(n), data = te.encode(s), h = head(0x04034b50, [20], name, data, []); dir.push(head(0x02014b50, [20, 20], name, data, [[2, 0], [2, 0], [2, 0], [4, 0], [4, at]])); parts.push(h, data); at += h.length + data.length; }
    const size = dir.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, dir.length, true); e.setUint16(10, dir.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    const all = [...parts, ...dir, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of all) { out.set(x, p); p += x.length; } return out;
  }
  const xlsx = (rows, d) => zip({ ...FIXED, 'xl/worksheets/sheet1.xml': sheet(rows, d) });
  const api = { makeRows, text, xlsx, worth, day };
  if (typeof module !== 'undefined') module.exports = api; else root.Export = api;
})(typeof self !== 'undefined' ? self : this);
