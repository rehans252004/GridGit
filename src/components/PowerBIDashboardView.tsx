import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Save,
  Sparkles,
  Loader2,
  RotateCcw,
  FilterX,
} from 'lucide-react';
import { GridRepo, SheetRow, WhatIfState } from '../types/gridgit';
import { evaluateCellValue, parseNumeric } from '../utils/formulaEngine';

interface PowerBIDashboardViewProps {
  repo: GridRepo;
  activeRows: SheetRow[];
  v1Rows: SheetRow[];
  whatIf: WhatIfState;
  onChangeWhatIf: (next: WhatIfState) => void;
  onSaveWhatIfVersion: () => void;
  onRefreshInsights: () => void;
  insightsLoading: boolean;
}

const CHART_PALETTE = ['#0F172A', '#4F46E5', '#F59E0B', '#059669', '#64748B', '#D97706'];

export const PowerBIDashboardView: React.FC<PowerBIDashboardViewProps> = ({
  repo,
  activeRows,
  v1Rows,
  whatIf,
  onChangeWhatIf,
  onSaveWhatIfVersion,
  onRefreshInsights,
  insightsLoading,
}) => {
  const [slicerDept, setSlicerDept] = useState<string>('ALL');
  const [slicerRegion, setSlicerRegion] = useState<string>('ALL');
  const [slicerStatus, setSlicerStatus] = useState<string>('ALL');
  const [slicerOwner, setSlicerOwner] = useState<string>('ALL');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const uniqueValues = useMemo(() => {
    const depts = new Set<string>();
    const regions = new Set<string>();
    const statuses = new Set<string>();
    const owners = new Set<string>();
    activeRows.forEach((r) => {
      if (r.cells.A) depts.add(r.cells.A);
      if (r.cells.B) regions.add(r.cells.B);
      if (r.cells.G) statuses.add(r.cells.G);
      if (r.cells.C) owners.add(r.cells.C);
    });
    return {
      depts: Array.from(depts),
      regions: Array.from(regions),
      statuses: Array.from(statuses),
      owners: Array.from(owners),
    };
  }, [activeRows]);

  const hasFilters =
    slicerDept !== 'ALL' ||
    slicerRegion !== 'ALL' ||
    slicerStatus !== 'ALL' ||
    slicerOwner !== 'ALL';

  const clearFilters = () => {
    setSlicerDept('ALL');
    setSlicerRegion('ALL');
    setSlicerStatus('ALL');
    setSlicerOwner('ALL');
  };

  const enrichedRows = useMemo(() => {
    return activeRows
      .map((row, rIdx) => {
        const baseRev = parseNumeric(evaluateCellValue(activeRows, rIdx, 'D'));
        const baseCost = parseNumeric(evaluateCellValue(activeRows, rIdx, 'E'));
        const isMarketingOrOps = /marketing|ops|advisory|demand|supply/i.test(row.cells.A || '');
        const simRev = baseRev * (1 + whatIf.revenueGrowthPct / 100);
        const opsAdj = isMarketingOrOps ? whatIf.opsSpendPct / 100 : 0;
        const simCost = baseCost * (1 + whatIf.costVariancePct / 100 + opsAdj);
        const marginPct = baseRev > 0 ? ((baseRev - baseCost) / baseRev) * 100 : 0;
        const simMarginPct = simRev > 0 ? ((simRev - simCost) / simRev) * 100 : 0;

        return {
          row,
          dept: row.cells.A || 'Unassigned',
          region: row.cells.B || 'Global',
          owner: row.cells.C || 'Unassigned',
          status: row.cells.G || 'Pending',
          baseRev,
          baseCost,
          simRev,
          simCost,
          marginPct,
          simMarginPct,
        };
      })
      .filter((item) => {
        if (slicerDept !== 'ALL' && item.dept !== slicerDept) return false;
        if (slicerRegion !== 'ALL' && item.region !== slicerRegion) return false;
        if (slicerStatus !== 'ALL' && item.status !== slicerStatus) return false;
        if (slicerOwner !== 'ALL' && item.owner !== slicerOwner) return false;
        return true;
      });
  }, [activeRows, slicerDept, slicerRegion, slicerStatus, slicerOwner, whatIf]);

  const v1Totals = useMemo(() => {
    let rev = 0;
    let cost = 0;
    v1Rows.forEach((_r, idx) => {
      rev += parseNumeric(evaluateCellValue(v1Rows, idx, 'D'));
      cost += parseNumeric(evaluateCellValue(v1Rows, idx, 'E'));
    });
    return { rev, cost };
  }, [v1Rows]);

  const kpis = useMemo(() => {
    const baseRev = enrichedRows.reduce((acc, r) => acc + r.baseRev, 0);
    const baseCost = enrichedRows.reduce((acc, r) => acc + r.baseCost, 0);
    const simRev = enrichedRows.reduce((acc, r) => acc + r.simRev, 0);
    const simCost = enrichedRows.reduce((acc, r) => acc + r.simCost, 0);

    const netMargin = baseRev > 0 ? ((baseRev - baseCost) / baseRev) * 100 : 0;
    const simNetMargin = simRev > 0 ? ((simRev - simCost) / simRev) * 100 : 0;
    const budgetVariancePct =
      v1Totals.cost > 0 ? ((baseCost - v1Totals.cost) / v1Totals.cost) * 100 : 0;
    const revDeltaPct =
      v1Totals.rev > 0 ? ((baseRev - v1Totals.rev) / v1Totals.rev) * 100 : 0;

    const approvedCount = enrichedRows.filter((r) =>
      /approved|verified|closed|optimal|track/i.test(r.status)
    ).length;
    const attainmentPct =
      enrichedRows.length > 0 ? (approvedCount / enrichedRows.length) * 100 : 0;

    return {
      baseRev,
      baseCost,
      simRev,
      simCost,
      netMargin,
      simNetMargin,
      budgetVariancePct,
      revDeltaPct,
      attainmentPct,
      approvedCount,
    };
  }, [enrichedRows, v1Totals]);

  const whatIfActive =
    whatIf.revenueGrowthPct !== 0 ||
    whatIf.costVariancePct !== 0 ||
    whatIf.opsSpendPct !== 0;

  // Region share donut aggregation
  const regionSlices = useMemo(() => {
    const totals = new Map<string, number>();
    enrichedRows.forEach((r) => {
      const val = whatIfActive ? r.simRev : r.baseRev;
      totals.set(r.region, (totals.get(r.region) || 0) + val);
    });
    const grandTotal = Array.from(totals.values()).reduce((a, b) => a + b, 0);
    let cumulative = 0;
    return Array.from(totals.entries()).map(([region, value], idx) => {
      const share = grandTotal > 0 ? value / grandTotal : 0;
      const startAngle = cumulative * 360;
      cumulative += share;
      const endAngle = cumulative * 360;
      return {
        region,
        value,
        sharePct: share * 100,
        startAngle,
        endAngle,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      };
    });
  }, [enrichedRows, whatIfActive]);

  const maxChartVal = useMemo(() => {
    const max = enrichedRows.reduce(
      (acc, r) => Math.max(acc, r.baseRev, r.baseCost, r.simRev, r.simCost),
      1000
    );
    return max * 1.15;
  }, [enrichedRows]);

  const fmtCurrency = (num: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(num);

  // SVG Donut Arc helper
  const describeDonutArc = (
    cx: number,
    cy: number,
    radius: number,
    startAngle: number,
    endAngle: number
  ) => {
    const safeEnd = endAngle - startAngle >= 359.9 ? startAngle + 359.9 : endAngle;
    const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
    const x1 = cx + radius * Math.cos(rad(startAngle));
    const y1 = cy + radius * Math.sin(rad(startAngle));
    const x2 = cx + radius * Math.cos(rad(safeEnd));
    const y2 = cy + radius * Math.sin(rad(safeEnd));
    const largeArc = safeEnd - startAngle > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`;
  };

  return (
    <div className="space-y-5">
      {/* Interactive Cross-Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#0F172A]">Interactive Cross-Filters</span>

          <select
            aria-label="Filter by Department"
            value={slicerDept}
            onChange={(e) => setSlicerDept(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#4F46E5] cursor-pointer"
          >
            <option value="ALL">All {repo.headers[0]}s</option>
            {uniqueValues.depts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Region"
            value={slicerRegion}
            onChange={(e) => setSlicerRegion(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#4F46E5] cursor-pointer"
          >
            <option value="ALL">All Regions</option>
            {uniqueValues.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Status"
            value={slicerStatus}
            onChange={(e) => setSlicerStatus(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#4F46E5] cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            {uniqueValues.statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Owner"
            value={slicerOwner}
            onChange={(e) => setSlicerOwner(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#4F46E5] cursor-pointer"
          >
            <option value="ALL">All Owners</option>
            {uniqueValues.owners.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-500 font-mono tabular-nums">
            Showing {enrichedRows.length} of {activeRows.length} rows
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors cursor-pointer"
            >
              <FilterX className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Revenue</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {fmtCurrency(whatIfActive ? kpis.simRev : kpis.baseRev)}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums ${
                kpis.revDeltaPct >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {kpis.revDeltaPct >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {kpis.revDeltaPct >= 0 ? '+' : ''}
              {kpis.revDeltaPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {whatIfActive ? `Baseline: ${fmtCurrency(kpis.baseRev)}` : 'vs. v1.0 baseline'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Cost & Budget Variance</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {fmtCurrency(whatIfActive ? kpis.simCost : kpis.baseCost)}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums ${
                kpis.budgetVariancePct <= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {kpis.budgetVariancePct <= 0 ? (
                <TrendingDown className="w-3.5 h-3.5" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5" />
              )}
              {kpis.budgetVariancePct >= 0 ? '+' : ''}
              {kpis.budgetVariancePct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {whatIfActive ? `Baseline: ${fmtCurrency(kpis.baseCost)}` : 'vs. v1.0 spend'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Blended Net Margin</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {(whatIfActive ? kpis.simNetMargin : kpis.netMargin).toFixed(1)}%
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#4F46E5] tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" />
              {fmtCurrency((whatIfActive ? kpis.simRev - kpis.simCost : kpis.baseRev - kpis.baseCost))}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {whatIfActive ? `Baseline: ${kpis.netMargin.toFixed(1)}%` : 'Live Formula =(Rev-Cost)/Rev'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Target Attainment & Sign-Off</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {kpis.attainmentPct.toFixed(0)}%
            </span>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {kpis.approvedCount}/{enrichedRows.length} Rows
            </span>
          </div>
          <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#059669] rounded-full transition-all"
              style={{ width: `${Math.min(100, kpis.attainmentPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Collapsible What-If Scenario Simulator */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => onChangeWhatIf({ ...whatIf, expanded: !whatIf.expanded })}
          className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-left">
            <SlidersHorizontal className="w-4 h-4 text-[#F59E0B]" />
            <span className="text-sm font-bold text-[#0F172A]">What-If Scenario Simulator</span>
            <span className="text-xs text-slate-500 hidden sm:inline">
              · Adjust parameters to forecast live P&L & chart overlays
            </span>
          </div>
          <div className="flex items-center gap-3">
            {whatIfActive && (
              <span className="text-xs font-mono font-semibold text-[#4F46E5] tabular-nums">
                Projected Net: {fmtCurrency(kpis.simRev - kpis.simCost)}
              </span>
            )}
            {whatIf.expanded ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </div>
        </button>

        {whatIf.expanded && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="slider-rev" className="font-medium text-slate-700">
                    Revenue Growth %
                  </label>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {whatIf.revenueGrowthPct >= 0 ? '+' : ''}
                    {whatIf.revenueGrowthPct}%
                  </span>
                </div>
                <input
                  id="slider-rev"
                  type="range"
                  min={-25}
                  max={40}
                  step={1}
                  value={whatIf.revenueGrowthPct}
                  onChange={(e) =>
                    onChangeWhatIf({ ...whatIf, revenueGrowthPct: Number(e.target.value) })
                  }
                  className="w-full accent-[#4F46E5] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="slider-cost" className="font-medium text-slate-700">
                    Cost Variance %
                  </label>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {whatIf.costVariancePct >= 0 ? '+' : ''}
                    {whatIf.costVariancePct}%
                  </span>
                </div>
                <input
                  id="slider-cost"
                  type="range"
                  min={-20}
                  max={30}
                  step={1}
                  value={whatIf.costVariancePct}
                  onChange={(e) =>
                    onChangeWhatIf({ ...whatIf, costVariancePct: Number(e.target.value) })
                  }
                  className="w-full accent-[#F59E0B] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="slider-ops" className="font-medium text-slate-700">
                    Marketing / Ops Spend %
                  </label>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {whatIf.opsSpendPct >= 0 ? '+' : ''}
                    {whatIf.opsSpendPct}%
                  </span>
                </div>
                <input
                  id="slider-ops"
                  type="range"
                  min={-25}
                  max={35}
                  step={1}
                  value={whatIf.opsSpendPct}
                  onChange={(e) =>
                    onChangeWhatIf({ ...whatIf, opsSpendPct: Number(e.target.value) })
                  }
                  className="w-full accent-[#0F172A] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-xs text-slate-600 font-mono tabular-nums">
                Baseline Net: {fmtCurrency(kpis.baseRev - kpis.baseCost)} · Simulated Net:{' '}
                <span className="font-semibold text-[#0F172A]">
                  {fmtCurrency(kpis.simRev - kpis.simCost)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeWhatIf({
                      ...whatIf,
                      revenueGrowthPct: 0,
                      costVariancePct: 0,
                      opsSpendPct: 0,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0F172A] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveWhatIfVersion}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Save Scenario as New Version</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Visuals Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 cols: Revenue vs. Cost Grouped Bar & Margin Line Chart */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Revenue vs. Cost & Margin Trend
              </h3>
              <p className="text-xs text-slate-500">
                Click any category bar to cross-filter dashboard visuals
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F172A]" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" />
                Cost
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#4F46E5]" />
                Margin %
              </span>
            </div>
          </div>

          {enrichedRows.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              <p>No rows match the active slicer filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-indigo-50 rounded-md cursor-pointer"
              >
                Reset Slicers
              </button>
            </div>
          ) : (
            <div className="relative">
              <svg viewBox="0 0 720 270" className="w-full h-64 overflow-visible">
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                  const y = 220 - t * 185;
                  const val = maxChartVal * t;
                  return (
                    <g key={i}>
                      <line x1={58} y1={y} x2={700} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                      <text
                        x={50}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono tabular-nums"
                      >
                        ${Math.round(val / 1000)}k
                      </text>
                    </g>
                  );
                })}

                {/* Bars per row */}
                {enrichedRows.map((item, idx) => {
                  const groupWidth = (700 - 65) / enrichedRows.length;
                  const cx = 65 + idx * groupWidth + groupWidth / 2;
                  const barW = Math.min(24, groupWidth * 0.3);

                  const revVal = whatIfActive ? item.simRev : item.baseRev;
                  const costVal = whatIfActive ? item.simCost : item.baseCost;
                  const revH = (revVal / maxChartVal) * 185;
                  const costH = (costVal / maxChartVal) * 185;
                  const isActiveDept = slicerDept === item.dept;

                  return (
                    <g
                      key={item.row.id}
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onMouseLeave={() => setHoveredBarIdx(null)}
                      onClick={() =>
                        setSlicerDept(slicerDept === item.dept ? 'ALL' : item.dept)
                      }
                      className="cursor-pointer"
                    >
                      <rect
                        x={cx - barW - 2}
                        y={220 - revH}
                        width={barW}
                        height={Math.max(2, revH)}
                        rx={3}
                        fill={isActiveDept ? '#4F46E5' : '#0F172A'}
                        opacity={hoveredBarIdx !== null && hoveredBarIdx !== idx ? 0.55 : 1}
                      />
                      <rect
                        x={cx + 2}
                        y={220 - costH}
                        width={barW}
                        height={Math.max(2, costH)}
                        rx={3}
                        fill="#F59E0B"
                        opacity={hoveredBarIdx !== null && hoveredBarIdx !== idx ? 0.55 : 1}
                      />
                      <text
                        x={cx}
                        y={240}
                        textAnchor="middle"
                        className="fill-slate-600 text-[10px] font-medium"
                      >
                        {item.dept.length > 13 ? `${item.dept.slice(0, 12)}…` : item.dept}
                      </text>
                    </g>
                  );
                })}

                {/* Margin % trend line overlay */}
                {enrichedRows.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#4F46E5"
                    strokeWidth={2}
                    points={enrichedRows
                      .map((item, idx) => {
                        const groupWidth = (700 - 65) / enrichedRows.length;
                        const cx = 65 + idx * groupWidth + groupWidth / 2;
                        const m = whatIfActive ? item.simMarginPct : item.marginPct;
                        const clamped = Math.max(-25, Math.min(85, m));
                        const y = 220 - ((clamped + 25) / 110) * 175;
                        return `${cx},${y}`;
                      })
                      .join(' ')}
                  />
                )}

                {enrichedRows.map((item, idx) => {
                  const groupWidth = (700 - 65) / enrichedRows.length;
                  const cx = 65 + idx * groupWidth + groupWidth / 2;
                  const m = whatIfActive ? item.simMarginPct : item.marginPct;
                  const clamped = Math.max(-25, Math.min(85, m));
                  const y = 220 - ((clamped + 25) / 110) * 175;
                  return (
                    <circle
                      key={`pt-${item.row.id}`}
                      cx={cx}
                      cy={y}
                      r={3.5}
                      fill="#FFFFFF"
                      stroke="#4F46E5"
                      strokeWidth={2}
                    />
                  );
                })}
              </svg>

              {hoveredBarIdx !== null && enrichedRows[hoveredBarIdx] && (
                <div className="mt-2 px-3 py-2 bg-[#0F172A] text-white rounded-lg text-xs flex flex-wrap items-center justify-between gap-3">
                  <span className="font-semibold">{enrichedRows[hoveredBarIdx].dept}</span>
                  <div className="flex items-center gap-4 font-mono tabular-nums">
                    <span>
                      Rev:{' '}
                      {fmtCurrency(
                        whatIfActive
                          ? enrichedRows[hoveredBarIdx].simRev
                          : enrichedRows[hoveredBarIdx].baseRev
                      )}
                    </span>
                    <span className="text-amber-300">
                      Cost:{' '}
                      {fmtCurrency(
                        whatIfActive
                          ? enrichedRows[hoveredBarIdx].simCost
                          : enrichedRows[hoveredBarIdx].baseCost
                      )}
                    </span>
                    <span className="text-indigo-300">
                      Margin:{' '}
                      {(whatIfActive
                        ? enrichedRows[hoveredBarIdx].simMarginPct
                        : enrichedRows[hoveredBarIdx].marginPct
                      ).toFixed(1)}
                      %
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 4 cols: Category / Region Share Donut Chart */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Regional Revenue Share</h3>
            <p className="text-xs text-slate-500">Click any slice to cross-filter by region</p>
          </div>

          <div className="my-4 flex items-center justify-center relative">
            <svg viewBox="0 0 200 200" className="w-44 h-44">
              <circle cx={100} cy={100} r={68} fill="none" stroke="#F1F5F9" strokeWidth={24} />
              {regionSlices.map((slice) => (
                <path
                  key={slice.region}
                  d={describeDonutArc(100, 100, 68, slice.startAngle, slice.endAngle)}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={hoveredSlice === slice.region || slicerRegion === slice.region ? 28 : 24}
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredSlice(slice.region)}
                  onMouseLeave={() => setHoveredSlice(null)}
                  onClick={() =>
                    setSlicerRegion(slicerRegion === slice.region ? 'ALL' : slice.region)
                  }
                />
              ))}
              <text
                x={100}
                y={96}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {hoveredSlice || 'Total'}
              </text>
              <text
                x={100}
                y={114}
                textAnchor="middle"
                className="fill-[#0F172A] text-xs font-bold font-mono tabular-nums"
              >
                {hoveredSlice
                  ? fmtCurrency(
                      regionSlices.find((s) => s.region === hoveredSlice)?.value || 0
                    )
                  : fmtCurrency(whatIfActive ? kpis.simRev : kpis.baseRev)}
              </text>
            </svg>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            {regionSlices.map((slice) => (
              <button
                key={slice.region}
                type="button"
                onClick={() =>
                  setSlicerRegion(slicerRegion === slice.region ? 'ALL' : slice.region)
                }
                className={`w-full flex items-center justify-between text-xs px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  slicerRegion === slice.region
                    ? 'bg-indigo-50 text-[#4F46E5] font-semibold'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span>{slice.region}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {slice.sharePct.toFixed(1)}% · {fmtCurrency(slice.value)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* AI Executive Summary Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">AI Executive Summary</h3>
            <p className="text-xs text-slate-500">
              Live synthesis of risks, variance drivers, and margin opportunities
            </p>
          </div>
          <button
            type="button"
            disabled={insightsLoading}
            onClick={onRefreshInsights}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {insightsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Refresh with Gemini AI</span>
          </button>
        </div>

        <ul className="space-y-2.5 text-sm text-slate-700">
          {repo.executiveInsights.map((bullet, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#4F46E5] mt-0.5 tabular-nums">
                0{idx + 1}.
              </span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
