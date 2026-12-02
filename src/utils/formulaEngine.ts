import { COL_KEYS, ColKey, SheetRow } from '../types/gridgit';

export function parseCellCoord(coord: string): { col: ColKey; rowIndex: number } | null {
  const match = /^([A-G])(\d+)$/i.exec(coord.trim());
  if (!match) return null;
  const col = match[1].toUpperCase() as ColKey;
  const excelRow = parseInt(match[2], 10);
  if (excelRow < 2) return null;
  return { col, rowIndex: excelRow - 2 };
}

export function formatCoord(col: ColKey, rowIndex: number): string {
  return `${col}${rowIndex + 2}`;
}

export function parseNumeric(raw: string | number | undefined): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[$,%\s,]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function expandRange(startCoord: string, endCoord: string): Array<{ col: ColKey; rowIndex: number }> {
  const start = parseCellCoord(startCoord);
  const end = parseCellCoord(endCoord);
  if (!start || !end) return [];
  const colStart = COL_KEYS.indexOf(start.col);
  const colEnd = COL_KEYS.indexOf(end.col);
  const minCol = Math.min(colStart, colEnd);
  const maxCol = Math.max(colStart, colEnd);
  const minRow = Math.min(start.rowIndex, end.rowIndex);
  const maxRow = Math.max(start.rowIndex, end.rowIndex);
  const coords: Array<{ col: ColKey; rowIndex: number }> = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      coords.push({ col: COL_KEYS[c], rowIndex: r });
    }
  }
  return coords;
}

