import { COL_KEYS, ColKey, GridRepo, SheetRow } from '../types/gridgit';
import { evaluateCellValue, parseNumeric } from './formulaEngine';

export type AggregationFn = 'sum' | 'avg' | 'count' | 'min' | 'max';
export type CurrencySymbol = '$' | '₹';

export interface BiWhatIfState {
  expanded: boolean;
  scaleValuesPct: number;
  targetLinePct: number;
}

export interface BiFilterState {
  dimensionFilter: string; // 'ALL' or specific category clicked
  region: string;
  status: string;
}

export interface BiDatum {
  idx: number;
  label: string;
  value: number;
  absValue: number;
  compareValue: number; // Secondary measure or dataset average for Barbell/Scatter
  cumulativeValue: number;
  gap: number;
  gapPct: number;
  sharePct: number;
  startDeg: number;
  endDeg: number;
  color: string;
  rowCount: number;
  zScore: number;
}

export interface BiModelSummary {
  items: BiDatum[];
  ranked: BiDatum[];
  total: number;
  average: number;
  highest: BiDatum | null;
  lowest: BiDatum | null;
  variancePct: number;
  maxAbs: number;
  maxCompare: number;
  maxCumulative: number;
  targetLineValue: number;
  hasSecondaryMeasure: boolean;
  measureLabel: string;
  compareLabel: string;
  dimensionLabel: string;
  insights: {
    pie: string;
    barbell: string;
    verticalBar: string;
    rankedBar: string;
    donut: string;
    line: string;
    area: string;
    radar: string;
    scatter: string;
    treemap: string;
    heatmap: string;
  };
}

export const BI_PALETTE = [
  '#4F46E5',
  '#0F172A',
  '#F59E0B',
  '#059669',
  '#0284C7',
  '#D97706',
  '#64748B',
  '#E11D48',
];

function applyAgg(values: number[], agg: AggregationFn): number {
  if (values.length === 0) return 0;
  switch (agg) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'count':
      return values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
  }
}

export function formatBiMetric(
  val: number,
  currency: CurrencySymbol,
  isPercent: boolean,
  isCount = false,
  compact = false
): string {
  if (isCount) return `${Math.round(val)}`;
  if (isPercent) return `${val.toFixed(1)}%`;
  if (compact) {
    const sign = val < 0 ? '-' : '';
    const abs = Math.abs(val);
    if (abs >= 1_000_000) return `${sign}${currency}${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}${currency}${(abs / 1_000).toFixed(1)}k`;
    return `${sign}${currency}${Math.round(abs)}`;
  }
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.abs(val));
  return `${val < 0 ? '-' : ''}${currency}${formatted}`;
}

