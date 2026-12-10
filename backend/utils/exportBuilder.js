const zlib = require('zlib');

/* ------------------------------------------------------------------ */
/* Small, dependency-free XLSX + PDF builders used by the passbook     */
/* export endpoints. They intentionally support a single data sheet.   */
/* ------------------------------------------------------------------ */

const XML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => XML_ENTITIES[ch]);
}

function colName(index) {
  let name = '';
  let n = index;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/* ------------------------------- ZIP ------------------------------- */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buffer[i]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

function zipFiles(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const data = Buffer.isBuffer(file.data) ? file.data : Buffer.from(String(file.data), 'utf8');
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);

    offset += local.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, end]);
}

/* ------------------------------ XLSX ------------------------------- */

/**
 * @param {string} sheetName
 * @param {Array<Array<string|number>>} rows first row is treated as header
 */
function buildXlsxBuffer(sheetName = 'Records', rows = []) {
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 1);

  const sheetRows = rows.map((row, rowIndex) => {
    const r = rowIndex + 1;
    const cells = row.map((value, colIndex) => {
      const ref = `${colName(colIndex + 1)}${r}`;
      if (typeof value === 'number' && Number.isFinite(value)) {
        return `<c r="${ref}"><v>${value}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    });
    return `<row r="${r}">${cells.join('')}</row>`;
  });

  const cols = Array.from({ length: columnCount }, (_, i) => {
    const width = i === 0 ? 18 : 16;
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
  }).join('');

  const sheetXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<cols>${cols}</cols>` +
    `<sheetData>${sheetRows.join('')}</sheetData>` +
    '</worksheet>';

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheets><sheet name="${escapeXml(sheetName || 'Records')}" sheetId="1" r:id="rId1"/></sheets>` +
    '</workbook>';

  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" ' +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
    'Target="worksheets/sheet1.xml"/>' +
    '</Relationships>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" ' +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ' +
    'Target="xl/workbook.xml"/>' +
    '</Relationships>';

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ' +
    'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ' +
    'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '</Types>';

  return zipFiles([
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rootRels },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRels },
    { name: 'xl/worksheets/sheet1.xml', data: sheetXml },
  ]);
}

/* ------------------------------- PDF ------------------------------- */

function pdfEscape(value) {
  return String(value ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/\u20b9/g, 'Rs.')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateToWidth(value, width, fontSize) {
  const text = String(value ?? '');
  const perChar = fontSize * 0.52;
  const maxChars = Math.max(3, Math.floor((width - 6) / perChar));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1))}...`;
}

/**
 * Simple text-table PDF (A4 landscape).
 * @param {{ title?: string, subtitle?: string, columns: Array<{label:string,width:number,align?:'left'|'right'}>, rows: Array<Array<string|number>> }} options
 */
function buildPdfBuffer({ title = 'Report', subtitle = '', columns = [], rows = [] } = {}) {
  const pageWidth = 842;
  const pageHeight = 595;
  const marginX = 28;
  const topY = pageHeight - 36;
  const bottomY = 42;
  const headerFontSize = 8;
  const bodyFontSize = 8;
  const rowHeight = 14;
  const headerHeight = 18;
  const tableWidth = columns.reduce((sum, col) => sum + col.width, 0) || 1;
  const usableWidth = pageWidth - marginX * 2;
  const scale = usableWidth / tableWidth;

  const widths = columns.map((col) => col.width * scale);
  const starts = [];
  let cursor = marginX;
  for (const width of widths) {
    starts.push(cursor);
    cursor += width;
  }

  const drawCell = (text, colIndex, y, size, bold = false) => {
    const col = columns[colIndex];
    const width = widths[colIndex];
    const label = truncateToWidth(text, width, size);
    const font = bold ? '/F2' : '/F1';
    let x = starts[colIndex] + 3;
    if (col.align === 'right') {
      const textWidth = label.length * size * 0.52;
      x = starts[colIndex] + width - 3 - textWidth;
    }
    return `BT ${font} ${size} Tf 1 0 0 1 ${Math.max(marginX, x).toFixed(1)} ${y.toFixed(1)} Tm (${pdfEscape(label)}) Tj ET`;
  };

  const drawHeader = (y) => {
    const ops = [
      `0.93 0.93 0.93 rg ${marginX} ${y - 4} ${usableWidth} ${headerHeight - 2} re f`,
      '0.55 0.55 0.55 RG 0.6 w',
      `${marginX} ${y - 4} m ${marginX + usableWidth} ${y - 4} l S`,
      `${marginX} ${y + headerHeight - 6} m ${marginX + usableWidth} ${y + headerHeight - 6} l S`,
    ];
    columns.forEach((col, index) => {
      ops.push(drawCell(col.label, index, y, headerFontSize, true));
    });
    return ops;
  };

  const pages = [];
  let ops = [
    '0.12 0.16 0.22 rg',
    `BT /F2 15 Tf 1 0 0 1 ${marginX} ${(topY - 4).toFixed(1)} Tm (${pdfEscape(title)}) Tj ET`,
  ];
  if (subtitle) {
    ops.push('0.35 0.4 0.46 rg');
    ops.push(`BT /F1 8.5 Tf 1 0 0 1 ${marginX} ${(topY - 20).toFixed(1)} Tm (${pdfEscape(subtitle)}) Tj ET`);
  }

  let y = topY - 44;
  ops.push(...drawHeader(y));
  y -= headerHeight;

  rows.forEach((row, rowIndex) => {
    if (y - rowHeight < bottomY) {
      pages.push(ops);
      ops = [...drawHeader(topY - 14)];
      y = topY - 14 - headerHeight;
    }
    if (rowIndex % 2 === 1) {
      ops.push(`0.975 0.98 0.99 rg ${marginX} ${(y - 4).toFixed(1)} ${usableWidth} ${rowHeight} re f`);
    }
    ops.push('0.12 0.16 0.22 rg');
    columns.forEach((col, index) => {
      ops.push(drawCell(row[index], index, y, bodyFontSize, false));
    });
    ops.push(
      `0.9 0.92 0.95 RG 0.5 w ${marginX} ${(y - 4).toFixed(1)} m ${(marginX + usableWidth).toFixed(1)} ${(y - 4).toFixed(1)} l S`
    );
    y -= rowHeight;
  });
  pages.push(ops);

  const totalPages = pages.length;
  const objects = [];

  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${totalPages} >>`);
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  pages.forEach((pageOps, index) => {
    const footer = [
      '0.45 0.5 0.55 rg',
      `BT /F1 7.5 Tf 1 0 0 1 ${marginX} 24 Tm (${pdfEscape(`Generated ${new Date().toLocaleString('en-IN')}`)}) Tj ET`,
      `BT /F1 7.5 Tf 1 0 0 1 ${(pageWidth - marginX - 60).toFixed(1)} 24 Tm (${pdfEscape(`Page ${index + 1} of ${totalPages}`)}) Tj ET`,
    ];
    const stream = [...pageOps, ...footer].join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + index * 2} 0 R >>`
    );
    objects.push(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf +=
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

module.exports = { buildXlsxBuffer, buildPdfBuffer };
