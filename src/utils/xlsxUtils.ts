import * as XLSX from 'xlsx';
import { COL_KEYS, ColKey, SheetRow } from '../types/gridgit';
import { evaluateCellValue, parseNumeric } from './formulaEngine';
import { parseQuickDataInput } from './instantDataParser';

export function exportRepoToXlsx(
  filename: string,
  headers: string[],
  rows: SheetRow[],
  numericCols: ColKey[],
  percentCols: ColKey[]
) {
  const wsData: Record<string, XLSX.CellObject> = {};

  // Header row (row 1)
  COL_KEYS.forEach((col, cIdx) => {
    const addr = `${col}1`;
    wsData[addr] = { t: 's', v: headers[cIdx] ?? col };
  });

  // Data rows (row 2+)
  rows.forEach((row, rIdx) => {
    const excelRow = rIdx + 2;
    COL_KEYS.forEach((col) => {
      const addr = `${col}${excelRow}`;
      const raw = row.cells[col] ?? '';
      const evaluated = evaluateCellValue(rows, rIdx, col);

      if (raw.startsWith('=')) {
        const numVal = typeof evaluated === 'number' ? evaluated : parseNumeric(evaluated);
        wsData[addr] = {
          t: typeof evaluated === 'number' ? 'n' : 's',
          v: typeof evaluated === 'number' ? numVal : String(evaluated),
          f: raw.slice(1),
          z: percentCols.includes(col) ? '0.0%' : numericCols.includes(col) ? '$#,##0' : undefined,
        };
      } else if (numericCols.includes(col) || percentCols.includes(col)) {
        const numVal = parseNumeric(raw);
        wsData[addr] = {
          t: 'n',
          v: percentCols.includes(col) && Math.abs(numVal) > 1 ? numVal / 100 : numVal,
          z: percentCols.includes(col) ? '0.0%' : '$#,##0',
        };
      } else {
        wsData[addr] = { t: 's', v: raw };
      }
    });
  });

  const ws: XLSX.WorkSheet = {
    ...wsData,
    '!ref': `A1:G${rows.length + 1}`,
  };
  ws['!cols'] = [
    { wch: 24 },
    { wch: 16 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'GridGit_Model');
  const safeName = filename.replace(/[^a-z0-9_-]/gi, '_').toLowerCase();
  XLSX.writeFile(wb, `${safeName}.xlsx`);
}

export async function importSpreadsheetFile(
  file: File
): Promise<{
  headers: [string, string, string, string, string, string, string];
  rows: SheetRow[];
  numericCols?: ColKey[];
  percentCols?: ColKey[];
  primaryValueCol?: ColKey;
  secondaryValueCol?: ColKey;
}> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'json' || ext === 'txt') {
    const text = await file.text();
    const parsed = parseQuickDataInput(text);
    if (!parsed || parsed.rows.length === 0) {
      throw new Error(`Could not detect tabular rows or key-value numbers in ${file.name}.`);
    }
    return {
      headers: parsed.headers,
      rows: parsed.rows,
      numericCols: parsed.numericCols,
      percentCols: parsed.percentCols,
      primaryValueCol: parsed.primaryValueCol,
      secondaryValueCol: parsed.secondaryValueCol,
    };
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('No worksheets found in the uploaded file.');
  }
  const ws = wb.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(ws, {
    header: 1,
    raw: false,
    defval: '',
  });

  if (aoa.length < 2) {
    throw new Error('Uploaded file must include a header row and at least one data row.');
  }

  const rawHeaders = aoa[0];
  const headers: [string, string, string, string, string, string, string] = [
    String(rawHeaders[0] || 'Line Item'),
    String(rawHeaders[1] || 'Region'),
    String(rawHeaders[2] || 'Owner'),
    String(rawHeaders[3] || 'Revenue ($)'),
    String(rawHeaders[4] || 'Cost ($)'),
    String(rawHeaders[5] || 'Margin %'),
    String(rawHeaders[6] || 'Status'),
  ];

  const rows: SheetRow[] = aoa
    .slice(1, 51)
    .filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''))
    .map((row, idx) => {
      const cells = {} as Record<ColKey, string>;
      COL_KEYS.forEach((col, cIdx) => {
        const ref = `${col}${idx + 2}`;
        const sheetCell = ws[ref];
        if (sheetCell && sheetCell.f) {
          cells[col] = `=${sheetCell.f}`;
        } else {
          cells[col] = String(row[cIdx] ?? '').trim();
        }
      });
      return {
        id: `imp-row-${Date.now()}-${idx}`,
        cells,
      };
    });

  return { headers, rows };
}
