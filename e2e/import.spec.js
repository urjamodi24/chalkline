import { test, expect } from '@playwright/test';
import { crc32, deflateRawSync } from 'node:zlib';

/** A zip file (deflated, like Word makes them) from { name: text }. */
function zip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, 'utf8');
    const data = deflateRawSync(raw);
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const para = (text, numId) =>
  `<w:p>${numId ? `<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

/** A Word file with 20 questions numbered by Word's list button, each answer below it. */
function questionsDocx() {
  const body = [para('Science revision')];
  for (let i = 1; i <= 20; i++) {
    body.push(para(`What is fact number ${i}?`, 1), para(`Answer ${i}`));
  }
  return zip({
    '[Content_Types].xml': '<?xml version="1.0"?><Types/>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${body.join('')}</w:body></w:document>`,
    'word/numbering.xml': `<?xml version="1.0" encoding="UTF-8"?><w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
  });
}

/** A Word file with a two-column vocabulary table. */
function tableDocx() {
  const row = (a, b) => `<w:tr><w:tc>${para(a)}</w:tc><w:tc>${para(b)}</w:tc></w:tr>`;
  return zip({
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${para('Week 3 words')}<w:tbl>${row('English', 'Spanish')}${row('red', 'rojo')}${row('blue', 'azul')}${row('green', 'verde')}</w:tbl></w:body></w:document>`,
  });
}

/** A one-page PDF with the given lines of text. */
function pdf(lines) {
  const stream = `BT /F1 14 Tf 72 720 Td 18 TL ${lines
    .map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj T*`)
    .join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

test('import 20 questions from a Word file into a deck', async ({ page }) => {
  const deck = `e2eimp${Date.now().toString(36)}`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');

  await page.getByTestId('import-cards').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'revision.docx',
    mimeType: DOCX,
    buffer: questionsDocx(),
  });
  await expect(page.getByTestId('import-file-name')).toContainText('revision.docx');
  await expect(page.getByTestId('import-summary')).toHaveText(
    '20 cards found, as numbered questions',
  );
  const preview = page.getByTestId('import-preview');
  await expect(preview.getByLabel('Card 1 front')).toHaveValue('What is fact number 1?');
  await expect(preview.getByLabel('Card 20 back')).toHaveValue('Answer 20');

  // Fix one card and leave one out before adding.
  await preview.getByLabel('Card 2 back').fill('Answer two');
  await preview.getByLabel('Leave out card 20').click();
  await expect(page.getByTestId('import-add')).toHaveText('Add 19 cards');
  await page.getByTestId('import-add').click();

  await expect(page.getByTestId('import-dialog')).toBeHidden();
  await expect(page.getByTestId('card-count')).toContainText('19 cards');
  await expect(page.getByTestId('imported-note')).toContainText('Added 19 cards');

  // The cards are in the document's order, and saved: they are still there after a reload.
  await page.reload();
  await expect(page.getByTestId('card-count')).toHaveText('19 cards');
  await page.getByTestId('study').click();
  await expect(page.getByTestId('card-front')).toHaveText('What is fact number 1?');
});

test('import a Word table, a PDF and pasted text', async ({ page }) => {
  const deck = `e2eimp${Date.now().toString(36)}b`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');
  await page.getByTestId('import-cards').click();

  // A table: the "English | Spanish" header is not a card.
  await page.getByTestId('import-file').setInputFiles({
    name: 'words.docx',
    mimeType: DOCX,
    buffer: tableDocx(),
  });
  await expect(page.getByTestId('import-summary')).toHaveText('3 cards found, as a table');
  await expect(page.getByLabel('Card 1 front')).toHaveValue('red');
  await expect(page.getByLabel('Card 1 back')).toHaveValue('rojo');

  // A PDF.
  await page.getByTestId('import-file').setInputFiles({
    name: 'quiz.pdf',
    mimeType: 'application/pdf',
    buffer: pdf(['Q: Largest planet?', 'A: Jupiter', 'Q: Closest star?', 'A: The Sun']),
  });
  await expect(page.getByTestId('import-summary')).toHaveText(
    '2 cards found, as Q: and A: labels',
    { timeout: 20_000 },
  );
  await expect(page.getByLabel('Card 2 back')).toHaveValue('The Sun');

  // Pasted text replaces the file.
  await page.getByTestId('import-text').fill('dog - perro\ncat - gato');
  await expect(page.getByTestId('import-summary')).toHaveText(
    '2 cards found, as one card per line',
  );
  await page.getByRole('button', { name: 'Swap front and back' }).click();
  await expect(page.getByLabel('Card 1 front')).toHaveValue('perro');
  await page.getByTestId('import-add').click();
  await expect(page.getByTestId('card-count')).toContainText('2 cards');

  // A file that cannot be read says why.
  await page.getByTestId('import-cards').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'old.doc',
    mimeType: 'application/msword',
    buffer: Buffer.from('nope'),
  });
  await expect(page.getByTestId('import-dialog').getByRole('alert')).toContainText('Save As');
});
