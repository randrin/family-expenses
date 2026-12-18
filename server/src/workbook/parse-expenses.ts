import type { CategoryDirection, CategoryGroup } from '../entities/category.entity.js';
import { readXlsx, type XlsxCell, type XlsxSheet } from './xlsx.js';

const IMPORT_YEARS = new Set([2024, 2025, 2026]);
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

const SECTIONS: Record<string, { direction: CategoryDirection; group: CategoryGroup }> = {
  REVENUES: { direction: 'in', group: 'income' },
  ENTREES: { direction: 'in', group: 'income' },
  'CHARGES FIXES': { direction: 'out', group: 'fixed' },
  'CHARGES FIXES OBLIGATOIRE': { direction: 'out', group: 'fixed' },
  'CHARGES FLEXIBLES': { direction: 'out', group: 'flexible' },
  'CHARGES FLEXIBLES OBLIGATOIRE': { direction: 'out', group: 'flexible' },
  'CHARGES EXTRA': { direction: 'out', group: 'extra' },
  'CHARGES EXTRA OPTIONNELLES': { direction: 'out', group: 'extra' },
  EPARGNE: { direction: 'out', group: 'savings' },
  EPARGNES: { direction: 'out', group: 'savings' },
  TONTINE: { direction: 'out', group: 'tontine' },
  TONTINES: { direction: 'out', group: 'tontine' },
  INVESTISSEMENT: { direction: 'out', group: 'investment' },
  INVESTISSEMENTS: { direction: 'out', group: 'investment' },
};

const SKIP_ROWS = new Set([
  'SOMMAIRE ENTREES',
  'SOMMAIRE SORTIES',
  'DIFFERENCE IN/OUT',
  'BILAN ANNUEL',
  ...Object.keys(SECTIONS),
]);

export type ParsedMovement = {
  year: number;
  month: number;
  category: string;
  direction: CategoryDirection;
  group: CategoryGroup;
  assignee: string;
  amountMinor: number;
};

export type ParsedWorkbook = {
  movements: ParsedMovement[];
  assignees: string[];
  categories: { name: string; direction: CategoryDirection; group: CategoryGroup }[];
  skippedRef: number;
};

export function parseWorkbook(buffer: Buffer): ParsedWorkbook {
  let sheets: XlsxSheet[];
  try {
    sheets = readXlsx(buffer);
  } catch {
    throw new Error('Workbook is invalid');
  }
  const groups = parameterGroups(sheets.find((sheet) => normalize(sheet.name) === 'PARAMETRES'));
  const movements: ParsedMovement[] = [];
  let skippedRef = 0;
  for (const sheet of sheets) {
    const year = Number(sheet.name);
    if (!IMPORT_YEARS.has(year)) continue;
    const parsed = parseYearSheet(sheet, year, groups);
    movements.push(...parsed.movements);
    skippedRef += parsed.skippedRef;
  }
  if (movements.length === 0 && skippedRef === 0) throw new Error('Workbook is invalid');
  const assignees = [...new Set(movements.map((row) => row.assignee))];
  const categories = new Map<string, { name: string; direction: CategoryDirection; group: CategoryGroup }>();
  for (const row of movements) {
    const key = normalize(row.category);
    if (!categories.has(key)) categories.set(key, { name: row.category, direction: row.direction, group: row.group });
  }
  return { movements, assignees, categories: [...categories.values()], skippedRef };
}

export function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/€/g, '').replace(/[\s\u00A0\u202F]/g, '');
  if (!cleaned) return null;
  let normalized = cleaned;
  if (normalized.includes(',')) normalized = normalized.replace(/\./g, '').replace(',', '.');
  else if ((normalized.match(/\./g) ?? []).length > 1) {
    const parts = normalized.split('.');
    const last = parts.pop() ?? '';
    normalized = `${parts.join('')}${last.length <= 2 ? `.${last}` : last}`;
  }
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const euros = Number(normalized);
  if (!Number.isFinite(euros) || euros <= 0) return null;
  const cents = Math.round(euros * 100);
  return cents > 0 && cents <= 2_000_000_000 ? cents : null;
}

