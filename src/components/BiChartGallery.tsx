import React, { useState } from 'react';
import {
  Download,
  Maximize2,
  X,
  PieChart as PieIcon,
  BarChart3,
  ListOrdered,
  CircleDot,
  TrendingUp,
  Activity,
  Radar,
  ScatterChart,
  LayoutGrid,
  Grid3X3,
  GitCommitHorizontal,
  Layers,
  GitMerge,
  Filter,
  Pin,
} from 'lucide-react';
import {
  BiModelSummary,
  CurrencySymbol,
  formatBiMetric,
} from '../utils/biAggregation';
import { AllBiChartKind, exportBiChartPng } from '../utils/biChartExport';
import { PresentationTheme } from '../types/gridgit';

export const ALL_BI_CHART_ORDER: AllBiChartKind[] = [
  'pie',
  'donut',
  'barbell',
  'vertical-bar',
  'ranked-bar',
  'stacked-bar',
  'line',
  'area',
  'waterfall',
  'funnel',
  'radar',
  'scatter',
  'treemap',
  'heatmap',
];

interface BiChartGalleryProps {
  model: BiModelSummary;
  currency: CurrencySymbol;
  isPercent: boolean;
  isCount: boolean;
  activeDimensionFilter: string;
  onCrossFilterDimension: (label: string) => void;
  columnsCount?: 2 | 3;
  pinnedCharts?: AllBiChartKind[];
  onTogglePinChart?: (kind: AllBiChartKind) => void;
  singleChartKind?: AllBiChartKind;
  presentationTheme?: PresentationTheme;
  hideKpiStrip?: boolean;
}

export interface ChartMeta {
  kind: AllBiChartKind;
  title: string;
  insight: string;
  icon: React.ReactNode;
}

