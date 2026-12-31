// The count as an Excel sheet or plain text. The .xlsx is written here, no library.
(function (root) {
  const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫'), round = n => Math.round(n * 1000) / 1000;
  // rows: [{ name, unit, n, sum, price }] in the order he said them
  const odd = r => r.n == null || !r.name, worth = rows => round(rows.reduce((s, r) => s + (r.price && !odd(r) ? r.n * r.price : 0), 0));
  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const note = r => (!r.name ? 'الصنف مش واضح' : r.n == null ? 'العدد ناقص' : r.odd ? 'راجع الاسم' : r.sum || '');

  function text(rows, d) {
    const out = ['الجرد ' + ar(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`), ''];
    rows.forEach((r, i) => out.push(`${ar(i + 1)}. ${r.name || '؟'}: ${r.n == null ? '؟' : ar(r.n)}${r.unit ? ' ' + r.unit : ''}${r.price ? ` × ${ar(r.price)} جنيه` : ''}${odd(r) || r.odd ? ` (${note(r)})` : ''}`));
    if (worth(rows)) out.push('', `الإجمالي: ${ar(worth(rows))} جنيه`);
    return out.join('\r\n') + '\r\n';
  }

  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  function sheet(rows, d) {
    const S = (c, r, v, s) => `<c r="${c}${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`, V = (c, r, v, s) => `<c r="${c}${r}" s="${s}">${v == null ? '' : `<v>${v}</v>`}</c>`;
    const money = rows.some(r => r.price), cols = money ? ['م', 'الصنف', 'العدد', 'الوحدة', 'السعر', 'الإجمالي', 'ملاحظات'] : ['م', 'الصنف', 'العدد', 'الوحدة', 'ملاحظات'], wide = money ? [6, 38, 11, 12, 11, 12, 20] : [6, 42, 12, 13, 22], C = 'ABCDEFG', end = C[cols.length - 1];
    const xml = [`<row r="1" ht="24" customHeight="1">${S('B', 1, `الجرد ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`, 1)}</row>`, `<row r="2" ht="22" customHeight="1">${cols.map((h, i) => S(C[i], 2, h, 2)).join('')}</row>`];
    rows.forEach((x, i) => { const r = i + 3, s = odd(x) || x.odd ? 4 : 3; xml.push(`<row r="${r}">${V('A', r, i + 1, s)}${S('B', r, x.name || '؟', s)}${V('C', r, x.n, s)}${S('D', r, x.unit, s)}${money ? V('E', r, x.price ?? null, s) + (x.price && !odd(x) ? `<c r="F${r}" s="${s}"><f>C${r}*E${r}</f><v>${round(x.n * x.price)}</v></c>` : V('F', r, null, s)) : ''}${S(end, r, note(x), s)}</row>`); });
    const last = rows.length + 2; if (money) xml.push(`<row r="${last + 1}" ht="22" customHeight="1">${V('A', last + 1, null, 2)}${S('B', last + 1, 'إجمالي الأصناف اللي ليها سعر', 2)}${['C', 'D', 'E'].map(c => V(c, last + 1, null, 2)).join('')}<c r="F${last + 1}" s="2"><f>SUM(F3:F${last})</f><v>${worth(rows)}</v></c>${V('G', last + 1, null, 2)}</row>`);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19" customHeight="1"/><cols>${wide.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${xml.join('')}</sheetData><autoFilter ref="A2:${end}${last}"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  }
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`, xf = (font, f, b) => `<xf numFmtId="0" fontId="${font}" fillId="${f}" borderId="${b}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`;
  const FIXED = {
    '[Content_Types].xml': `${X}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${X}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets><sheet name="الجرد" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    // 1 title, 2 header and total, 3 a line, 4 a line with something missing
    'xl/styles.xml': `${X}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="5"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="15"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="12"/><color rgb="FF8A8A8A"/><name val="Arial"/></font><font><sz val="12"/><color rgb="FF9C1C12"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('1D3F8F')}${fill('FFE1DC')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFBDD0E4"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">${xf(0, 0, 0)}${xf(1, 0, 0)}${xf(2, 2, 0)}${xf(0, 0, 1)}${xf(4, 3, 1)}</cellXfs></styleSheet>`,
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
  const api = { text, xlsx, worth, day };
  if (typeof module !== 'undefined') module.exports = api; else root.Export = api;
})(typeof self !== 'undefined' ? self : this);