export function buildBiModel(
  repo: GridRepo,
  rows: SheetRow[],
  dimensionCol: ColKey,
  yCol: ColKey,
  compareCol: ColKey | 'AVG',
  aggregation: AggregationFn,
  filters: BiFilterState,
  whatIf: BiWhatIfState,
  currency: CurrencySymbol
): BiModelSummary {
  const isYPercent = repo.percentCols.includes(yCol);
  const isComparePercent = compareCol !== 'AVG' && repo.percentCols.includes(compareCol);
  const isCount = aggregation === 'count';

  // Filter rows first (Interactive Cross-Filters)
  const filteredWithIndex = rows
    .map((row, rIdx) => ({ row, rIdx }))
    .filter(({ row }) => {
      if (filters.region !== 'ALL' && (row.cells.B || '') !== filters.region) return false;
      if (filters.status !== 'ALL' && (row.cells.G || '') !== filters.status) return false;
      if (
        filters.dimensionFilter !== 'ALL' &&
        (row.cells[dimensionCol] || 'Unassigned') !== filters.dimensionFilter
      ) {
        return false;
      }
      return true;
    });

  // Group by dimensionCol
  const groups = new Map<string, { yVals: number[]; cVals: number[] }>();

  filteredWithIndex.forEach(({ row, rIdx }) => {
    const dimKey = (row.cells[dimensionCol] || '').trim() || `Row ${rIdx + 1}`;
    const rawY = row.cells[yCol] ?? '';
    const evalY = evaluateCellValue(rows, rIdx, yCol);
    let yVal = typeof evalY === 'number' ? evalY : parseNumeric(evalY);
    if (isYPercent && (rawY.startsWith('=') || (Math.abs(yVal) <= 1 && yVal !== 0))) {
      yVal *= 100;
    }

    // Apply Scale Values % slider
    if (!isYPercent && whatIf.scaleValuesPct !== 0) {
      yVal = yVal * (1 + whatIf.scaleValuesPct / 100);
    }

    let cVal = 0;
    if (compareCol !== 'AVG') {
      const rawC = row.cells[compareCol] ?? '';
      const evalC = evaluateCellValue(rows, rIdx, compareCol);
      cVal = typeof evalC === 'number' ? evalC : parseNumeric(evalC);
      if (isComparePercent && (rawC.startsWith('=') || (Math.abs(cVal) <= 1 && cVal !== 0))) {
        cVal *= 100;
      }
      if (!isComparePercent && whatIf.targetLinePct !== 0) {
        cVal = cVal * (1 + whatIf.targetLinePct / 100);
      }
    }

    const entry = groups.get(dimKey) || { yVals: [], cVals: [] };
    entry.yVals.push(yVal);
    entry.cVals.push(cVal);
    groups.set(dimKey, entry);
  });

  const rawItems = Array.from(groups.entries()).map(([label, data], idx) => {
    const value = applyAgg(data.yVals, aggregation);
    const compareValue =
      compareCol === 'AVG' ? 0 : applyAgg(data.cVals, aggregation);
    return {
      idx,
      label,
      value,
      absValue: Math.max(0, Math.abs(value)),
      compareValue,
      rowCount: data.yVals.length,
      color: BI_PALETTE[idx % BI_PALETTE.length],
    };
  });

  const total = rawItems.reduce((acc, i) => acc + i.value, 0);
  const average = rawItems.length > 0 ? total / rawItems.length : 0;
  const thresholdAvg = average * (1 + whatIf.targetLinePct / 100);

  // Compute standard deviation for scatter/heatmap Z-scores
  const varianceSq =
    rawItems.length > 0
      ? rawItems.reduce((acc, i) => acc + Math.pow(i.value - average, 2), 0) / rawItems.length
      : 0;
  const stdDev = Math.sqrt(varianceSq) || 1;

  const positiveSum = rawItems.reduce((acc, i) => acc + i.absValue, 0);
  let cumulativeDeg = 0;
  let runningTotal = 0;

  const items: BiDatum[] = rawItems.map((item) => {
    const compareValue = compareCol === 'AVG' ? thresholdAvg : item.compareValue;
    runningTotal += item.value;
    const share = positiveSum > 0 ? item.absValue / positiveSum : 0;
    const startDeg = cumulativeDeg;
    const sweepDeg = share * 360;
    cumulativeDeg += sweepDeg;
    const gap = item.value - compareValue;
    const gapPct = compareValue !== 0 ? (gap / Math.abs(compareValue)) * 100 : 0;

    return {
      ...item,
      compareValue,
      cumulativeValue: runningTotal,
      gap,
      gapPct,
      sharePct: share * 100,
      startDeg,
      endDeg: startDeg + sweepDeg,
      zScore: (item.value - average) / stdDev,
    };
  });

  const ranked = [...items].sort((a, b) => b.value - a.value);
  const highest = ranked[0] ?? null;
  const lowest = ranked[ranked.length - 1] ?? null;

  const maxAbs = Math.max(1, ...items.map((i) => i.absValue));
  const maxCompare = Math.max(1, ...items.map((i) => Math.max(i.absValue, Math.abs(i.compareValue))));
  const maxCumulative = Math.max(1, ...items.map((i) => Math.abs(i.cumulativeValue)));

  const totalCompare = items.reduce((acc, i) => acc + i.compareValue, 0);
  const variancePct =
    totalCompare !== 0
      ? ((total - totalCompare) / Math.abs(totalCompare)) * 100
      : highest && lowest && average !== 0
      ? ((highest.value - lowest.value) / Math.abs(average)) * 100
      : 0;

  const measureLabel = repo.headers[COL_KEYS.indexOf(yCol)] || yCol;
  const compareLabel =
    compareCol === 'AVG'
      ? whatIf.targetLinePct !== 0
        ? `Target (${whatIf.targetLinePct >= 0 ? '+' : ''}${whatIf.targetLinePct}%)`
        : 'Dataset Avg'
      : repo.headers[COL_KEYS.indexOf(compareCol)] || compareCol;
  const dimensionLabel = repo.headers[COL_KEYS.indexOf(dimensionCol)] || dimensionCol;

  const widestGap = [...items].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0];
  const topTwoShare = ranked.slice(0, 2).reduce((a, b) => a + b.sharePct, 0);

  const insights = {
    pie: highest
      ? `${highest.label} holds ${highest.sharePct.toFixed(1)}% of total ${measureLabel.toLowerCase()}.`
      : 'Add rows to inspect percentage distribution.',
    barbell: widestGap
      ? `${widestGap.label} shows the widest gap (${widestGap.gap >= 0 ? '+' : ''}${formatBiMetric(
          widestGap.gap,
          currency,
          isYPercent,
          isCount,
          true
        )} vs ${compareLabel}).`
      : 'Compare two measures or item vs average.',
    verticalBar:
      highest && lowest
        ? `${highest.label} (${formatBiMetric(highest.value, currency, isYPercent, isCount, true)}) outperforms ${lowest.label} by ${(
            highest.value / Math.max(1, Math.abs(lowest.value))
          ).toFixed(1)}x.`
        : 'Comparing values across categories.',
    rankedBar:
      ranked.length >= 2
        ? `Top 2 ${dimensionLabel.toLowerCase()}s account for ${topTwoShare.toFixed(1)}% of combined ${measureLabel.toLowerCase()}.`
        : 'Sorted highest to lowest ranking.',
    donut: `Combined ${measureLabel.toLowerCase()} totals ${formatBiMetric(
      isYPercent ? average : total,
      currency,
      isYPercent,
      isCount,
      true
    )} across ${items.length} segments.`,
    line:
      items.length >= 2
        ? `${
            items[items.length - 1].value >= items[0].value ? 'Upward' : 'Downward'
          } shift of ${formatBiMetric(
            items[items.length - 1].value - items[0].value,
            currency,
            isYPercent,
            isCount,
            true
          )} from ${items[0].label} to ${items[items.length - 1].label}.`
        : 'Progression across rows.',
    area: `Cumulative ${measureLabel.toLowerCase()} builds to ${formatBiMetric(
      runningTotal,
      currency,
      isYPercent,
      isCount,
      true
    )}.`,
    radar: highest
      ? `Shape peaks on ${highest.label} (${((highest.absValue / maxAbs) * 100).toFixed(0)}% of axis max).`
      : 'Multi-axis category shape.',
    scatter: items.some((i) => Math.abs(i.zScore) > 1.2)
      ? `Outlier detected: ${
          items.find((i) => Math.abs(i.zScore) > 1.2)?.label
        } sits >1.2σ from the mean.`
      : `Values cluster evenly around mean (${formatBiMetric(average, currency, isYPercent, isCount, true)}).`,
    treemap: highest
      ? `Largest block ${highest.label} occupies ${highest.sharePct.toFixed(1)}% of visual area.`
      : 'Hierarchical share blocks.',
    heatmap: widestGap
      ? `Peak intensity on ${highest?.label || '—'}; widest variance on ${widestGap.label}.`
      : 'Intensity matrix across categories and metrics.',
  };

  return {
    items,
    ranked,
    total,
    average,
    highest,
    lowest,
    variancePct,
    maxAbs,
    maxCompare,
    maxCumulative,
    targetLineValue: thresholdAvg,
    hasSecondaryMeasure: compareCol !== 'AVG',
    measureLabel,
    compareLabel,
    dimensionLabel,
    insights,
  };
}
