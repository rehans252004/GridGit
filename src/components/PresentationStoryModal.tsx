import React from 'react';
import { X, Printer, Sparkles, Loader2, Presentation } from 'lucide-react';
import { GridRepo } from '../types/gridgit';
import { BiModelSummary, CurrencySymbol } from '../utils/biAggregation';
import { BiChartGallery } from './BiChartGallery';

interface PresentationStoryModalProps {
  open: boolean;
  onClose: () => void;
  repo: GridRepo;
  model: BiModelSummary;
  currency: CurrencySymbol;
  isPercent: boolean;
  isCount: boolean;
  onRefreshInsights: () => void;
  insightsLoading: boolean;
  activeDimensionFilter: string;
  onCrossFilterDimension: (label: string) => void;
}

export const PresentationStoryModal: React.FC<PresentationStoryModalProps> = ({
  open,
  onClose,
  repo,
  model,
  currency,
  isPercent,
  isCount,
  onRefreshInsights,
  insightsLoading,
  activeDimensionFilter,
  onCrossFilterDimension,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#F8FAFC] overflow-y-auto print-only-full"
      role="dialog"
      aria-modal="true"
      aria-label="Executive Presentation Mode"
    >
      {/* Top Presentation Controls */}
      <div className="sticky top-0 z-20 bg-[#0F172A] text-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <Presentation className="w-5 h-5 text-[#F59E0B]" />
          <div>
            <div className="text-sm font-bold">{repo.title} — Executive Story</div>
            <div className="text-xs text-slate-300 font-mono">
              {repo.slug} · Dimension: {model.dimensionLabel} · Measure: {model.measureLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={insightsLoading}
            onClick={onRefreshInsights}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-600 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            {insightsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Refresh Story with AI</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF Report</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit Presentation</span>
          </button>
        </div>
      </div>

      {/* Presentation Canvas */}
      <div className="max-w-[1380px] mx-auto px-6 py-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">{repo.title}</h1>
              <p className="text-xs text-slate-500 mt-0.5">{repo.description}</p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              Generated {new Date().toLocaleDateString()}
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#4F46E5]">
              Executive Story Takeaways
            </div>
            <ul className="space-y-2 text-sm text-slate-700">
              {repo.executiveInsights.map((bullet, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#4F46E5] mt-0.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <BiChartGallery
          model={model}
          currency={currency}
          isPercent={isPercent}
          isCount={isCount}
          activeDimensionFilter={activeDimensionFilter}
          onCrossFilterDimension={onCrossFilterDimension}
          columnsCount={3}
        />
      </div>
    </div>
  );
};
