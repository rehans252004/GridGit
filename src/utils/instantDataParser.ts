import { COL_KEYS, ColKey, SheetRow } from '../types/gridgit';
import { parseNumeric } from './formulaEngine';

export interface ParsedInstantData {
  headers: [string, string, string, string, string, string, string];
  rows: SheetRow[];
  numericCols: ColKey[];
  percentCols: ColKey[];
  activeColCount: number;
  labelCol: ColKey;
  primaryValueCol: ColKey;
  secondaryValueCol?: ColKey;
  summaryText: string;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((s) => s.trim());
  }
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function isNumericToken(val: string): boolean {
  if (!val || !val.trim()) return false;
  const cleaned = val.trim().replace(/[$₹€£,\s%]/g, '');
  if (!cleaned) return false;
  return /^[-+]?\d*\.?\d+(?:[kKmMbB])?$/.test(cleaned);
}

function cleanNumericString(val: string): string {
  const raw = val.trim().replace(/[$₹€£,\s]/g, '');
  const suffixMatch = /^([-+]?\d*\.?\d+)([kKmMbB])$/.exec(raw);
  if (suffixMatch) {
    const num = Number(suffixMatch[1]);
    const unit = suffixMatch[2].toLowerCase();
    const mult = unit === 'k' ? 1_000 : unit === 'm' ? 1_000_000 : 1_000_000_000;
    return String(Math.round(num * mult));
  }
  if (raw.endsWith('%')) {
    return raw.slice(0, -1);
  }
  return raw;
}

export function detectColumnsFromRows(
  rows: SheetRow[],
  existingHeaders?: string[]
): { numericCols: ColKey[]; percentCols: ColKey[]; activeColCount: number } {
  const numericCols: ColKey[] = [];
  const percentCols: ColKey[] = [];
  let maxUsedCol = 1;

  COL_KEYS.forEach((col, cIdx) => {
    let nonEmpty = 0;
    let numericHits = 0;
    let percentHits = 0;

    rows.forEach((r) => {
      const v = (r.cells[col] ?? '').trim();
      if (!v) return;
      nonEmpty++;
      if (v.startsWith('=')) {
        numericHits++;
        if (
          v.includes('/D') ||
          v.includes('/C') ||
          v.includes('/B') ||
          (existingHeaders?.[cIdx] || '').includes('%')
        ) {
          percentHits++;
        }
      } else if (v.endsWith('%') && isNumericToken(v)) {
        numericHits++;
        percentHits++;
      } else if (isNumericToken(v)) {
        numericHits++;
      }
    });

    if (nonEmpty > 0) {
      maxUsedCol = Math.max(maxUsedCol, cIdx + 1);
      if (numericHits / nonEmpty >= 0.6) {
        if (percentHits > 0 || (existingHeaders?.[cIdx] || '').includes('%')) {
          percentCols.push(col);
        } else {
          numericCols.push(col);
        }
      }
    }
  });

  return {
    numericCols: numericCols.length > 0 ? numericCols : ['D'],
    percentCols,
    activeColCount: Math.max(3, maxUsedCol),
  };
}

