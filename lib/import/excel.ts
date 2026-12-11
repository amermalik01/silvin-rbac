// lib/import/excel.ts
// Browser-side Excel help for imports: make the template, read a filled-in file,
// and check every row in plain words before anything is sent anywhere.

import * as XLSX from "xlsx";

import { MAX_CELL_LENGTH, type ImportColumn, type ImportRow, type ImportRowProblem, type ImportTemplate } from "@/types/import";

export { checkRows } from "@/lib/import/check";

export const ACCEPTED_FILES = ".xlsx,.xls,.csv";
const ACCEPTED_EXT = /\.(xlsx|xls|csv)$/i;

const DATA_SHEET = "Fill in here";
const HELP_SHEET = "How to fill it in";

const normalise = (text: string) => text.toLowerCase().replace(/[^a-z0-9%]/g, "");

/* -------------------------------------------------------------------- template */

/** Downloads the template: one sheet with the headers to fill in, one explaining each column. */
export function downloadTemplate(template: ImportTemplate): void {
  const book = XLSX.utils.book_new();

  const data = XLSX.utils.aoa_to_sheet([template.columns.map((c) => c.label)]);
  data["!cols"] = template.columns.map((c) => ({ wch: Math.max(14, c.label.length + 4, (c.example ?? "").length + 2) }));
  XLSX.utils.book_append_sheet(book, data, DATA_SHEET);

  const help = XLSX.utils.aoa_to_sheet([
    ["Column", "Must fill in?", "Example", "What to put"],
    ...template.columns.map((c) => [c.label, c.required ? "Yes" : "No", c.example ?? "", helpText(c)]),
    [],
    ["Tips"],
    ["Fill in the first sheet only, one row per record, starting on row 2."],
    ["Don't change or move the headers in row 1."],
    ["Dates: write them as year-month-day, e.g. 2026-03-14, or as 14/03/2026."],
    ["Yes/No columns: write Yes or No."],
  ]);
  help["!cols"] = [{ wch: 28 }, { wch: 14 }, { wch: 26 }, { wch: 70 }];
  XLSX.utils.book_append_sheet(book, help, HELP_SHEET);

  XLSX.writeFile(book, `${template.fileName} - template.xlsx`);
}

function helpText(column: ImportColumn): string {
  const kind =
    column.kind === "number" ? "A number, no currency sign."
    : column.kind === "date" ? "A date."
    : column.kind === "email" ? "An email address."
    : column.kind === "yesno" ? "Yes or No."
    : "";
  const max = column.maxLength ?? MAX_CELL_LENGTH;
  const length = max < MAX_CELL_LENGTH ? `${max} characters at most.` : "";
  return [column.hint, kind, length].filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------- read a file */

/** A column in the file that won't be imported: not in the template, or with no header at all. */
export interface IgnoredColumn {
  /** Spreadsheet letter, e.g. "H". */
  letter: string;
  /** Its header, or null when the header cell is empty. */
  header: string | null;
  /** Rows that have something in this column. */
  rows: number[];
}

export type ReadResult =
  | { ok: true; rows: ImportRow[]; missingColumns: string[]; ignoredColumns: IgnoredColumn[] }
  | { ok: false; message: string };

/** Reads the first sheet (or the "Fill in here" sheet) and lines its columns up with the template. */
export async function readImportFile(file: File, template: ImportTemplate): Promise<ReadResult> {
  if (!ACCEPTED_EXT.test(file.name)) {
    return { ok: false, message: "That isn't an Excel file. Please choose the template you downloaded (.xlsx)." };
  }

  let book: XLSX.WorkBook;
  try {
    book = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  } catch {
    return { ok: false, message: "We couldn't open that file. Save it again in Excel and try once more." };
  }

  const sheetName = book.SheetNames.includes(DATA_SHEET) ? DATA_SHEET : book.SheetNames[0];
  const sheet = sheetName ? book.Sheets[sheetName] : undefined;
  if (!sheet) return { ok: false, message: "The file has no sheets in it." };

  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, dateNF: "yyyy-mm-dd", defval: "" });
  const headerIndex = grid.findIndex((r) => r.some((cell) => String(cell).trim() !== ""));
  if (headerIndex < 0) return { ok: false, message: "The file is empty. Fill in the template and choose it again." };

  const headers = grid[headerIndex].map((h) => String(h).trim());
  const position = new Map<string, number>();
  headers.forEach((h, i) => {
    if (h && !position.has(normalise(h))) position.set(normalise(h), i);
  });

  const used = new Set(template.columns.map((c) => position.get(normalise(c.label))).filter((i): i is number => i !== undefined));
  const missingColumns = template.columns.filter((c) => c.required && !position.has(normalise(c.label))).map((c) => c.label);

  // Every column we won't read, with the rows that have something in it, so the person knows what is left behind.
  const ignored = new Map<number, IgnoredColumn>();
  const ignore = (index: number) => {
    if (!ignored.has(index)) {
      const header = headers[index] ?? "";
      ignored.set(index, { letter: XLSX.utils.encode_col(index), header: header || null, rows: [] });
    }
    return ignored.get(index) as IgnoredColumn;
  };
  headers.forEach((h, i) => {
    if (h && !used.has(i) && normalise(h) !== "whattofix") ignore(i);
  });

  const rows: ImportRow[] = [];
  grid.slice(headerIndex + 1).forEach((cells, i) => {
    const values: Record<string, string> = {};
    let empty = true;

    template.columns.forEach((c) => {
      const at = position.get(normalise(c.label));
      const value = at === undefined ? "" : String(cells[at] ?? "").trim();
      if (value) empty = false;
      values[c.label] = value;
    });

    const rowNumber = headerIndex + i + 2;
    cells.forEach((cell, at) => {
      if (used.has(at) || String(cell ?? "").trim() === "") return;
      if (normalise(headers[at] ?? "") === "whattofix") return;
      ignore(at).rows.push(rowNumber);
      empty = false;
    });

    if (!empty) rows.push({ rowNumber, values });
  });

  const ignoredColumns = [...ignored.entries()].sort(([a], [b]) => a - b).map(([, c]) => c);
  return { ok: true, rows, missingColumns, ignoredColumns };
}

/* ---------------------------------------------------------- download the problems */

/**
 * The whole file back, with a "What to fix" column filled in on the rows that need it,
 * ready to correct and import again. (Imports are all-or-nothing, so the whole file goes in again.)
 */
export function downloadRowsToFix(template: ImportTemplate, rows: ImportRow[], problems: ImportRowProblem[]): void {
  const byRow = new Map<number, string>();
  problems.forEach((p) => byRow.set(p.rowNumber, byRow.has(p.rowNumber) ? `${byRow.get(p.rowNumber)}; ${p.message}` : p.message));
  const labels = template.columns.map((c) => c.label);

  const sheet = XLSX.utils.aoa_to_sheet([
    [...labels, "What to fix"],
    ...rows.map((r) => [...labels.map((l) => r.values[l] ?? ""), byRow.get(r.rowNumber) ?? ""]),
  ]);
  sheet["!cols"] = [...labels.map((l) => ({ wch: Math.max(14, l.length + 4) })), { wch: 60 }];

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, DATA_SHEET);
  XLSX.writeFile(book, `${template.fileName} - with what to fix.xlsx`);
}
