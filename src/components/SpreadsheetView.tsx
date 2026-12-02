import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Download,
  GitCompare,
  Plus,
  HelpCircle,
  Loader2,
  X,
  Check,
  AlertTriangle,
  Sparkles,
  Columns2,
  Rows3,
  Table as TableIcon,
  BarChart2,
  ClipboardPaste,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  FilterX,
  ArrowDownWideNarrow,
  CopyMinus,
  Wrench,
  Coins,
  RotateCcw,
  Save,
  FileUp,
} from 'lucide-react';
import {
  COL_KEYS,
  ColKey,
  Collaborator,
  FormulaExplanation,
  GridRepo,
  SheetRow,
} from '../types/gridgit';
import {
  computeVersionDiff,
  evaluateCellValue,
  formatCellDisplay,
  formatCoord,
  parseNumeric,
} from '../utils/formulaEngine';
import { exportRepoToXlsx, importSpreadsheetFile } from '../utils/xlsxUtils';
import {
  ParsedInstantData,
  SAMPLE_DATA_PRESETS,
  detectColumnsFromRows,
  parseQuickDataInput,
} from '../utils/instantDataParser';
import {
  AggregationFn,
  BiFilterState,
  BiModelSummary,
  BiWhatIfState,
  CurrencySymbol,
} from '../utils/biAggregation';
import { AllBiChartKind } from '../utils/biChartExport';
import { BiChartGallery } from './BiChartGallery';

export type WorkspaceLayoutMode = 'stacked' | 'split' | 'charts' | 'table';

interface SpreadsheetViewProps {
  repo: GridRepo;
  activeRows: SheetRow[];
  v1Rows: SheetRow[];
  compareDiff: boolean;
  onToggleCompareDiff: () => void;
  collaborators: Collaborator[];
  layoutMode: WorkspaceLayoutMode;
  onChangeLayoutMode: (mode: WorkspaceLayoutMode) => void;
  onLiveCellChange: (rowIndex: number, col: ColKey, value: string) => void;
  onCommitCellEdit: (rowIndex: number, col: ColKey, value: string) => void;
  onAddRow: () => void;
  onImportSheet: (
    headers: [string, string, string, string, string, string, string],
    rows: SheetRow[],
    fileName: string,
    numericCols: ColKey[],
    percentCols: ColKey[]
  ) => void;
  onApplyQuickData: (parsed: ParsedInstantData) => void;
  onSaveChartSnapshot: (summaryLabel: string) => void;
  onDataPrepRemoveDuplicates: () => void;
  onDataPrepFixMissing: () => void;
  onDataPrepSortDesc: (col: ColKey) => void;
  currency: CurrencySymbol;
  onToggleCurrency: () => void;
  dimensionCol: ColKey;
  onChangeDimensionCol: (col: ColKey) => void;
  yCol: ColKey;
  onChangeYCol: (col: ColKey) => void;
  compareCol: ColKey | 'AVG';
  onChangeCompareCol: (col: ColKey | 'AVG') => void;
  aggregation: AggregationFn;
  onChangeAggregation: (agg: AggregationFn) => void;
  filters: BiFilterState;
  onChangeFilters: (next: BiFilterState) => void;
  whatIf: BiWhatIfState;
  onChangeWhatIf: (next: BiWhatIfState) => void;
  onSaveWhatIfVersion: () => void;
  biModel: BiModelSummary;
  aiPrompt: string;
  onChangeAiPrompt: (val: string) => void;
  onRunAiPrompt: (promptText: string) => void;
  aiLoading: boolean;
  onExtractUnstructuredAi: (rawText: string) => Promise<void>;
  extractingAi: boolean;
  onApiError: (msg: string) => void;
  pinnedCharts: AllBiChartKind[];
  onTogglePinChart: (kind: AllBiChartKind) => void;
}

const QUICK_AI_TWEAKS = [
  'Sort highest to lowest',
  'Add 18% GST column',
  'Calculate variance % vs target',
  'Remove duplicates',
];

