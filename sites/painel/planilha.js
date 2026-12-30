// Gera um .xlsx de verdade, sem biblioteca: textos ficam como texto (CPF e CEP não perdem o zero) e números como número.
const tabelaCrc = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = tabelaCrc[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const xml = (s) => String(s).toWellFormed().replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const coluna = (n) => (n > 25 ? coluna(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26));
const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', REL = NS + 'officeDocument/2006/relationships';

function zipar(arquivos) { // sem compressão
  const te = new TextEncoder(), partes = [], indice = []; let pos = 0;
  for (const [nome, conteudo] of arquivos) {
    const n = te.encode(nome), d = te.encode(conteudo), h = new DataView(new ArrayBuffer(26)); [[0, 20], [2, 0x800], [8, 0x5c21]].forEach(([o, v]) => h.setUint16(o, v, true)); h.setUint32(10, crc(d), true); h.setUint32(14, d.length, true); h.setUint32(18, d.length, true); h.setUint16(22, n.length, true);
    const meio = new Uint8Array(h.buffer), fim = new DataView(new ArrayBuffer(14)); fim.setUint32(10, pos, true);
    partes.push(new Uint8Array([80, 75, 3, 4]), meio, n, d); indice.push(new Uint8Array([80, 75, 1, 2, 20, 0]), meio, new Uint8Array(fim.buffer), n); pos += 30 + n.length + d.length;
  }
  const tam = indice.reduce((s, x) => s + x.length, 0), f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, arquivos.length, true); f.setUint16(10, arquivos.length, true); f.setUint32(12, tam, true); f.setUint32(16, pos, true);
  return new Blob([...partes, ...indice, f], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
export function planilha(linhas, larguras = []) {
  const cel = (v, l, c) => (v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${coluna(c)}${l}"><v>${v}</v></c>` : `<c r="${coluna(c)}${l}" t="inlineStr"${l === 1 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`);
  return zipar([
    ['[Content_Types].xml', `${CAB}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[['workbook', 'sheet.main'], ['worksheets/sheet1', 'worksheet'], ['styles', 'styles']].map(([p, t]) => `<Override PartName="/xl/${p}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${t}+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${CAB}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="r1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${CAB}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Cadastros" sheetId="1" r:id="r1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${CAB}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="r1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${CAB}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${CAB}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${linhas[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${larguras[i] || 16}" customWidth="1"/>`).join('')}</cols><sheetData>${linhas.map((l, i) => `<row r="${i + 1}">${l.map((v, c) => cel(v, i + 1, c)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${coluna(linhas[0].length - 1)}${linhas.length}"/></worksheet>`],
  ]);
}
