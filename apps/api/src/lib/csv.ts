/** UTF-8 BOM so Microsoft Excel detects Arabic text without garbling it. */
const UTF8_BOM = "\uFEFF";

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  // Prevent CSV formula injection in Excel/Sheets and quote cells containing special chars.
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return UTF8_BOM + lines.join("\r\n");
}