export const BiChartGallery: React.FC<BiChartGalleryProps> = ({
  model,
  currency,
  isPercent,
  isCount,
  activeDimensionFilter,
  onCrossFilterDimension,
  columnsCount = 2,
  pinnedCharts = [],
  onTogglePinChart,
  singleChartKind,
  presentationTheme,
  hideKpiStrip = false,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredWfIdx, setHoveredWfIdx] = useState<number | null>(null);
  const [expandedChart, setExpandedChart] = useState<AllBiChartKind | null>(null);

  const accentColor =
    presentationTheme === 'emerald_growth'
      ? '#059669'
      : presentationTheme === 'slate_minimal'
      ? '#334155'
      : '#4F46E5';
  const primaryDark =
    presentationTheme === 'emerald_growth'
      ? '#064E3B'
      : presentationTheme === 'slate_minimal'
      ? '#1E293B'
      : '#0F172A';

  const fmt = (v: number, compact = false) =>
    formatBiMetric(v, currency, isPercent, isCount, compact);

  const describePieSlice = (
    cx: number,
    cy: number,
    rOuter: number,
    rInner: number,
    startDeg: number,
    endDeg: number
  ) => {
    const sweep = endDeg - startDeg;
    if (sweep <= 0.1) return '';
    const clampedEnd = sweep >= 359.9 ? startDeg + 359.9 : endDeg;
    const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
    const x1 = cx + rOuter * Math.cos(rad(startDeg));
    const y1 = cy + rOuter * Math.sin(rad(startDeg));
    const x2 = cx + rOuter * Math.cos(rad(clampedEnd));
    const y2 = cy + rOuter * Math.sin(rad(clampedEnd));
    const largeArc = clampedEnd - startDeg > 180 ? 1 : 0;

    if (rInner <= 0) {
      return `M ${cx} ${cy} L ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    }
    const x3 = cx + rInner * Math.cos(rad(clampedEnd));
    const y3 = cy + rInner * Math.sin(rad(clampedEnd));
    const x4 = cx + rInner * Math.cos(rad(startDeg));
    const y4 = cy + rInner * Math.sin(rad(startDeg));
    return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4} ${y4} Z`;
  };

  const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? i : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  };

  const chartDefinitions: Record<AllBiChartKind, ChartMeta> = {
    pie: {
      kind: 'pie',
      title: 'Pie Chart (% Share)',
      insight: model.insights.pie,
      icon: <PieIcon className="w-3.5 h-3.5 text-[#F59E0B]" />,
    },
    donut: {
      kind: 'donut',
      title: 'Donut Ring Breakdown',
      insight: model.insights.donut,
      icon: <CircleDot className="w-3.5 h-3.5 text-[#4F46E5]" />,
    },
    barbell: {
      kind: 'barbell',
      title: `Barbell Gap (${model.compareLabel} vs ${model.measureLabel})`,
      insight: model.insights.barbell,
      icon: <GitCommitHorizontal className="w-3.5 h-3.5 text-[#4F46E5]" />,
    },
    'vertical-bar': {
      kind: 'vertical-bar',
      title: 'Vertical Bar Chart',
      insight: model.insights.verticalBar,
      icon: <BarChart3 className="w-3.5 h-3.5 text-[#0F172A]" />,
    },
    'ranked-bar': {
      kind: 'ranked-bar',
      title: 'Horizontal Ranked Leaderboard',
      insight: model.insights.rankedBar,
      icon: <ListOrdered className="w-3.5 h-3.5 text-[#059669]" />,
    },
    'stacked-bar': {
      kind: 'stacked-bar',
      title: 'Stacked Part-to-Whole Bar',
      insight: model.insights.stackedBar,
      icon: <Layers className="w-3.5 h-3.5 text-[#4F46E5]" />,
    },
    line: {
      kind: 'line',
      title: 'Line Trend Progression',
      insight: model.insights.line,
      icon: <TrendingUp className="w-3.5 h-3.5 text-[#4F46E5]" />,
    },
    area: {
      kind: 'area',
      title: 'Cumulative Area Volume',
      insight: model.insights.area,
      icon: <Activity className="w-3.5 h-3.5 text-[#059669]" />,
    },
    waterfall: {
      kind: 'waterfall',
      title: 'Waterfall Variance Bridge',
      insight: model.insights.waterfall,
      icon: <GitMerge className="w-3.5 h-3.5 text-[#059669]" />,
    },
    funnel: {
      kind: 'funnel',
      title: 'Conversion Funnel',
      insight: model.insights.funnel,
      icon: <Filter className="w-3.5 h-3.5 text-[#F59E0B]" />,
    },
    radar: {
      kind: 'radar',
      title: 'Radar Performance Shape',
      insight: model.insights.radar,
      icon: <Radar className="w-3.5 h-3.5 text-[#F59E0B]" />,
    },
    scatter: {
      kind: 'scatter',
      title: 'Scatter & Outlier Bubble Plot',
      insight: model.insights.scatter,
      icon: <ScatterChart className="w-3.5 h-3.5 text-[#0284C7]" />,
    },
    treemap: {
      kind: 'treemap',
      title: 'Treemap Proportional Blocks',
      insight: model.insights.treemap,
      icon: <LayoutGrid className="w-3.5 h-3.5 text-[#0F172A]" />,
    },
    heatmap: {
      kind: 'heatmap',
      title: 'Intensity Heatmap Matrix',
      insight: model.insights.heatmap,
      icon: <Grid3X3 className="w-3.5 h-3.5 text-[#4F46E5]" />,
    },
  };

  const renderChartBody = (kind: AllBiChartKind, large = false) => {
    const items = model.items;
    const ranked = model.ranked;
    if (items.length === 0) {
      return (
        <div className="h-44 flex items-center justify-center text-xs text-slate-400">
          No matching records for active filter.
        </div>
      );
    }

    const svgH = large ? 'h-80' : 'h-44';

    switch (kind) {
      case 'pie':
      case 'donut': {
        const isDonut = kind === 'donut';
        return (
          <div className={`flex items-center gap-3 ${large ? 'justify-center gap-8' : ''}`}>
            <svg viewBox="0 0 160 160" className={large ? 'w-64 h-64 shrink-0' : 'w-36 h-36 shrink-0'}>
              {items.map((item) => {
                const active = hoveredIdx === item.idx || activeDimensionFilter === item.label;
                const d = describePieSlice(
                  80,
                  80,
                  active ? 73 : 67,
                  isDonut ? 41 : 0,
                  item.startDeg,
                  item.endDeg
                );
                if (!d) return null;
                const midDeg = (item.startDeg + item.endDeg) / 2;
                const midRad = ((midDeg - 90) * Math.PI) / 180;
                const labelR = isDonut ? 54 : 44;
                const lx = 80 + labelR * Math.cos(midRad);
                const ly = 80 + labelR * Math.sin(midRad);
                return (
                  <g key={item.label}>
                    <path
                      d={d}
                      fill={item.color}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      opacity={hoveredIdx !== null && !active ? 0.55 : 1}
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoveredIdx(item.idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => onCrossFilterDimension(item.label)}
                    />
                    {!isDonut && item.sharePct >= 8.5 && (
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        className="fill-white text-[8px] font-mono font-bold pointer-events-none select-none"
                      >
                        {item.sharePct.toFixed(0)}%
                      </text>
                    )}
                  </g>
                );
              })}
              {isDonut && (
                <>
                  <text x={80} y={76} textAnchor="middle" className="fill-slate-400 text-[9px]">
                    {hoveredIdx !== null && items[hoveredIdx]
                      ? items[hoveredIdx].label.slice(0, 11)
                      : isPercent
                      ? 'Avg'
                      : 'Total'}
                  </text>
                  <text
                    x={80}
                    y={92}
                    textAnchor="middle"
                    className="fill-[#0F172A] text-[11px] font-bold font-mono tabular-nums"
                  >
                    {hoveredIdx !== null && items[hoveredIdx]
                      ? fmt(items[hoveredIdx].value, true)
                      : fmt(isPercent ? model.average : model.total, true)}
                  </text>
                </>
              )}
            </svg>
            <div className={`flex-1 min-w-0 space-y-1 overflow-y-auto ${large ? 'max-h-64' : 'max-h-36'}`}>
              {items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                  className={`w-full flex items-center justify-between text-[11px] px-1.5 py-0.5 rounded cursor-pointer ${
                    hoveredIdx === item.idx || activeDimensionFilter === item.label
                      ? 'bg-indigo-50 text-[#0F172A] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="font-mono tabular-nums ml-1 shrink-0">
                    {item.sharePct.toFixed(1)}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'barbell': {
        return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4F46E5]" />
                  {model.compareLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                  {model.measureLabel}
                </span>
              </div>
              <span>Gap</span>
            </div>
            <div className={`space-y-2 overflow-y-auto ${large ? 'max-h-72' : 'max-h-40'}`}>
              {items.map((item) => {
                const pos1 = Math.max(2, (Math.max(0, item.compareValue) / model.maxCompare) * 86);
                const pos2 = Math.max(2, (item.absValue / model.maxCompare) * 86);
                const leftPct = Math.min(pos1, pos2);
                const spanPct = Math.max(1.5, Math.abs(pos2 - pos1));
                const isPositive = item.value >= item.compareValue;

                return (
                  <button
                    key={item.label}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(item.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onCrossFilterDimension(item.label)}
                    className={`w-full text-left rounded px-1.5 py-1 transition-colors cursor-pointer ${
                      hoveredIdx === item.idx || activeDimensionFilter === item.label
                        ? 'bg-indigo-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-medium text-[#0F172A] truncate pr-2">{item.label}</span>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          isPositive ? 'text-[#059669]' : 'text-red-600'
                        }`}
                      >
                        {item.gap >= 0 ? '+' : ''}
                        {fmt(item.gap, true)} ({item.gapPct >= 0 ? '+' : ''}
                        {item.gapPct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="relative h-4 flex items-center">
                      <div className="w-full h-0.5 bg-slate-200 rounded-full" />
                      <div
                        className={`absolute h-1 rounded-full transition-all duration-300 ${
                          isPositive ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ left: `${leftPct}%`, width: `${spanPct}%` }}
                      />
                      <span
                        title={`${model.compareLabel}: ${fmt(item.compareValue, true)}`}
                        className="absolute w-3 h-3 rounded-full bg-[#4F46E5] ring-2 ring-white -translate-x-1/2 transition-all duration-300"
                        style={{ left: `${pos1}%` }}
                      />
                      <span
                        title={`${model.measureLabel}: ${fmt(item.value, true)}`}
                        className={`absolute w-3 h-3 rounded-full ring-2 ring-white -translate-x-1/2 transition-all duration-300 ${
                          isPositive ? 'bg-[#059669]' : 'bg-[#F59E0B]'
                        }`}
                        style={{ left: `${pos2}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      case 'vertical-bar': {
        const targetY = 146 - Math.min(1, Math.abs(model.targetLineValue) / model.maxAbs) * 120;
        return (
          <svg viewBox="0 0 340 180" className={`w-full ${svgH} overflow-visible`}>
            {[0, 0.5, 1].map((t, i) => {
              const y = 146 - t * 120;
              return (
                <g key={i}>
                  <line x1={34} y1={y} x2={332} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text
                    x={30}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[9px] font-mono tabular-nums"
                  >
                    {fmt(model.maxAbs * t, true)}
                  </text>
                </g>
              );
            })}
            <line
              x1={34}
              y1={targetY}
              x2={332}
              y2={targetY}
              stroke="#F59E0B"
              strokeDasharray="4 3"
              strokeWidth={1.2}
            />
            {items.map((item, i) => {
              const slotW = (332 - 38) / items.length;
              const cx = 38 + i * slotW + slotW / 2;
              const barW = Math.min(28, slotW * 0.62);
              const h = Math.max(3, (item.absValue / model.maxAbs) * 120);
              const active = hoveredIdx === item.idx || activeDimensionFilter === item.label;
              return (
                <g
                  key={item.label}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                >
                  <rect
                    x={cx - barW / 2}
                    y={146 - h}
                    width={barW}
                    height={h}
                    rx={3}
                    fill={item.value < 0 ? '#DC2626' : item.color}
                    opacity={hoveredIdx !== null && !active ? 0.55 : 1}
                    className="transition-all duration-300"
                  />
                  <text
                    x={cx}
                    y={146 - h - 4}
                    textAnchor="middle"
                    className="fill-[#0F172A] text-[8px] font-mono font-semibold tabular-nums"
                  >
                    {fmt(item.value, true)}
                  </text>
                  <text x={cx} y={163} textAnchor="middle" className="fill-slate-500 text-[8.5px]">
                    {item.label.length > 8 ? `${item.label.slice(0, 7)}…` : item.label}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }

      case 'ranked-bar': {
        return (
          <div className={`space-y-2 overflow-y-auto ${large ? 'max-h-72' : 'max-h-44'}`}>
            {ranked.map((item, rankIdx) => {
              const widthPct = Math.max(4, (item.absValue / model.maxAbs) * 100);
              const active = hoveredIdx === item.idx || activeDimensionFilter === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                  className={`w-full text-left rounded px-1.5 py-1 transition-colors cursor-pointer ${
                    active ? 'bg-indigo-50 ring-1 ring-[#4F46E5]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1 gap-2">
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="font-mono text-[10px] font-bold text-slate-400">
                        #{rankIdx + 1}
                      </span>
                      <span className="font-medium text-[#0F172A] truncate">{item.label}</span>
                    </span>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums shrink-0">
                      {fmt(item.value, true)} · {item.sharePct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className="h-full rounded-sm transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: item.value < 0 ? '#DC2626' : item.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        );
      }

      case 'stacked-bar': {
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
              {model.stackedLegend.map((seg) => (
                <span key={seg.name} className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate max-w-[90px]">{seg.name}</span>
                </span>
              ))}
            </div>
            <svg viewBox="0 0 340 165" className={`w-full ${large ? 'h-72' : 'h-40'} overflow-visible`}>
              {[0, 0.5, 1].map((t, i) => {
                const y = 136 - t * 112;
                return (
                  <g key={i}>
                    <line x1={34} y1={y} x2={332} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text
                      x={30}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 text-[9px] font-mono tabular-nums"
                    >
                      {fmt(model.maxStackedTotal * t, true)}
                    </text>
                  </g>
                );
              })}
              {items.map((item, i) => {
                const slotW = (332 - 38) / items.length;
                const cx = 38 + i * slotW + slotW / 2;
                const barW = Math.min(28, slotW * 0.62);
                const active = hoveredIdx === item.idx || activeDimensionFilter === item.label;
                let curY = 136;
                const segTotal = item.stackedSegments.reduce((a, s) => a + s.value, 0);
                return (
                  <g
                    key={item.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(item.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onCrossFilterDimension(item.label)}
                  >
                    {item.stackedSegments.map((seg, sIdx) => {
                      const h = (seg.value / model.maxStackedTotal) * 112;
                      if (h <= 0.5) return null;
                      curY -= h;
                      return (
                        <rect
                          key={`${item.label}-${sIdx}`}
                          x={cx - barW / 2}
                          y={curY}
                          width={barW}
                          height={h}
                          fill={seg.color}
                          stroke="#FFFFFF"
                          strokeWidth={0.8}
                          opacity={hoveredIdx !== null && !active ? 0.55 : 1}
                        />
                      );
                    })}
                    <text
                      x={cx}
                      y={Math.max(12, curY - 4)}
                      textAnchor="middle"
                      className="fill-[#0F172A] text-[8px] font-mono font-semibold tabular-nums"
                    >
                      {fmt(segTotal, true)}
                    </text>
                    <text x={cx} y={153} textAnchor="middle" className="fill-slate-500 text-[8.5px]">
                      {item.label.length > 8 ? `${item.label.slice(0, 7)}…` : item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      }

      case 'waterfall': {
        const steps = model.waterfallSteps;
        const wfMax = model.waterfallMax;
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#059669]" />
                Positive
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />
                Negative
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: primaryDark }} />
                Total / Base
              </span>
            </div>
            <svg viewBox="0 0 340 165" className={`w-full ${large ? 'h-72' : 'h-40'} overflow-visible`}>
              {[0, 0.5, 1].map((t, i) => {
                const y = 136 - t * 112;
                return (
                  <g key={i}>
                    <line x1={34} y1={y} x2={332} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                    <text
                      x={30}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 text-[9px] font-mono tabular-nums"
                    >
                      {fmt(wfMax * t, true)}
                    </text>
                  </g>
                );
              })}
              {steps.map((step, i) => {
                const slotW = (332 - 38) / Math.max(1, steps.length);
                const cx = 38 + i * slotW + slotW / 2;
                const barW = Math.min(26, slotW * 0.62);
                const yTop = 136 - (Math.max(0, step.start, step.end) / wfMax) * 112;
                const yBot = 136 - (Math.max(0, Math.min(step.start, step.end)) / wfMax) * 112;
                const h = Math.max(3, yBot - yTop);
                const fill =
                  step.kind === 'positive'
                    ? '#059669'
                    : step.kind === 'negative'
                    ? '#DC2626'
                    : step.kind === 'start'
                    ? accentColor
                    : primaryDark;

                const nextStep = steps[i + 1];
                const connectorY = 136 - (Math.max(0, step.end) / wfMax) * 112;
                const nextCx = 38 + (i + 1) * slotW + slotW / 2;

                return (
                  <g
                    key={`${step.label}-${i}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredWfIdx(i)}
                    onMouseLeave={() => setHoveredWfIdx(null)}
                  >
                    {nextStep && (
                      <line
                        x1={cx + barW / 2}
                        y1={connectorY}
                        x2={nextCx - barW / 2}
                        y2={connectorY}
                        stroke="#94A3B8"
                        strokeDasharray="2 2"
                        strokeWidth={1}
                      />
                    )}
                    <rect
                      x={cx - barW / 2}
                      y={yTop}
                      width={barW}
                      height={h}
                      rx={2.5}
                      fill={fill}
                      opacity={hoveredWfIdx !== null && hoveredWfIdx !== i ? 0.6 : 1}
                    />
                    <text
                      x={cx}
                      y={Math.max(11, yTop - 4)}
                      textAnchor="middle"
                      className="fill-[#0F172A] text-[7.5px] font-mono font-semibold tabular-nums"
                    >
                      {step.kind === 'positive' ? '+' : ''}
                      {fmt(step.delta, true)}
                    </text>
                    <text x={cx} y={153} textAnchor="middle" className="fill-slate-500 text-[8px]">
                      {step.label.length > 7 ? `${step.label.slice(0, 6)}…` : step.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      }

      case 'funnel': {
        const stages = model.funnelStages;
        return (
          <div className={`space-y-1.5 overflow-y-auto ${large ? 'max-h-72' : 'max-h-44'}`}>
            {stages.map((stage, idx) => {
              const widthPct = Math.max(24, stage.topPct);
              const active = hoveredIdx === stage.idx || activeDimensionFilter === stage.label;
              return (
                <button
                  key={stage.label}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(stage.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(stage.label)}
                  className={`w-full flex flex-col items-center py-0.5 rounded transition-colors cursor-pointer ${
                    active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div
                    className="h-7 rounded-md px-2.5 flex items-center justify-between text-white text-[11px] font-semibold transition-all duration-300 shadow-2xs"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: stage.color,
                      opacity: hoveredIdx !== null && !active ? 0.65 : 1,
                    }}
                  >
                    <span className="truncate pr-1.5">{stage.label}</span>
                    <span className="font-mono tabular-nums shrink-0 text-[10px]">
                      {fmt(stage.value, true)}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 tabular-nums mt-0.5">
                    {stage.topPct.toFixed(1)}% of top
                    {idx > 0 ? ` · ${stage.stepConversionPct.toFixed(0)}% step conv.` : ' · Top Stage'}
                  </div>
                </button>
              );
            })}
          </div>
        );
      }

      case 'line':
      case 'area': {
        const isArea = kind === 'area';
        const denom = isArea ? model.maxCumulative : model.maxAbs;
        const pts = items.map((item, i) => {
          const x =
            items.length === 1 ? 190 : 38 + (i / (items.length - 1)) * (330 - 38);
          const val = isArea ? Math.abs(item.cumulativeValue) : item.absValue;
          const y = 146 - (val / denom) * 120;
          return { x, y, item, val: isArea ? item.cumulativeValue : item.value };
        });
        const pathD = buildSmoothPath(pts);
        const areaD =
          pts.length > 0
            ? `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} 146 L ${pts[0].x.toFixed(1)} 146 Z`
            : '';
        const targetY = 146 - Math.min(1, Math.abs(model.targetLineValue) / model.maxAbs) * 120;

        return (
          <svg viewBox="0 0 340 180" className={`w-full ${svgH} overflow-visible`}>
            {[0, 0.5, 1].map((t, i) => {
              const y = 146 - t * 120;
              return (
                <g key={i}>
                  <line x1={34} y1={y} x2={332} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text
                    x={30}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[9px] font-mono tabular-nums"
                  >
                    {fmt(denom * t, true)}
                  </text>
                </g>
              );
            })}
            {!isArea && (
              <line
                x1={34}
                y1={targetY}
                x2={332}
                y2={targetY}
                stroke="#F59E0B"
                strokeDasharray="4 3"
                strokeWidth={1.3}
              />
            )}
            {isArea && areaD && (
              <path d={areaD} fill="rgba(5, 150, 105, 0.16)" />
            )}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke={isArea ? '#059669' : '#4F46E5'}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {pts.map(({ x, y, item }) => {
              const active = hoveredIdx === item.idx || activeDimensionFilter === item.label;
              return (
                <g
                  key={item.label}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={active ? 5.5 : 3.8}
                    fill="#FFFFFF"
                    stroke={isArea ? '#059669' : '#4F46E5'}
                    strokeWidth={2}
                  />
                  <text x={x} y={163} textAnchor="middle" className="fill-slate-500 text-[8.5px]">
                    {item.label.length > 8 ? `${item.label.slice(0, 7)}…` : item.label}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }

      case 'radar': {
        const subset = items.slice(0, 8);
        const cx = 160;
        const cy = 92;
        const radius = 64;
        if (subset.length < 3) {
          return (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              Radar shape requires at least 3 categories.
            </div>
          );
        }
        const polyPoints = subset
          .map((item, i) => {
            const ang = (i / subset.length) * Math.PI * 2 - Math.PI / 2;
            const dist = (item.absValue / model.maxCompare) * radius;
            return `${(cx + Math.cos(ang) * dist).toFixed(1)},${(cy + Math.sin(ang) * dist).toFixed(1)}`;
          })
          .join(' ');
        const compPoints = subset
          .map((item, i) => {
            const ang = (i / subset.length) * Math.PI * 2 - Math.PI / 2;
            const dist = (Math.abs(item.compareValue) / model.maxCompare) * radius;
            return `${(cx + Math.cos(ang) * dist).toFixed(1)},${(cy + Math.sin(ang) * dist).toFixed(1)}`;
          })
          .join(' ');

        return (
          <svg viewBox="0 0 320 185" className={`w-full ${svgH}`}>
            {[0.33, 0.66, 1].map((ring) => (
              <circle
                key={ring}
                cx={cx}
                cy={cy}
                r={radius * ring}
                fill="none"
                stroke="#E2E8F0"
                strokeDasharray="2 2"
              />
            ))}
            {subset.map((item, i) => {
              const ang = (i / subset.length) * Math.PI * 2 - Math.PI / 2;
              const lx = cx + Math.cos(ang) * (radius + 14);
              const ly = cy + Math.sin(ang) * (radius + 14);
              return (
                <g key={item.label}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx + Math.cos(ang) * radius}
                    y2={cy + Math.sin(ang) * radius}
                    stroke="#E2E8F0"
                  />
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor="middle"
                    className="fill-slate-600 text-[8.5px] font-medium"
                  >
                    {item.label.slice(0, 9)}
                  </text>
                </g>
              );
            })}
            <polygon
              points={compPoints}
              fill="rgba(245, 158, 11, 0.14)"
              stroke="#F59E0B"
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
            <polygon
              points={polyPoints}
              fill="rgba(79, 70, 229, 0.22)"
              stroke="#4F46E5"
              strokeWidth={2}
            />
            {subset.map((item, i) => {
              const ang = (i / subset.length) * Math.PI * 2 - Math.PI / 2;
              const dist = (item.absValue / model.maxCompare) * radius;
              const px = cx + Math.cos(ang) * dist;
              const py = cy + Math.sin(ang) * dist;
              return (
                <circle
                  key={`rd-${item.label}`}
                  cx={px}
                  cy={py}
                  r={3.5}
                  fill="#4F46E5"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                />
              );
            })}
          </svg>
        );
      }

      case 'scatter': {
        const avgX = 40 + (Math.abs(model.average) / model.maxCompare) * 280;
        const avgY = 148 - (Math.abs(model.average) / model.maxAbs) * 120;
        return (
          <svg viewBox="0 0 340 180" className={`w-full ${svgH} overflow-visible`}>
            <line x1={40} y1={148} x2={326} y2={148} stroke="#CBD5E1" />
            <line x1={40} y1={22} x2={40} y2={148} stroke="#CBD5E1" />
            <line x1={avgX} y1={22} x2={avgX} y2={148} stroke="#E2E8F0" strokeDasharray="3 3" />
            <line x1={40} y1={avgY} x2={326} y2={avgY} stroke="#E2E8F0" strokeDasharray="3 3" />
            <text x={183} y={168} textAnchor="middle" className="fill-slate-400 text-[9px]">
              {model.compareLabel} →
            </text>
            {items.map((item) => {
              const x = 44 + (Math.max(0, item.compareValue) / model.maxCompare) * 270;
              const y = 144 - (item.absValue / model.maxAbs) * 116;
              const r = 5 + (item.absValue / model.maxAbs) * 10;
              const active = hoveredIdx === item.idx || activeDimensionFilter === item.label;
              return (
                <g
                  key={item.label}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={active ? r + 2 : r}
                    fill={item.color}
                    opacity={hoveredIdx !== null && !active ? 0.45 : 0.85}
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  <text
                    x={x}
                    y={y - r - 3}
                    textAnchor="middle"
                    className="fill-[#0F172A] text-[8px] font-medium"
                  >
                    {item.label.slice(0, 9)}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }

      case 'treemap': {
        const topRow = ranked.slice(0, Math.ceil(ranked.length / 2));
        const botRow = ranked.slice(Math.ceil(ranked.length / 2));
        const topSum = Math.max(1, topRow.reduce((a, b) => a + b.sharePct, 0));
        const botSum = Math.max(1, botRow.reduce((a, b) => a + b.sharePct, 0));
        const topHeightPct = botRow.length > 0 ? Math.max(40, Math.min(72, (topSum / 100) * 100)) : 100;

        return (
          <div className={`flex flex-col gap-1 ${large ? 'h-72' : 'h-44'}`}>
            <div className="flex gap-1" style={{ height: `${topHeightPct}%` }}>
              {topRow.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(item.idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onCrossFilterDimension(item.label)}
                  style={{
                    width: `${(item.sharePct / topSum) * 100}%`,
                    backgroundColor: item.color,
                  }}
                  className="rounded-md p-2 text-left text-white flex flex-col justify-between overflow-hidden transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <span className="text-[11px] font-semibold truncate">{item.label}</span>
                  <span className="text-[10px] font-mono tabular-nums opacity-95 truncate">
                    {fmt(item.value, true)} · {item.sharePct.toFixed(0)}%
                  </span>
                </button>
              ))}
            </div>
            {botRow.length > 0 && (
              <div className="flex gap-1 flex-1">
                {botRow.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(item.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onCrossFilterDimension(item.label)}
                    style={{
                      width: `${(item.sharePct / botSum) * 100}%`,
                      backgroundColor: item.color,
                    }}
                    className="rounded-md p-2 text-left text-white flex flex-col justify-between overflow-hidden transition-opacity hover:opacity-90 cursor-pointer"
                  >
                    <span className="text-[11px] font-semibold truncate">{item.label}</span>
                    <span className="text-[10px] font-mono tabular-nums opacity-95 truncate">
                      {fmt(item.value, true)} · {item.sharePct.toFixed(0)}%
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'heatmap': {
        return (
          <div className={`overflow-auto ${large ? 'max-h-72' : 'max-h-44'}`}>
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200">
                  <th className="py-1 px-2 text-left font-medium">{model.dimensionLabel}</th>
                  <th className="py-1 px-2 text-right font-medium">{model.measureLabel}</th>
                  <th className="py-1 px-2 text-right font-medium">{model.compareLabel}</th>
                  <th className="py-1 px-2 text-right font-medium">Share %</th>
                  <th className="py-1 px-2 text-right font-medium">vs Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {items.map((item) => {
                  const intensity = Math.min(1, item.absValue / model.maxAbs);
                  const bgVal = `rgba(79, 70, 229, ${(0.08 + intensity * 0.42).toFixed(2)})`;
                  const gapBg =
                    item.gap >= 0
                      ? 'rgba(5, 150, 105, 0.15)'
                      : 'rgba(220, 38, 38, 0.14)';
                  return (
                    <tr
                      key={item.label}
                      onMouseEnter={() => setHoveredIdx(item.idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onClick={() => onCrossFilterDimension(item.label)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="py-1.5 px-2 font-sans font-medium text-[#0F172A] truncate max-w-[110px]">
                        {item.label}
                      </td>
                      <td
                        className="py-1.5 px-2 text-right font-semibold text-[#0F172A]"
                        style={{ backgroundColor: bgVal }}
                      >
                        {fmt(item.value, true)}
                      </td>
                      <td className="py-1.5 px-2 text-right text-slate-700">
                        {fmt(item.compareValue, true)}
                      </td>
                      <td
                        className="py-1.5 px-2 text-right text-[#0F172A]"
                        style={{
                          backgroundColor: `rgba(245, 158, 11, ${(0.08 + (item.sharePct / 100) * 0.5).toFixed(2)})`,
                        }}
                      >
                        {item.sharePct.toFixed(1)}%
                      </td>
                      <td
                        className="py-1.5 px-2 text-right font-semibold"
                        style={{ backgroundColor: gapBg }}
                      >
                        {item.gap >= 0 ? '+' : ''}
                        {item.gapPct.toFixed(0)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }
    }
  };

  const hoveredItem = hoveredIdx !== null ? model.items[hoveredIdx] : null;
  const hoveredWfStep =
    hoveredWfIdx !== null ? model.waterfallSteps[hoveredWfIdx] : null;

  const hoverBanner = (hoveredItem || hoveredWfStep) && (
    <div className="px-3.5 py-2 bg-[#0F172A] text-white rounded-lg text-xs flex flex-wrap items-center justify-between gap-3">
      {hoveredWfStep ? (
        <>
          <span className="font-semibold">{hoveredWfStep.label} (Waterfall Bridge)</span>
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            <span>
              Delta: {hoveredWfStep.delta >= 0 ? '+' : ''}
              {fmt(hoveredWfStep.delta)}
            </span>
            <span className="text-amber-300">Running Total: {fmt(hoveredWfStep.end)}</span>
          </div>
        </>
      ) : (
        hoveredItem && (
          <>
            <span className="font-semibold">{hoveredItem.label}</span>
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <span>
                {model.measureLabel}: {fmt(hoveredItem.value)}
              </span>
              <span className="text-slate-300">
                {model.compareLabel}: {fmt(hoveredItem.compareValue)}
              </span>
              <span className="text-amber-300">{hoveredItem.sharePct.toFixed(1)}% share</span>
            </div>
          </>
        )
      )}
    </div>
  );

  // Single-chart presentation slide rendering mode with live interactive tooltips
  if (singleChartKind) {
    const meta = chartDefinitions[singleChartKind];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <div className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
              {meta.icon}
              <span>{meta.title}</span>
            </div>
            <p className="text-sm mt-1" style={{ color: accentColor }}>
              {meta.insight}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportBiChartPng(
                singleChartKind,
                meta.title,
                meta.insight,
                model.items,
                model.ranked,
                currency,
                isPercent,
                isCount
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer no-print"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PNG</span>
          </button>
        </div>

        <div className="min-h-[24px]">{hoverBanner}</div>

        <div className="py-2">{renderChartBody(singleChartKind, true)}</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Auto-KPI Strip (5 Cards: Total, Average, Highest, Lowest, Growth / Variance %) */}
      {!hideKpiStrip && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Total {model.measureLabel}</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0F172A] truncate">
              {isPercent ? `${model.average.toFixed(1)}% avg` : fmt(model.total, true)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
              {model.items.length} {model.dimensionLabel.toLowerCase()}s
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Average</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0F172A] truncate">
              {fmt(model.average, true)}
            </div>
            <div className="text-[11px] text-slate-400 truncate">Per {model.dimensionLabel.toLowerCase()}</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Highest</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#059669] truncate">
              {model.highest ? fmt(model.highest.value, true) : '—'}
            </div>
            <div className="text-[11px] text-slate-600 truncate">
              {model.highest?.label || 'No data'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Lowest</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#D97706] truncate">
              {model.lowest ? fmt(model.lowest.value, true) : '—'}
            </div>
            <div className="text-[11px] text-slate-600 truncate">
              {model.lowest?.label || 'No data'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 col-span-2 sm:col-span-1">
            <div className="text-[11px] font-medium text-slate-500">Growth / Variance %</div>
            <div
              className={`mt-1 text-lg font-bold font-mono tabular-nums truncate ${
                model.variancePct >= 0 ? 'text-[#4F46E5]' : 'text-red-600'
              }`}
            >
              {model.variancePct >= 0 ? '+' : ''}
              {model.variancePct.toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-400 truncate">vs {model.compareLabel}</div>
          </div>
        </div>
      )}

      {/* Live Hover Banner */}
      {hoverBanner}

      {/* Responsive All-Charts Grid (14 Corporate Synchronized Visuals) */}
      <div
        className={`grid gap-4 ${
          columnsCount === 3
            ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {ALL_BI_CHART_ORDER.map((kind) => {
          const meta = chartDefinitions[kind];
          const isWideCard = kind === 'heatmap' && columnsCount === 2;
          const isPinned = pinnedCharts.includes(kind);

          return (
            <article
              key={kind}
              className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors ${
                isPinned ? 'border-[#4F46E5] ring-1 ring-[#4F46E5]/20' : 'border-slate-200'
              } ${isWideCard ? 'md:col-span-2' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A] truncate">
                    {meta.icon}
                    <span className="truncate">{meta.title}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onTogglePinChart && (
                      <button
                        type="button"
                        onClick={() => onTogglePinChart(kind)}
                        title={isPinned ? 'Unpin from Presentation' : 'Pin to Presentation'}
                        aria-label={`${isPinned ? 'Unpin' : 'Pin'} ${meta.title} to Presentation`}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border rounded-md cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                          isPinned
                            ? 'bg-indigo-50 text-[#4F46E5] border-indigo-200'
                            : 'text-slate-600 hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                        <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        exportBiChartPng(
                          kind,
                          meta.title,
                          meta.insight,
                          model.items,
                          model.ranked,
                          currency,
                          isPercent,
                          isCount
                        )
                      }
                      title="Download PNG"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3 h-3" />
                      <span>PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedChart(kind)}
                      title="Expand Fullscreen"
                      aria-label={`Expand ${meta.title} fullscreen`}
                      className="p-1 text-slate-500 hover:text-[#0F172A] bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 1-Line AI Auto-Insight Caption */}
                <p className="text-[11px] text-slate-500 mb-3 truncate" title={meta.insight}>
                  {meta.insight}
                </p>

                {renderChartBody(kind, false)}
              </div>
            </article>
          );
        })}
      </div>

      {/* Expand Fullscreen Modal */}
      {expandedChart && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-4xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                  {chartDefinitions[expandedChart].icon}
                  <span>{chartDefinitions[expandedChart].title}</span>
                </h3>
                <p className="text-xs text-[#4F46E5] mt-1">
                  {chartDefinitions[expandedChart].insight}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onTogglePinChart && (
                  <button
                    type="button"
                    onClick={() => onTogglePinChart(expandedChart)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      pinnedCharts.includes(expandedChart)
                        ? 'bg-indigo-50 text-[#4F46E5] border-indigo-200'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>
                      {pinnedCharts.includes(expandedChart)
                        ? 'Pinned to Presentation'
                        : 'Pin to Presentation'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    exportBiChartPng(
                      expandedChart,
                      chartDefinitions[expandedChart].title,
                      chartDefinitions[expandedChart].insight,
                      model.items,
                      model.ranked,
                      currency,
                      isPercent,
                      isCount
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedChart(null)}
                  aria-label="Close fullscreen chart"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="py-2">{renderChartBody(expandedChart, true)}</div>
          </div>
        </div>
      )}
    </div>
  );
};