export const SpreadsheetView: React.FC<SpreadsheetViewProps> = ({
  repo,
  activeRows,
  v1Rows,
  compareDiff,
  collaborators,
  layoutMode,
  onChangeLayoutMode,
  onLiveCellChange,
  onCommitCellEdit,
  onAddRow,
  onImportSheet,
  onApplyQuickData,
  onSaveChartSnapshot,
  onDataPrepRemoveDuplicates,
  onDataPrepFixMissing,
  onDataPrepSortDesc,
  currency,
  onToggleCurrency,
  dimensionCol,
  onChangeDimensionCol,
  yCol,
  onChangeYCol,
  compareCol,
  onChangeCompareCol,
  aggregation,
  onChangeAggregation,
  filters,
  onChangeFilters,
  whatIf,
  onChangeWhatIf,
  onSaveWhatIfVersion,
  biModel,
  aiPrompt,
  onChangeAiPrompt,
  onRunAiPrompt,
  aiLoading,
  onExtractUnstructuredAi,
  extractingAi,
  onApiError,
  pinnedCharts,
  onTogglePinChart,
}) => {
  const [selectedCell, setSelectedCell] = useState<{ rowIndex: number; col: ColKey }>({
    rowIndex: 0,
    col: 'D',
  });
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; col: ColKey } | null>(null);
  const [formulaBarInput, setFormulaBarInput] = useState<string>(
    activeRows[0]?.cells['D'] ?? ''
  );
  const [formulaBarFocused, setFormulaBarFocused] = useState<boolean>(false);
  const [tweakInput, setTweakInput] = useState<string>('');
  const [tweakLoading, setTweakLoading] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState<FormulaExplanation | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const [quickPasteText, setQuickPasteText] = useState<string>('');
  const [detectedSummary, setDetectedSummary] = useState<string | null>(null);
  const [needsAiExtract, setNeedsAiExtract] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const safeRowIndex = Math.min(selectedCell.rowIndex, Math.max(0, activeRows.length - 1));
  const activeCoord = formatCoord(selectedCell.col, safeRowIndex);
  const activeRaw = activeRows[safeRowIndex]?.cells[selectedCell.col] ?? '';

  const selectCell = (rowIndex: number, col: ColKey, openInlineEditor = false) => {
    setSelectedCell({ rowIndex, col });
    const raw = activeRows[rowIndex]?.cells[col] ?? '';
    setFormulaBarInput(raw);
    setExplanation(null);
    if (openInlineEditor) {
      setEditingCell({ rowIndex, col });
    }
  };

  const availableMeasureCols = useMemo(() => {
    const combined = Array.from(new Set([...repo.numericCols, ...repo.percentCols]));
    return combined.length > 0 ? combined : (['D'] as ColKey[]);
  }, [repo.numericCols, repo.percentCols]);

  const availableDimensionCols: ColKey[] = ['A', 'B', 'C', 'G'];

  const uniqueSlicers = useMemo(() => {
    const dims = new Set<string>();
    const regions = new Set<string>();
    const statuses = new Set<string>();
    activeRows.forEach((r) => {
      if (r.cells[dimensionCol]) dims.add(r.cells[dimensionCol]);
      if (r.cells.B) regions.add(r.cells.B);
      if (r.cells.G) statuses.add(r.cells.G);
    });
    return {
      dims: Array.from(dims),
      regions: Array.from(regions),
      statuses: Array.from(statuses),
    };
  }, [activeRows, dimensionCol]);

  const hasActiveFilters =
    filters.dimensionFilter !== 'ALL' ||
    filters.region !== 'ALL' ||
    filters.status !== 'ALL';

  const handleResetView = () => {
    onChangeFilters({ dimensionFilter: 'ALL', region: 'ALL', status: 'ALL' });
  };

  const handleCrossFilterDimension = (label: string) => {
    onChangeFilters({
      ...filters,
      dimensionFilter: filters.dimensionFilter === label ? 'ALL' : label,
    });
  };

  const handleQuickPasteChange = (raw: string) => {
    setQuickPasteText(raw);
    if (!raw.trim()) {
      setDetectedSummary(null);
      setNeedsAiExtract(false);
      return;
    }
    const parsed = parseQuickDataInput(raw);
    if (parsed) {
      setNeedsAiExtract(false);
      setDetectedSummary(parsed.summaryText);
      onApplyQuickData(parsed);
      onChangeYCol(parsed.primaryValueCol);
      onChangeCompareCol(parsed.secondaryValueCol || 'AVG');
      onChangeFilters({ dimensionFilter: 'ALL', region: 'ALL', status: 'ALL' });
    } else {
      const hasNumbers = (raw.match(/\d+/g) || []).length >= 2;
      setNeedsAiExtract(hasNumbers && raw.trim().length > 15);
      setDetectedSummary(
        hasNumbers
          ? 'Unstructured text detected — click "Extract with AI" to convert into instant charts'
          : 'Type or paste pairs (Sales: 45k, Ops: 32k), CSV rows, JSON, or drop a file...'
      );
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;
    const parsed = parseQuickDataInput(pasted);
    if (!parsed && (pasted.match(/\d+/g) || []).length >= 2 && pasted.trim().length > 20) {
      // Unstructured paragraph fallback automatically triggered on paste
      void onExtractUnstructuredAi(pasted.trim());
      setNeedsAiExtract(false);
      setDetectedSummary('Extracting structured chart data from paragraph...');
    }
  };

  const handleSelectSamplePreset = (preset: (typeof SAMPLE_DATA_PRESETS)[number]) => {
    setQuickPasteText(preset.text);
    const parsed = parseQuickDataInput(preset.text);
    if (parsed) {
      setNeedsAiExtract(false);
      setDetectedSummary(`${preset.name} · ${parsed.summaryText}`);
      onApplyQuickData(parsed);
      onChangeYCol(parsed.primaryValueCol);
      onChangeCompareCol(parsed.secondaryValueCol || 'AVG');
      handleResetView();
    }
  };

  const processUploadedFile = async (file: File) => {
    try {
      const parsed = await importSpreadsheetFile(file);
      const detected = detectColumnsFromRows(parsed.rows, parsed.headers);
      const numCols = parsed.numericCols || detected.numericCols;
      const pctCols = parsed.percentCols || detected.percentCols;
      onImportSheet(parsed.headers, parsed.rows, file.name, numCols, pctCols);
      onChangeYCol(parsed.primaryValueCol || numCols[0] || 'D');
      onChangeCompareCol(parsed.secondaryValueCol || numCols[1] || 'AVG');
      handleResetView();
      setNeedsAiExtract(false);
      setDetectedSummary(
        `Loaded ${file.name} (${parsed.rows.length} rows) — all 14 charts synced`
      );
      setImportNotice(`Loaded ${parsed.rows.length} rows from ${file.name}`);
      setTimeout(() => setImportNotice(null), 4500);
    } catch (err) {
      onApiError(err instanceof Error ? err.message : 'Failed to parse uploaded file.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processUploadedFile(file);
    }
  };

  const diffResult = useMemo(() => {
    if (!compareDiff) return null;
    return computeVersionDiff(v1Rows, activeRows, repo.numericCols, repo.percentCols);
  }, [compareDiff, v1Rows, activeRows, repo.numericCols, repo.percentCols]);

  const collaboratorByCell = useMemo(() => {
    const map = new Map<string, Collaborator>();
    collaborators.forEach((c) => {
      if (c.activeCell) map.set(c.activeCell, c);
    });
    return map;
  }, [collaborators]);

  const formatCellWithCurrency = (raw: string, evaluated: string | number, col: ColKey) => {
    if (repo.numericCols.includes(col)) {
      const num = typeof evaluated === 'number' ? evaluated : parseNumeric(evaluated);
      const formatted = new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 0,
      }).format(Math.abs(num));
      return `${num < 0 ? '-' : ''}${currency}${formatted}`;
    }
    return formatCellDisplay(raw, evaluated, col, repo.numericCols, repo.percentCols);
  };

  const columnTotals = useMemo(() => {
    const totals: Partial<Record<ColKey, string>> = {};
    COL_KEYS.forEach((col) => {
      if (repo.numericCols.includes(col)) {
        const sum = activeRows.reduce(
          (acc, _r, idx) => acc + parseNumeric(evaluateCellValue(activeRows, idx, col)),
          0
        );
        const formatted = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(
          Math.abs(sum)
        );
        totals[col] = `${sum < 0 ? '-' : ''}${currency}${formatted}`;
      } else if (repo.percentCols.includes(col)) {
        const vals = activeRows.map((row, idx) => {
          const raw = row.cells[col] ?? '';
          const evaluated = evaluateCellValue(activeRows, idx, col);
          const num = typeof evaluated === 'number' ? evaluated : parseNumeric(evaluated);
          return raw.startsWith('=') ? num * 100 : Math.abs(num) <= 1 && num !== 0 ? num * 100 : num;
        });
        const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        totals[col] = `${avg.toFixed(1)}%`;
      }
    });
    return totals;
  }, [activeRows, repo.numericCols, repo.percentCols, currency]);

  const handleFormulaBarCommit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeRows.length === 0) return;
    onCommitCellEdit(safeRowIndex, selectedCell.col, formulaBarInput);
    setEditingCell(null);
  };

  const handleExplainFormula = async () => {
    if (!activeRaw) return;
    setExplaining(true);
    setExplanation(null);
    try {
      const evaluated = evaluateCellValue(activeRows, safeRowIndex, selectedCell.col);
      const displayVal = formatCellWithCurrency(activeRaw, evaluated, selectedCell.col);
      const res = await fetch('/api/ai/explain-formula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cellCoord: activeCoord,
          formula: activeRaw,
          computedValue: displayVal,
          headers: repo.headers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to explain formula.');
      setExplanation({
        cellCoord: activeCoord,
        formula: activeRaw,
        plainEnglish: data.plainEnglish,
        stepByStep: Array.isArray(data.stepByStep) ? data.stepByStep : [],
        formulaLogic: data.formulaLogic || activeRaw,
        tweakSuggestion: data.tweakSuggestion,
      });
    } catch (err) {
      onApiError(err instanceof Error ? err.message : 'Unable to explain formula.');
    } finally {
      setExplaining(false);
    }
  };

  const handleTweakWithAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tweakInput.trim()) return;
    setTweakLoading(true);
    try {
      const res = await fetch('/api/ai/tweak-formula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cellCoord: activeCoord,
          currentFormula: activeRaw,
          instruction: tweakInput.trim(),
          headers: repo.headers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to tweak formula.');
      if (data.newFormula) {
        onCommitCellEdit(safeRowIndex, selectedCell.col, data.newFormula);
        setFormulaBarInput(data.newFormula);
        setTweakInput('');
      }
    } catch (err) {
      onApiError(err instanceof Error ? err.message : 'Unable to tweak formula.');
    } finally {
      setTweakLoading(false);
    }
  };

  const handleAiPromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || aiLoading) return;
    onRunAiPrompt(aiPrompt.trim());
  };

  const showTable = layoutMode === 'stacked' || layoutMode === 'split' || layoutMode === 'table';
  const showCharts = layoutMode === 'stacked' || layoutMode === 'split' || layoutMode === 'charts';
  const isYPercent = repo.percentCols.includes(yCol);
  const isCount = aggregation === 'count';

  const renderChartsBlock = (
    <BiChartGallery
      model={biModel}
      currency={currency}
      isPercent={isYPercent}
      isCount={isCount}
      activeDimensionFilter={filters.dimensionFilter}
      onCrossFilterDimension={handleCrossFilterDimension}
      columnsCount={layoutMode === 'split' ? 2 : 3}
      pinnedCharts={pinnedCharts}
      onTogglePinChart={onTogglePinChart}
    />
  );

  const renderTableBlock = (
    <div className="space-y-3">
      {/* Formula Bar & Plain-English Explainer */}
      <div className="bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1.5 bg-[#0F172A] text-white font-mono text-xs font-semibold rounded-md tabular-nums">
              {activeCoord}
            </span>
            <span className="text-xs font-mono text-slate-400">fx</span>
          </div>

          <form
            onSubmit={handleFormulaBarCommit}
            className="flex-1 min-w-[200px] flex items-center gap-2"
          >
            <input
              type="text"
              value={formulaBarFocused ? formulaBarInput : activeRaw}
              onChange={(e) => {
                setFormulaBarInput(e.target.value);
                onLiveCellChange(safeRowIndex, selectedCell.col, e.target.value);
              }}
              onFocus={() => {
                setFormulaBarFocused(true);
                setFormulaBarInput(activeRaw);
              }}
              onBlur={() => setFormulaBarFocused(false)}
              aria-label={`Formula or value for cell ${activeCoord}`}
              className="w-full px-3 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-slate-200 rounded-md text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#4F46E5]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Commit
            </button>
          </form>

          <button
            type="button"
            onClick={handleExplainFormula}
            disabled={explaining || !activeRaw}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {explaining ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <HelpCircle className="w-3.5 h-3.5" />
            )}
            <span>Plain-English Formula Explainer</span>
          </button>

          <form onSubmit={handleTweakWithAi} className="flex items-center gap-1.5 shrink-0">
            <input
              type="text"
              value={tweakInput}
              onChange={(e) => setTweakInput(e.target.value)}
              placeholder="Tweak cell with AI..."
              className="w-40 px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-md text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#4F46E5]"
            />
            <button
              type="submit"
              disabled={tweakLoading || !tweakInput.trim()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tweakLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>Tweak</span>
            </button>
          </form>
        </div>

        {explanation && (
          <div className="mt-3 p-4 bg-[#F8FAFC] border border-indigo-200 rounded-lg">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-[#4F46E5]">
                  Plain-English Formula Breakdown · Cell {explanation.cellCoord}
                </div>
                <p className="mt-1 text-sm text-[#0F172A] font-medium">
                  {explanation.plainEnglish}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExplanation(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close formula explainer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1">Step-by-Step Logic</div>
                <ul className="space-y-1 text-slate-600 list-disc list-inside">
                  {explanation.stepByStep.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Formula Expression</div>
                <pre className="p-2 bg-white border border-slate-200 rounded font-mono text-[11px] text-[#0F172A] overflow-x-auto">
                  {explanation.formulaLogic}
                </pre>
                <div className="mt-2 text-slate-600">
                  <span className="font-semibold text-slate-700">Suggested enhancement: </span>
                  {explanation.tweakSuggestion}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live-Synced Editable Data Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-[#0F172A]">Live-Synced Data Table</span>
            <span className="text-xs text-slate-500 ml-2">
              Click any cell and type — all 14 charts &amp; slides update on every keystroke
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAddRow}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Row</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#0F172A] text-white text-xs">
                <th className="w-8 px-2 py-2.5 text-center font-mono font-medium text-slate-400 border-r border-slate-800">
                  #
                </th>
                {COL_KEYS.map((col, idx) => (
                  <th
                    key={col}
                    className={`px-2.5 py-2.5 font-semibold border-r border-slate-800 last:border-r-0 ${
                      repo.numericCols.includes(col) || repo.percentCols.includes(col)
                        ? 'text-right'
                        : 'text-left'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] text-amber-400">{col}</span>
                      <span className="truncate max-w-[130px]">{repo.headers[idx]}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {activeRows.map((row, rIdx) => {
                const excelRowNum = rIdx + 2;
                const rowDiff = diffResult?.rowDiffs.get(row.id);
                const statusLower = (row.cells.G || '').toLowerCase();
                const isAlertRow =
                  statusLower.includes('over') ||
                  statusLower.includes('bottleneck') ||
                  statusLower.includes('risk') ||
                  statusLower.includes('below');
                const isRowFilteredMatch =
                  filters.dimensionFilter !== 'ALL' &&
                  row.cells[dimensionCol] === filters.dimensionFilter;

                return (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      isRowFilteredMatch
                        ? 'bg-indigo-50/70'
                        : isAlertRow
                        ? 'bg-red-50/45 hover:bg-red-50/75'
                        : rowDiff?.status === 'added'
                        ? 'bg-emerald-50/50 hover:bg-emerald-50'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="px-2 py-2 text-center font-mono text-slate-400 bg-[#F8FAFC] border-r border-slate-200 tabular-nums select-none">
                      {excelRowNum}
                    </td>

                    {COL_KEYS.map((col) => {
                      const coord = formatCoord(col, rIdx);
                      const raw = row.cells[col] ?? '';
                      const evaluated = evaluateCellValue(activeRows, rIdx, col);
                      const formatted = formatCellWithCurrency(raw, evaluated, col);

                      const isSelected = safeRowIndex === rIdx && selectedCell.col === col;
                      const isEditing =
                        editingCell?.rowIndex === rIdx && editingCell?.col === col;
                      const activeCollab = collaboratorByCell.get(coord);
                      const cellFlag = row.flags?.[col];
                      const cellDiff = rowDiff?.cellDiffs[col];
                      const isNumeric =
                        repo.numericCols.includes(col) || repo.percentCols.includes(col);

                      return (
                        <td
                          key={col}
                          onClick={() => selectCell(rIdx, col, true)}
                          className={`relative px-2.5 py-2 border-r border-slate-200 last:border-r-0 cursor-cell transition-colors ${
                            isNumeric ? 'text-right font-mono tabular-nums' : 'text-left'
                          } ${
                            cellFlag === 'red'
                              ? 'bg-red-50/80 text-red-900 font-semibold'
                              : cellFlag === 'amber'
                              ? 'bg-amber-50/80 text-amber-900 font-medium'
                              : cellFlag === 'emerald'
                              ? 'text-emerald-800 font-medium'
                              : 'text-[#0F172A]'
                          } ${
                            isSelected
                              ? 'ring-2 ring-inset ring-[#4F46E5] bg-indigo-50/40'
                              : activeCollab
                              ? 'ring-1 ring-inset ring-amber-400'
                              : ''
                          }`}
                        >
                          {activeCollab && (
                            <span
                              className="absolute -top-2 right-1 z-10 px-1 py-0.5 text-[9px] font-medium text-white rounded shadow-xs pointer-events-none"
                              style={{ backgroundColor: activeCollab.accentColor }}
                            >
                              {activeCollab.name.split(' ')[0]}
                            </span>
                          )}

                          {isEditing ? (
                            <input
                              type="text"
                              autoFocus
                              value={formulaBarInput}
                              onChange={(e) => {
                                const next = e.target.value;
                                setFormulaBarInput(next);
                                onLiveCellChange(rIdx, col, next);
                              }}
                              onBlur={() => {
                                onCommitCellEdit(rIdx, col, formulaBarInput);
                                setEditingCell(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  onCommitCellEdit(rIdx, col, formulaBarInput);
                                  setEditingCell(null);
                                } else if (e.key === 'Escape') {
                                  setEditingCell(null);
                                }
                              }}
                              className={`w-full bg-white px-1.5 py-0.5 border border-[#4F46E5] rounded text-xs font-mono focus:outline-none ${
                                isNumeric ? 'text-right' : 'text-left'
                              }`}
                            />
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              {compareDiff && cellDiff?.changed ? (
                                <div className="flex flex-wrap items-center justify-end gap-1">
                                  <span className="line-through text-red-600/80 text-[11px] font-mono">
                                    {cellDiff.oldDisplay}
                                  </span>
                                  <span className="text-slate-400">→</span>
                                  <span className="font-semibold text-emerald-700 font-mono">
                                    {cellDiff.newDisplay}
                                  </span>
                                </div>
                              ) : col === 'G' ? (
                                <span className="inline-flex items-center gap-1 font-medium whitespace-nowrap">
                                  {statusLower.includes('approved') ||
                                  statusLower.includes('verified') ||
                                  statusLower.includes('closed') ||
                                  statusLower.includes('optimal') ? (
                                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                  ) : statusLower.includes('over') ||
                                    statusLower.includes('bottleneck') ||
                                    statusLower.includes('risk') ? (
                                    <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" />
                                  ) : null}
                                  <span>{formatted}</span>
                                </span>
                              ) : (
                                <span
                                  className="truncate block max-w-[160px]"
                                  title={raw.startsWith('=') ? `Formula: ${raw}` : formatted}
                                >
                                  {formatted}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {compareDiff &&
                diffResult &&
                diffResult.removedRows.map((rem) => (
                  <tr key={`rem-${rem.id}`} className="bg-red-50/70 text-red-800/80 line-through">
                    <td className="px-2 py-2 text-center font-mono text-[11px] border-r border-slate-200">
                      DEL
                    </td>
                    {COL_KEYS.map((col) => (
                      <td
                        key={col}
                        className={`px-2.5 py-2 border-r border-slate-200 last:border-r-0 ${
                          repo.numericCols.includes(col) || repo.percentCols.includes(col)
                            ? 'text-right font-mono tabular-nums'
                            : 'text-left'
                        }`}
                      >
                        {rem.cells[col]}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>

            <tfoot>
              <tr className="bg-[#F8FAFC] border-t-2 border-slate-200 text-xs font-bold text-[#0F172A]">
                <td className="px-2 py-2 text-center font-mono text-[10px] text-slate-500 border-r border-slate-200">
                  Σ
                </td>
                {COL_KEYS.map((col, idx) => (
                  <td
                    key={`tot-${col}`}
                    className={`px-2.5 py-2 border-r border-slate-200 last:border-r-0 ${
                      repo.numericCols.includes(col) || repo.percentCols.includes(col)
                        ? 'text-right font-mono tabular-nums text-[#0F172A]'
                        : 'text-left text-slate-500'
                    }`}
                  >
                    {idx === 0 ? 'Total / Avg' : columnTotals[col] ?? ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* 1. Prominent Universal "Drop a File or Paste Any Data" Instant Bar */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={handleDrop}
        className={`bg-white border rounded-xl p-4 transition-colors ${
          isDraggingFile ? 'border-[#4F46E5] bg-indigo-50/40 ring-2 ring-[#4F46E5]/20' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5">
            <ClipboardPaste className="w-4 h-4 text-[#4F46E5]" />
            <div>
              <h1 className="text-sm font-bold text-[#0F172A]">
                Drop a File or Paste Any Data
              </h1>
              <p className="text-xs text-slate-500">
                Drop .xlsx, .xls, .csv, .json, or .txt — or paste rows, text (`Marketing: 45000, Sales: 80000`), or pairs (`Q1: 50k vs 62k`) for instant charts
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Try Sample Data:</span>
            {SAMPLE_DATA_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => handleSelectSamplePreset(preset)}
                className="px-2.5 py-1 text-xs font-semibold text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.name}
              </button>
            ))}

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.json,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileUp className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Upload File</span>
            </button>

            {quickPasteText && (
              <button
                type="button"
                onClick={() => {
                  setQuickPasteText('');
                  setDetectedSummary(null);
                  setNeedsAiExtract(false);
                }}
                className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-[#0F172A] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <textarea
          rows={2}
          value={quickPasteText}
          onChange={(e) => handleQuickPasteChange(e.target.value)}
          onPaste={handlePaste}
          placeholder="Paste or type any numbers here (e.g. Marketing: 45000, Sales: 80000, Ops: 32000 or Target vs Actual — Q1: 50k vs 62k, Q2: 60k vs 58k) or drag & drop a file anywhere in this box..."
          className="w-full px-3.5 py-2 text-xs font-mono bg-[#F8FAFC] border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#4F46E5] focus:ring-2 focus:ring-indigo-500/15 resize-y"
        />

        {(detectedSummary || needsAiExtract || extractingAi) && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={`font-mono font-medium ${
                needsAiExtract ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {extractingAi ? 'Extracting structured rows with GridGit AI...' : detectedSummary}
            </span>
            <div className="flex items-center gap-3">
              {needsAiExtract && (
                <button
                  type="button"
                  disabled={extractingAi}
                  onClick={() => void onExtractUnstructuredAi(quickPasteText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 rounded-md cursor-pointer"
                >
                  {extractingAi ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>Extract Table with AI</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSaveChartSnapshot('Committed instant dataset snapshot')}
                className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
              >
                Save Version Snapshot
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Axis Switcher, Interactive Category Filters, Data Prep & View Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
              role="group"
              aria-label="Workspace Layout Mode"
            >
              <button
                type="button"
                onClick={() => onChangeLayoutMode('stacked')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === 'stacked'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Rows3 className="w-3.5 h-3.5 text-[#4F46E5]" />
                <span>Charts + Table</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeLayoutMode('split')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === 'split'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 text-[#059669]" />
                <span>Side-by-Side</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeLayoutMode('charts')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === 'charts'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Charts Only</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeLayoutMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  layoutMode === 'table'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Table Only</span>
              </button>
            </div>

            {/* One-Click Axis & Metric Switcher */}
            <div className="flex flex-wrap items-center gap-1.5 pl-1 border-l border-slate-200">
              <label className="text-[11px] font-semibold text-slate-500 ml-1">Category:</label>
              <select
                aria-label="Category Column"
                value={dimensionCol}
                onChange={(e) => {
                  onChangeDimensionCol(e.target.value as ColKey);
                  onChangeFilters({ ...filters, dimensionFilter: 'ALL' });
                }}
                className="px-2 py-1 text-xs font-medium bg-[#F8FAFC] border border-slate-200 rounded-md text-[#0F172A] cursor-pointer"
              >
                {availableDimensionCols.map((col) => (
                  <option key={col} value={col}>
                    {repo.headers[COL_KEYS.indexOf(col)]}
                  </option>
                ))}
              </select>

              <label className="text-[11px] font-semibold text-slate-500 ml-1">Value:</label>
              <select
                aria-label="Value Column"
                value={yCol}
                onChange={(e) => onChangeYCol(e.target.value as ColKey)}
                className="px-2 py-1 text-xs font-medium bg-[#F8FAFC] border border-slate-200 rounded-md text-[#0F172A] cursor-pointer"
              >
                {availableMeasureCols.map((col) => (
                  <option key={col} value={col}>
                    {repo.headers[COL_KEYS.indexOf(col)]}
                  </option>
                ))}
              </select>

              <label className="text-[11px] font-semibold text-slate-500 ml-1">
                Compare Against:
              </label>
              <select
                aria-label="Compare Against Column"
                value={compareCol}
                onChange={(e) => onChangeCompareCol(e.target.value as ColKey | 'AVG')}
                className="px-2 py-1 text-xs font-medium bg-[#F8FAFC] border border-slate-200 rounded-md text-[#0F172A] cursor-pointer"
              >
                <option value="AVG">Dataset Average</option>
                {availableMeasureCols.map((col) => (
                  <option key={col} value={col}>
                    {repo.headers[COL_KEYS.indexOf(col)]}
                  </option>
                ))}
              </select>

              <label className="text-[11px] font-semibold text-slate-500 ml-1">Agg:</label>
              <select
                aria-label="Aggregation Function"
                value={aggregation}
                onChange={(e) => onChangeAggregation(e.target.value as AggregationFn)}
                className="px-2 py-1 text-xs font-medium bg-[#F8FAFC] border border-slate-200 rounded-md text-[#0F172A] cursor-pointer"
              >
                <option value="sum">Sum</option>
                <option value="avg">Average</option>
                <option value="count">Count</option>
                <option value="min">Min</option>
                <option value="max">Max</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>Import File</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportRepoToXlsx(
                  repo.title,
                  repo.headers,
                  activeRows,
                  repo.numericCols,
                  repo.percentCols
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export .xlsx</span>
            </button>
          </div>
        </div>

        {/* Row 2: Click-to-Filter Category Buttons, Region/Status Filters & Quick Prep */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Filter:</span>
            {uniqueSlicers.dims.slice(0, 6).map((cat) => {
              const active = filters.dimensionFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCrossFilterDimension(cat)}
                  className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                      : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-indigo-50 hover:text-[#4F46E5]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}

            {uniqueSlicers.regions.length > 1 && (
              <select
                aria-label="Filter by Region"
                value={filters.region}
                onChange={(e) => onChangeFilters({ ...filters, region: e.target.value })}
                className="px-2 py-1 text-xs bg-[#F8FAFC] border border-slate-200 rounded-md text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Regions</option>
                {uniqueSlicers.regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            )}

            {uniqueSlicers.statuses.length > 1 && (
              <select
                aria-label="Filter by Status"
                value={filters.status}
                onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
                className="px-2 py-1 text-xs bg-[#F8FAFC] border border-slate-200 rounded-md text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                {uniqueSlicers.statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetView}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 rounded-md cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                <span>Reset View</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-0.5">Quick Clean:</span>
            <button
              type="button"
              onClick={onDataPrepRemoveDuplicates}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <CopyMinus className="w-3 h-3 text-[#4F46E5]" />
              <span>Remove Duplicates</span>
            </button>
            <button
              type="button"
              onClick={onDataPrepFixMissing}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wrench className="w-3 h-3 text-[#059669]" />
              <span>Fix Missing</span>
            </button>
            <button
              type="button"
              onClick={onToggleCurrency}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Coins className="w-3 h-3 text-[#F59E0B]" />
              <span>Currency ({currency})</span>
            </button>
            <button
              type="button"
              onClick={() => onDataPrepSortDesc(yCol)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowDownWideNarrow className="w-3 h-3 text-[#0F172A]" />
              <span>Sort High-to-Low</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Ask GridGit AI Bar & Collapsible What-If Sliders (Scale Values %, Target Line) */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-3">
        <form onSubmit={handleAiPromptSubmit} className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Sparkles className="w-4 h-4 text-[#4F46E5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => onChangeAiPrompt(e.target.value)}
              placeholder='Ask GridGit AI... (e.g. "Sort highest to lowest", "Add 18% GST column", "Calculate variance % vs target")'
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#4F46E5]"
            />
          </div>
          <button
            type="submit"
            disabled={aiLoading || !aiPrompt.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {aiLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Applying...</span>
              </>
            ) : (
              <span>Ask GridGit AI</span>
            )}
          </button>
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_AI_TWEAKS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={aiLoading}
                onClick={() => {
                  onChangeAiPrompt(q);
                  onRunAiPrompt(q);
                }}
                className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-[#F8FAFC] hover:bg-indigo-50 hover:text-[#4F46E5] border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </form>

        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onChangeWhatIf({ ...whatIf, expanded: !whatIf.expanded })}
            className="w-full flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="text-xs font-bold text-[#0F172A]">
                What-If Sliders (Scale Values % &amp; Target Line)
              </span>
              <span className="text-xs text-slate-500 hidden sm:inline">
                · Simulate live multipliers across every chart
              </span>
            </div>
            <div className="flex items-center gap-3">
              {(whatIf.scaleValuesPct !== 0 || whatIf.targetLinePct !== 0) && (
                <span className="text-xs font-mono font-semibold text-[#4F46E5] tabular-nums">
                  Scale {whatIf.scaleValuesPct >= 0 ? '+' : ''}
                  {whatIf.scaleValuesPct}% · Target {whatIf.targetLinePct >= 0 ? '+' : ''}
                  {whatIf.targetLinePct}%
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
            <div className="pt-3 mt-2 border-t border-slate-100 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="slider-scale" className="font-medium text-slate-700">
                      Scale Values %
                    </label>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {whatIf.scaleValuesPct >= 0 ? '+' : ''}
                      {whatIf.scaleValuesPct}%
                    </span>
                  </div>
                  <input
                    id="slider-scale"
                    type="range"
                    min={-50}
                    max={100}
                    step={1}
                    value={whatIf.scaleValuesPct}
                    onChange={(e) =>
                      onChangeWhatIf({ ...whatIf, scaleValuesPct: Number(e.target.value) })
                    }
                    className="w-full accent-[#4F46E5] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="slider-target-line" className="font-medium text-slate-700">
                      Target Line %
                    </label>
                    <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {whatIf.targetLinePct >= 0 ? '+' : ''}
                      {whatIf.targetLinePct}%
                    </span>
                  </div>
                  <input
                    id="slider-target-line"
                    type="range"
                    min={-50}
                    max={100}
                    step={1}
                    value={whatIf.targetLinePct}
                    onChange={(e) =>
                      onChangeWhatIf({ ...whatIf, targetLinePct: Number(e.target.value) })
                    }
                    className="w-full accent-[#F59E0B] cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {importNotice && (
                  <span className="text-xs font-medium text-emerald-700">{importNotice}</span>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeWhatIf({
                        ...whatIf,
                        scaleValuesPct: 0,
                        targetLinePct: 0,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSaveWhatIfVersion}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>Save Scenario as Version</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Version Diff Banner */}
      {compareDiff && diffResult && (
        <div className="px-4 py-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 text-[#0F172A]">
            <GitCompare className="w-4 h-4 text-[#4F46E5]" />
            <span className="font-semibold">
              Comparing {repo.versions.find((v) => v.id === repo.activeVersionId)?.label} against v1.0
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums text-slate-700">
              {diffResult.changedCellCount} cells modified · +{diffResult.addedCount} added · -
              {diffResult.removedCount} removed
            </span>
          </div>
          <span className="text-slate-600">Inline old → new highlights active</span>
        </div>
      )}

      {/* 4. Main Workspace Canvas: All-Charts Instant Grid Above, Live-Synced Data Table Below (or Side-by-Side) */}
      {layoutMode === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-4">{renderTableBlock}</div>
          <div className="lg:col-span-7">{renderChartsBlock}</div>
        </div>
      ) : (
        <div className="space-y-5">
          {showCharts && renderChartsBlock}
          {showTable && renderTableBlock}
        </div>
      )}
    </div>
  );
};