function parseJsonInput(trimmed: string): ParsedInstantData | null {
  if (!(trimmed.startsWith('[') || trimmed.startsWith('{'))) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object') {
      const firstKeys = Object.keys(parsed[0]).slice(0, 7);
      if (firstKeys.length < 2) return null;

      // Identify string keys vs numeric keys
      const strKeys = firstKeys.filter((k) => typeof parsed[0][k] === 'string');
      const numKeys = firstKeys.filter((k) => typeof parsed[0][k] === 'number' || isNumericToken(String(parsed[0][k] ?? '')));

      const labelKey = strKeys[0] || firstKeys[0];
      const groupKey = strKeys[1] || '';
      const ownerKey = strKeys[2] || '';
      const val1Key = numKeys[0] || firstKeys[1];
      const val2Key = numKeys[1] || '';
      const statusKey = strKeys[3] || '';

      const headers: [string, string, string, string, string, string, string] = [
        labelKey,
        groupKey || 'Segment',
        ownerKey || 'Owner',
        val1Key,
        val2Key || 'Target / Cost',
        val2Key ? 'Variance %' : 'Share %',
        statusKey || 'Status',
      ];

      const totalExpr = `SUM(D2:D${parsed.length + 1})`;
      const rows: SheetRow[] = parsed.slice(0, 50).map((item, idx) => {
        const excelRow = idx + 2;
        const v1 = cleanNumericString(String(item[val1Key] ?? '0'));
        const v2 = val2Key ? cleanNumericString(String(item[val2Key] ?? '0')) : String(Math.round(parseNumeric(v1) * 0.85));
        return {
          id: `json-row-${idx}-${Date.now()}`,
          cells: {
            A: String(item[labelKey] ?? `Item ${idx + 1}`),
            B: groupKey ? String(item[groupKey] ?? 'General') : 'JSON Import',
            C: ownerKey ? String(item[ownerKey] ?? 'Analyst') : 'Elena Vance',
            D: v1,
            E: v2,
            F: val2Key ? `=(D${excelRow}-E${excelRow})/D${excelRow}` : `=D${excelRow}/${totalExpr}`,
            G: statusKey ? String(item[statusKey] ?? 'On Track') : 'On Track',
          },
        };
      });

      return {
        headers,
        rows,
        numericCols: ['D', 'E'],
        percentCols: ['F'],
        activeColCount: 7,
        labelCol: 'A',
        primaryValueCol: 'D',
        secondaryValueCol: 'E',
        summaryText: `Parsed JSON array (${rows.length} records) · Measures: ${headers[3]}, ${headers[4]}`,
      };
    }

    if (!Array.isArray(parsed) && typeof parsed === 'object' && parsed !== null) {
      const entries = Object.entries(parsed).filter(([, v]) => isNumericToken(String(v)));
      if (entries.length === 0) return null;
      const totalExpr = `SUM(D2:D${entries.length + 1})`;
      const rows: SheetRow[] = entries.slice(0, 50).map(([k, v], idx) => {
        const excelRow = idx + 2;
        const numStr = cleanNumericString(String(v));
        return {
          id: `json-obj-${idx}-${Date.now()}`,
          cells: {
            A: k,
            B: 'JSON Key',
            C: 'Elena Vance',
            D: numStr,
            E: String(Math.round(parseNumeric(numStr) * 0.9)),
            F: `=D${excelRow}/${totalExpr}`,
            G: 'On Track',
          },
        };
      });
      return {
        headers: ['Category', 'Group', 'Owner', 'Value', 'Baseline', 'Share %', 'Status'],
        rows,
        numericCols: ['D', 'E'],
        percentCols: ['F'],
        activeColCount: 7,
        labelCol: 'A',
        primaryValueCol: 'D',
        secondaryValueCol: 'E',
        summaryText: `Parsed JSON object (${rows.length} entries)`,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function parseQuickDataInput(rawText: string): ParsedInstantData | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // 0. Try JSON format
  const jsonParsed = parseJsonInput(trimmed);
  if (jsonParsed) return jsonParsed;

  // 1. Comparison Header + Pairs e.g. "Q1 vs Q2 — Sales: 70k vs 92k, Marketing: 45k vs 38k"
  let periodA = 'Baseline';
  let periodB = 'Actual';
  let bodyText = trimmed;
  const headerPrefixMatch = /^([^:\n—-]+?)\s+vs\.?\s+([^:\n—-]+?)\s*[—–-]+\s*(.+)$/is.exec(trimmed);
  if (headerPrefixMatch) {
    periodA = headerPrefixMatch[1].trim();
    periodB = headerPrefixMatch[2].trim();
    bodyText = headerPrefixMatch[3].trim();
  }

  const comparisonTokens = bodyText
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const compPairs: Array<{ label: string; valA: string; valB: string }> = [];
  for (const token of comparisonTokens) {
    const m = /^(.+?)\s*[:=]\s*([$₹€£+-]?[\d,.]+[kKmMbB]?%?)\s+(?:vs\.?|to|->|\/)\s+([$₹€£+-]?[\d,.]+[kKmMbB]?%?)$/i.exec(
      token
    );
    if (m) {
      compPairs.push({
        label: m[1].trim(),
        valA: cleanNumericString(m[2]),
        valB: cleanNumericString(m[3]),
      });
    }
  }

  if (compPairs.length > 0) {
    const rows: SheetRow[] = compPairs.map((p, idx) => {
      const excelRow = idx + 2;
      const aNum = parseNumeric(p.valA);
      const bNum = parseNumeric(p.valB);
      return {
        id: `comp-row-${idx}-${Date.now()}`,
        cells: {
          A: p.label,
          B: 'Comparison',
          C: 'Active Sheet',
          D: p.valA,
          E: p.valB,
          F: `=(E${excelRow}-D${excelRow})/D${excelRow}`,
          G: bNum >= aNum ? 'Above Plan' : 'Below Plan',
        },
      };
    });

    return {
      headers: ['Category', 'Group', 'Owner', periodA, periodB, 'Change %', 'Status'],
      rows,
      numericCols: ['D', 'E'],
      percentCols: ['F'],
      activeColCount: 7,
      labelCol: 'A',
      primaryValueCol: 'E',
      secondaryValueCol: 'D',
      summaryText: `Detected ${rows.length} comparison pairs (${periodA} vs ${periodB}) · Barbell ready`,
    };
  }

  // 2. Single Key: Value or Key = Value pairs (supports 45k, $1.2M, ₹50,000)
  const rawLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const hasColonOrEquals = /[:=]/.test(trimmed) && !trimmed.startsWith('=');
  const looksLikePairs =
    hasColonOrEquals &&
    (rawLines.length === 1 ||
      rawLines.every((line) => /^[^,;\t|]+[:=]\s*[$₹€£+-]?[\d,.]+[kKmMbB]?%?$/.test(line)));

  if (looksLikePairs) {
    const tokens = trimmed
      .split(/[\n,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const pairs: Array<{ label: string; value: string }> = [];
    for (const token of tokens) {
      const m = /^(.+?)\s*[:=]\s*([$₹€£+-]?[\d,.]+[kKmMbB]?%?)$/.exec(token);
      if (m) {
        pairs.push({ label: m[1].trim(), value: cleanNumericString(m[2]) });
      }
    }

    if (pairs.length > 0) {
      const avgVal =
        pairs.reduce((acc, p) => acc + parseNumeric(p.value), 0) / Math.max(1, pairs.length);
      const totalExpr = `SUM(D2:D${pairs.length + 1})`;
      const rows: SheetRow[] = pairs.map((p, idx) => {
        const excelRow = idx + 2;
        const num = parseNumeric(p.value);
        return {
          id: `instant-row-${idx}-${Date.now()}`,
          cells: {
            A: p.label,
            B: 'Core Segment',
            C: 'Active Sheet',
            D: p.value,
            E: String(Math.round(avgVal)),
            F: `=D${excelRow}/${totalExpr}`,
            G: num >= avgVal ? 'Above Avg' : 'Below Avg',
          },
        };
      });

      return {
        headers: ['Category', 'Segment', 'Owner', 'Amount', 'Benchmark Avg', 'Share %', 'Status'],
        rows,
        numericCols: ['D', 'E'],
        percentCols: ['F'],
        activeColCount: 7,
        labelCol: 'A',
        primaryValueCol: 'D',
        secondaryValueCol: 'E',
        summaryText: `Detected ${rows.length} categories · All 11 charts synced`,
      };
    }
  }

  // 3. Delimited CSV, TSV, Pipe, or Space-separated tabular text
  const firstLine = rawLines[0] || '';
  const delimiter = firstLine.includes('\t')
    ? '\t'
    : firstLine.includes('|')
    ? '|'
    : firstLine.includes(',')
    ? ','
    : firstLine.includes(';')
    ? ';'
    : /\s{2,}/.test(firstLine)
    ? '  '
    : ' ';

  const parsedMatrix = rawLines
    .map((line) =>
      delimiter === '  '
        ? line.split(/\s{2,}/).map((s) => s.trim())
        : delimiter === ' '
        ? line.split(/\s+/).map((s) => s.trim())
        : splitDelimitedLine(line, delimiter)
    )
    .filter((cells) => cells.some((c) => c !== ''));

  if (parsedMatrix.length === 0) return null;

  const firstRowNumericCount = parsedMatrix[0].filter((c) => isNumericToken(c)).length;
  const hasHeaderRow = parsedMatrix.length > 1 && firstRowNumericCount === 0;

  const rawHeaders = hasHeaderRow ? parsedMatrix[0] : [];
  const dataRows = hasHeaderRow ? parsedMatrix.slice(1) : parsedMatrix;
  if (dataRows.length === 0) return null;

  const colCount = Math.min(7, Math.max(...dataRows.map((r) => r.length)));

  if (colCount === 2) {
    const labelHeader = rawHeaders[0] || 'Category';
    const valueHeader = rawHeaders[1] || 'Value';
    const avgVal =
      dataRows.reduce((acc, cols) => acc + parseNumeric(cleanNumericString(cols[1] || '0')), 0) /
      Math.max(1, dataRows.length);
    const totalExpr = `SUM(D2:D${dataRows.length + 1})`;

    const rows: SheetRow[] = dataRows.slice(0, 50).map((cols, idx) => {
      const excelRow = idx + 2;
      const val = cleanNumericString(cols[1] || '0');
      return {
        id: `instant-csv-${idx}-${Date.now()}`,
        cells: {
          A: cols[0] || `Item ${idx + 1}`,
          B: 'Imported',
          C: 'Active Sheet',
          D: val,
          E: String(Math.round(avgVal)),
          F: `=D${excelRow}/${totalExpr}`,
          G: parseNumeric(val) >= avgVal ? 'Above Avg' : 'On Track',
        },
      };
    });

    return {
      headers: [labelHeader, 'Segment', 'Owner', valueHeader, 'Benchmark Avg', 'Share %', 'Status'],
      rows,
      numericCols: ['D', 'E'],
      percentCols: ['F'],
      activeColCount: 7,
      labelCol: 'A',
      primaryValueCol: 'D',
      secondaryValueCol: 'E',
      summaryText: `Detected ${rows.length} rows · Label: ${labelHeader} · Measure: ${valueHeader}`,
    };
  }

  const headers: [string, string, string, string, string, string, string] = [
    rawHeaders[0] || 'Category',
    rawHeaders[1] || 'Region',
    rawHeaders[2] || 'Owner',
    rawHeaders[3] || 'Measure 1',
    rawHeaders[4] || 'Measure 2',
    rawHeaders[5] || 'Variance %',
    rawHeaders[6] || 'Status',
  ];

  const rows: SheetRow[] = dataRows.slice(0, 50).map((cols, idx) => {
    const cells = {} as Record<ColKey, string>;
    COL_KEYS.forEach((col, cIdx) => {
      const rawVal = cols[cIdx] ?? '';
      cells[col] =
        isNumericToken(rawVal) && !rawVal.endsWith('%') ? cleanNumericString(rawVal) : rawVal;
    });
    return {
      id: `instant-tbl-${idx}-${Date.now()}`,
      cells,
    };
  });

  const detected = detectColumnsFromRows(rows, headers);
  const primaryValueCol = detected.numericCols[0] || detected.percentCols[0] || 'D';
  const secondaryValueCol = detected.numericCols[1];

  return {
    headers,
    rows,
    numericCols: detected.numericCols,
    percentCols: detected.percentCols,
    activeColCount: detected.activeColCount,
    labelCol: 'A',
    primaryValueCol,
    secondaryValueCol,
    summaryText: `Detected ${rows.length} rows · ${detected.numericCols.length + detected.percentCols.length} numeric measure(s)`,
  };
}

export const SAMPLE_DATA_PRESETS = [
  {
    name: 'Monthly Expenses',
    text: 'Housing: 2400, Groceries: 850, Cloud & SaaS: 620, Marketing: 1450, Travel: 980, Utilities: 340, Operations: 1120',
  },
  {
    name: 'Target vs Actual (Barbell)',
    text: 'Target vs Actual — Cloud Infra: 240k vs 215k, Paid Marketing: 120k vs 148k, R&D Core: 310k vs 292k, Customer Success: 165k vs 152k, EMEA Sales: 280k vs 325k',
  },
  {
    name: 'Product Sales',
    text: `Product Line, Region, Owner, Revenue, Operating Cost, Profit Margin %, Status
Enterprise Cloud, North America, Marcus Chen, 540000, 310000, =(D2-E2)/D2, Approved
AI Analytics Suite, EMEA, Elena Vance, 420000, 245000, =(D3-E3)/D3, Approved
Security Gateway, North America, Priya Nair, 315000, 198000, =(D4-E4)/D4, On Track
Edge Telemetry, APAC, Marcus Chen, 260000, 205000, =(D5-E5)/D5, Needs Review
University Licenses, LATAM, Prof. David Miller, 185000, 72000, =(D6-E6)/D6, Verified`,
  },
];
