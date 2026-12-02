import React, { useEffect, useState } from 'react';
import {
  X,
  Printer,
  Sparkles,
  Loader2,
  Presentation,
  ChevronLeft,
  ChevronRight,
  Palette,
  Pin,
} from 'lucide-react';
import { GridRepo, PresentationTheme } from '../types/gridgit';
import { BiModelSummary, CurrencySymbol, formatBiMetric } from '../utils/biAggregation';
import { AllBiChartKind } from '../utils/biChartExport';
import { ALL_BI_CHART_ORDER, BiChartGallery } from './BiChartGallery';

interface PresentationStoryModalProps {
  open: boolean;
  onClose: () => void;
  repo: GridRepo;
  model: BiModelSummary;
  currency: CurrencySymbol;
  isPercent: boolean;
  isCount: boolean;
  pinnedCharts: AllBiChartKind[];
  theme: PresentationTheme;
  onChangeTheme: (theme: PresentationTheme) => void;
  onRefreshInsights: () => void;
  insightsLoading: boolean;
  activeDimensionFilter: string;
  onCrossFilterDimension: (label: string) => void;
}

const THEME_CONFIG: Record<
  PresentationTheme,
  {
    label: string;
    headerBg: string;
    canvasBg: string;
    accentBg: string;
    accentText: string;
    cardBorder: string;
    dotColor: string;
  }
> = {
  executive_navy: {
    label: 'Executive Navy',
    headerBg: 'bg-[#0F172A] text-white',
    canvasBg: 'bg-[#F1F5F9]',
    accentBg: 'bg-[#4F46E5] hover:bg-indigo-600 text-white',
    accentText: 'text-[#4F46E5]',
    cardBorder: 'border-slate-200',
    dotColor: '#0F172A',
  },
  slate_minimal: {
    label: 'Slate Minimal',
    headerBg: 'bg-[#1E293B] text-white',
    canvasBg: 'bg-[#F8FAFC]',
    accentBg: 'bg-[#334155] hover:bg-slate-700 text-white',
    accentText: 'text-[#334155]',
    cardBorder: 'border-slate-300',
    dotColor: '#475569',
  },
  emerald_growth: {
    label: 'Emerald Growth',
    headerBg: 'bg-[#064E3B] text-white',
    canvasBg: 'bg-[#ECFDF5]/60',
    accentBg: 'bg-[#059669] hover:bg-emerald-700 text-white',
    accentText: 'text-[#059669]',
    cardBorder: 'border-emerald-200',
    dotColor: '#059669',
  },
};

