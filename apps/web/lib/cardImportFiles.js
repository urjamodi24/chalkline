'use client';

import { parseCsv } from '@chalkline/shared';

/**
 * Reading a document in the browser, for importing flashcards (see
 * packages/shared/src/cardImport.js for how cards are found in the text).
 * Nothing is uploaded: .txt, .csv, .docx and .pdf files are read here.
 */

export const IMPORT_ACCEPT =
  '.txt,.md,.csv,.tsv,.docx,.pdf,text/plain,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const MAX_IMPORT_FILE = 10 * 1024 * 1024;
const MAX_PDF_PAGES = 60;

/** A problem worth showing to the person. */
export class ImportError extends Error {}

/**
 * @param {File} file
 * @returns {Promise<{ text: string, rows?: string[][] }>}
 */
export async function readImportFile(file) {
  if (!file) throw new ImportError('No file chosen.');
  if (file.size > MAX_IMPORT_FILE) {
    throw new ImportError('That file is over 10 MB. Try a smaller one, or paste the text.');
  }
  const name = file.name.toLowerCase();
  const ext = name.slice(name.lastIndexOf('.') + 1);
  if (ext === 'docx') return readDocx(file);
  if (ext === 'pdf') return readPdf(file);
  if (ext === 'doc') {
    throw new ImportError(
      'Old Word files (.doc) cannot be read. In Word, choose Save As and pick .docx.',
    );
  }
  if (['txt', 'md', 'csv', 'tsv', 'text'].includes(ext) || file.type.startsWith('text/')) {
    const text = await file.text();
    if (ext === 'csv' || ext === 'tsv') return { text, rows: parseCsv(text) };
    return { text };
  }
  throw new ImportError('Choose a .txt, .csv, .docx or .pdf file.');
}

// ---------- .docx: a zip of XML files ----------

