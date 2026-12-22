import { escapeCsvCell } from './utils';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function triggerBlobDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Downloads a UTF-8 BOM CSV file so Microsoft Excel renders Bangla Unicode cleanly. */
export function downloadCsvSheet(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) =>
      row
        .map((cell) =>
          escapeCsvCell(
            cell == null || typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean'
              ? cell
              : String(cell)
          )
        )
        .join(',')
    ),
  ];
  triggerBlobDownload(
    filename.endsWith('.csv') ? filename : `${filename}.csv`,
    `\uFEFF${csvLines.join('\r\n')}`,
    'text/csv;charset=utf-8'
  );
}

/**
 * Downloads an Excel-compatible .xls spreadsheet (HTML table format with UTF-8).
 * Requires zero third-party packages and opens cleanly in Excel, LibreOffice, and Google Sheets.
 */
export function downloadExcelSheet(
  filename: string,
  sheetTitle: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const thead = `<tr>${headers
    .map((h) => `<th style="background:#0E5A61;color:#FFFFFF;font-weight:bold;border:1px solid #99B0B8;padding:6px 8px;text-align:left;">${escapeHtml(h)}</th>`)
    .join('')}</tr>`;
  const tbody = rows
    .map(
      (r, idx) =>
        `<tr style="background:${idx % 2 === 0 ? '#FFFFFF' : '#F4F7F8'};">${r
          .map((cell) => `<td style="border:1px solid #D4DEE1;padding:5px 8px;">${escapeHtml(cell)}</td>`)
          .join('')}</tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(sheetTitle)}</title>
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(sheetTitle.slice(0, 31))}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body>
<table>
<thead>
<tr><th colspan="${Math.max(1, headers.length)}" style="font-size:14pt;font-weight:bold;padding:8px;text-align:left;">${escapeHtml(sheetTitle)}</th></tr>
${thead}
</thead>
<tbody>${tbody}</tbody>
</table>
</body>
</html>`;

  triggerBlobDownload(
    filename.endsWith('.xls') ? filename : `${filename}.xls`,
    html,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

export interface ExcelWorkbookSection {
  heading?: string;
  headers: string[];
  rows: Array<Array<unknown>>;
  footerRow?: Array<unknown>;
}

/**
 * Downloads a multi-section Excel-compatible .xls summary report (UTF-8 HTML table format).
 * Supports KPI summaries, trend tables, totals rows, metadata lines, and Bangla Unicode cleanly.
 */
export function downloadStructuredExcelWorkbook(
  filename: string,
  title: string,
  metadataLines: string[],
  sections: ExcelWorkbookSection[],
  footerNote?: string
): void {
  const maxCols = Math.max(
    1,
    ...sections.map((s) => Math.max(s.headers.length, ...(s.rows.map((r) => r.length))))
  );

  const metaHtml = metadataLines
    .map(
      (line) =>
        `<tr><td colspan="${maxCols}" style="font-size:10pt;color:#526B73;padding:2px 8px;">${escapeHtml(line)}</td></tr>`
    )
    .join('');

  const sectionsHtml = sections
    .map((sec) => {
      const heading = sec.heading
        ? `<tr><th colspan="${maxCols}" style="font-size:11pt;font-weight:bold;background:#E6F1F2;color:#0E5A61;padding:6px 8px;text-align:left;border:1px solid #99B0B8;">${escapeHtml(sec.heading)}</th></tr>`
        : '';
      const thead = `<tr>${sec.headers
        .map(
          (h) =>
            `<th style="background:#0E5A61;color:#FFFFFF;font-weight:bold;border:1px solid #99B0B8;padding:6px 8px;text-align:left;">${escapeHtml(h)}</th>`
        )
        .join('')}</tr>`;
      const tbody = sec.rows
        .map(
          (r, idx) =>
            `<tr style="background:${idx % 2 === 0 ? '#FFFFFF' : '#F4F7F8'};">${r
              .map((cell) => `<td style="border:1px solid #D4DEE1;padding:5px 8px;">${escapeHtml(cell)}</td>`)
              .join('')}</tr>`
        )
        .join('');
      const tfoot = sec.footerRow
        ? `<tr style="background:#E6F1F2;font-weight:bold;">${sec.footerRow
            .map((cell) => `<td style="border:1px solid #99B0B8;padding:6px 8px;font-weight:bold;">${escapeHtml(cell)}</td>`)
            .join('')}</tr>`
        : '';
      return `<tr><td colspan="${maxCols}" style="height:10px;border:none;"></td></tr>${heading}${thead}${tbody}${tfoot}`;
    })
    .join('');

  const footerHtml = footerNote
    ? `<tr><td colspan="${maxCols}" style="height:12px;border:none;"></td></tr><tr><td colspan="${maxCols}" style="font-size:9pt;color:#526B73;padding:4px 8px;border-top:1px solid #D4DEE1;">${escapeHtml(footerNote)}</td></tr>`
    : '';

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(title.slice(0, 31))}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
</head>
<body>
<table style="border-collapse:collapse;">
<tbody>
<tr><th colspan="${maxCols}" style="font-size:15pt;font-weight:bold;color:#0A4349;padding:8px;text-align:left;">${escapeHtml(title)}</th></tr>
${metaHtml}
${sectionsHtml}
${footerHtml}
</tbody>
</table>
</body>
</html>`;

  triggerBlobDownload(
    filename.endsWith('.xls') ? filename : `${filename}.xls`,
    html,
    'application/vnd.ms-excel;charset=utf-8'
  );
}

