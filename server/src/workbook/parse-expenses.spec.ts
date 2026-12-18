import { deflateRawSync } from 'node:zlib';
import { parseAmount, parseWorkbook } from './parse-expenses.js';
import { readXlsx, writeXlsx } from './xlsx.js';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

describe('workbook import', () => {
  it('parses euro amounts and ignores blanks, zeros and broken references', () => {
    expect(parseAmount('233.50 €')).toBe(23350);
    expect(parseAmount('1.475.11')).toBe(147511);
    expect(parseAmount('5.189,50')).toBe(518950);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('#REF!')).toBeNull();
  });

  it('reads category rows from the year sheets and skips totals and #REF!', () => {
    const buffer = writeXlsx([
      {
        name: 'Parametres',
        rows: [
          ['RESPONSABLES', 'CHARGES FIXES', 'ENTREES'],
          ['Daddy', 'Loyer', 'Salaire'],
        ],
      },
      {
        name: '2024',
        rows: [
          ['', '', ...months],
          ['REVENUES', '', ...Array<string | null>(12).fill(null)],
          ['Salaire', 'Daddy', 100, ...Array<number | null>(11).fill(null)],
          ['Salaire', 'Mommy', '233.50 €', '#REF!', ...Array<string | null>(10).fill(null)],
          ['SOMMAIRE ENTREES', 'General', 999, ...Array<number | null>(11).fill(null)],
          ['CHARGES FIXES OBLIGATOIRE', 'Daddy', ...Array<number | null>(12).fill(null)],
          ['Loyer', 'Daddy', 1070, ...Array<number | null>(11).fill(null)],
          ['INVESTISSEMENT', 'Daddy', ...Array<number | null>(12).fill(null)],
          ['Investissement', 'Daddy', 50, ...Array<number | null>(11).fill(null)],
        ],
      },
      { name: '2023', rows: [['', '', ...months], ['Salaire', 'Daddy', 1]] },
    ]);

    const parsed = parseWorkbook(buffer);

    expect(parsed.assignees.sort()).toEqual(['Daddy', 'Mommy']);
    expect(parsed.skippedRef).toBe(1);
    expect(parsed.movements).toEqual([
      expect.objectContaining({ year: 2024, month: 1, category: 'Salaire', assignee: 'Daddy', amountMinor: 10000, group: 'income', direction: 'in' }),
      expect.objectContaining({ year: 2024, month: 1, category: 'Salaire', assignee: 'Mommy', amountMinor: 23350, group: 'income' }),
      expect.objectContaining({ year: 2024, month: 1, category: 'Loyer', assignee: 'Daddy', amountMinor: 107000, group: 'fixed', direction: 'out' }),
      expect.objectContaining({ year: 2024, month: 1, category: 'Investissement', assignee: 'Daddy', amountMinor: 5000, group: 'investment' }),
    ]);
    expect(parsed.categories.map((category) => category.name)).toEqual(['Salaire', 'Loyer', 'Investissement']);
  });

  it('reads a workbook whose entries are deflated', () => {
    const stored = writeXlsx([{ name: '2025', rows: [['', '', ...months], ['REVENUES', ''], ['Bonus', 'General', 12]] }]);
    const deflated = recompress(stored);
    const sheets = readXlsx(deflated);
    expect(sheets.find((sheet) => sheet.name === '2025')?.cells.get('A2')?.value).toBe('REVENUES');
    expect(parseWorkbook(deflated).movements).toEqual([
      expect.objectContaining({ year: 2025, category: 'Bonus', assignee: 'General', amountMinor: 1200, direction: 'in' }),
    ]);
  });
});

function recompress(stored: Buffer): Buffer {
  const files: { name: string; data: Buffer }[] = [];
  let offset = 0;
  while (offset + 30 <= stored.length && stored.readUInt32LE(offset) === 0x04034b50) {
    const nameLength = stored.readUInt16LE(offset + 26);
    const extraLength = stored.readUInt16LE(offset + 28);
    const size = stored.readUInt32LE(offset + 18);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    files.push({
      name: stored.toString('utf8', nameStart, nameStart + nameLength),
      data: Buffer.from(stored.subarray(dataStart, dataStart + size)),
    });
    offset = dataStart + size;
  }
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let cursor = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const compressed = deflateRawSync(file.data);
    const crc = crc32(file.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, compressed);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(compressed.length, 20);
    entry.writeUInt32LE(file.data.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(cursor, 42);
    central.push(entry, name);
    cursor += local.length + name.length + compressed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(cursor, 16);
  return Buffer.concat([...locals, directory, end]);
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
