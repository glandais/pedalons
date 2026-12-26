/**
 * A CSV file meant to be opened in a spreadsheet (docs/LEDGER_*.md API-342): UTF-8 with its byte
 * order mark (Excel reads accents from it), CRLF line ends, every field quoted.
 */

const BOM = '\uFEFF'

// A spreadsheet runs a cell that starts with one of these, full-width forms included, even after
// spaces or invisible characters (zero-width, soft hyphen, control) or inside quotes; a leading
// tab or line break is skipped the same way.
const FORMULA_START = /^(?:[\t\r\n]|[\s\p{C}]*[=+\-@＝＋－＠])/u

/** One quoted field: a would-be formula gets an apostrophe, line breaks become spaces. */
export function csvCell(value: string): string {
  const inert = FORMULA_START.test(value) ? `'${value}` : value
  return `"${inert.replace(/\r\n|\r|\n/g, ' ').replace(/"/g, '""')}"`
}

/** The whole file, the header being the first of `rows`. */
export function toCsv(rows: string[][], separator: ';' | ','): string {
  return BOM + rows.map((row) => `${row.map(csvCell).join(separator)}\r\n`).join('')
}