export const PresentationStoryModal: React.FC<PresentationStoryModalProps> = ({
  open,
  onClose,
  repo,
  model,
  currency,
  isPercent,
  isCount,
  pinnedCharts,
  theme,
  onChangeTheme,
  onRefreshInsights,
  insightsLoading,
  activeDimensionFilter,
  onCrossFilterDimension,
}) => {
  const deckCharts = pinnedCharts.length > 0 ? pinnedCharts : ALL_BI_CHART_ORDER;
  const [slideIdx, setSlideIdx] = useState(0);

  const safeIdx = Math.min(slideIdx, Math.max(0, deckCharts.length - 1));
  const currentChart = deckCharts[safeIdx] ?? ALL_BI_CHART_ORDER[0];
  const themeStyle = THEME_CONFIG[theme];

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        setSlideIdx((prev) => Math.min(deckCharts.length - 1, prev + 1));
      }
      if (e.key === 'ArrowLeft') {
        setSlideIdx((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, deckCharts.length, onClose]);

  if (!open) return null;

  const fmt = (v: number, compact = false) =>
    formatBiMetric(v, currency, isPercent, isCount, compact);

  return (
    <div
      className={`fixed inset-0 z-50 ${themeStyle.canvasBg} overflow-y-auto print-only-full flex flex-col`}
      role="dialog"
      aria-modal="true"
      aria-label="Boardroom Presentation Mode"
    >
      {/* Top Presentation Controls */}
      <div
        className={`sticky top-0 z-20 ${themeStyle.headerBg} px-6 py-3 flex flex-wrap items-center justify-between gap-4 no-print`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Presentation className="w-5 h-5 text-[#F59E0B] shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">
              {repo.title} — Leadership Presentation
            </div>
            <div className="text-xs text-slate-300 font-mono truncate">
              {pinnedCharts.length > 0
                ? `${pinnedCharts.length} Pinned Slide${pinnedCharts.length === 1 ? '' : 's'}`
                : `All ${deckCharts.length} Active Slides`}{' '}
              · {model.dimensionLabel} × {model.measureLabel}
            </div>
          </div>
        </div>

        {/* Corporate Theme Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 bg-white/10 p-1 rounded-lg"
            role="group"
            aria-label="Presentation Color Theme"
          >
            <Palette className="w-3.5 h-3.5 text-slate-300 mx-1.5" />
            {(Object.keys(THEME_CONFIG) as PresentationTheme[]).map((themeKey) => {
              const item = THEME_CONFIG[themeKey];
              const active = theme === themeKey;
              return (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => onChangeTheme(themeKey)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                    style={{ backgroundColor: item.dotColor }}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={insightsLoading}
            onClick={onRefreshInsights}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${themeStyle.accentBg}`}
          >
            {insightsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Refresh Insights</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save as PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-black/25 hover:bg-black/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Widescreen Presentation Stage */}
      <div className="flex-1 w-full max-w-[1320px] mx-auto px-6 py-6 flex flex-col gap-5">
        {/* Slide Header + KPI Summary Bar */}
        <div className={`bg-white border ${themeStyle.cardBorder} rounded-xl p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3 mb-4">
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">{repo.title}</h1>
              <p className="text-xs text-slate-500 mt-0.5">{repo.description}</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-500 tabular-nums">
              {pinnedCharts.length > 0 && (
                <span className={`inline-flex items-center gap-1 font-semibold ${themeStyle.accentText}`}>
                  <Pin className="w-3 h-3" />
                  Pinned Deck
                </span>
              )}
              <span>Generated {new Date().toLocaleDateString()}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">Total {model.measureLabel}</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#0F172A] mt-0.5">
                {isPercent ? `${model.average.toFixed(1)}% avg` : fmt(model.total, true)}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">Average</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#0F172A] mt-0.5">
                {fmt(model.average, true)}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">Highest</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#059669] mt-0.5 truncate">
                {model.highest ? `${model.highest.label}: ${fmt(model.highest.value, true)}` : '—'}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <div className="text-[11px] text-slate-500">Lowest</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#D97706] mt-0.5 truncate">
                {model.lowest ? `${model.lowest.label}: ${fmt(model.lowest.value, true)}` : '—'}
              </div>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-500">Growth / Variance %</div>
              <div
                className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                  model.variancePct >= 0 ? themeStyle.accentText : 'text-red-600'
                }`}
              >
                {model.variancePct >= 0 ? '+' : ''}
                {model.variancePct.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Widescreen Slide + Prev / Next Navigation */}
        <div className={`bg-white border ${themeStyle.cardBorder} rounded-xl p-6 shadow-xs space-y-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setSlideIdx((prev) => Math.max(0, prev - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous Slide</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                Slide {safeIdx + 1} of {deckCharts.length}
              </span>
              <div className="hidden sm:flex items-center gap-1">
                {deckCharts.map((kind, i) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setSlideIdx(i)}
                    title={`Slide ${i + 1}: ${kind}`}
                    aria-label={`Go to slide ${i + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      i === safeIdx ? 'w-6 bg-[#4F46E5]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={safeIdx >= deckCharts.length - 1}
              onClick={() => setSlideIdx((prev) => Math.min(deckCharts.length - 1, prev + 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
            >
              <span>Next Slide</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Active Slide Interactive Chart with Live Tooltips */}
          <div className="no-print">
            <BiChartGallery
              model={model}
              currency={currency}
              isPercent={isPercent}
              isCount={isCount}
              activeDimensionFilter={activeDimensionFilter}
              onCrossFilterDimension={onCrossFilterDimension}
              singleChartKind={currentChart}
              presentationTheme={theme}
            />
          </div>

          {/* Print-only Full Deck Rendering for Clean Multi-Slide PDF Export */}
          <div className="hidden print:block space-y-6">
            {deckCharts.map((kind) => (
              <div key={`print-${kind}`} className="border-t border-slate-200 pt-4 break-inside-avoid">
                <BiChartGallery
                  model={model}
                  currency={currency}
                  isPercent={isPercent}
                  isCount={isCount}
                  activeDimensionFilter={activeDimensionFilter}
                  onCrossFilterDimension={onCrossFilterDimension}
                  singleChartKind={kind}
                  presentationTheme={theme}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Key Leadership Takeaways Footer Card */}
        <div className={`bg-white border ${themeStyle.cardBorder} rounded-xl p-5`}>
          <div className={`text-xs font-bold ${themeStyle.accentText} mb-2`}>
            Key Leadership Takeaways
          </div>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {repo.executiveInsights.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className={`font-mono text-xs font-bold mt-0.5 tabular-nums ${themeStyle.accentText}`}>
                  0{idx + 1}.
                </span>
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