// Safe recursive-descent arithmetic evaluator (never uses eval or Function)
function evaluateArithmetic(expr: string): number {
  let pos = 0;
  const str = expr.replace(/\s+/g, '');

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < str.length && (str[pos] === '+' || str[pos] === '-')) {
      const op = str[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < str.length && (str[pos] === '*' || str[pos] === '/')) {
      const op = str[pos++];
      const right = parseFactor();
      if (op === '*') {
        val = val * right;
      } else {
        val = right === 0 ? 0 : val / right;
      }
    }
    return val;
  }

  function parseFactor(): number {
    if (str[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (str[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (str[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (str[pos] === ')') pos++;
      return val;
    }
    const start = pos;
    while (pos < str.length && /[\d.]/.test(str[pos])) {
      pos++;
    }
    if (start === pos) return 0;
    const num = Number(str.slice(start, pos));
    return Number.isFinite(num) ? num : 0;
  }

  if (!str) return 0;
  const result = parseExpression();
  return Number.isFinite(result) ? result : 0;
}

export function evaluateCellValue(
  rows: SheetRow[],
  rowIndex: number,
  col: ColKey,
  visited = new Set<string>()
): string | number {
  const row = rows[rowIndex];
  if (!row) return '';
  const raw = row.cells[col] ?? '';
  if (!raw.startsWith('=')) {
    return raw;
  }

  const key = `${col}${rowIndex + 2}`;
  if (visited.has(key)) return 0;
  const nextVisited = new Set(visited);
  nextVisited.add(key);

  const formulaBody = raw.slice(1).trim();

  // Handle IF(cond, trueVal, falseVal)
  const ifMatch = /^IF\(([^,]+),([^,]+),([^)]+)\)$/i.exec(formulaBody);
  if (ifMatch) {
    const [, condRaw, trueRaw, falseRaw] = ifMatch;
    const compMatch = /^([A-G]\d+|\d+(?:\.\d+)?)\s*(>=|<=|>|<|=)\s*([A-G]\d+|\d+(?:\.\d+)?)$/i.exec(
      condRaw.trim()
    );
    if (compMatch) {
      const resolveOperand = (token: string): number => {
        const coord = parseCellCoord(token);
        if (coord) return parseNumeric(evaluateCellValue(rows, coord.rowIndex, coord.col, nextVisited));
        return parseNumeric(token);
      };
      const left = resolveOperand(compMatch[1]);
      const right = resolveOperand(compMatch[3]);
      let passed = false;
      switch (compMatch[2]) {
        case '>':
          passed = left > right;
          break;
        case '<':
          passed = left < right;
          break;
        case '>=':
          passed = left >= right;
          break;
        case '<=':
          passed = left <= right;
          break;
        case '=':
          passed = left === right;
          break;
      }
      const chosen = (passed ? trueRaw : falseRaw).trim().replace(/^["']|["']$/g, '');
      return chosen;
    }
  }

  // Handle SUMIFS(sumRange, critRange, "criteria")
  const sumifsMatch = /^SUMIFS\(\s*([A-G]\d+:[A-G]\d+)\s*,\s*([A-G]\d+:[A-G]\d+)\s*,\s*"([^"]*)"\s*\)$/i.exec(
    formulaBody
  );
  if (sumifsMatch) {
    const [sStart, sEnd] = sumifsMatch[1].split(':');
    const [cStart, cEnd] = sumifsMatch[2].split(':');
    const criteria = sumifsMatch[3].toLowerCase();
    const sumCells = expandRange(sStart, sEnd);
    const critCells = expandRange(cStart, cEnd);
    let total = 0;
    for (let i = 0; i < Math.min(sumCells.length, critCells.length); i++) {
      const critVal = String(evaluateCellValue(rows, critCells[i].rowIndex, critCells[i].col, nextVisited))
        .trim()
        .toLowerCase();
      if (critVal === criteria) {
        total += parseNumeric(evaluateCellValue(rows, sumCells[i].rowIndex, sumCells[i].col, nextVisited));
      }
    }
    return total;
  }

  // Replace aggregate functions SUM/AVERAGE/MIN/MAX/COUNT
  let expanded = formulaBody.replace(
    /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(\s*([A-G]\d+)\s*:\s*([A-G]\d+)\s*\)/gi,
    (_m, fnName: string, startC: string, endC: string) => {
      const coords = expandRange(startC, endC);
      const nums = coords.map((c) =>
        parseNumeric(evaluateCellValue(rows, c.rowIndex, c.col, nextVisited))
      );
      if (nums.length === 0) return '0';
      const fn = fnName.toUpperCase();
      if (fn === 'SUM') return String(nums.reduce((a, b) => a + b, 0));
      if (fn === 'AVERAGE' || fn === 'AVG') return String(nums.reduce((a, b) => a + b, 0) / nums.length);
      if (fn === 'MIN') return String(Math.min(...nums));
      if (fn === 'MAX') return String(Math.max(...nums));
      if (fn === 'COUNT') return String(nums.length);
      return '0';
    }
  );

  // Replace cell references like D2, E4
  expanded = expanded.replace(/\b([A-G])(\d+)\b/gi, (_m, colChar: string, rowStr: string) => {
    const c = colChar.toUpperCase() as ColKey;
    const rIdx = parseInt(rowStr, 10) - 2;
    if (rIdx < 0 || rIdx >= rows.length) return '0';
    const val = evaluateCellValue(rows, rIdx, c, nextVisited);
    return String(parseNumeric(val));
  });

  // Evaluate pure arithmetic safely
  if (/^[0-9.+\-*/()\s]+$/.test(expanded)) {
    return evaluateArithmetic(expanded);
  }

  return raw;
}

export function formatCellDisplay(
  raw: string,
  evaluated: string | number,
  col: ColKey,
  numericCols: ColKey[],
  percentCols: ColKey[]
): string {
  if (percentCols.includes(col)) {
    const num = typeof evaluated === 'number' ? evaluated : parseNumeric(evaluated);
    // If someone typed 24.5 directly vs 0.245 from =(D2-E2)/D2
    const pct = raw.startsWith('=') ? num * 100 : Math.abs(num) <= 1 && num !== 0 ? num * 100 : num;
    return `${pct.toFixed(1)}%`;
  }
  if (numericCols.includes(col)) {
    const num = typeof evaluated === 'number' ? evaluated : parseNumeric(evaluated);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(num);
  }
  return String(evaluated);
}

export interface CellDiffInfo {
  changed: boolean;
  oldDisplay: string;
  newDisplay: string;
}

export interface RowDiffInfo {
  status: 'unchanged' | 'modified' | 'added' | 'removed';
  cellDiffs: Partial<Record<ColKey, CellDiffInfo>>;
}

export function computeVersionDiff(
  baselineRows: SheetRow[],
  currentRows: SheetRow[],
  numericCols: ColKey[],
  percentCols: ColKey[]
): {
  rowDiffs: Map<string, RowDiffInfo>;
  removedRows: SheetRow[];
  changedCellCount: number;
  addedCount: number;
  removedCount: number;
} {
  const rowDiffs = new Map<string, RowDiffInfo>();
  const baseById = new Map(baselineRows.map((r) => [r.id, r]));
  const currById = new Map(currentRows.map((r) => [r.id, r]));

  let changedCellCount = 0;
  let addedCount = 0;

  currentRows.forEach((row, rIdx) => {
    const baseRow = baseById.get(row.id);
    if (!baseRow) {
      addedCount++;
      rowDiffs.set(row.id, { status: 'added', cellDiffs: {} });
      return;
    }

    const baseIdx = baselineRows.findIndex((b) => b.id === row.id);
    const cellDiffs: Partial<Record<ColKey, CellDiffInfo>> = {};
    let rowModified = false;

    for (const col of COL_KEYS) {
      const oldRaw = baseRow.cells[col] ?? '';
      const newRaw = row.cells[col] ?? '';
      const oldEval = evaluateCellValue(baselineRows, baseIdx, col);
      const newEval = evaluateCellValue(currentRows, rIdx, col);
      const oldDisp = formatCellDisplay(oldRaw, oldEval, col, numericCols, percentCols);
      const newDisp = formatCellDisplay(newRaw, newEval, col, numericCols, percentCols);

      if (oldRaw !== newRaw || oldDisp !== newDisp) {
        rowModified = true;
        changedCellCount++;
        cellDiffs[col] = {
          changed: true,
          oldDisplay: oldDisp,
          newDisplay: newDisp,
        };
      }
    }

    rowDiffs.set(row.id, {
      status: rowModified ? 'modified' : 'unchanged',
      cellDiffs,
    });
  });

  const removedRows = baselineRows.filter((b) => !currById.has(b.id));

  return {
    rowDiffs,
    removedRows,
    changedCellCount,
    addedCount,
    removedCount: removedRows.length,
  };
}
