// Zero-Dependency Native Excel (.xlsx / OOXML) 100% Live-Formula Calc Sheet Exporter
// HK GEO Geoguide 1 (Guide to Retaining Wall Design, 2nd Ed.) — ALL 4 Modules
// ONLY Blue-Shaded Input cells (and 1.0 UR limits) hold constants; EVERY calculated cell uses a live Excel formula.

// ==================== UTF-8 & CRC32 & MINIMAL ZIP (STORE) ====================
function utf8Encode(str) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) {
        cp = ((cp - 0xD800) << 10) + (next - 0xDC00) + 0x10000;
        i++;
      }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xC0 | (cp >> 6), 0x80 | (cp & 0x3F));
    else if (cp < 0x10000) out.push(0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
    else out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
  }
  return new Uint8Array(out);
}

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipStore(entries) {
  const now = new Date();
  const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);
  const localParts = [], centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = utf8Encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const size = data.length;

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034B50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);
    localParts.push(lh, data);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014B50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centralParts.push(ch);

    offset += lh.length + data.length;
  }

  let cdSize = 0;
  for (const p of centralParts) cdSize += p.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const result = new Uint8Array(offset + cdSize + eocd.length);
  let pos = 0;
  for (const p of localParts) { result.set(p, pos); pos += p.length; }
  for (const p of centralParts) { result.set(p, pos); pos += p.length; }
  result.set(eocd, pos);
  return result;
}