function parseYearSheet(
  sheet: XlsxSheet,
  year: number,
  groups: Map<string, { direction: CategoryDirection; group: CategoryGroup }>,
): { movements: ParsedMovement[]; skippedRef: number } {
  const grid = gridOf(sheet.cells);
  const header = findHeader(grid);
  if (!header) throw new Error('Workbook is invalid');
  const movements: ParsedMovement[] = [];
  let skippedRef = 0;
  let section: { direction: CategoryDirection; group: CategoryGroup } | null = null;
  for (let row = header.row + 1; row <= grid.maxRow; row += 1) {
    const category = cellText(grid, header.categoryColumn, row);
    const assignee = cellText(grid, header.assigneeColumn, row);
    const sectionKey = category ? normalize(category) : '';
    const sectionLabel = Boolean(category) && category === category.toLocaleUpperCase('fr-FR');
    if (sectionLabel && SECTIONS[sectionKey]) section = SECTIONS[sectionKey];
    if (!category || !assignee || (sectionLabel && SKIP_ROWS.has(sectionKey))) continue;
    const placed = section ?? groups.get(normalize(category)) ?? { direction: 'out' as const, group: 'flexible' as const };
    for (const month of header.months) {
      const cell = grid.values.get(`${month.column}:${row}`);
      if (!cell?.value) continue;
      if (cell.value.includes('#REF!')) {
        skippedRef += 1;
        continue;
      }
      if (cell.formula) continue;
      const amountMinor = parseAmount(cell.value);
      if (amountMinor === null) continue;
      movements.push({
        year,
        month: month.month,
        category,
        direction: placed.direction,
        group: placed.group,
        assignee,
        amountMinor,
      });
    }
  }
  return { movements, skippedRef };
}

function parameterGroups(sheet: XlsxSheet | undefined): Map<string, { direction: CategoryDirection; group: CategoryGroup }> {
  const groups = new Map<string, { direction: CategoryDirection; group: CategoryGroup }>();
  if (!sheet) return groups;
  const grid = gridOf(sheet.cells);
  const columns = new Map<number, { direction: CategoryDirection; group: CategoryGroup }>();
  for (let column = 1; column <= grid.maxColumn; column += 1) {
    const header = cellText(grid, column, 1);
    const section = header ? SECTIONS[normalize(header)] : undefined;
    if (section) columns.set(column, section);
  }
  for (let row = 2; row <= grid.maxRow; row += 1) {
    for (const [column, section] of columns) {
      const name = cellText(grid, column, row);
      if (!name || groups.has(normalize(name))) continue;
      groups.set(normalize(name), section);
    }
  }
  return groups;
}

type Grid = { values: Map<string, XlsxCell>; maxRow: number; maxColumn: number };

function gridOf(cells: Map<string, XlsxCell>): Grid {
  const values = new Map<string, XlsxCell>();
  let maxRow = 0;
  let maxColumn = 0;
  for (const [ref, cell] of cells) {
    const parsed = /^([A-Z]+)(\d+)$/.exec(ref);
    if (!parsed) continue;
    const column = columnIndex(parsed[1] ?? '');
    const row = Number(parsed[2]);
    values.set(`${column}:${row}`, cell);
    maxRow = Math.max(maxRow, row);
    maxColumn = Math.max(maxColumn, column);
  }
  return { values, maxRow, maxColumn };
}

function findHeader(grid: Grid): { row: number; categoryColumn: number; assigneeColumn: number; months: { column: number; month: number }[] } | null {
  for (let row = 1; row <= Math.min(grid.maxRow, 8); row += 1) {
    const months: { column: number; month: number }[] = [];
    for (let column = 1; column <= grid.maxColumn; column += 1) {
      const text = cellText(grid, column, row);
      const month = text ? MONTHS.indexOf(normalize(text)) : -1;
      if (month >= 0) months.push({ column, month: month + 1 });
    }
    if (months.length === 12) {
      const assigneeColumn = (months[0]?.column ?? 1) - 1;
      return { row, categoryColumn: assigneeColumn - 1, assigneeColumn, months };
    }
  }
  return null;
}

function cellText(grid: Grid, column: number, row: number): string {
  return grid.values.get(`${column}:${row}`)?.value?.trim() ?? '';
}

function columnIndex(letters: string): number {
  let index = 0;
  for (const char of letters) index = index * 26 + (char.charCodeAt(0) - 64);
  return index;
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .trim();
}