/** The named files from a zip, unpacked with the browser's own DecompressionStream. */
async function unzip(buffer, wanted) {
  const view = new DataView(buffer);
  let end = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new ImportError('That Word file could not be opened. Is it damaged?');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const out = {};
  for (let n = 0; n < count && at + 46 <= buffer.byteLength; n++) {
    if (view.getUint32(at, true) !== 0x02014b50) break;
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(new Uint8Array(buffer, at + 46, nameLength));
    at += 46 + nameLength + extraLength + commentLength;
    if (!wanted.includes(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = new Uint8Array(buffer, start, size);
    if (method === 0) out[name] = decoder.decode(data);
    else if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out[name] = await new Response(stream).text();
    }
  }
  return out;
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const wAttr = (el, name) => el?.getAttributeNS(W, name) ?? el?.getAttribute(`w:${name}`);
const child = (el, name) => [...(el?.children || [])].find((c) => c.localName === name);

/** numId -> ilvl -> number format ('bullet', 'decimal', …), from word/numbering.xml. */
function numberFormats(xml) {
  const formats = new Map();
  if (!xml) return formats;
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const abstract = new Map();
  for (const a of doc.getElementsByTagNameNS(W, 'abstractNum')) {
    const levels = new Map();
    for (const lvl of a.getElementsByTagNameNS(W, 'lvl')) {
      levels.set(wAttr(lvl, 'ilvl'), wAttr(child(lvl, 'numFmt'), 'val') || 'decimal');
    }
    abstract.set(wAttr(a, 'abstractNumId'), levels);
  }
  for (const num of doc.getElementsByTagNameNS(W, 'num')) {
    const levels = abstract.get(wAttr(child(num, 'abstractNumId'), 'val'));
    if (levels) formats.set(wAttr(num, 'numId'), levels);
  }
  return formats;
}

/** A paragraph's text, with tabs and line breaks, skipping deleted (tracked) text. */
function paragraphText(p) {
  let text = '';
  const walk = (el) => {
    for (const c of el.children) {
      if (c.namespaceURI !== W) continue;
      if (c.localName === 't') text += c.textContent;
      else if (c.localName === 'tab') text += '\t';
      else if (c.localName === 'br' || c.localName === 'cr') text += '\n';
      else if (c.localName !== 'del' && c.localName !== 'pPr' && c.localName !== 'rPr') walk(c);
    }
  };
  walk(p);
  return text;
}

async function readDocx(file) {
  let parts;
  try {
    parts = await unzip(await file.arrayBuffer(), ['word/document.xml', 'word/numbering.xml']);
  } catch (err) {
    if (err instanceof ImportError) throw err;
    throw new ImportError('That Word file could not be opened. Is it damaged?');
  }
  if (!parts['word/document.xml']) {
    throw new ImportError('That does not look like a Word document.');
  }
  const doc = new DOMParser().parseFromString(parts['word/document.xml'], 'application/xml');
  const formats = numberFormats(parts['word/numbering.xml']);
  const counters = new Map(); // numId -> counts per level
  const lines = [];
  const rows = [];

  // Word's own numbering ("1.", "2." made by the list button) is not in the text: add it back,
  // so numbered questions are recognised. Bullets become "•".
  const prefix = (p) => {
    const numPr = child(child(p, 'pPr'), 'numPr');
    if (!numPr) return '';
    const numId = wAttr(child(numPr, 'numId'), 'val');
    const ilvl = Number(wAttr(child(numPr, 'ilvl'), 'val') || 0);
    const format = formats.get(numId)?.get(String(ilvl)) || 'decimal';
    if (!numId || numId === '0') return '';
    if (format === 'bullet' || format === 'none') return '• ';
    const counts = counters.get(numId) || [];
    counts[ilvl] = (counts[ilvl] || 0) + 1;
    counts.length = ilvl + 1;
    counters.set(numId, counts);
    return ilvl === 0 ? `${counts[0]}. ` : '• ';
  };

  const walk = (el) => {
    for (const c of el.children) {
      if (c.namespaceURI !== W) continue;
      if (c.localName === 'p') lines.push(prefix(c) + paragraphText(c));
      else if (c.localName === 'tbl') {
        for (const tr of c.children) {
          if (tr.localName !== 'tr') continue;
          const cells = [...tr.children]
            .filter((tc) => tc.localName === 'tc')
            .map((tc) =>
              [...tc.getElementsByTagNameNS(W, 'p')].map(paragraphText).join('\n').trim(),
            );
          rows.push(cells);
          lines.push(cells.join('\t'));
        }
      } else walk(c);
    }
  };
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (body) walk(body);
  return { text: lines.join('\n'), rows: rows.length ? rows : undefined };
}

// ---------- .pdf ----------

async function readPdf(file) {
  let pdfjs;
  try {
    pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
  } catch {
    throw new ImportError('The PDF reader could not load. Check your connection and try again.');
  }
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let pdf;
  try {
    pdf = await task.promise;
  } catch (err) {
    task.destroy();
    if (err?.name === 'PasswordException') {
      throw new ImportError('That PDF has a password. Remove it, or paste the text instead.');
    }
    throw new ImportError('That PDF could not be read. Is it damaged?');
  }
  try {
    const lines = [];
    const pages = Math.min(pdf.numPages, MAX_PDF_PAGES);
    for (let n = 1; n <= pages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      let line = '';
      let lastY = null;
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue;
        const y = item.transform?.[5];
        // A new line when the text moves down, even if the PDF did not mark the line end.
        if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 2 && line) {
          lines.push(line);
          line = '';
        }
        line += item.str;
        if (y !== undefined) lastY = y;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
        }
      }
      if (line) lines.push(line);
      lines.push('');
      page.cleanup();
    }
    const text = lines.join('\n');
    if (!text.trim()) {
      throw new ImportError(
        'No text was found in that PDF. It may be a scan: paste the text instead.',
      );
    }
    return { text };
  } finally {
    task.destroy();
  }
}