// ==================== XML & SPREADSHEETML HELPERS ====================
function xmlEsc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colName(idx1) {
  let s = '', n = idx1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function getLocalDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function sanitizeFilenamePart(str, fallback = 'WALL') {
  const s = String(str || '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28);
  return s || fallback;
}

// ==================== STYLESHEET (SLATE-TEAL GEOGUIDE 1 THEME) ====================
function buildStylesXml() {
  const numFmts = `
    <numFmts count="5">
      <numFmt numFmtId="164" formatCode="#,##0"/>
      <numFmt numFmtId="165" formatCode="#,##0.0"/>
      <numFmt numFmtId="166" formatCode="#,##0.00"/>
      <numFmt numFmtId="167" formatCode="0.000"/>
      <numFmt numFmtId="168" formatCode="0.0000"/>
    </numFmts>`;

  const fonts = `
    <fonts count="10">
      <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
      <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
      <font><sz val="9.5"/><color rgb="FFCCFBF1"/><name val="Calibri"/></font>
      <font><b/><sz val="10.5"/><color rgb="FF115E59"/><name val="Calibri"/></font>
      <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
      <font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
      <font><b/><sz val="10"/><color rgb="FF047857"/><name val="Calibri"/></font>
      <font><b/><sz val="10"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>
      <font><b/><sz val="10"/><color rgb="FFB45309"/><name val="Calibri"/></font>
      <font><sz val="9.5"/><color rgb="FF1E3A8A"/><name val="Consolas"/></font>
    </fonts>`;

  const fills = `
    <fills count="14">
      <fill><patternFill patternType="none"/></fill>
      <fill><patternFill patternType="gray125"/></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FF134E4A"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFCCFBF1"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDFA"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FF115E59"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>
      <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor indexed="64"/></patternFill></fill>
    </fills>`;

  const borders = `
    <borders count="4">
      <border><left/><right/><top/><bottom/><diagonal/></border>
      <border>
        <left style="thin"><color rgb="FFCBD5E1"/></left>
        <right style="thin"><color rgb="FFCBD5E1"/></right>
        <top style="thin"><color rgb="FFCBD5E1"/></top>
        <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
        <diagonal/>
      </border>
      <border>
        <left style="thin"><color rgb="FF94A3B8"/></left>
        <right style="thin"><color rgb="FF94A3B8"/></right>
        <top style="medium"><color rgb="FF0F766E"/></top>
        <bottom style="double"><color rgb="FF0F766E"/></bottom>
        <diagonal/>
      </border>
      <border>
        <left style="thin"><color rgb="FF93C5FD"/></left>
        <right style="thin"><color rgb="FF93C5FD"/></right>
        <top style="thin"><color rgb="FF93C5FD"/></top>
        <bottom style="thin"><color rgb="FF93C5FD"/></bottom>
        <diagonal/>
      </border>
    </borders>`;

  const xfList = [
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`,
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="5" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="9" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="168" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="164" fontId="5" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="165" fontId="5" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="166" fontId="5" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="167" fontId="5" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="7" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="8" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`,
    `<xf numFmtId="167" fontId="6" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="167" fontId="8" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="167" fontId="7" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="5" fillId="12" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    `<xf numFmtId="167" fontId="5" fillId="12" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="4" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>`,
    `<xf numFmtId="164" fontId="5" fillId="13" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="165" fontId="5" fillId="13" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="166" fontId="5" fillId="13" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="5" fillId="13" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`
  ];

  const S = {
    DEFAULT: 0, TITLE: 1, SUBTITLE: 2, SEC_HDR: 3, TBL_HDR: 4, LABEL: 5,
    TEXT: 6, TEXT_BOLD: 7, TEXT_C: 8, FORMULA_TXT: 9,
    NUM0: 10, NUM1: 11, NUM2: 12, NUM3: 13, NUM4: 14,
    NUM0_BOLD: 15, NUM1_BOLD: 16, NUM2_BOLD: 17, NUM3_BOLD: 18,
    BADGE_PASS: 19, BADGE_FAIL: 20, BADGE_WARN: 21,
    UR_PASS: 22, UR_WARN: 23, UR_FAIL: 24,
    TOTAL_LBL: 25, TOTAL_UR: 26, CHK_HDR: 27,
    INP_0: 28, INP_1: 29, INP_2: 30, INP_TXT: 31
  };

  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${numFmts}
  ${fonts}
  ${fills}
  ${borders}
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="${xfList.length}">${xfList.join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  return { xml, S };
}

function urStyle(S, ur) {
  if (ur > 1.0) return S.UR_FAIL;
  if (ur > 0.85) return S.UR_WARN;
  return S.UR_PASS;
}

class SheetBuilder {
  constructor(colWidths = []) {
    this.colWidths = colWidths;
    this.rows = [];
    this.merges = [];
  }
  nextRowNum() { return this.rows.length + 1; }
  addRow(cells, ht = 20) {
    const r = this.nextRowNum();
    this.rows.push({ r, ht, cells });
    return r;
  }
  addMergedBanner(text, style, colCount = 7, ht = 24) {
    const cells = [{ v: text, s: style }];
    for (let i = 1; i < colCount; i++) cells.push({ v: '', s: style });
    const r = this.addRow(cells, ht);
    this.merges.push(`A${r}:${colName(colCount)}${r}`);
    return r;
  }
  addBlankRow(ht = 8) { return this.addRow([], ht); }
  toXml(orientation = 'portrait', tabSelected = false) {
    const colsXml = this.colWidths.length
      ? `<cols>${this.colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      : '';
    const rowsXml = this.rows.map(row => {
      const cellsXml = row.cells.map((cell, idx) => {
        if (!cell) return '';
        const ref = `${colName(idx + 1)}${row.r}`;
        const sAttr = cell.s !== undefined ? ` s="${cell.s}"` : '';
        if (cell.f !== undefined) {
          const isStr = cell.t === 'str' || typeof cell.v === 'string';
          const tAttr = isStr ? ' t="str"' : '';
          const vTag = cell.v !== undefined && cell.v !== null ? `<v>${xmlEsc(cell.v)}</v>` : '';
          return `<c r="${ref}"${sAttr}${tAttr}><f>${xmlEsc(cell.f)}</f>${vTag}</c>`;
        }
        if (cell.v === '' || cell.v === null || cell.v === undefined) return `<c r="${ref}"${sAttr}/>`;
        if (typeof cell.v === 'number' && Number.isFinite(cell.v)) return `<c r="${ref}"${sAttr}><v>${cell.v}</v></c>`;
        return `<c r="${ref}"${sAttr} t="inlineStr"><is><t>${xmlEsc(cell.v)}</t></is></c>`;
      }).join('');
      return `<row r="${row.r}" ht="${row.ht}" customHeight="1">${cellsXml}</row>`;
    }).join('');
    const mergeXml = this.merges.length
      ? `<mergeCells count="${this.merges.length}">${this.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      : '';
    const selAttr = tabSelected ? ' tabSelected="1"' : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView${selAttr} workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${mergeXml}
  <pageMargins left="0.45" right="0.45" top="0.55" bottom="0.55" header="0.25" footer="0.25"/>
  <pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  }
}

// ==================== SHARED EXCEL FORMULA GENERATORS (GEOGUIDE 1) ====================
function createSheetContext(lang, S, modTitleEn, modTitleZh, refText) {
  const L = (en, zh) => (lang === 'zh' ? zh : en);
  const passWord = L('PASS', '合格');
  const failWord = L('FAIL', '不合格');
  const sb = new SheetBuilder([38, 12, 46, 15, 11, 15, 15]);

  sb.addMergedBanner(
    L(`HK GEO GEOGUIDE 1 — ${modTitleEn} CALCULATION SHEET`, `香港土力工程處 GEOGUIDE 1 — ${modTitleZh} 結構及岩土計算書`),
    S.TITLE, 7, 28
  );
  sb.addMergedBanner(
    L('Guide to Retaining Wall Design (2nd Ed., CEDD HK) — Partial Factors (Tables 6–7), Vesić Bearing & CoP Concrete 2013 | Blue = Input',
      '香港擋土牆設計指南 Geoguide 1（第二版）— 表 6–7 分項係數、Vesić 承載力及混凝土 2013 | 藍底格 = 輸入參數'),
    S.SUBTITLE, 7, 19
  );
  const rRef = sb.addRow([
    { v: L('Wall Ref.', '擋土牆編號'), s: S.LABEL }, { v: refText, s: S.INP_TXT },
    { v: L('Design Standard', '設計規範'), s: S.LABEL }, { v: 'HK GEO Geoguide 1 (2nd Ed.)', s: S.TEXT_C },
    { v: L('Date', '日期'), s: S.LABEL }, { v: getLocalDateStr(), s: S.TEXT_C }, { v: '', s: S.TEXT }
  ], 20);
  sb.merges.push(`F${rRef}:G${rRef}`);
  sb.addBlankRow(8);

  const addStep = (param, sym, eqDesc, valCell, unit = '', limitCell = null, statusCell = null) =>
    sb.addRow([
      { v: param, s: S.TEXT }, { v: sym, s: S.TEXT_C }, { v: eqDesc, s: S.FORMULA_TXT },
      valCell, { v: unit, s: S.TEXT_C }, limitCell || { v: '', s: S.TEXT }, statusCell || { v: '', s: S.TEXT }
    ], 20);

  const addSectionHeader = (titleEn, titleZh) => {
    sb.addMergedBanner(L(titleEn, titleZh), S.SEC_HDR, 7, 22);
    sb.addRow([
      { v: L('Parameter / Check Step', '參數 / 計算步驟'), s: S.TBL_HDR },
      { v: L('Symbol', '符號'), s: S.TBL_HDR },
      { v: L('Geoguide 1 Equation / Basis', 'Geoguide 1 規範公式 / 依據'), s: S.TBL_HDR },
      { v: L('Value / Result', '數值 / 結果'), s: S.TBL_HDR },
      { v: L('Unit', '單位'), s: S.TBL_HDR },
      { v: L('Limit / Ref.', '限值 / 參考'), s: S.TBL_HDR },
      { v: L('Status / Note', '狀態 / 備註'), s: S.TBL_HDR }
    ], 22);
  };

  // Closed-form Excel formula for active earth pressure Ka (Rankine, Coulomb, or Caquot-Kerisel)
  // Returns { rKa, rKah, rKav } using live Excel trig formulas!
  const addActiveEPBlock = (labelPrefix, phiRef, betaRef, alphaRef, deltaRef, methodStr, epObj) => {
    let fKa, fKah, fKav;
    if (methodStr === 'rankine') {
      const bRad = `RADIANS(MIN(${phiRef}-0.5,MAX(-(${phiRef}-0.5),${betaRef})))`;
      const pRad = `RADIANS(${phiRef})`;
      fKa = `COS(${bRad})*(COS(${bRad})-SQRT(MAX(0,COS(${bRad})^2-COS(${pRad})^2)))/MAX(0.000001,COS(${bRad})+SQRT(MAX(0,COS(${bRad})^2-COS(${pRad})^2)))`;
      fKah = `D{rKa}*COS(${bRad})`;
      fKav = `D{rKa}*SIN(${bRad})`;
    } else {
      const bRad = `RADIANS(MIN(${phiRef}-0.5,MAX(-(${phiRef}-0.5),${betaRef})))`;
      const pRad = `RADIANS(${phiRef})`;
      const thRad = `(PI()/2-RADIANS(${alphaRef}))`;
      const dRad = `RADIANS(${deltaRef})`;
      const coul = `(SIN(${thRad}+${pRad})^2)/MAX(0.000001,(SIN(${thRad})^2)*MAX(0.00001,SIN(${thRad}-${dRad}))*(1+SQRT(MAX(0,(SIN(${pRad}+${dRad})*SIN(${pRad}-${bRad}))/(MAX(0.00001,SIN(${thRad}-${dRad}))*MAX(0.00001,SIN(${thRad}+${bRad}))))))^2)`;
      fKa = methodStr === 'caquot_kerisel'
        ? `(${coul})*(1+0.04*(${deltaRef}/MAX(0.1,${phiRef}))^2)`
        : coul;
      fKah = `D{rKa}*COS(RADIANS(${deltaRef}+${alphaRef}))`;
      fKav = `D{rKa}*SIN(RADIANS(${deltaRef}+${alphaRef}))`;
    }
    const rKa = addStep(
      L(`${labelPrefix} Active Coeff Ka (${methodStr.toUpperCase()})`, `${labelPrefix} 主動土壓力係數 Ka`),
      'K_a', methodStr === 'rankine' ? 'Rankine (δ = 0)' : 'Coulomb / Caquot–Kerisel',
      { f: fKa, v: epObj.Ka, s: S.NUM4 }, '—',
      { f: `2*SQRT(MAX(0,D${sb.nextRowNum()}*COS(RADIANS(${methodStr === 'rankine' ? betaRef : `${deltaRef}+${alphaRef}`}))))`, v: epObj.Kac, s: S.NUM4 },
      { v: 'K_ac', s: S.TEXT_C }
    );
    const rKah = addStep(
      L(`${labelPrefix} Horizontal & Vertical Kah / Kav`, `${labelPrefix} 水平與豎向係數 Kah / Kav`),
      'K_ah', 'Kah = Ka·cos(δ+α) ; Kav = Ka·sin(δ+α)',
      { f: fKah.replace('{rKa}', rKa), v: epObj.Kah, s: S.NUM4 }, '—',
      { f: fKav.replace('{rKa}', rKa), v: epObj.Kav, s: S.NUM4 }, { v: 'K_av', s: S.TEXT_C }
    );
    return { rKa, rKah };
  };

  // Closed-form Excel formula block for piecewise non-negative earth & water thrust integration
  const addActiveThrustBlock = (prefix, Href, HwRef, gDryRef, gSatRef, qEffExpr, KahRef, KavRef, cFRef, KacRef, actObj, rawMeta = null) => {
    const rDry = addStep(
      L(`${prefix} Dry Height & Submerged Unit Weight`, `${prefix} 乾土高度與浮重度 γ'`),
      'H_dry', "H_dry = H − Hw ;  γ' = γ_sat − 9.81",
      { f: `MAX(0,${Href}-${HwRef})`, v: actObj.Hdry, s: S.NUM3 }, 'm',
      { f: `MAX(1,${gSatRef}-9.81)`, v: actObj.gammaSub, s: S.NUM2 }, { v: "γ' (kN/m³)", s: S.TEXT_C }
    );
    const hasQ = Boolean(qEffExpr && qEffExpr !== '0');
    const fPtop = hasQ ? `${KahRef}*(${qEffExpr})-${cFRef}*${KacRef}` : `-${cFRef}*${KacRef}`;
    const fPwt  = hasQ ? `${KahRef}*(${qEffExpr}+${gDryRef}*D${rDry})-${cFRef}*${KacRef}` : `${KahRef}*${gDryRef}*D${rDry}-${cFRef}*${KacRef}`;
    const fPbot = hasQ ? `${KahRef}*(${qEffExpr}+${gDryRef}*D${rDry}+F${rDry}*${HwRef})-${cFRef}*${KacRef}` : `${KahRef}*(${gDryRef}*D${rDry}+F${rDry}*${HwRef})-${cFRef}*${KacRef}`;
    const vPtop = rawMeta ? +(rawMeta.Kah * rawMeta.q - rawMeta.cF * rawMeta.Kac).toFixed(3) : actObj.pTop_kPa;
    const vPwt  = rawMeta ? +(rawMeta.Kah * (rawMeta.q + rawMeta.gDry * actObj.Hdry) - rawMeta.cF * rawMeta.Kac).toFixed(3) : actObj.pWT_kPa;
    const vPbot = rawMeta ? +(rawMeta.Kah * (rawMeta.q + rawMeta.gDry * actObj.Hdry + actObj.gammaSub * actObj.Hw) - rawMeta.cF * rawMeta.Kac).toFixed(3) : actObj.pBot_kPa;
    const rPtop = addStep(
      L(`${prefix} Active Pressures p_top / p_WT`, `${prefix} 主動土壓力 (頂部 / 水位處)`),
      'p_top', hasQ ? "p_a(z) = Kah·(q_eff + σ'_v) − c'_f·Kac" : "Earth-only p_a(z) = Kah·σ'_v − c'·Kac (1.6·q added separately)",
      { f: fPtop, v: vPtop, s: S.NUM2 }, 'kPa',
      { f: fPwt, v: vPwt, s: S.NUM2 }, { v: 'p_WT (kPa)', s: S.TEXT_C }
    );
    const rPbot = addStep(
      L(`${prefix} Active Pressure at Base p_bot & Water pw`, `${prefix} 基底主動土壓 p_bot 與水壓 pw`),
      'p_bot', hasQ ? "p_bot = Kah·(q + γ·Hdry + γ'·Hw) − c'·Kac ; pw = 9.81·Hw" : "p_bot = Kah·(γ·Hdry + γ'·Hw) − c'·Kac ; pw = 9.81·Hw",
      { f: fPbot, v: vPbot, s: S.NUM2 }, 'kPa',
      { f: `9.81*${HwRef}`, v: actObj.pwBot_kPa, s: S.NUM2 }, { v: 'p_w (kPa)', s: S.TEXT_C }
    );
    // Exact piecewise positive segment helper expressions for dry segment [0..Hdry] and submerged segment [Hdry..H]
    const segF = (dz, p1, p2) => `IF(AND(${p1}<=0,${p2}<=0),0,IF(${p1}<0,0.5*${p2}*${dz}*(${p2}/MAX(0.00001,${p2}-${p1})),IF(${p2}<0,0.5*${p1}*${dz}*(${p1}/MAX(0.00001,${p1}-${p2})),0.5*(${p1}+${p2})*${dz})))`;
    const segM = (z1, z2, p1, p2) => {
      const dz = `(${z2}-${z1})`;
      const za = `IF(${p1}<0,${z1}+(-${p1}/MAX(0.00001,${p2}-${p1}))*${dz},${z1})`;
      const zb = `IF(${p2}<0,${z1}+(${p1}/MAX(0.00001,${p1}-${p2}))*${dz},${z2})`;
      const pa = `MAX(0,${p1})`;
      const pb = `MAX(0,${p2})`;
      const Lseg = `MAX(0,${zb}-${za})`;
      const Fseg = `0.5*(${pa}+${pb})*${Lseg}`;
      const yBar = `(${Href}-${zb})+(${Lseg}/3)*(2*${pa}+${pb})/MAX(0.00001,${pa}+${pb})`;
      return `IF(AND(${p1}<=0,${p2}<=0),0,${Fseg}*(${yBar}))`;
    };
    const fPah = `(${segF(`D${rDry}`, `D${rPtop}`, `F${rPtop}`)})+(${segF(HwRef, `F${rPtop}`, `D${rPbot}`)})`;
    const fMah = `(${segM('0', `D${rDry}`, `D${rPtop}`, `F${rPtop}`)})+(${segM(`D${rDry}`, Href, `F${rPtop}`, `D${rPbot}`)})`;
    const rPah = addStep(
      L(`${prefix} Active Thrust Pah & Vertical Pav`, `${prefix} 水平主動土推力 Pah 與豎向 Pav`),
      'P_ah', 'Integrated positive pressure over H ; Pav = Pah·(Kav/Kah)',
      { f: fPah, v: actObj.Pah_kN, s: S.NUM1_BOLD }, 'kN/m',
      { f: `IF(${KahRef}>0.00001,D${sb.nextRowNum()}*(${KavRef}/${KahRef}),0)`, v: actObj.Pav_kN, s: S.NUM1 }, { v: 'P_av (kN/m)', s: S.TEXT_C }
    );
    const rMah = addStep(
      L(`${prefix} Active Overturning Moment Mah & Arm yPa`, `${prefix} 主動土壓傾覆彎矩 Mah 與力臂 yPa`),
      'M_ah', 'About base level ; y_Pa = M_ah / P_ah',
      { f: fMah, v: actObj.Mah_kNm, s: S.NUM1_BOLD }, 'kNm/m',
      { f: `IF(D${rPah}>0.001,D${sb.nextRowNum()}/D${rPah},${Href}/3)`, v: actObj.yPa_m, s: S.NUM3 }, { v: 'y_Pa (m)', s: S.TEXT_C }
    );
    const rPw = addStep(
      L(`${prefix} Hydrostatic Water Thrust Pw & Moment Mw`, `${prefix} 靜水壓力 Pw 與傾覆彎矩 Mw`),
      'P_w', 'Pw = 0.5·9.81·Hw² ; Mw = Pw·(Hw/3)',
      { f: `0.5*9.81*${HwRef}^2`, v: actObj.Pw_kN, s: S.NUM1 }, 'kN/m',
      { f: `D${sb.nextRowNum()}*(${HwRef}/3)`, v: actObj.Mw_kNm, s: S.NUM1 }, { v: 'M_w (kNm/m)', s: S.TEXT_C }
    );
    return { rDry, rPtop, rPbot, rPah, rMah, rPw };
  };

  // Closed-form Excel formula block for Vesić (1975) Bearing Capacity (Geoguide 1 Ch. 9)
  const addVesicBlock = (prefix, phiRef, cRef, gBaseExpr, qOvbExpr, BpRef, VRef, HRef, gSlopeRef, bTiltRef, vObj, isStrip = true, LpRef = null) => {
    const pRad = `RADIANS(${phiRef})`;
    const rNq = addStep(
      L(`${prefix} Vesić Factors Nq & Nc (Geoguide 1 Fig. A2)`, `${prefix} Vesić 承載力係數 Nq 與 Nc`),
      'N_q', "Nq = EXP(π·tanφ')·tan²(45°+φ'/2) ; Nc = (Nq−1)/tanφ'",
      { f: `IF(${phiRef}<0.05,1,EXP(PI()*TAN(${pRad}))*TAN(PI()/4+${pRad}/2)^2)`, v: vObj.Nq, s: S.NUM2 }, '—',
      { f: `IF(${phiRef}<0.05,5.1416,(D${sb.nextRowNum()}-1)/TAN(${pRad}))`, v: vObj.Nc, s: S.NUM2 }, { v: 'N_c', s: S.TEXT_C }
    );
    const rNg = addStep(
      L(`${prefix} Vesić Factor Nγ & Overburden q'0`, `${prefix} Vesić 係數 Nγ 與基底超載 q'0`),
      'N_γ', "Nγ = 2·(Nq + 1)·tanφ' ; q'0 = γ'·Df",
      { f: `IF(${phiRef}<0.05,0,2*(D${rNq}+1)*TAN(${pRad}))`, v: vObj.Ngamma, s: S.NUM2 }, '—',
      { f: qOvbExpr, v: vObj.termQ / Math.max(0.01, vObj.Nq * vObj.sq * vObj.iq * vObj.gq * vObj.tq) || 0, s: S.NUM1 }, { v: "q'0 (kPa)", s: S.TEXT_C }
    );
    const blExpr = isStrip ? '0' : `IF(${LpRef}>100*${BpRef},0,${BpRef}/MAX(${BpRef},${LpRef}))`;
    const mExpr = isStrip ? '2' : `IF(${LpRef}>100*${BpRef},2,(2+${blExpr})/(1+${blExpr}))`;
    const AeffExpr = isStrip ? BpRef : `IF(${LpRef}>100*${BpRef},${BpRef},${BpRef}*${LpRef})`;
    const rShape = addStep(
      L(`${prefix} Shape Factors sq / sγ (sc = 1+(B'/L')Nq/Nc)`, `${prefix} 形狀係數 sq / sγ`),
      's_q', isStrip ? 'Strip wall (B\'/L\' = 0) → sc = sq = sγ = 1.000' : 'Finite L\' → Vesić shape factors',
      { f: `1+(${blExpr})*TAN(${pRad})`, v: vObj.sq, s: S.NUM3 }, '—',
      { f: `MAX(0.6,1-0.4*(${blExpr}))`, v: vObj.sgamma, s: S.NUM3 }, { v: 's_γ', s: S.TEXT_C }
    );
    const ratioExpr = `MIN(0.995,MAX(0,ABS(${HRef})/MAX(0.0001,${VRef}+${AeffExpr}*(${cRef}/MAX(0.0001,TAN(${pRad}))))))`;
    const rIncl = addStep(
      L(`${prefix} Load Inclination Factors iq / iγ`, `${prefix} 荷載傾斜係數 iq / iγ`),
      'i_q', "iq = (1 − H/(V+A'c'cotφ'))^m ; iγ = (1 − ...)^(m+1)",
      { f: `IF(${phiRef}<0.05,1,(1-${ratioExpr})^(${mExpr}))`, v: vObj.iq, s: S.NUM3 }, '—',
      { f: `IF(${phiRef}<0.05,1,(1-${ratioExpr})^(${mExpr}+1))`, v: vObj.igamma, s: S.NUM3 }, { v: 'i_γ', s: S.TEXT_C }
    );
    const rSlope = addStep(
      L(`${prefix} Ground Slope gq & Base Tilt tq`, `${prefix} 坡度係數 gq 與基底傾角係數 tq`),
      'g_q', "gq = gγ = (1−tan ω_g)² ; tq = tγ = (1−α_b·tanφ')²",
      { f: `MAX(0.05,1-TAN(RADIANS(${gSlopeRef})))^2`, v: vObj.gq, s: S.NUM3 }, '—',
      { f: `MAX(0.1,1-RADIANS(${bTiltRef})*TAN(${pRad}))^2`, v: vObj.tq, s: S.NUM3 }, { v: 't_q = t_γ', s: S.TEXT_C }
    );
    const scExpr = `1+(${blExpr})*(D${rNq}/MAX(0.01,F${rNq}))`;
    const icExpr = `IF(${phiRef}<0.05,MAX(0,1-(${mExpr}*ABS(${HRef}))/MAX(0.001,${AeffExpr}*MAX(0.001,${cRef})*F${rNq})),MAX(0,D${rIncl}-(1-D${rIncl})/MAX(0.0001,F${rNq}*TAN(${pRad}))))`;
    const gcExpr = `IF(${phiRef}<0.05,MAX(0,1-2*RADIANS(${gSlopeRef})/5.1416),MAX(0,D${rSlope}-(1-D${rSlope})/MAX(0.0001,F${rNq}*TAN(${pRad}))))`;
    const tcExpr = `IF(${phiRef}<0.05,MAX(0,1-2*RADIANS(${bTiltRef})/5.1416),MAX(0,F${rSlope}-(1-F${rSlope})/MAX(0.0001,F${rNq}*TAN(${pRad}))))`;
    const rQult = addStep(
      L(`${prefix} Ultimate Bearing Capacity q_ult`, `${prefix} 極限地基承載力 q_ult`),
      'q_ult', "q_ult = c'·Nc·sc·ic·gc·tc + q'0·Nq·sq·iq·gq·tq + 0.5·γ'·B'·Nγ·sγ·iγ·gγ·tγ",
      {
        f: `MAX(0,${cRef}*F${rNq}*(${scExpr})*(${icExpr})*(${gcExpr})*(${tcExpr})+F${rNg}*D${rNq}*D${rShape}*D${rIncl}*D${rSlope}*F${rSlope}+0.5*(${gBaseExpr})*${BpRef}*D${rNg}*F${rShape}*F${rIncl}*D${rSlope}*F${rSlope})`,
        v: vObj.qUlt_kPa, s: S.NUM1_BOLD
      },
      'kPa'
    );
    return { rNq, rNg, rShape, rIncl, rSlope, rQult };
  };

  const finalizeSummary = (items, overallPass, maxURVal, govText) => {
    sb.addBlankRow(8);
    sb.addMergedBanner(L('SECTION C. SUMMARY OF DESIGN UTILIZATION RATIOS (100% LIVE FORMULAS)', 'C. 設計檢核應力比總表 (100% 實時公式)'), S.SEC_HDR, 7, 22);
    sb.addRow([
      { v: L('Design Check Item', '檢核項目'), s: S.TBL_HDR },
      { v: L('Symbol', '符號'), s: S.TBL_HDR },
      { v: L('Code Reference', '規範條文'), s: S.TBL_HDR },
      { v: L('UR', '應力比'), s: S.TBL_HDR },
      { v: L('Limit', '限值'), s: S.TBL_HDR },
      { v: L('Status', '結論'), s: S.TBL_HDR },
      { v: L('Reserve', '安全裕度'), s: S.TBL_HDR }
    ], 22);
    const firstRow = sb.nextRowNum();
    for (const it of items) {
      const r = sb.nextRowNum();
      sb.addRow([
        { v: it.name, s: S.TEXT_BOLD }, { v: it.sym, s: S.TEXT_C }, { v: it.clause, s: S.TEXT },
        { f: it.ref, v: it.val, s: urStyle(S, it.val) },
        { v: 1.0, s: S.NUM3 },
        { f: `IF(D${r}<=1,"${passWord}","${failWord}")`, t: 'str', v: it.pass ? passWord : failWord, s: it.pass ? S.BADGE_PASS : S.BADGE_FAIL },
        { f: `1-D${r}`, v: +(1 - it.val).toFixed(3), s: S.NUM3 }
      ], 20);
    }
    const lastRow = sb.nextRowNum() - 1;
    const rTotal = sb.nextRowNum();
    sb.addRow([
      { v: L('OVERALL GOVERNING DESIGN CHECK', '整體主控設計檢核結果'), s: S.TOTAL_LBL },
      { v: 'UR_max', s: S.TOTAL_LBL },
      { v: govText, s: S.TOTAL_LBL },
      { f: `MAX(D${firstRow}:D${lastRow})`, v: maxURVal, s: S.TOTAL_UR },
      { v: 1.0, s: S.NUM3 },
      { f: `IF(D${rTotal}<=1,"${passWord}","${failWord}")`, t: 'str', v: overallPass ? passWord : failWord, s: overallPass ? S.BADGE_PASS : S.BADGE_FAIL },
      { f: `1-D${rTotal}`, v: +(1 - maxURVal).toFixed(3), s: S.NUM3 }
    ], 24);
    return { rRef, rTotal };
  };

  return { sb, L, passWord, failWord, addStep, addSectionHeader, addActiveEPBlock, addActiveThrustBlock, addVesicBlock, finalizeSummary };
}

function buildScheduleSheet(sheet1Name, headers, rowCellsFn, lang, S) {
  const sh1 = `'${sheet1Name.replace(/'/g, "''")}'`;
  const sb2 = new SheetBuilder(headers.map(() => 15));
  sb2.addMergedBanner(
    lang === 'zh' ? 'HK GEO GEOGUIDE 1 — 擋土牆設計總表 (自動連動計算書)' : 'HK GEO GEOGUIDE 1 — RETAINING WALL SUMMARY SCHEDULE (LIVE LINKED)',
    S.TITLE, headers.length, 26
  );
  sb2.addRow(headers.map(h => ({ v: h, s: S.TBL_HDR })), 24);
  sb2.addRow(rowCellsFn(sh1), 22);
  return sb2.toXml('landscape', false);
}

// ==================== MODULE 1: RC CANTILEVER RETAINING WALL ====================
function buildCantileverWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['懸臂擋土牆計算書', '設計總表'] : ['Cantilever Calc', 'Wall Schedule'];
  const ctx = createSheetContext(lang, S, 'RC CANTILEVER RETAINING WALL', '懸臂式鋼筋混凝土擋土牆', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addActiveEPBlock, addActiveThrustBlock, addVesicBlock, finalizeSummary } = ctx;
  const g = res.geometry, w = res.weights, u = res.uls, sls = res.sls, st = res.structural;

  addSectionHeader('SECTION A. DESIGN INPUT PARAMETERS (BLUE CELLS = USER INPUTS)', 'A. 設計輸入參數 (藍底格為使用者輸入)');
  const rH = addStep(L('Total Wall Height H & Base Thickness t_base', '總牆高 H 與底板厚 t_base'), 'H', 'H_stem = H − t_base', { v: d.H_m, s: S.INP_2 }, 'm', { v: d.tBase_m, s: S.INP_2 }, { v: 't_base (Input)', s: S.TEXT_C });
  const rStemT = addStep(L('Stem Thickness Top / Bottom', '牆身頂厚 / 底厚'), 't_top', 'Vertical front, battered back', { v: d.tTop_m, s: S.INP_2 }, 'm', { v: d.tBot_m, s: S.INP_2 }, { v: 't_bot (Input)', s: S.TEXT_C });
  const rToeHeel = addStep(L('Front Toe B_toe & Rear Heel B_heel', '牆趾 B_toe 與牆踵 B_heel'), 'B_toe', 'Total base B = B_toe + t_bot + B_heel', { v: d.Btoe_m, s: S.INP_2 }, 'm', { v: d.Bheel_m, s: S.INP_2 }, { v: 'B_heel (Input)', s: S.TEXT_C });
  const rDfKey = addStep(L('Front Embedment Df & Shear Key Depth', '前趾埋深 Df 與抗滑鍵深'), 'D_f', 'Optional shear key below base', { v: d.Df_m, s: S.INP_2 }, 'm', { v: d.keyDepth_m, s: S.INP_2 }, { v: 'D_key (Input)', s: S.TEXT_C });
  const rKeyW = addStep(L('Shear Key Width & Backfill Slope β', '抗滑鍵寬與回填坡角 β'), 'b_key', 'Front slope ω_g in Col F', { v: d.keyWidth_m, s: S.INP_2 }, 'm', { v: d.beta_deg, s: S.INP_1 }, { v: 'β (deg Input)', s: S.TEXT_C });
  const rFrontSl = addStep(L('Front Ground Slope ω_g & Water Height Hw', '前坡角 ω_g 與地下水位 Hw'), 'ω_g', 'Hw measured above base soffit', { v: d.frontSlope_deg, s: S.INP_1 }, 'deg', { v: d.Hw_m, s: S.INP_2 }, { v: 'Hw (m Input)', s: S.TEXT_C });
  const rGBack = addStep(L('Backfill Unit Weights γ_bulk / γ_sat', '回填土重度 γ / 飽和重度 γ_sat'), 'γ_b', 'Backfill soil unit weights', { v: d.gammaBack, s: S.INP_1 }, 'kN/m³', { v: d.gammaSatBack, s: S.INP_1 }, { v: 'γ_sat (Input)', s: S.TEXT_C });
  const rPhiBack = addStep(L('Backfill Shear Strength φ\' & c\'', '回填土有效內摩擦角 φ\' 與黏聚力 c\''), "φ'_b", 'Characteristic backfill parameters', { v: d.phiBack_deg, s: S.INP_1 }, 'deg', { v: d.cBack_kPa, s: S.INP_1 }, { v: "c'_b (kPa)", s: S.TEXT_C });
  const rFound = addStep(L('Foundation Soil γ_f & φ\'_f', '地基土重度 γ_f 與內摩擦角 φ\'_f'), 'γ_f', 'Subsoil below foundation base', { v: d.gammaFound, s: S.INP_1 }, 'kN/m³', { v: d.phiFound_deg, s: S.INP_1 }, { v: "φ'_f (deg)", s: S.TEXT_C });
  const rCFound = addStep(L('Foundation Cohesion c\'_f & Base Ratio δ_b/φ\'', '地基黏聚力 c\'_f 與基底摩擦比'), "c'_f", 'tan δ_b = ratio · tan φ\'_f', { v: d.cFound_kPa, s: S.INP_1 }, 'kPa', { v: d.deltaBaseRatio, s: S.INP_2 }, { v: 'δ_b ratio', s: S.TEXT_C });
  const rQ = addStep(L('Uniform Surcharge q (Geoguide 1 Cl. 5.5 ≥ 10 kPa)', '地表超載 q (Geoguide 1 Cl. 5.5 ≥ 10 kPa)'), 'q', 'Full hydrostatic uplift u=9.81·Hw when Hw>0 (Ch. 7)', { v: d.qSurcharge_kPa, s: S.INP_1 }, 'kPa');
  const rFactors = addStep(L('Geoguide 1 Factors γm (Tbl 7) & γf,q (Tbl 6)', 'Geoguide 1 分項係數 γm 與 γf,q'), 'γ_m', `EP Method: ${d.epMethod.toUpperCase()}`, { v: d.gammaM, s: S.INP_2 }, '—', { v: d.gammaF_q, s: S.INP_2 }, { v: 'γf,q (Input)', s: S.TEXT_C });
  const rDeltaB = addStep(L('Virtual Back Friction Ratio & Passive Flag', '虛擬牆背摩擦比與被動土壓開關'), 'r_δ', 'Passive Flag: 1 = include 50% passive, 0 = ignore', { v: d.deltaBackRatio, s: S.INP_2 }, '—', { v: d.includePassive ? 1 : 0, s: S.INP_0 }, { v: 'Passive 0/1', s: S.TEXT_C });
  const rRCMat = addStep(L('Concrete fcu & Rebar fy (CoP 2013)', '混凝土強度 fcu 與鋼筋 fy'), 'f_cu', 'Cover (mm) in next row', { v: d.fcu, s: S.INP_0 }, 'MPa', { v: d.fy, s: S.INP_0 }, { v: 'fy (MPa)', s: S.TEXT_C });
  const rCov = addStep(L('Nominal Cover & Stem Rebar Ø / s', '保護層厚度與牆身主筋'), 'c_nom', 'Stem bar Ø (mm) / spacing (mm)', { v: d.cover_mm, s: S.INP_0 }, 'mm', { v: d.stemDia, s: S.INP_0 }, { v: 'Ø_stem (Input)', s: S.TEXT_C });
  const rStemSp = addStep(L('Stem Spacing & Toe Rebar Ø', '牆身筋距與牆趾主筋直徑'), 's_stem', 'Toe spacing in next row', { v: d.stemSpacing, s: S.INP_0 }, 'mm', { v: d.toeDia, s: S.INP_0 }, { v: 'Ø_toe (Input)', s: S.TEXT_C });
  const rToeHeelBar = addStep(L('Toe Spacing & Heel Rebar Ø', '牆趾筋距與牆踵主筋直徑'), 's_toe', 'Heel spacing in next row', { v: d.toeSpacing, s: S.INP_0 }, 'mm', { v: d.heelDia, s: S.INP_0 }, { v: 'Ø_heel (Input)', s: S.TEXT_C });
  const rHeelSp = addStep(L('Heel Rebar Spacing', '牆踵主筋間距'), 's_heel', 'Top of heel slab', { v: d.heelSpacing, s: S.INP_0 }, 'mm');

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP GEOGUIDE 1 & CoP 2013 CALCULATIONS (100% LIVE FORMULAS)', 'B. 逐條詳細計算步驟 (100% Excel 實時公式)');

  // 1. GEOMETRY & WEIGHTS
  sb.addMergedBanner(`1. ${L('GEOMETRY, VERTICAL GRAVITY LOADS & WATER UPLIFT', '幾何尺寸、豎向重力荷載與基底水揚壓力')}`, S.CHK_HDR, 7, 20);
  const rB = addStep(L('Total Base Width B & Stem Clear Height H_stem', '底板總寬 B 與牆身淨高 H_stem'), 'B', 'B = B_toe + t_bot + B_heel ; H_stem = H − t_base', { f: `D${rToeHeel}+F${rStemT}+F${rToeHeel}`, v: g.B_m, s: S.NUM3_BOLD }, 'm', { f: `D${rH}-F${rH}`, v: g.Hstem_m, s: S.NUM3 }, { v: 'H_stem (m)', s: S.TEXT_C });
  const rHeff = addStep(L('Backfill Rise H_slope & Virtual Back H_eff', '回填坡高 H_slope 與虛擬牆背高 H_eff'), 'H_eff', 'H_slope = B_heel·tan(β) ; H_eff = H + H_slope', { f: `D${rH}+F${rToeHeel}*TAN(RADIANS(MAX(0,F${rKeyW})))`, v: g.Heff_m, s: S.NUM3_BOLD }, 'm', { f: `F${rToeHeel}*TAN(RADIANS(MAX(0,F${rKeyW})))`, v: g.Hslope_m, s: S.NUM3 }, { v: 'H_slope (m)', s: S.TEXT_C });
  const rHwEff = addStep(L('Effective Water Depth Hw_eff & Above Base', '有效水位高 Hw_eff 與底板以上水位'), 'Hw_eff', 'Clamped to [0, H_eff]', { f: `MAX(0,MIN(D${rHeff},F${rFrontSl}))`, v: g.HwEff, s: S.NUM3 }, 'm', { f: `MAX(0,MIN(F${rB},D${sb.nextRowNum()}-F${rH}))`, v: Math.max(0, Math.min(g.Hstem_m, g.HwEff - d.tBase_m)), s: S.NUM3 }, { v: 'Hw_stem (m)', s: S.TEXT_C });

  // Gravity load components & restoring moments about toe x = 0
  const rWbase = addStep(L('Base Slab Weight W_base & Arm x_base', '底板自重 W_base 與力臂'), 'W_base', '24.5 · B · t_base ; x = B/2', { f: `24.5*D${rB}*F${rH}`, v: w.W_base, s: S.NUM1 }, 'kN/m', { f: `D${rB}/2`, v: w.x_base, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWstemR = addStep(L('Stem Rect. Weight W_stem1 & Arm', '牆身矩形部自重與力臂'), 'W_st1', '24.5 · t_top · H_stem ; x = B_toe + t_top/2', { f: `24.5*D${rStemT}*F${rB}`, v: w.W_stemRect, s: S.NUM1 }, 'kN/m', { f: `D${rToeHeel}+D${rStemT}/2`, v: w.x_stemRect, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWstemT = addStep(L('Stem Batter Triangle Weight W_stem2 & Arm', '牆身斜背三角部自重與力臂'), 'W_st2', '24.5 · 0.5·(t_bot−t_top)·H_stem', { f: `24.5*0.5*MAX(0,F${rStemT}-D${rStemT})*F${rB}`, v: w.W_stemTri, s: S.NUM1 }, 'kN/m', { f: `D${rToeHeel}+D${rStemT}+MAX(0,F${rStemT}-D${rStemT})/3`, v: w.x_stemTri, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWkey = addStep(L('Shear Key Weight W_key & Arm', '抗滑鍵自重與力臂'), 'W_key', '24.5 · D_key · b_key', { f: `24.5*MAX(0,F${rDfKey})*D${rKeyW}`, v: w.W_key, s: S.NUM1 }, 'kN/m', { f: `D${rToeHeel}+F${rStemT}/2`, v: w.x_key, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWsoilH = addStep(L('Soil Prism on Heel W_soil & Arm', '牆踵上方回填土重與力臂'), 'W_soil', 'B_heel·(γ_b·Hdry_s + γ_sat·Hw_s)', { f: `F${rToeHeel}*(D${rGBack}*MAX(0,F${rB}-F${rHwEff})+F${rGBack}*F${rHwEff})`, v: w.W_soilHeel, s: S.NUM1 }, 'kN/m', { f: `D${rToeHeel}+F${rStemT}+F${rToeHeel}/2`, v: w.x_soilHeel, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWslope = addStep(L('Sloped Soil Wedge W_slope & Arm', '斜坡土楔重與力臂'), 'W_slp', '0.5 · γ_b · B_heel · H_slope', { f: `0.5*D${rGBack}*F${rToeHeel}*F${rHeff}`, v: w.W_soilSlope, s: S.NUM1 }, 'kN/m', { f: `D${rToeHeel}+F${rStemT}+(2/3)*F${rToeHeel}`, v: w.x_soilSlope, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWbat = addStep(L('Soil on Stem Batter W_bat & Arm', '斜牆背土重與力臂'), 'W_bat', '0.5 · γ_b · (t_bot−t_top) · H_stem', { f: `0.5*D${rGBack}*MAX(0,F${rStemT}-D${rStemT})*F${rB}`, v: w.W_soilBatter, s: S.NUM1 }, 'kN/m', { f: `D${rToeHeel}+D${rStemT}+(2/3)*MAX(0,F${rStemT}-D${rStemT})`, v: w.x_soilBatter, s: S.NUM3 }, { v: 'x (m)', s: S.TEXT_C });
  const rWtot = addStep(L('Total Dead Load W_dead & Moment M_dead', '總恒載 W_dead 與穩定彎矩 M_dead'), 'W_dead', 'ΣW_i ;  M_dead = Σ(W_i · x_i)', { f: `SUM(D${rWbase}:D${rWbat})`, v: w.W_deadTotal, s: S.NUM1_BOLD }, 'kN/m', { f: `D${rWbase}*F${rWbase}+D${rWstemR}*F${rWstemR}+D${rWstemT}*F${rWstemT}+D${rWkey}*F${rWkey}+D${rWsoilH}*F${rWsoilH}+D${rWslope}*F${rWslope}+D${rWbat}*F${rWbat}`, v: w.M_deadTotal, s: S.NUM1_BOLD }, { v: 'M_dead (kNm/m)', s: S.TEXT_C });
  const rUplift = addStep(L('Base Hydrostatic Uplift U & Moment M_uplift (Ch. 5/7)', '基底全靜水揚壓力 U 與傾覆彎矩 (Ch. 5/7)'), 'U_w', 'U = 0.5·(9.81·Hw)·B ; M = U·(2B/3) (set Hw=0 if drained)', { f: `0.5*(9.81*D${rHwEff})*D${rB}`, v: w.U_uplift_kN, s: S.NUM1 }, 'kN/m', { f: `D${sb.nextRowNum()}*(2/3)*D${rB}`, v: w.M_uplift_kNm, s: S.NUM1 }, { v: 'M_up (kNm/m)', s: S.TEXT_C });

  // 2. GEOGUIDE 1 PARTIAL FACTOR ULS CHECKS
  sb.addMergedBanner(`2. ${L('GEOGUIDE 1 ULS PARTIAL FACTOR STABILITY (TABLES 6 & 7)', 'Geoguide 1 ULS 分項係數穩定性驗算 (表 6 與表 7)')}`, S.CHK_HDR, 7, 20);
  const rPhiBF = addStep(L('Factored Backfill φ\'_bf & c\'_bf (γm)', '折減回填土 φ\'_bf 與 c\'_bf'), "φ'_bf", "atan(tan φ'_b / γm) ; c'_bf = c'_b / γm", { f: `DEGREES(ATAN(TAN(RADIANS(D${rPhiBack}))/D${rFactors}))`, v: u.backSoil.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `F${rPhiBack}/D${rFactors}`, v: u.backSoil.cF_kPa, s: S.NUM2 }, { v: "c'_bf (kPa)", s: S.TEXT_C });
  const rPhiFF = addStep(L('Factored Foundation φ\'_ff & c\'_ff (γm)', '折減地基土 φ\'_ff 與 c\'_ff'), "φ'_ff", "atan(tan φ'_f / γm) ; c'_ff = c'_f / γm", { f: `DEGREES(ATAN(TAN(RADIANS(F${rFound}))/D${rFactors}))`, v: u.foundSoil.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `D${rCFound}/D${rFactors}`, v: u.foundSoil.cF_kPa, s: S.NUM2 }, { v: "c'_ff (kPa)", s: S.TEXT_C });
  const rDeltaF = addStep(L('Factored Base tan(δ_bf) & Virtual Back δ_vf', '折減基底摩擦 tan(δ_bf) 與牆背摩擦角'), 'tan δ_bf', "tan δ_bf = r_base·tan(φ'_f)/γm", { f: `(TAN(RADIANS(F${rFound}))*F${rCFound})/D${rFactors}`, v: u.tanDeltaBaseF, s: S.NUM4 }, '—', { f: d.epMethod === 'rankine' ? '0' : `MIN(D${rPhiBF},D${rPhiBF}*D${rDeltaB})`, v: u.epActive.deltaEffDeg, s: S.NUM2 }, { v: 'δ_vf (deg)', s: S.TEXT_C });

  const ulsEP = addActiveEPBlock('ULS', `D${rPhiBF}`, `F${rKeyW}`, '0', `F${rDeltaF}`, d.epMethod, u.epActive);
  const ulsAct = addActiveThrustBlock('ULS', `D${rHeff}`, `D${rHwEff}`, `D${rGBack}`, `F${rGBack}`, `F${rFactors}*D${rQ}`, `D${ulsEP.rKah}`, `F${ulsEP.rKah}`, `F${rPhiBF}`, `F${ulsEP.rKa}`, u.active, { Kah: u.epActive.Kah, q: d.gammaF_q * d.qSurcharge_kPa, gDry: d.gammaBack, cF: u.backSoil.cF_kPa, Kac: u.epActive.Kac });

  // Passive resistance (Geoguide 1 Cl. 9.3.1: ≤ 50% passive mobilization if enabled)
  const rPpUls = addStep(
    L('Mobilized Factored Passive Resistance Pp,mob (Cl. 9.3.1)', '計入被動土壓力抵抗 Pp,mob (Cl. 9.3.1 乘 0.5)'),
    'P_p,d', '0 if Passive Flag = 0; else 0.5·(0.5·Kph·γ\'·Dp² + Kpc·c\'·Dp)',
    {
      f: `IF(F${rDeltaB}=0,0,0.5*(0.5*(${u.epPassive.Kph})*IF(D${rHwEff}>0,MAX(1,D${rFound}-9.81),D${rFound})*(D${rDfKey}+F${rDfKey})^2+(${u.epPassive.Kpc})*F${rPhiFF}*(D${rDfKey}+F${rDfKey})))`,
      v: u.Pp_mob, s: S.NUM1
    }, 'kN/m'
  );
  const rVHUls = addStep(L('ULS Net Vertical V_d & Horizontal Driving H_d', 'ULS 淨豎向力 V_d 與水平推力 H_d'), 'V_d', 'V_d = W_dead + P_av − U_w (q_heel = 0 at ULS!); H_d = P_ah + P_w', { f: `D${rWtot}+F${ulsAct.rPah}-D${rUplift}`, v: u.V_net, s: S.NUM1_BOLD }, 'kN/m', { f: `D${ulsAct.rPah}+D${ulsAct.rPw}`, v: u.H_drive, s: S.NUM1_BOLD }, { v: 'H_d (kN/m)', s: S.TEXT_C });
  const rMUls = addStep(L('ULS Restoring M_res,d & Overturning M_ot,d', 'ULS 抗傾覆彎矩與傾覆彎矩 (對趾部)'), 'M_res,d', 'M_res = M_dead + P_av·B ; M_ot = M_ah + M_w + M_up', { f: `F${rWtot}+F${ulsAct.rPah}*D${rB}`, v: u.M_res, s: S.NUM1_BOLD }, 'kNm/m', { f: `D${ulsAct.rMah}+F${ulsAct.rPw}+F${rUplift}`, v: u.M_ot, s: S.NUM1_BOLD }, { v: 'M_ot,d (kNm/m)', s: S.TEXT_C });
  const rEccUls = addStep(L('ULS Eccentricity e_d & Effective Width B\'', 'ULS 偏心距 e_d 與有效寬度 B\''), "B'", "e_d = B/2 − (M_res−M_ot)/V_d ; B' = B − 2|e_d|", { f: `MAX(0.05,D${rB}-2*ABS(D${rB}/2-(D${rMUls}-F${rMUls})/MAX(0.001,D${rVHUls})))`, v: u.Bprime_m, s: S.NUM3_BOLD }, 'm', { f: `D${rB}/2-(D${rMUls}-F${rMUls})/MAX(0.001,D${rVHUls})`, v: u.ecc_m, s: S.NUM3 }, { v: 'e_d (m)', s: S.TEXT_C });
  const rRslideU = addStep(L('ULS Sliding Resistance R_slide,d & UR_slide (Cl. 9.3.1 c_b=0)', 'ULS 抗滑阻力與應力比 (Cl. 9.3.1 c_b=0)'), 'UR_sl', 'R_slide = V_d·tan δ_bf + Pp (Cl. 9.3.1: c_b = 0); UR = H_d / R_slide', { f: `F${rVHUls}/MAX(0.1,MAX(0,D${rVHUls})*D${rDeltaF}+D${rPpUls})`, v: u.urSlide, s: urStyle(S, u.urSlide) }, 'UR', { f: `MAX(0,D${rVHUls})*D${rDeltaF}+D${rPpUls}`, v: u.R_slide, s: S.NUM1 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urSlide <= 1 ? passWord : failWord, s: u.urSlide <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });
  const rUrOtU = addStep(L('ULS Overturning Utilization Ratio', 'ULS 抗傾覆應力比'), 'UR_ot', 'UR_ot = M_ot,d / M_res,d ≤ 1.0', { f: `F${rMUls}/MAX(0.1,D${rMUls})`, v: u.urOverturn, s: urStyle(S, u.urOverturn) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urOverturn <= 1 ? passWord : failWord, s: u.urOverturn <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  // ULS Vesić Bearing Capacity
  const rHnetBear = addStep(L('Net Shear for Bearing Inclination & Design q_d', '地基傾斜檢核剪力與設計壓應力 q_d'), 'q_d', "q_d = V_d / B' ; H_bear = MAX(0, H_d − Pp)", { f: `IF(D${rVHUls}>0,D${rVHUls}/D${rEccUls},9999)`, v: u.qUniform_kPa, s: S.NUM1_BOLD }, 'kPa', { f: `MAX(0,F${rVHUls}-D${rPpUls})`, v: Math.max(0, u.H_drive - u.Pp_mob), s: S.NUM1 }, { v: 'H_bear (kN/m)', s: S.TEXT_C });
  const gBaseExpr = `IF(D${rHwEff}>0,MAX(1,D${rFound}-9.81),D${rFound})`;
  const vesicU = addVesicBlock('ULS', `D${rPhiFF}`, `F${rPhiFF}`, gBaseExpr, `(${gBaseExpr})*D${rDfKey}`, `D${rEccUls}`, `MAX(1,D${rVHUls})`, `F${rHnetBear}`, `D${rFrontSl}`, '0', u.vesic, true);
  const rUrBearU = addStep(L('ULS Vesić Bearing Capacity Utilization Ratio', 'ULS 地基承載力應力比'), 'UR_br', 'UR_br = q_d / q_ult,f ≤ 1.0', { f: `D${rHnetBear}/MAX(0.1,D${vesicU.rQult})`, v: u.urBearing, s: urStyle(S, u.urBearing) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urBearing <= 1 ? passWord : failWord, s: u.urBearing <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  // 3. SLS MIDDLE-THIRD & LUMPED FOS BENCHMARK (Unfactored γm = 1.0, γf = 1.0)
  sb.addMergedBanner(`3. ${L('SLS MIDDLE-THIRD ECCENTRICITY & LUMPED FOS BENCHMARK', 'SLS 中三分之一核偏心與傳統安全係數參考')}`, S.CHK_HDR, 7, 20);
  const rDeltaS = addStep(L('Unfactored Base tan(δ_b) & Virtual Back δ_v', '未折減基底摩擦與牆背摩擦角'), 'tan δ_b', "tan δ_b = r_base · tan(φ'_f)", { f: `TAN(RADIANS(F${rFound}))*F${rCFound}`, v: sls.tanDeltaBaseF, s: S.NUM4 }, '—', { f: d.epMethod === 'rankine' ? '0' : `MIN(D${rPhiBack},D${rPhiBack}*D${rDeltaB})`, v: sls.epActive.deltaEffDeg, s: S.NUM2 }, { v: 'δ_v (deg)', s: S.TEXT_C });
  const slsEP = addActiveEPBlock('SLS', `D${rPhiBack}`, `F${rKeyW}`, '0', `F${rDeltaS}`, d.epMethod, sls.epActive);
  const slsAct = addActiveThrustBlock('SLS', `D${rHeff}`, `D${rHwEff}`, `D${rGBack}`, `F${rGBack}`, `D${rQ}`, `D${slsEP.rKah}`, `F${slsEP.rKah}`, `F${rPhiBack}`, `F${slsEP.rKa}`, sls.active, { Kah: sls.epActive.Kah, q: d.qSurcharge_kPa, gDry: d.gammaBack, cF: d.cBack_kPa, Kac: sls.epActive.Kac });
  const rVHSls = addStep(L('SLS Net Vertical V_sls & Horizontal H_sls', 'SLS 豎向合力 V_sls 與水平力 H_sls'), 'V_sls', 'Includes stabilizing q·B_heel at SLS', { f: `D${rWtot}+D${rQ}*F${rToeHeel}+F${slsAct.rPah}-D${rUplift}`, v: sls.V_net, s: S.NUM1 }, 'kN/m', { f: `D${slsAct.rPah}+D${slsAct.rPw}`, v: sls.H_drive, s: S.NUM1 }, { v: 'H_sls (kN/m)', s: S.TEXT_C });
  const rMSls = addStep(L('SLS Restoring M_res,sls & Overturning M_ot,sls', 'SLS 穩定彎矩與傾覆彎矩'), 'M_res', 'About toe x = 0', { f: `F${rWtot}+D${rQ}*F${rToeHeel}*F${rWsoilH}+F${slsAct.rPah}*D${rB}`, v: sls.M_res, s: S.NUM1 }, 'kNm/m', { f: `D${slsAct.rMah}+F${slsAct.rPw}+F${rUplift}`, v: sls.M_ot, s: S.NUM1 }, { v: 'M_ot (kNm/m)', s: S.TEXT_C });
  const rEccSls = addStep(L('SLS Eccentricity e_sls vs Middle-Third B/6', 'SLS 偏心距 e_sls 與中三分之一限值 B/6'), 'e_sls', 'e = B/2 − (M_res − M_ot)/V_sls ; |e| ≤ B/6', { f: `D${rB}/2-(D${rMSls}-F${rMSls})/MAX(0.001,D${rVHSls})`, v: sls.ecc_m, s: S.NUM3_BOLD }, 'm', { f: `D${rB}/6`, v: sls.eccLim_m, s: S.NUM3 }, { v: 'B/6 Limit', s: S.TEXT_C });
  const rUrEccS = addStep(L('SLS Middle-Third Utilization Ratio', 'SLS 中三分之一核應力比'), 'UR_ecc', 'UR_ecc = |e_sls| / (B/6) ≤ 1.0', { f: `ABS(D${rEccSls})/MAX(0.01,F${rEccSls})`, v: sls.urEcc, s: urStyle(S, sls.urEcc) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sls.passEcc ? passWord : failWord, s: sls.passEcc ? S.BADGE_PASS : S.BADGE_FAIL });
  const rQTrap = addStep(
    L('SLS Edge Bearing Pressures q_toe (Col D) & q_heel (Col F)', 'SLS 趾邊土壓 q_toe (D欄) 與踵邊土壓 q_heel (F欄)'),
    'q_toe', 'If |e|≤B/6: q_toe=(V/B)(1+6e/B), q_heel=(V/B)(1−6e/B)',
    { f: `IF(ABS(D${rEccSls})<=F${rEccSls},(D${rVHSls}/D${rB})*(1+6*D${rEccSls}/D${rB}),IF(D${rEccSls}>=0,(2*D${rVHSls})/MAX(0.05,3*(D${rB}/2-D${rEccSls})),0))`, v: sls.qToe_kPa, s: S.NUM1_BOLD }, 'kPa',
    { f: `IF(ABS(D${rEccSls})<=F${rEccSls},(D${rVHSls}/D${rB})*(1-6*D${rEccSls}/D${rB}),IF(D${rEccSls}<0,(2*D${rVHSls})/MAX(0.05,3*(D${rB}/2-ABS(D${rEccSls}))),0))`, v: sls.qHeel_kPa, s: S.NUM1_BOLD }, { v: 'q_heel (kPa)', s: S.TEXT_C }
  );

  // Reference-only Lumped FOS row (non-governing; Geoguide 1 Tables 6-7 Partial Factors govern PASS/FAIL)
  const ppSlsExpr = `IF(F${rDeltaB}=0,0,0.5*(0.5*(${sls.epPassive.Kph})*IF(D${rHwEff}>0,MAX(1,D${rFound}-9.81),D${rFound})*(D${rDfKey}+F${rDfKey})^2+(${sls.epPassive.Kpc})*D${rCFound}*(D${rDfKey}+F${rDfKey})))`;
  const rFosRef = addStep(
    L('Reference Lumped FOS (Non-governing — ULS UR governs)', '傳統安全係數參考 (僅供參考，以 ULS UR 為合格準則)'),
    'FOS_ref', 'Unfactored (V·tan δ_b + Pp)/H_sls & M_res/M_ot (c_b = 0)',
    { f: `(MAX(0,D${rVHSls})*D${rDeltaS}+${ppSlsExpr})/MAX(0.1,F${rVHSls})`, v: res.lumped.fosSlide, s: S.NUM2_BOLD }, 'FOS_sl',
    { f: `D${rMSls}/MAX(0.1,F${rMSls})`, v: res.lumped.fosOverturn, s: S.NUM2_BOLD }, { v: 'FOS_ot (Ref)', s: S.TEXT_C }
  );

  // 4. STRUCTURAL RC DESIGN (HKBD CoP CONCRETE 2013 ULS)
  sb.addMergedBanner(`4. ${L('STRUCTURAL RC DESIGN — STEM, TOE & HEEL (HKBD CoP CONCRETE 2013)', '鋼筋混凝土結構配筋驗算 — 牆身、牆趾與牆踵 (CoP 2013)')}`, S.CHK_HDR, 7, 20);
  // Stem Earth-Only Thrust (1.4 earth+water + 1.6 surcharge on H_stem)
  const stemAct = addActiveThrustBlock('Stem', `F${rB}`, `F${rHwEff}`, `D${rGBack}`, `F${rGBack}`, '', `D${slsEP.rKah}`, '0', `F${rPhiBack}`, `F${slsEP.rKa}`, st.stemEarth, { Kah: sls.epActive.Kah, q: 0, gDry: d.gammaBack, cF: d.cBack_kPa, Kac: sls.epActive.Kac });
  const rStemMV = addStep(L('Stem Factored Moment M_stem & Shear V_stem (1.4E+1.6Q)', '牆身根部設計彎矩與剪力 (1.4E+1.6Q)'), 'M_stem', '1.4·(M_ah+M_w) + 1.6·(Kah·q·H_s²/2)', { f: `1.4*(D${stemAct.rMah}+F${stemAct.rPw})+1.6*(D${slsEP.rKah}*D${rQ}*F${rB}^2/2)`, v: st.stem.M_uls, s: S.NUM1_BOLD }, 'kNm/m', { f: `1.4*(D${stemAct.rPah}+D${stemAct.rPw})+1.6*(D${slsEP.rKah}*D${rQ}*F${rB})`, v: st.stem.V_uls, s: S.NUM1_BOLD }, { v: 'V_stem (kN/m)', s: S.TEXT_C });

  // Helper to emit a complete live-formula HKBD CoP 2013 flexure + Table 6.3 shear block
  const addRCBlock = (partLabel, Mref, Vref, hMmExpr, diaRef, spRef, rcObj) => {
    const rD = addStep(L(`${partLabel} Effective Depth d & K vs K'`, `${partLabel} 有效深度 d 與 K`), 'd', "d = h − c − Ø/2 ; K = M·10⁶/(fcu·1000·d²)", { f: `MAX(50,(${hMmExpr})-D${rCov}-${diaRef}/2)`, v: rcObj.d_mm, s: S.NUM1 }, 'mm', { f: `(ABS(${Mref})*1000000)/(D${rRCMat}*1000*D${sb.nextRowNum()}^2)`, v: rcObj.K, s: S.NUM4 }, { v: `K'=${rcObj.kPrime}`, s: S.TEXT_C });
    const rAs = addStep(L(`${partLabel} Steel As,req (min 0.13%bh) vs As,prov`, `${partLabel} 所需鋼筋面積與實配面積`), 'As,req', 'As = MAX(M/(0.87·fy·z), 0.0013·1000·h)', { f: `MAX((ABS(${Mref})*1000000)/(0.87*F${rRCMat}*MIN(0.95*D${rD},D${rD}*(0.5+SQRT(MAX(0.001,0.25-MIN(F${rD},IF(D${rRCMat}<=45,0.156,0.12))/0.9))))),0.0013*1000*(${hMmExpr}))`, v: rcObj.AsDesign, s: S.NUM0_BOLD }, 'mm²/m', { f: `(PI()*${diaRef}^2/4)*(1000/${spRef})`, v: rcObj.AsProv, s: S.NUM0_BOLD }, { v: 'As,prov', s: S.TEXT_C });
    const rSh = addStep(L(`${partLabel} One-Way Shear v vs Table 6.3 vc`, `${partLabel} 單向剪應力 v 與表 6.3 vc`), 'v', 'v = V·1000/(1000·d) ; vc = (0.79/1.25)·ρ^(1/3)·(400/d)^0.25·(fcu/25)^(1/3)', { f: `(ABS(${Vref})*1000)/(1000*D${rD})`, v: rcObj.v_MPa, s: S.NUM3 }, 'MPa', { f: `(0.79/1.25)*(MIN(3,MAX(0.15,100*F${rAs}/(1000*D${rD})))^(1/3))*MAX(0.67,(400/D${rD})^0.25)*(MIN(40,MAX(25,D${rRCMat}))/25)^(1/3)`, v: rcObj.vc_MPa, s: S.NUM3 }, { v: 'v_c (MPa)', s: S.TEXT_C });
    const rUr = addStep(L(`${partLabel} Governing RC Utilization Ratio`, `${partLabel} 結構抗彎／抗剪應力比`), 'UR_RC', 'MAX(UR_flex, UR_shear) ≤ 1.0', { f: `MAX(IF(F${rD}>IF(D${rRCMat}<=45,0.156,0.12),MAX(1.05,F${rD}/IF(D${rRCMat}<=45,0.156,0.12)),D${rAs}/MAX(1,F${rAs})),D${rSh}/F${rSh})`, v: Math.max(rcObj.urFlex, rcObj.urShear), s: urStyle(S, Math.max(rcObj.urFlex, rcObj.urShear)) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: rcObj.pass ? passWord : failWord, s: rcObj.pass ? S.BADGE_PASS : S.BADGE_FAIL });
    return { rD, rAs, rSh, rUr };
  };

  const rcStemX = addRCBlock('Stem', `D${rStemMV}`, `F${rStemMV}`, `F${rStemT}*1000`, `F${rCov}`, `D${rStemSp}`, st.stem);

  // Toe & Heel ULS moments/shears (using exact q_toe = D{rQTrap} and q_heel = F{rQTrap})
  const rToeQ = addStep(L('Toe Net Factored Upward Pressure (Edge / Stem)', '牆趾淨設計向上反力 (邊緣 / 牆面)'), 'q_toe', '1.4·q_sls(x) − 1.0·(24.5·t_base)', { f: `MAX(0,1.4*D${rQTrap}-24.5*F${rH})`, v: st.toePressures.qNetEdge, s: S.NUM1 }, 'kPa', { f: `MAX(0,1.4*(D${rQTrap}+(F${rQTrap}-D${rQTrap})*D${rToeHeel}/D${rB})-24.5*F${rH})`, v: st.toePressures.qNetStem, s: S.NUM1 }, { v: 'q_stem (kPa)', s: S.TEXT_C });
  const rToeMV = addStep(L('Toe Factored Moment M_toe & Shear V_toe', '牆趾設計彎矩與剪力'), 'M_toe', 'Cantilever B_toe trapezoidal pressure', { f: `F${rToeQ}*D${rToeHeel}^2/2+0.5*(D${rToeQ}-F${rToeQ})*D${rToeHeel}*(2*D${rToeHeel}/3)`, v: st.toe.M_uls, s: S.NUM1_BOLD }, 'kNm/m', { f: `0.5*(D${rToeQ}+F${rToeQ})*D${rToeHeel}`, v: st.toe.V_uls, s: S.NUM1_BOLD }, { v: 'V_toe (kN/m)', s: S.TEXT_C });
  const rcToeX = addRCBlock('Toe Slab', `D${rToeMV}`, `F${rToeMV}`, `F${rH}*1000`, `F${rStemSp}`, `D${rToeHeelBar}`, st.toe);

  const rHeelQ = addStep(L('Heel Net Factored Downward Pressure (Edge / Stem)', '牆踵淨設計向下荷載 (邊緣 / 牆面)'), 'q_heel', '1.4·(soil+base) + 1.6·q − 1.0·q_sls(x)', { f: `MAX(0,1.4*(24.5*F${rH}+D${rGBack}*MAX(0,F${rB}-F${rHwEff})+F${rGBack}*F${rHwEff}+0.5*D${rGBack}*F${rHeff})+1.6*D${rQ}-F${rQTrap})`, v: st.heelPressures.qHeelNetEdge, s: S.NUM1 }, 'kPa', { f: `MAX(0,1.4*(24.5*F${rH}+D${rGBack}*MAX(0,F${rB}-F${rHwEff})+F${rGBack}*F${rHwEff}+0.5*D${rGBack}*F${rHeff})+1.6*D${rQ}-(F${rQTrap}+(D${rQTrap}-F${rQTrap})*F${rToeHeel}/D${rB}))`, v: st.heelPressures.qHeelNetStem, s: S.NUM1 }, { v: 'q_stem (kPa)', s: S.TEXT_C });
  const rHeelMV = addStep(L('Heel Factored Moment M_heel & Shear V_heel', '牆踵設計彎矩與剪力'), 'M_heel', 'Cantilever B_heel downward net pressure', { f: `F${rHeelQ}*F${rToeHeel}^2/2+0.5*(D${rHeelQ}-F${rHeelQ})*F${rToeHeel}*(2*F${rToeHeel}/3)`, v: st.heel.M_uls, s: S.NUM1_BOLD }, 'kNm/m', { f: `0.5*(D${rHeelQ}+F${rHeelQ})*F${rToeHeel}`, v: st.heel.V_uls, s: S.NUM1_BOLD }, { v: 'V_heel (kN/m)', s: S.TEXT_C });
  const rcHeelX = addRCBlock('Heel Slab', `D${rHeelMV}`, `F${rHeelMV}`, `F${rH}*1000`, `F${rToeHeelBar}`, `D${rHeelSp}`, st.heel);

  const rUrRcAll = addStep(L('Overall Structural RC Governing UR', '結構鋼筋混凝土總控應力比'), 'UR_RC', 'MAX(Stem, Toe, Heel)', { f: `MAX(D${rcStemX.rUr},D${rcToeX.rUr},D${rcHeelX.rUr})`, v: st.ur, s: urStyle(S, st.ur) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: st.pass ? passWord : failWord, s: st.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('ULS Sliding (Geoguide 1 Tbl 6–7)', 'ULS 抗滑穩定'), sym: 'UR_sl', clause: 'Geoguide 1 Tbl 6–7', ref: `D${rRslideU}`, val: u.urSlide, pass: u.urSlide <= 1 },
    { name: L('ULS Overturning (Geoguide 1 Tbl 6–7)', 'ULS 抗傾覆穩定'), sym: 'UR_ot', clause: 'Geoguide 1 Tbl 6–7', ref: `D${rUrOtU}`, val: u.urOverturn, pass: u.urOverturn <= 1 },
    { name: L('ULS Vesić Bearing Capacity (Ch. 9)', 'ULS 地基承載力'), sym: 'UR_br', clause: 'Geoguide 1 Ch. 9', ref: `D${rUrBearU}`, val: u.urBearing, pass: u.urBearing <= 1 },
    { name: L('SLS Middle-Third Eccentricity', 'SLS 中三分之一核'), sym: 'UR_ecc', clause: 'Geoguide 1 SLS', ref: `D${rUrEccS}`, val: sls.urEcc, pass: sls.passEcc },
    { name: L('Structural RC Stem / Toe / Heel', '鋼筋混凝土配筋'), sym: 'UR_RC', clause: 'HK CoP 2013', ref: `D${rUrRcAll}`, val: st.ur, pass: st.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'H (m)', 'B (m)', 'UR Slide', 'UR OT', 'UR Bear', 'UR Ecc', 'UR RC', 'FOS Slide', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rH}`, v: d.H_m, s: S.NUM2 },
      { f: `${sh1}!D${rB}`, v: g.B_m, s: S.NUM2 },
      { f: `${sh1}!D${rRslideU}`, v: u.urSlide, s: urStyle(S, u.urSlide) },
      { f: `${sh1}!D${rUrOtU}`, v: u.urOverturn, s: urStyle(S, u.urOverturn) },
      { f: `${sh1}!D${rUrBearU}`, v: u.urBearing, s: urStyle(S, u.urBearing) },
      { f: `${sh1}!D${rUrEccS}`, v: sls.urEcc, s: urStyle(S, sls.urEcc) },
      { f: `${sh1}!D${rUrRcAll}`, v: st.ur, s: urStyle(S, st.ur) },
      { f: `${sh1}!D${rFosRef}`, v: res.lumped.fosSlide, s: S.NUM2 },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(J3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== MODULE 2: MASS CONCRETE GRAVITY WALL ====================
function buildGravityWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['重力式擋土牆計算書', '設計總表'] : ['Gravity Wall Calc', 'Wall Schedule'];
  const ctx = createSheetContext(lang, S, 'MASS CONCRETE GRAVITY RETAINING WALL', '重力式混凝土擋土牆', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addActiveEPBlock, addActiveThrustBlock, addVesicBlock, finalizeSummary } = ctx;
  const g = res.geometry, w = res.weights, u = res.uls, sls = res.sls;

  addSectionHeader('SECTION A. DESIGN INPUT PARAMETERS (BLUE CELLS = USER INPUTS)', 'A. 設計輸入參數 (藍底格為使用者輸入)');
  const rHB = addStep(L('Wall Height H & Base Width B', '牆高 H 與底寬 B'), 'H', 'Base width B in Col F', { v: d.H_m, s: S.INP_2 }, 'm', { v: d.B_m, s: S.INP_2 }, { v: 'B (m Input)', s: S.TEXT_C });
  const rTopBat = addStep(L('Crest Width b_top & Front Batter Offset', '頂寬 b_top 與前坡收分'), 'b_top', 'Rear batter = B − b_top − front', { v: d.bTop_m, s: S.INP_2 }, 'm', { v: d.frontBatter_m, s: S.INP_2 }, { v: 'Front (m)', s: S.TEXT_C });
  const rDfTilt = addStep(L('Embedment Df & Base Tilt ω', '前趾埋深 Df 與基底傾角 ω'), 'D_f', 'Upward base tilt helps sliding', { v: d.Df_m, s: S.INP_2 }, 'm', { v: d.baseTilt_deg, s: S.INP_1 }, { v: 'Tilt (deg)', s: S.TEXT_C });
  const rSlopes = addStep(L('Backfill Slope β & Front Slope ω_g', '回填坡角 β 與前坡角 ω_g'), 'β', 'Slopes in degrees', { v: d.beta_deg, s: S.INP_1 }, 'deg', { v: d.frontSlope_deg, s: S.INP_1 }, { v: 'ω_g (deg)', s: S.TEXT_C });
  const rWallMat = addStep(L('Wall Unit Weight γ_wall & Concrete fcu', '牆體重度 γ_wall 與強度 fcu'), 'γ_w', 'Mass concrete / masonry', { v: d.gammaWall, s: S.INP_1 }, 'kN/m³', { v: d.fcu, s: S.INP_0 }, { v: 'fcu (MPa)', s: S.TEXT_C });
  const rGBack = addStep(L('Backfill γ_bulk & γ_sat', '回填土重度與飽和重度'), 'γ_b', 'Backfill soil', { v: d.gammaBack, s: S.INP_1 }, 'kN/m³', { v: d.gammaSatBack, s: S.INP_1 }, { v: 'γ_sat', s: S.TEXT_C });
  const rPhiBack = addStep(L('Backfill φ\' & c\'', '回填土 φ\' 與 c\''), "φ'_b", 'Effective shear strength', { v: d.phiBack_deg, s: S.INP_1 }, 'deg', { v: d.cBack_kPa, s: S.INP_1 }, { v: "c'_b (kPa)", s: S.TEXT_C });
  const rFound = addStep(L('Foundation γ_f & φ\'_f', '地基土 γ_f 與 φ\'_f'), 'γ_f', 'Subsoil', { v: d.gammaFound, s: S.INP_1 }, 'kN/m³', { v: d.phiFound_deg, s: S.INP_1 }, { v: "φ'_f (deg)", s: S.TEXT_C });
  const rCF = addStep(L('Foundation c\'_f & Wall Friction Ratio δ/φ\'', '地基 c\'_f 與牆背摩擦比'), "c'_f", 'δ_wall = ratio · φ\'_f', { v: d.cFound_kPa, s: S.INP_1 }, 'kPa', { v: d.deltaWallRatio, s: S.INP_2 }, { v: 'r_δ,wall', s: S.TEXT_C });
  const rDB = addStep(L('Base Friction Ratio & Water Height Hw', '基底摩擦比與地下水位 Hw'), 'r_δ,b', 'Hw above base', { v: d.deltaBaseRatio, s: S.INP_2 }, '—', { v: d.Hw_m, s: S.INP_2 }, { v: 'Hw (m)', s: S.TEXT_C });
  const rQU = addStep(L('Uniform Surcharge q (Geoguide 1 Cl. 5.5 ≥ 10 kPa)', '地表超載 q (Geoguide 1 Cl. 5.5 ≥ 10 kPa)'), 'q', 'Full hydrostatic uplift u=9.81·Hw when Hw>0 (Ch. 7)', { v: d.qSurcharge_kPa, s: S.INP_1 }, 'kPa');
  const rFac = addStep(L('Geoguide 1 Factors γm & γf,q', 'Geoguide 1 分項係數 γm 與 γf,q'), 'γ_m', `EP Method: ${d.epMethod.toUpperCase()}`, { v: d.gammaM, s: S.INP_2 }, '—', { v: d.gammaF_q, s: S.INP_2 }, { v: 'γf,q', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. STEP-BY-STEP GEOGUIDE 1 CALCULATIONS (100% LIVE FORMULAS)', 'B. 逐條詳細規範計算步驟 (100% 實時公式)');

  const rRear = addStep(L('Rear Batter Width & Back Face Angle α', '牆背收分寬與傾角 α'), 'b_rear', 'α = atan(b_rear / H)', { f: `MAX(0,F${rHB}-D${rTopBat}-F${rTopBat})`, v: g.rearBatter_m, s: S.NUM3 }, 'm', { f: `DEGREES(ATAN(D${sb.nextRowNum()}/D${rHB}))`, v: g.alphaBack_deg, s: S.NUM2 }, { v: 'α (deg)', s: S.TEXT_C });
  const rWallW = addStep(L('Mass Concrete Weight W_wall & Moment M_wall', '牆體總自重與抗傾覆彎矩 (對趾部)'), 'W_wall', 'Front tri + Core rect + Rear tri', { f: `D${rWallMat}*D${rHB}*(0.5*F${rTopBat}+D${rTopBat}+0.5*D${rRear})`, v: w.W_wall, s: S.NUM1_BOLD }, 'kN/m', { f: `D${rWallMat}*D${rHB}*(0.5*F${rTopBat}*(2/3)*F${rTopBat}+D${rTopBat}*(F${rTopBat}+D${rTopBat}/2)+0.5*D${rRear}*(F${rTopBat}+D${rTopBat}+D${rRear}/3))`, v: w.M_wall, s: S.NUM1_BOLD }, { v: 'M_wall (kNm/m)', s: S.TEXT_C });
  const rHwEff = addStep(L('Effective Water Depth Hw & Base Uplift U (Ch. 5/7)', '有效水位 Hw 與基底全靜水揚壓力 U (Ch. 5/7)'), 'Hw', 'U = 0.5·(9.81·Hw)·B', { f: `MAX(0,MIN(D${rHB},F${rDB}))`, v: g.HwEff, s: S.NUM3 }, 'm', { f: `0.5*(9.81*D${sb.nextRowNum()})*F${rHB}`, v: w.U_uplift_kN, s: S.NUM1 }, { v: 'U_w (kN/m)', s: S.TEXT_C });

  // ULS Partial Factor State
  const rPhiBF = addStep(L('Factored Backfill φ\'_bf & c\'_bf (γm)', '折減回填土 φ\'_bf 與 c\'_bf'), "φ'_bf", "atan(tan φ'_b / γm)", { f: `DEGREES(ATAN(TAN(RADIANS(D${rPhiBack}))/D${rFac}))`, v: u.backSoil.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `F${rPhiBack}/D${rFac}`, v: u.backSoil.cF_kPa, s: S.NUM2 }, { v: "c'_bf", s: S.TEXT_C });
  const rPhiFF = addStep(L('Factored Foundation φ\'_ff & c\'_ff (γm)', '折減地基土 φ\'_ff 與 c\'_ff'), "φ'_ff", "atan(tan φ'_f / γm)", { f: `DEGREES(ATAN(TAN(RADIANS(F${rFound}))/D${rFac}))`, v: u.foundSoil.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `D${rCF}/D${rFac}`, v: u.foundSoil.cF_kPa, s: S.NUM2 }, { v: "c'_ff", s: S.TEXT_C });
  const rDeltaF = addStep(L('Factored Base tan(δ_bf) & Wall Friction δ_wf', '折減基底與牆背摩擦'), 'tan δ_bf', 'δ_wf = r_δ,wall · φ\'_bf', { f: `(TAN(RADIANS(F${rFound}))*D${rDB})/D${rFac}`, v: u.tanDeltaBaseF, s: S.NUM4 }, '—', { f: d.epMethod === 'rankine' ? '0' : `MIN(D${rPhiBF},D${rPhiBF}*F${rCF})`, v: u.deltaWallF, s: S.NUM2 }, { v: 'δ_wf (deg)', s: S.TEXT_C });

  const ulsEP = addActiveEPBlock('ULS', `D${rPhiBF}`, `D${rSlopes}`, `F${rRear}`, `F${rDeltaF}`, d.epMethod, u.epActive);
  const ulsAct = addActiveThrustBlock('ULS', `D${rHB}`, `D${rHwEff}`, `D${rGBack}`, `F${rGBack}`, `F${rFac}*D${rQU}`, `D${ulsEP.rKah}`, `F${ulsEP.rKah}`, `F${rPhiBF}`, `F${ulsEP.rKa}`, u.active, { Kah: u.epActive.Kah, q: d.gammaF_q * d.qSurcharge_kPa, gDry: d.gammaBack, cF: u.backSoil.cF_kPa, Kac: u.epActive.Kac });

  const rVHUls = addStep(L('ULS Net Vertical V_d & Horizontal H_d', 'ULS 淨豎向力與水平力'), 'V_d', 'V_d = W_wall + P_av − U_w ; H_d = P_ah + P_w', { f: `D${rWallW}+F${ulsAct.rPah}-F${rHwEff}`, v: u.V_net, s: S.NUM1_BOLD }, 'kN/m', { f: `D${ulsAct.rPah}+D${ulsAct.rPw}`, v: u.H_drive, s: S.NUM1_BOLD }, { v: 'H_d (kN/m)', s: S.TEXT_C });
  const rNTUls = addStep(L('Tilted Base Normal N_base & Tangential T_base', '傾斜基底法向力 N 與切向力 T'), 'N_base', 'N = V·cosω + H·sinω ; T = MAX(0, H·cosω − V·sinω)', { f: `D${rVHUls}*COS(RADIANS(F${rDfTilt}))+F${rVHUls}*SIN(RADIANS(F${rDfTilt}))`, v: u.N_base, s: S.NUM1_BOLD }, 'kN/m', { f: `MAX(0,F${rVHUls}*COS(RADIANS(F${rDfTilt}))-D${rVHUls}*SIN(RADIANS(F${rDfTilt})))`, v: u.T_base, s: S.NUM1_BOLD }, { v: 'T_base (kN/m)', s: S.TEXT_C });
  const rMUls = addStep(L('ULS Restoring M_res & Overturning M_ot', 'ULS 抗傾覆與傾覆彎矩'), 'M_res', 'x_pa = front + b_top + b_rear·(1 − y_Pa/H)', { f: `F${rWallW}+F${ulsAct.rPah}*(F${rTopBat}+D${rTopBat}+D${rRear}*(1-F${ulsAct.rMah}/D${rHB}))`, v: u.M_res, s: S.NUM1_BOLD }, 'kNm/m', { f: `D${ulsAct.rMah}+F${ulsAct.rPw}+F${rHwEff}*(2/3)*F${rHB}`, v: u.M_ot, s: S.NUM1_BOLD }, { v: 'M_ot (kNm/m)', s: S.TEXT_C });
  const rEccU = addStep(L('ULS Effective Base Width B\' & Eccentricity e_d', 'ULS 有效底寬 B\' 與偏心距'), "B'", "B' = B − 2·|e_d|", { f: `MAX(0.05,F${rHB}-2*ABS(F${rHB}/2-(D${rMUls}-F${rMUls})/MAX(0.001,D${rVHUls})))`, v: u.Bprime_m, s: S.NUM3_BOLD }, 'm', { f: `F${rHB}/2-(D${rMUls}-F${rMUls})/MAX(0.001,D${rVHUls})`, v: u.ecc_m, s: S.NUM3 }, { v: 'e_d (m)', s: S.TEXT_C });

  const rUrSl = addStep(L('ULS Sliding Utilization Ratio (Cl. 9.3.1 c_b=0)', 'ULS 抗滑應力比 (Cl. 9.3.1 c_b=0)'), 'UR_sl', 'T_base / (N_base·tan δ_bf)  (Geoguide 1 Cl. 9.3.1: c_b = 0)', { f: `F${rNTUls}/MAX(0.1,MAX(0,D${rNTUls})*D${rDeltaF})`, v: u.urSlide, s: urStyle(S, u.urSlide) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urSlide <= 1 ? passWord : failWord, s: u.urSlide <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });
  const rUrOt = addStep(L('ULS Overturning Utilization Ratio', 'ULS 抗傾覆應力比'), 'UR_ot', 'M_ot / M_res ≤ 1.0', { f: `F${rMUls}/MAX(0.1,D${rMUls})`, v: u.urOverturn, s: urStyle(S, u.urOverturn) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urOverturn <= 1 ? passWord : failWord, s: u.urOverturn <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  const gBaseExpr = `IF(D${rHwEff}>0,MAX(1,D${rFound}-9.81),D${rFound})`;
  const vesicU = addVesicBlock('ULS', `D${rPhiFF}`, `F${rPhiFF}`, gBaseExpr, `(${gBaseExpr})*D${rDfTilt}`, `D${rEccU}`, `MAX(1,D${rNTUls})`, `F${rNTUls}`, `F${rSlopes}`, `F${rDfTilt}`, u.vesic, true);
  const rUrBr = addStep(L('ULS Vesić Bearing Capacity UR (q_d / q_ult,f)', 'ULS 地基承載力應力比'), 'UR_br', "q_d = N_base / B' ≤ q_ult,f", { f: `(D${rNTUls}/D${rEccU})/MAX(0.1,D${vesicU.rQult})`, v: u.urBearing, s: urStyle(S, u.urBearing) }, 'UR', { f: `D${rNTUls}/D${rEccU}`, v: u.qUniform_kPa, s: S.NUM1 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urBearing <= 1 ? passWord : failWord, s: u.urBearing <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  // SLS Middle-Third & No-Tension
  const rDeltaS = addStep(L('SLS Unfactored Wall Friction δ_w', 'SLS 未折減牆背摩擦角'), 'δ_w', 'γm = 1.0, γf = 1.0', { f: d.epMethod === 'rankine' ? '0' : `MIN(D${rPhiBack},D${rPhiBack}*F${rCF})`, v: sls.deltaWallF, s: S.NUM2 }, 'deg');
  const slsEP = addActiveEPBlock('SLS', `D${rPhiBack}`, `D${rSlopes}`, `F${rRear}`, `D${rDeltaS}`, d.epMethod, sls.epActive);
  const slsAct = addActiveThrustBlock('SLS', `D${rHB}`, `D${rHwEff}`, `D${rGBack}`, `F${rGBack}`, `D${rQU}`, `D${slsEP.rKah}`, `F${slsEP.rKah}`, `F${rPhiBack}`, `F${slsEP.rKa}`, sls.active, { Kah: sls.epActive.Kah, q: d.qSurcharge_kPa, gDry: d.gammaBack, cF: d.cBack_kPa, Kac: sls.epActive.Kac });
  const rEccS = addStep(L('SLS Eccentricity e_sls vs Middle-Third B/6', 'SLS 偏心距 vs B/6 (無拉力)'), 'e_sls', 'Mass concrete requires |e_sls| ≤ B/6', { f: `F${rHB}/2-((F${rWallW}+F${slsAct.rPah}*(F${rTopBat}+D${rTopBat}+D${rRear}*(1-F${slsAct.rMah}/D${rHB})))-(D${slsAct.rMah}+F${slsAct.rPw}+F${rHwEff}*(2/3)*F${rHB}))/MAX(0.001,D${rWallW}+F${slsAct.rPah}-F${rHwEff})`, v: sls.ecc_m, s: S.NUM3_BOLD }, 'm', { f: `F${rHB}/6`, v: sls.eccLim_m, s: S.NUM3 }, { v: 'B/6 Limit', s: S.TEXT_C });
  const rUrEcc = addStep(L('SLS Middle-Third No-Tension UR', 'SLS 中三分之一核應力比'), 'UR_ecc', '|e_sls| / (B/6) ≤ 1.0', { f: `ABS(D${rEccS})/MAX(0.01,F${rEccS})`, v: sls.urEcc, s: urStyle(S, sls.urEcc) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sls.passEcc ? passWord : failWord, s: sls.passEcc ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('ULS Sliding (Geoguide 1 Tbl 6–7)', 'ULS 抗滑穩定'), sym: 'UR_sl', clause: 'Geoguide 1 Tbl 6–7', ref: `D${rUrSl}`, val: u.urSlide, pass: u.urSlide <= 1 },
    { name: L('ULS Overturning (Geoguide 1 Tbl 6–7)', 'ULS 抗傾覆'), sym: 'UR_ot', clause: 'Geoguide 1 Tbl 6–7', ref: `D${rUrOt}`, val: u.urOverturn, pass: u.urOverturn <= 1 },
    { name: L('ULS Vesić Bearing Capacity (Ch. 9)', 'ULS 地基承載力'), sym: 'UR_br', clause: 'Geoguide 1 Ch. 9', ref: `D${rUrBr}`, val: u.urBearing, pass: u.urBearing <= 1 },
    { name: L('SLS Middle-Third No-Tension', 'SLS 中三分之一核'), sym: 'UR_ecc', clause: 'Geoguide 1 Ch. 9', ref: `D${rUrEcc}`, val: sls.urEcc, pass: sls.passEcc }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'H (m)', 'B (m)', 'α (°)', 'Tilt (°)', 'UR Slide', 'UR OT', 'UR Bear', 'UR Ecc', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rHB}`, v: d.H_m, s: S.NUM2 },
      { f: `${sh1}!F${rHB}`, v: d.B_m, s: S.NUM2 },
      { f: `${sh1}!F${rRear}`, v: g.alphaBack_deg, s: S.NUM1 },
      { f: `${sh1}!F${rDfTilt}`, v: d.baseTilt_deg, s: S.NUM1 },
      { f: `${sh1}!D${rUrSl}`, v: u.urSlide, s: urStyle(S, u.urSlide) },
      { f: `${sh1}!D${rUrOt}`, v: u.urOverturn, s: urStyle(S, u.urOverturn) },
      { f: `${sh1}!D${rUrBr}`, v: u.urBearing, s: urStyle(S, u.urBearing) },
      { f: `${sh1}!D${rUrEcc}`, v: sls.urEcc, s: urStyle(S, sls.urEcc) },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(J3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== MODULE 3: STEPPED GABION WALL ====================
function buildGabionWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['石籠擋土牆計算書', '分層內穩定總表'] : ['Gabion Wall Calc', 'Inter-Tier Schedule'];
  const ctx = createSheetContext(lang, S, 'STEPPED GABION RETAINING WALL', '石籠擋土牆 (Geoguide 1 Cl. 9.5)', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addActiveEPBlock, addActiveThrustBlock, addVesicBlock, finalizeSummary } = ctx;
  const g = res.geometry, w = res.weights, u = res.uls, sls = res.sls, intR = res.internal;

  addSectionHeader('SECTION A. DESIGN INPUT PARAMETERS (BLUE CELLS = USER INPUTS)', 'A. 設計輸入參數 (藍底格為使用者輸入)');
  const rNT = addStep(L('Number of Tiers & Tier Height', '石籠層數與單層高度'), 'N_t', `Step Face: ${g.stepFace}`, { v: g.nTiers, s: S.INP_0 }, 'tiers', { v: d.tierH_m, s: S.INP_2 }, { v: 'h_tier (m)', s: S.TEXT_C });
  const rBT = addStep(L('Bottom Width B & Top Tier Width', '底層寬度 B 與頂層寬度'), 'B', 'Linear tier taper', { v: d.baseWidth_m, s: S.INP_2 }, 'm', { v: d.topWidth_m, s: S.INP_2 }, { v: 'w_top (m)', s: S.TEXT_C });
  const rDfTilt = addStep(L('Embedment Df & Base Back-Tilt ω', '埋深 Df 與基底後傾角 ω'), 'D_f', 'Typical 6° back-tilt in HK', { v: d.Df_m, s: S.INP_2 }, 'm', { v: d.baseTilt_deg, s: S.INP_1 }, { v: 'Tilt (deg)', s: S.TEXT_C });
  const rSlopes = addStep(L('Backfill Slope β & Front Slope ω_g', '回填坡角 β 與前坡角 ω_g'), 'β', 'Slopes', { v: d.beta_deg, s: S.INP_1 }, 'deg', { v: d.frontSlope_deg, s: S.INP_1 }, { v: 'ω_g (deg)', s: S.TEXT_C });
  const rGabMat = addStep(L('Gabion Unit Weight γ_g & Interface φ_g', '石籠重度 γ_g 與層間摩擦角 φ_g'), 'γ_g', 'Cl. 9.5 rock-filled basket', { v: d.gammaGabion, s: S.INP_1 }, 'kN/m³', { v: d.phiGabion_deg, s: S.INP_1 }, { v: 'φ_g (deg)', s: S.TEXT_C });
  const rCg = addStep(L('Wire-Mesh Cohesion c_g & Surcharge q', '鐵絲網黏聚力 c_g 與地表超載 q'), 'c_g', 'Min surcharge 10 kPa', { v: d.cGabion_kPa, s: S.INP_1 }, 'kPa', { v: d.qSurcharge_kPa, s: S.INP_1 }, { v: 'q (kPa)', s: S.TEXT_C });
  const rGBack = addStep(L('Backfill γ_bulk & γ_sat', '回填土重度與飽和重度'), 'γ_b', 'Backfill soil', { v: d.gammaBack, s: S.INP_1 }, 'kN/m³', { v: d.gammaSatBack, s: S.INP_1 }, { v: 'γ_sat', s: S.TEXT_C });
  const rPhiBack = addStep(L('Backfill φ\' & c\'', '回填土 φ\' 與 c\''), "φ'_b", 'Effective shear strength', { v: d.phiBack_deg, s: S.INP_1 }, 'deg', { v: d.cBack_kPa, s: S.INP_1 }, { v: "c'_b (kPa)", s: S.TEXT_C });
  const rFound = addStep(L('Foundation γ_f & φ\'_f', '地基土 γ_f 與 φ\'_f'), 'γ_f', 'Subsoil', { v: d.gammaFound, s: S.INP_1 }, 'kN/m³', { v: d.phiFound_deg, s: S.INP_1 }, { v: "φ'_f (deg)", s: S.TEXT_C });
  const rCF = addStep(L('Foundation c\'_f & Wall Friction Ratio', '地基 c\'_f 與牆背摩擦比'), "c'_f", 'Rough gabion back', { v: d.cFound_kPa, s: S.INP_1 }, 'kPa', { v: d.deltaWallRatio, s: S.INP_2 }, { v: 'r_δ,w', s: S.TEXT_C });
  const rDB = addStep(L('Base Friction Ratio & Water Height Hw', '基底摩擦比與水位 Hw'), 'r_δ,b', 'Free-draining body → Hw ≈ 0', { v: d.deltaBaseRatio, s: S.INP_2 }, '—', { v: d.Hw_m, s: S.INP_2 }, { v: 'Hw (m)', s: S.TEXT_C });
  const rFac = addStep(L('Geoguide 1 Factors γm & γf,q', 'Geoguide 1 分項係數 γm 與 γf,q'), 'γ_m', 'Tables 6 & 7', { v: d.gammaM, s: S.INP_2 }, '—', { v: d.gammaF_q, s: S.INP_2 }, { v: 'γf,q', s: S.TEXT_C });

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. EXTERNAL & INTERNAL INTER-TIER STABILITY (100% LIVE FORMULAS)', 'B. 外部穩定與石籠層間內穩定驗算 (100% 實時公式)');

  const rHtot = addStep(L('Total Wall Height H & Back Angle α', '石籠總高 H 與牆背傾角 α'), 'H', 'H = N_t · h_tier', { f: `D${rNT}*F${rNT}`, v: g.H_m, s: S.NUM2_BOLD }, 'm', { f: g.stepFace === 'front' ? '0' : `DEGREES(ATAN((D${rBT}-F${rBT})/D${sb.nextRowNum()}))`, v: g.alphaBack_deg, s: S.NUM2 }, { v: 'α (deg)', s: S.TEXT_C });
  // Compute each tier's weight & moment about toe dynamically!
  const tierRows = [];
  for (let i = 0; i < g.nTiers; i++) {
    const t = g.tiers[i];
    const frac = g.nTiers > 1 ? i / (g.nTiers - 1) : 0;
    const wExpr = `(D${rBT}-${frac.toFixed(6)}*(D${rBT}-F${rBT}))`;
    const xCgExpr = g.stepFace === 'front' ? `(D${rBT}-0.5*${wExpr})` : `(0.5*${wExpr})`;
    const rTi = addStep(L(`Tier ${i + 1} Weight W_${i + 1} & Arm x_${i + 1}`, `第 ${i + 1} 層石籠自重與力臂`), `W_${i + 1}`, `w_${i + 1} = ${t.width} m × h_tier × γ_g`, { f: `${wExpr}*F${rNT}*D${rGabMat}`, v: t.W, s: S.NUM1 }, 'kN/m', { f: xCgExpr, v: t.xCg, s: S.NUM3 }, { v: 'x_cg (m)', s: S.TEXT_C });
    tierRows.push({ rTi, wExpr, xCgExpr });
  }
  const rWtot = addStep(L('Total Gabion Weight W_tot & Moment M_wall', '石籠總重與抗傾覆彎矩'), 'W_tot', 'ΣW_i ; M_wall = Σ(W_i·x_i)', { f: `SUM(D${tierRows[0].rTi}:D${tierRows[tierRows.length - 1].rTi})`, v: w.W_total, s: S.NUM1_BOLD }, 'kN/m', { f: tierRows.map(tr => `D${tr.rTi}*F${tr.rTi}`).join('+'), v: w.M_wall, s: S.NUM1_BOLD }, { v: 'M_wall (kNm/m)', s: S.TEXT_C });
  const rHwEff = addStep(L('Effective Water Depth Hw & Base Uplift U (Ch. 5/7)', '有效水位 Hw 與基底全靜水揚壓力 U (Ch. 5/7)'), 'Hw', 'U = 0.5·(9.81·Hw)·B (free-draining gabions use Hw=0)', { f: `MAX(0,MIN(D${rHtot},F${rDB}))`, v: g.HwEff, s: S.NUM3 }, 'm', { f: `0.5*(9.81*D${sb.nextRowNum()})*D${rBT}`, v: w.U_uplift_kN, s: S.NUM1 }, { v: 'U_w (kN/m)', s: S.TEXT_C });

  const rPhiBF = addStep(L('Factored Backfill φ\'_bf & c\'_bf', '折減回填土 φ\'_bf 與 c\'_bf'), "φ'_bf", 'Table 7 γm', { f: `DEGREES(ATAN(TAN(RADIANS(D${rPhiBack}))/D${rFac}))`, v: u.backSoil.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `F${rPhiBack}/D${rFac}`, v: u.backSoil.cF_kPa, s: S.NUM2 }, { v: "c'_bf", s: S.TEXT_C });
  const rPhiFF = addStep(L('Factored Foundation φ\'_ff & c\'_ff', '折減地基土 φ\'_ff 與 c\'_ff'), "φ'_ff", 'Table 7 γm', { f: `DEGREES(ATAN(TAN(RADIANS(F${rFound}))/D${rFac}))`, v: u.foundSoil.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `D${rCF}/D${rFac}`, v: u.foundSoil.cF_kPa, s: S.NUM2 }, { v: "c'_ff", s: S.TEXT_C });
  const rDeltaF = addStep(L('Factored Base tan(δ_bf) & Wall δ_wf', '折減基底與牆背摩擦'), 'tan δ_bf', 'δ_wf = r_δ,w · φ\'_bf', { f: `(TAN(RADIANS(F${rFound}))*D${rDB})/D${rFac}`, v: u.tanDeltaBaseF, s: S.NUM4 }, '—', { f: `MIN(D${rPhiBF},D${rPhiBF}*F${rCF})`, v: u.deltaWallF, s: S.NUM2 }, { v: 'δ_wf (deg)', s: S.TEXT_C });

  const ulsEP = addActiveEPBlock('ULS', `D${rPhiBF}`, `D${rSlopes}`, `F${rHtot}`, `F${rDeltaF}`, 'coulomb', u.epActive);
  const ulsAct = addActiveThrustBlock('ULS', `D${rHtot}`, `D${rHwEff}`, `D${rGBack}`, `F${rGBack}`, `F${rFac}*F${rCg}`, `D${ulsEP.rKah}`, `F${ulsEP.rKah}`, `F${rPhiBF}`, `F${ulsEP.rKa}`, u.active);

  const rVHU = addStep(L('External ULS V_d & H_d', '外部 ULS 豎向力與水平力'), 'V_d', 'V = W_tot + P_av − U_w ; H = P_ah + P_w', { f: `D${rWtot}+F${ulsAct.rPah}-F${rHwEff}`, v: u.V_net, s: S.NUM1_BOLD }, 'kN/m', { f: `D${ulsAct.rPah}+D${ulsAct.rPw}`, v: u.H_drive, s: S.NUM1_BOLD }, { v: 'H_d (kN/m)', s: S.TEXT_C });
  const rNTU = addStep(L('Tilted Base N_base & T_base', '傾斜基底法向力 N 與切向力 T'), 'N_base', 'Tilt angle ω', { f: `D${rVHU}*COS(RADIANS(F${rDfTilt}))+F${rVHU}*SIN(RADIANS(F${rDfTilt}))`, v: u.N_base, s: S.NUM1_BOLD }, 'kN/m', { f: `MAX(0,F${rVHU}*COS(RADIANS(F${rDfTilt}))-D${rVHU}*SIN(RADIANS(F${rDfTilt})))`, v: u.T_base, s: S.NUM1_BOLD }, { v: 'T_base (kN/m)', s: S.TEXT_C });
  const xPaExpr = g.stepFace === 'front' ? `D${rBT}` : `(D${rBT}-(D${rBT}-F${rBT})*(F${ulsAct.rMah}/D${rHtot}))`;
  const rMU = addStep(L('External ULS M_res & M_ot', '外部 ULS 穩定與傾覆彎矩'), 'M_res', 'About toe x = 0', { f: `F${rWtot}+F${ulsAct.rPah}*${xPaExpr}`, v: u.M_res, s: S.NUM1_BOLD }, 'kNm/m', { f: `D${ulsAct.rMah}+F${ulsAct.rPw}+F${rHwEff}*(2/3)*D${rBT}`, v: u.M_ot, s: S.NUM1_BOLD }, { v: 'M_ot (kNm/m)', s: S.TEXT_C });
  const rEccU = addStep(L('External ULS Effective Width B\' & e_d', '外部 ULS 有效底寬 B\' 與偏心距'), "B'", "B' = B − 2·|e_d|", { f: `MAX(0.05,D${rBT}-2*ABS(D${rBT}/2-(D${rMU}-F${rMU})/MAX(0.001,D${rVHU})))`, v: u.Bprime_m, s: S.NUM3_BOLD }, 'm', { f: `D${rBT}/2-(D${rMU}-F${rMU})/MAX(0.001,D${rVHU})`, v: u.ecc_m, s: S.NUM3 }, { v: 'e_d (m)', s: S.TEXT_C });

  const rUrSl = addStep(L('External ULS Sliding UR (Cl. 9.3.1 c_b=0)', '外部 ULS 抗滑應力比 (Cl. 9.3.1 c_b=0)'), 'UR_sl', 'T_base / (N_base·tan δ_bf)  (Geoguide 1 Cl. 9.3.1: c_b = 0)', { f: `F${rNTU}/MAX(0.1,MAX(0,D${rNTU})*D${rDeltaF})`, v: u.urSlide, s: urStyle(S, u.urSlide) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urSlide <= 1 ? passWord : failWord, s: u.urSlide <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });
  const rUrOt = addStep(L('External ULS Overturning UR', '外部 ULS 抗傾覆應力比'), 'UR_ot', 'M_ot / M_res ≤ 1.0', { f: `F${rMU}/MAX(0.1,D${rMU})`, v: u.urOverturn, s: urStyle(S, u.urOverturn) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urOverturn <= 1 ? passWord : failWord, s: u.urOverturn <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  const gBaseExpr = `IF(D${rHwEff}>0,MAX(1,D${rFound}-9.81),D${rFound})`;
  const vesicU = addVesicBlock('ULS', `D${rPhiFF}`, `F${rPhiFF}`, gBaseExpr, `(${gBaseExpr})*D${rDfTilt}`, `D${rEccU}`, `MAX(1,D${rNTU})`, `F${rNTU}`, `F${rSlopes}`, `F${rDfTilt}`, u.vesic, true);
  const rUrBr = addStep(L('External ULS Vesić Bearing UR', '外部 ULS 地基承載力應力比'), 'UR_br', 'q_d / q_ult,f ≤ 1.0', { f: `(D${rNTU}/D${rEccU})/MAX(0.1,D${vesicU.rQult})`, v: u.urBearing, s: urStyle(S, u.urBearing) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: u.urBearing <= 1 ? passWord : failWord, s: u.urBearing <= 1 ? S.BADGE_PASS : S.BADGE_FAIL });

  // SLS Eccentricity
  const rDeltaS = addStep(L('SLS Unfactored Wall Friction δ_w', 'SLS 未折減牆背摩擦角'), 'δ_w', 'γm = 1.0, γf = 1.0', { f: `MIN(D${rPhiBack},D${rPhiBack}*F${rCF})`, v: sls.deltaWallF, s: S.NUM2 }, 'deg');
  const slsEP = addActiveEPBlock('SLS', `D${rPhiBack}`, `D${rSlopes}`, `F${rHtot}`, `D${rDeltaS}`, 'coulomb', sls.epActive);
  const slsAct = addActiveThrustBlock('SLS', `D${rHtot}`, `D${rHwEff}`, `D${rGBack}`, `F${rGBack}`, `F${rCg}`, `D${slsEP.rKah}`, `F${slsEP.rKah}`, `F${rPhiBack}`, `F${slsEP.rKa}`, sls.active);
  const xPaSls = g.stepFace === 'front' ? `D${rBT}` : `(D${rBT}-(D${rBT}-F${rBT})*(F${slsAct.rMah}/D${rHtot}))`;
  const rUrEcc = addStep(L('SLS Base Middle-Third Eccentricity UR', 'SLS 基底中三分之一核應力比'), 'UR_ecc', '|e_sls| / (B/6) ≤ 1.0', { f: `ABS(D${rBT}/2-((F${rWtot}+F${slsAct.rPah}*${xPaSls})-(D${slsAct.rMah}+F${slsAct.rPw}+F${rHwEff}*(2/3)*D${rBT}))/MAX(0.001,D${rWtot}+F${slsAct.rPah}-F${rHwEff}))/MAX(0.01,D${rBT}/6)`, v: sls.urEcc, s: urStyle(S, sls.urEcc) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: sls.passEcc ? passWord : failWord, s: sls.passEcc ? S.BADGE_PASS : S.BADGE_FAIL });

  // Internal Inter-Tier Stability on Sheet 2 (live-linked!) + Summary Row on Sheet 1
  const rIntMat = addStep(L('Factored Gabion Joint tan(φ_g)/γm & c_g/γm', '折減石籠層間摩擦與鐵絲網黏聚力'), 'tan φ_gf', 'Geoguide 1 Cl. 9.5', { f: `TAN(RADIANS(F${rGabMat}))/D${rFac}`, v: intR.tanPhiGabF, s: S.NUM4 }, '—', { f: `D${rCg}/D${rFac}`, v: intR.cGabF, s: S.NUM2 }, { v: 'c_gf (kPa)', s: S.TEXT_C });

  // Build Sheet 2: Live Inter-Tier Joint Schedule!
  const sh1 = `'${sheetNames[0].replace(/'/g, "''")}'`;
  const sb2 = new SheetBuilder([16, 12, 12, 13, 13, 13, 13, 12, 12, 12, 12]);
  sb2.addMergedBanner(L('GEOGUIDE 1 Cl. 9.5 — GABION INTERNAL INTER-TIER STABILITY SCHEDULE (100% LIVE FORMULAS)', 'GEOGUIDE 1 Cl. 9.5 — 石籠分層內穩定驗算表 (100% 實時公式)'), S.TITLE, 11, 26);
  sb2.addRow(['Joint', 'H_above (m)', 'w_joint (m)', 'W_above', 'Pah_j', 'T_j (kN/m)', 'R_slide,j', 'UR_slide', 'e_j (m)', 'UR_ecc', 'Gov UR'].map(h => ({ v: h, s: S.TBL_HDR })), 22);
  const jFirst = sb2.nextRowNum();
  for (let idx = 0; idx < intR.joints.length; idx++) {
    const j = intR.joints[idx];
    const jTier = idx + 1; // joint above tier jTier-1 -> upper tiers jTier .. nTiers-1
    const r = sb2.nextRowNum();
    const wSumExpr = tierRows.slice(jTier).map(tr => `${sh1}!D${tr.rTi}`).join('+');
    const xJointToe = g.stepFace === 'front' ? `(${sh1}!D${rBT}-C${r})` : '0';
    const mResExpr = tierRows.slice(jTier).map(tr => `${sh1}!D${tr.rTi}*(${sh1}!F${tr.rTi}-${xJointToe})`).join('+');
    const qEff = `(${sh1}!F${rFac}*${sh1}!F${rCg})`;
    const Kah1 = `${sh1}!D${ulsEP.rKah}`, Kav1 = `${sh1}!F${ulsEP.rKah}`, cF1 = `${sh1}!F${rPhiBF}`, Kac1 = `${sh1}!F${ulsEP.rKa}`;
    const pTopJ = `MAX(0,${Kah1}*${qEff}-${cF1}*${Kac1})`;
    const pBotJ = `MAX(0,${Kah1}*(${qEff}+${sh1}!D${rGBack}*B${r})-${cF1}*${Kac1})`;
    const PahJExpr = `0.5*(${pTopJ}+${pBotJ})*B${r}`;
    const MahJExpr = `(0.5*(${pTopJ}+${pBotJ})*B${r})*((B${r}/3)*(2*${pTopJ}+${pBotJ})/MAX(0.0001,${pTopJ}+${pBotJ}))`;
    const PavJExpr = `IF(${Kah1}>0.00001,E${r}*(${Kav1}/${Kah1}),0)`;
    const VjExpr = `(D${r}+${PavJExpr})`;
    const TjExpr = `MAX(0,E${r}*COS(RADIANS(${sh1}!F${rDfTilt}))-${VjExpr}*SIN(RADIANS(${sh1}!F${rDfTilt})))`;
    const NjExpr = `(${VjExpr}*COS(RADIANS(${sh1}!F${rDfTilt}))+E${r}*SIN(RADIANS(${sh1}!F${rDfTilt})))`;
    sb2.addRow([
      { v: j.jointLabel, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rHtot}-${jTier}*${sh1}!F${rNT}`, v: j.H_above, s: S.NUM2 },
      { f: `${sh1}!D${rBT}-${(jTier / (g.nTiers - 1)).toFixed(6)}*(${sh1}!D${rBT}-${sh1}!F${rBT})`, v: j.wJoint, s: S.NUM3 },
      { f: wSumExpr, v: j.W_above, s: S.NUM1 },
      { f: PahJExpr, v: j.Pah_j, s: S.NUM1 },
      { f: TjExpr, v: j.T_j, s: S.NUM1 },
      { f: `MAX(0,${NjExpr})*${sh1}!D${rIntMat}+${sh1}!F${rIntMat}*C${r}`, v: j.R_slideJ, s: S.NUM1 },
      { f: `F${r}/MAX(0.1,G${r})`, v: j.urSlideJ, s: urStyle(S, j.urSlideJ) },
      { f: `C${r}/2-((${mResExpr}+${PavJExpr}*C${r})-(${MahJExpr}))/MAX(0.001,${VjExpr})`, v: j.eccJ, s: S.NUM3 },
      { f: `ABS(I${r})/MAX(0.01,C${r}/6)`, v: j.urEccJ, s: urStyle(S, j.urEccJ) },
      { f: `MAX(H${r},J${r})`, v: j.urGovJ, s: urStyle(S, j.urGovJ) }
    ], 20);
  }
  const jLast = sb2.nextRowNum() - 1;
  const sh2 = `'${sheetNames[1].replace(/'/g, "''")}'`;

  const rUrInt = addStep(L('Governing Internal Inter-Tier Joint UR (Sheet 2)', '石籠層間內穩定主控應力比 (工作表 2)'), 'UR_int', `= MAX(${sh2}!K${jFirst}:K${jLast})`, { f: `MAX(${sh2}!K${jFirst}:K${jLast})`, v: intR.maxUR, s: urStyle(S, intR.maxUR) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: intR.pass ? passWord : failWord, s: intR.pass ? S.BADGE_PASS : S.BADGE_FAIL });

  finalizeSummary([
    { name: L('External ULS Sliding (Geoguide 1)', '外部 ULS 抗滑'), sym: 'UR_sl', clause: 'Geoguide 1 Tbl 6–7', ref: `D${rUrSl}`, val: u.urSlide, pass: u.urSlide <= 1 },
    { name: L('External ULS Overturning', '外部 ULS 抗傾覆'), sym: 'UR_ot', clause: 'Geoguide 1 Tbl 6–7', ref: `D${rUrOt}`, val: u.urOverturn, pass: u.urOverturn <= 1 },
    { name: L('External ULS Vesić Bearing', '外部 ULS 承載力'), sym: 'UR_br', clause: 'Geoguide 1 Ch. 9', ref: `D${rUrBr}`, val: u.urBearing, pass: u.urBearing <= 1 },
    { name: L('SLS Base Middle-Third', 'SLS 基底中三分之一'), sym: 'UR_ecc', clause: 'Geoguide 1 SLS', ref: `D${rUrEcc}`, val: sls.urEcc, pass: sls.passEcc },
    { name: L('Internal Inter-Tier Joints', '層間內穩定檢核'), sym: 'UR_int', clause: 'Geoguide 1 Cl. 9.5', ref: `D${rUrInt}`, val: intR.maxUR, pass: intR.pass }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sb2.toXml('landscape', false)] };
}

// ==================== MODULE 4: EARTH PRESSURE & BEARING REFERENCE TOOLBOX ====================
function buildReferenceWorkbook(d, res, lang, S) {
  const sheetNames = lang === 'zh' ? ['土壓力與承載力計算書', '理論對照表'] : ['Geotech Ref Calc', 'Theory Comparison'];
  const ctx = createSheetContext(lang, S, 'EARTH PRESSURE & VESIĆ BEARING REFERENCE', '土壓力與 Vesić 承載力計算工具', d.ref);
  const { sb, L, passWord, failWord, addStep, addSectionHeader, addActiveEPBlock, addActiveThrustBlock, addVesicBlock, finalizeSummary } = ctx;
  const ep = res.earthPressure, br = res.bearing;

  addSectionHeader('SECTION A. GEOTECHNICAL INPUT PARAMETERS (BLUE CELLS = USER INPUTS)', 'A. 岩土輸入參數 (藍底格為使用者輸入)');
  const rPhiC = addStep(L('Characteristic φ\' & c\'', '特徵抗剪參數 φ\' 與 c\''), "φ'", 'Effective shear strength', { v: d.phi_deg, s: S.INP_1 }, 'deg', { v: d.c_kPa, s: S.INP_1 }, { v: "c' (kPa)", s: S.TEXT_C });
  const rGam = addStep(L('Unit Weight γ_bulk & γ_sat', '土體重度與飽和重度'), 'γ', 'kN/m³', { v: d.gamma_kN3, s: S.INP_1 }, 'kN/m³', { v: d.gammaSat_kN3, s: S.INP_1 }, { v: 'γ_sat', s: S.TEXT_C });
  const rBA = addStep(L('Backfill Slope β & Wall Tilt α', '回填坡角 β 與牆背傾角 α'), 'β', 'Degrees', { v: d.beta_deg, s: S.INP_1 }, 'deg', { v: d.alpha_deg, s: S.INP_1 }, { v: 'α (deg)', s: S.TEXT_C });
  const rDO = addStep(L('Wall Friction Ratio δ/φ\' & OCR', '牆背摩擦比與超固結比 OCR'), 'r_δ', 'K0 uses OCR', { v: d.deltaRatio, s: S.INP_2 }, '—', { v: d.ocr, s: S.INP_2 }, { v: 'OCR', s: S.TEXT_C });
  const rHHw = addStep(L('Wall Height H & Water Height Hw', '擋土高 H 與水位高 Hw'), 'H', 'm', { v: d.H_m, s: S.INP_2 }, 'm', { v: d.Hw_m, s: S.INP_2 }, { v: 'Hw (m)', s: S.TEXT_C });
  const rQF = addStep(L('Surcharge q & Geoguide 1 Factors γm / γf,q', '地表超載與分項係數 γm'), 'q', 'γf,q in next row', { v: d.qSurcharge_kPa, s: S.INP_1 }, 'kPa', { v: d.gammaM, s: S.INP_2 }, { v: 'γm', s: S.TEXT_C });
  const rGfq = addStep(L('Surcharge Load Factor γf,q & Embedment Df', '超載係數 γf,q 與基礎埋深 Df'), 'γf,q', 'Table 6 default 1.5', { v: d.gammaF_q, s: S.INP_2 }, '—', { v: d.Df_m, s: S.INP_2 }, { v: 'Df (m)', s: S.TEXT_C });
  const rBL = addStep(L('Foundation Width B & Length L', '基礎寬度 B 與長度 L'), 'B', 'Strip if L > 100·B\'', { v: d.B_m, s: S.INP_2 }, 'm', { v: d.L_m, s: S.INP_1 }, { v: 'L (m)', s: S.TEXT_C });
  const rVH = addStep(L('Applied Vertical Load V & Horizontal H (per m)', '每米豎向荷載 V 與水平剪力 H'), 'V', 'kN/m', { v: d.V_kN, s: S.INP_1 }, 'kN/m', { v: d.H_load_kN, s: S.INP_1 }, { v: 'H (kN/m)', s: S.TEXT_C });
  const rES = addStep(L('Load Eccentricity e_B & Front Ground Slope ω_g', '偏心距 e_B 與前坡角 ω_g'), 'e_B', 'Base tilt in next row', { v: d.eB_m, s: S.INP_2 }, 'm', { v: d.groundSlope_deg, s: S.INP_1 }, { v: 'ω_g (deg)', s: S.TEXT_C });
  const rTilt = addStep(L('Foundation Base Tilt Angle α_b', '基底傾角 α_b'), 'α_b', 'Degrees', { v: d.baseTilt_deg, s: S.INP_1 }, 'deg');

  sb.addBlankRow(8);
  addSectionHeader('SECTION B. CH. 6 EARTH PRESSURES & CH. 9 VESIĆ BEARING (100% LIVE FORMULAS)', 'B. 第 6 章土壓力與第 9 章承載力計算 (100% 實時公式)');

  const rPhiF = addStep(L('Factored φ\'_f, c\'_f & Wall Friction δ_f', '折減參數 φ\'_f 與 c\'_f'), "φ'_f", "atan(tan φ'/γm) ; c'_f = c'/γm", { f: `DEGREES(ATAN(TAN(RADIANS(D${rPhiC}))/F${rQF}))`, v: res.soil.soilF.phiF_deg, s: S.NUM2_BOLD }, 'deg', { f: `F${rPhiC}/F${rQF}`, v: res.soil.soilF.cF_kPa, s: S.NUM2 }, { v: "c'_f (kPa)", s: S.TEXT_C });
  const rDelF = addStep(L('Factored Wall Friction δ_f & At-Rest K0', '折減牆背摩擦角 δ_f 與靜止土壓力係數 K0'), 'δ_f', "K0 = (1−sin φ')·OCR^sinφ'·(1+sin β)", { f: `MIN(D${rPhiF},D${rPhiF}*D${rDO})`, v: res.soil.deltaFact, s: S.NUM2 }, 'deg', { f: `(1-SIN(RADIANS(D${rPhiC})))*(F${rDO}^SIN(RADIANS(D${rPhiC})))*(1+SIN(RADIANS(MAX(0,D${rBA}))))`, v: ep.K0_char, s: S.NUM4 }, { v: 'K0 (char)', s: S.TEXT_C });

  const rkEP = addActiveEPBlock('Rankine', `D${rPhiF}`, `D${rBA}`, '0', '0', 'rankine', ep.rankineA_f);
  const cbEP = addActiveEPBlock('Coulomb', `D${rPhiF}`, `D${rBA}`, `F${rBA}`, `D${rDelF}`, 'coulomb', ep.coulombA_f);
  const ckEP = addActiveEPBlock('Caquot–Kerisel', `D${rPhiF}`, `D${rBA}`, `F${rBA}`, `D${rDelF}`, 'caquot_kerisel', ep.ckA_f);
  addActiveThrustBlock('Caquot–Kerisel', `D${rHHw}`, `F${rHHw}`, `D${rGam}`, `F${rGam}`, `D${rGfq}*D${rQF}`, `D${ckEP.rKah}`, `F${ckEP.rKah}`, `F${rPhiF}`, `F${ckEP.rKa}`, ep.thrustF, { Kah: ep.ckA_f.Kah, q: d.gammaF_q * d.qSurcharge_kPa, gDry: d.gamma_kN3, cF: res.soil.soilF.cF_kPa, Kac: ep.ckA_f.Kac });

  const rBp = addStep(L('Effective Width B\' & Applied Uniform Stress q_d', '有效基礎寬 B\' 與設計應力 q_d'), "B'", "B' = B − 2|e_B| ; q_d = V / B'", { f: `MAX(0.05,D${rBL}-2*ABS(D${rES}))`, v: br.Bprime_m, s: S.NUM3_BOLD }, 'm', { f: `D${rVH}/D${sb.nextRowNum()}`, v: br.qApplied_kPa, s: S.NUM1_BOLD }, { v: 'q_d (kPa)', s: S.TEXT_C });
  const rVtot = addStep(L('Total Load Over L\' (V_calc / H_calc)', '有效長度 L\' 總荷載'), 'V_calc', 'Strip if L > 100·B\'', { f: `IF(F${rBL}>100*D${rBp},D${rVH},D${rVH}*MAX(D${rBp},F${rBL}))`, v: br.isStrip ? d.V_kN : d.V_kN * br.Lprime_m, s: S.NUM1 }, 'kN', { f: `IF(F${rBL}>100*D${rBp},F${rVH},F${rVH}*MAX(D${rBp},F${rBL}))`, v: br.isStrip ? d.H_load_kN : d.H_load_kN * br.Lprime_m, s: S.NUM1 }, { v: 'H_calc (kN)', s: S.TEXT_C });
  const gEffExpr = `IF(F${rHHw}>0,MAX(1,F${rGam}-9.81),D${rGam})`;
  const vesicF = addVesicBlock('Factored ULS', `D${rPhiF}`, `F${rPhiF}`, gEffExpr, `(${gEffExpr})*F${rGfq}`, `D${rBp}`, `D${rVtot}`, `F${rVtot}`, `F${rES}`, `D${rTilt}`, br.vesicF, false, `F${rBL}`);
  const rUrBr = addStep(L('ULS Vesić Bearing Utilization Ratio', 'ULS 承載力應力比'), 'UR_br', 'q_d / q_ult,f ≤ 1.0', { f: `F${rBp}/MAX(0.1,D${vesicF.rQult})`, v: br.urBearing, s: urStyle(S, br.urBearing) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: br.passBearing ? passWord : failWord, s: br.passBearing ? S.BADGE_PASS : S.BADGE_FAIL });
  const rUrEcc = addStep(L('SLS Middle-Third Eccentricity UR', 'SLS 中三分之一核應力比'), 'UR_ecc', '|e_B| / (B/6) ≤ 1.0', { f: `ABS(D${rES})/MAX(0.01,D${rBL}/6)`, v: br.urEcc, s: urStyle(S, br.urEcc) }, 'UR', { v: 1.0, s: S.NUM3 }, { f: `IF(D${sb.nextRowNum()}<=1,"${passWord}","${failWord}")`, t: 'str', v: br.passEcc ? passWord : failWord, s: br.passEcc ? S.BADGE_PASS : S.BADGE_FAIL });

  const { rRef, rTotal } = finalizeSummary([
    { name: L('ULS Vesić Bearing Capacity (Ch. 9)', 'ULS Vesić 地基承載力'), sym: 'UR_br', clause: 'Geoguide 1 Ch. 9', ref: `D${rUrBr}`, val: br.urBearing, pass: br.passBearing },
    { name: L('SLS Middle-Third Eccentricity', 'SLS 中三分之一核'), sym: 'UR_ecc', clause: 'Geoguide 1 SLS', ref: `D${rUrEcc}`, val: br.urEcc, pass: br.passEcc }
  ], res.summary.pass, res.summary.maxUR, res.summary.governingCheck);

  const sheet2Xml = buildScheduleSheet(
    sheetNames[0],
    ['Ref', 'φ\'_f (°)', 'Ka Rankine', 'Ka Coulomb', 'Ka C-K', 'K0', 'B\' (m)', 'q_d (kPa)', 'q_ult,f', 'Max UR', 'Status'],
    sh1 => [
      { f: `${sh1}!B${rRef}`, t: 'str', v: d.ref, s: S.TEXT_BOLD },
      { f: `${sh1}!D${rPhiF}`, v: res.soil.soilF.phiF_deg, s: S.NUM2 },
      { f: `${sh1}!D${rkEP.rKa}`, v: ep.rankineA_f.Ka, s: S.NUM4 },
      { f: `${sh1}!D${cbEP.rKa}`, v: ep.coulombA_f.Ka, s: S.NUM4 },
      { f: `${sh1}!D${ckEP.rKa}`, v: ep.ckA_f.Ka, s: S.NUM4 },
      { f: `${sh1}!F${rDelF}`, v: ep.K0_char, s: S.NUM4 },
      { f: `${sh1}!D${rBp}`, v: br.Bprime_m, s: S.NUM2 },
      { f: `${sh1}!F${rBp}`, v: br.qApplied_kPa, s: S.NUM1 },
      { f: `${sh1}!D${vesicF.rQult}`, v: br.vesicF.qUlt_kPa, s: S.NUM1 },
      { f: `${sh1}!D${rTotal}`, v: res.summary.maxUR, s: urStyle(S, res.summary.maxUR) },
      { f: `IF(J3<=1,"${passWord}","${failWord}")`, t: 'str', v: res.summary.pass ? passWord : failWord, s: res.summary.pass ? S.BADGE_PASS : S.BADGE_FAIL }
    ], lang, S
  );

  return { sheetNames, sheetsXml: [sb.toXml('portrait', true), sheet2Xml] };
}

// ==================== PUBLIC API ====================
export function buildGeoguide1CalcXlsx(moduleName, inputs, result, lang = 'en') {
  if (result && result.invalid) {
    throw new Error('Cannot export Excel when design inputs are invalid.');
  }
  const { xml: stylesXml, S } = buildStylesXml();
  let built;
  switch (moduleName) {
    case 'cantilever': built = buildCantileverWorkbook(inputs, result, lang, S); break;
    case 'gravity':    built = buildGravityWorkbook(inputs, result, lang, S); break;
    case 'gabion':     built = buildGabionWorkbook(inputs, result, lang, S); break;
    case 'reference':  built = buildReferenceWorkbook(inputs, result, lang, S); break;
    default: throw new Error(`Unknown Geoguide 1 module: ${moduleName}`);
  }
  const { sheetNames, sheetsXml } = built;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${xmlEsc(sheetNames[0])}" sheetId="1" r:id="rId1"/>
    <sheet name="${xmlEsc(sheetNames[1])}" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries = [
    { name: '[Content_Types].xml', data: utf8Encode(contentTypesXml) },
    { name: '_rels/.rels', data: utf8Encode(rootRelsXml) },
    { name: 'xl/workbook.xml', data: utf8Encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: utf8Encode(workbookRelsXml) },
    { name: 'xl/styles.xml', data: utf8Encode(stylesXml) },
    { name: 'xl/worksheets/sheet1.xml', data: utf8Encode(sheetsXml[0]) },
    { name: 'xl/worksheets/sheet2.xml', data: utf8Encode(sheetsXml[1]) }
  ];

  const bytes = buildZipStore(entries);
  const dateStr = getLocalDateStr();
  const refPart = sanitizeFilenamePart(inputs.ref, moduleName.toUpperCase());
  const filename = `Geoguide_1_${moduleName.toUpperCase()}_${refPart}_${dateStr}.xlsx`;
  return { bytes, filename, sheetNames };
}

export function exportGeoguide1CalcToExcel(moduleName, inputs, result, lang = 'en') {
  const { bytes, filename } = buildGeoguide1CalcXlsx(moduleName, inputs, result, lang);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
