import { useMemo, useState } from 'react';
import {
  COLLABORATORS,
  INITIAL_REPOS,
  PUBLIC_TEMPLATES,
  RECRUITABLE_CANDIDATES,
} from './data/datasets';
import {
  ActiveView,
  AuditCommit,
  COL_KEYS,
  CellFlag,
  ColKey,
  Collaborator,
  GridRepo,
  PRReviewThread,
  PrivacyMode,
  PublicTemplate,
  ReviewTargetType,
  SheetRow,
  SignOffType,
  VersionSnapshot,
  WhatIfState,
} from './types/gridgit';
import { evaluateCellValue, parseNumeric } from './utils/formulaEngine';
import { ParsedInstantData, detectColumnsFromRows } from './utils/instantDataParser';
import {
  AggregationFn,
  BiFilterState,
  BiWhatIfState,
  CurrencySymbol,
  buildBiModel,
} from './utils/biAggregation';
import { TopWorkspaceBar } from './components/TopWorkspaceBar';
import { SpreadsheetView, WorkspaceLayoutMode } from './components/SpreadsheetView';
import { PowerBIDashboardView } from './components/PowerBIDashboardView';
import { ReviewsAuditView } from './components/ReviewsAuditView';
import { TemplatesGalleryView } from './components/TemplatesGalleryView';
import { InviteShareModal } from './components/InviteShareModal';
import { PresentationStoryModal } from './components/PresentationStoryModal';

function makeHash(): string {
  return Math.random().toString(16).slice(2, 9);
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function cloneRows(rows: SheetRow[]): SheetRow[] {
  return rows.map((r) => ({
    id: r.id,
    cells: { ...r.cells },
    flags: r.flags ? { ...r.flags } : undefined,
  }));
}

export default function App() {
  const [repos, setRepos] = useState<GridRepo[]>(INITIAL_REPOS);
  const [activeRepoId, setActiveRepoId] = useState<string>(INITIAL_REPOS[0].id);
  const [activeView, setActiveView] = useState<ActiveView>('spreadsheet');
  const [layoutMode, setLayoutMode] = useState<WorkspaceLayoutMode>('stacked');
  const [compareDiff, setCompareDiff] = useState<boolean>(false);
  const [collaborators, setCollaborators] = useState<Collaborator[]>(COLLABORATORS);
  const [templates, setTemplates] = useState<PublicTemplate[]>(PUBLIC_TEMPLATES);

  // Axis, Aggregation, Slicers, Currency & What-If state
  const [currency, setCurrency] = useState<CurrencySymbol>('$');
  const [dimensionCol, setDimensionCol] = useState<ColKey>('A');
  const [yCol, setYCol] = useState<ColKey>('D');
  const [compareCol, setCompareCol] = useState<ColKey | 'AVG'>('E');
  const [aggregation, setAggregation] = useState<AggregationFn>('sum');
  const [filters, setFilters] = useState<BiFilterState>({
    dimensionFilter: 'ALL',
    region: 'ALL',
    status: 'ALL',
  });
  const [biWhatIf, setBiWhatIf] = useState<BiWhatIfState>({
    expanded: false,
    scaleValuesPct: 0,
    targetLinePct: 0,
  });

  // Executive Summary What-If state
  const [whatIf, setWhatIf] = useState<WhatIfState>({
    expanded: false,
    revenueGrowthPct: 0,
    costVariancePct: 0,
    opsSpendPct: 0,
  });

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [extractingAi, setExtractingAi] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [insightsLoading, setInsightsLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [generatingWorkspace, setGeneratingWorkspace] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [presentationOpen, setPresentationOpen] = useState(false);

  const activeRepo = useMemo(
    () => repos.find((r) => r.id === activeRepoId) ?? repos[0],
    [repos, activeRepoId]
  );

  const activeVersion = useMemo(
    () =>
      activeRepo.versions.find((v) => v.id === activeRepo.activeVersionId) ??
      activeRepo.versions[activeRepo.versions.length - 1],
    [activeRepo]
  );

  const v1Rows = useMemo(
    () => activeRepo.versions[0]?.rows ?? activeVersion.rows,
    [activeRepo, activeVersion]
  );

  // Build synchronized visual model driving all 11 charts + 5 KPIs + Presentation Mode
  const biModel = useMemo(
    () =>
      buildBiModel(
        activeRepo,
        activeVersion.rows,
        dimensionCol,
        yCol,
        compareCol,
        aggregation,
        filters,
        biWhatIf,
        currency
      ),
    [
      activeRepo,
      activeVersion.rows,
      dimensionCol,
      yCol,
      compareCol,
      aggregation,
      filters,
      biWhatIf,
      currency,
    ]
  );

  const updateActiveRepo = (updater: (repo: GridRepo) => GridRepo) => {
    setRepos((prev) => prev.map((r) => (r.id === activeRepo.id ? updater(r) : r)));
  };

  const appendCommit = (
    repo: GridRepo,
    message: string,
    diffStats: string,
    source: AuditCommit['source'],
    versionTag?: string
  ): AuditCommit[] => {
    const newCommit: AuditCommit = {
      id: `c-${Date.now()}`,
      hash: makeHash(),
      timestamp: nowTimestamp(),
      author: 'Elena Vance',
      versionTag: versionTag || repo.activeVersionId.toUpperCase(),
      message,
      diffStats,
      source,
    };
    return [newCommit, ...repo.auditLog];
  };

  const handleLiveCellChange = (rowIndex: number, col: ColKey, value: string) => {
    updateActiveRepo((repo) => ({
      ...repo,
      versions: repo.versions.map((v) => {
        if (v.id !== repo.activeVersionId) return v;
        const nextRows = cloneRows(v.rows);
        if (!nextRows[rowIndex]) return v;
        nextRows[rowIndex].cells[col] = value;
        return { ...v, rows: nextRows };
      }),
    }));
  };

  const handleCommitCellEdit = (rowIndex: number, col: ColKey, value: string) => {
    updateActiveRepo((repo) => {
      const updatedVersions = repo.versions.map((v) => {
        if (v.id !== repo.activeVersionId) return v;
        const nextRows = cloneRows(v.rows);
        if (!nextRows[rowIndex]) return v;
        nextRows[rowIndex].cells[col] = value;
        return { ...v, rows: nextRows };
      });
      const coord = `${col}${rowIndex + 2}`;
      return {
        ...repo,
        versions: updatedVersions,
        auditLog: appendCommit(
          repo,
          `Edited cell ${coord} to "${value}"`,
          '1 cell',
          'manual'
        ),
      };
    });
  };

  const handleApplyQuickData = (parsed: ParsedInstantData) => {
    updateActiveRepo((repo) => ({
      ...repo,
      headers: parsed.headers,
      numericCols: parsed.numericCols,
      percentCols: parsed.percentCols,
      versions: repo.versions.map((v) =>
        v.id === repo.activeVersionId ? { ...v, rows: parsed.rows } : v
      ),
    }));
  };

  const handleSaveChartSnapshot = (summaryLabel: string) => {
    const nextVerNum = activeRepo.versions.length + 1;
    const newVerId = `v${nextVerNum}`;
    const label = `v${nextVerNum}.0: Snapshot`;

    updateActiveRepo((repo) => ({
      ...repo,
      activeVersionId: newVerId,
      versions: [
        ...repo.versions,
        {
          id: newVerId,
          label,
          timestamp: nowTimestamp(),
          author: 'Elena Vance',
          summary: summaryLabel,
          rows: cloneRows(activeVersion.rows),
        },
      ],
      auditLog: appendCommit(
        repo,
        summaryLabel,
        `${activeVersion.rows.length} rows`,
        'manual',
        `v${nextVerNum}.0`
      ),
    }));
    setAiStatusMessage(`${summaryLabel} — saved as ${label}.`);
  };

  // One-Click Quick Clean Handlers
  const handleDataPrepRemoveDuplicates = () => {
    const seen = new Set<string>();
    const deduped: SheetRow[] = [];
    let removed = 0;

    activeVersion.rows.forEach((row) => {
      const key = `${(row.cells.A || '').toLowerCase().replace(/\s*\(dup\)\s*/g, '').trim()}|${(row.cells.B || '').toLowerCase().trim()}`;
      if (seen.has(key)) {
        removed++;
      } else {
        seen.add(key);
        deduped.push(row);
      }
    });

    updateActiveRepo((repo) => ({
      ...repo,
      versions: repo.versions.map((v) =>
        v.id === repo.activeVersionId ? { ...v, rows: deduped } : v
      ),
      auditLog: appendCommit(
        repo,
        removed > 0
          ? `Quick Clean: removed ${removed} duplicate row(s)`
          : 'Quick Clean: verified 0 duplicate rows',
        removed > 0 ? `-${removed} rows` : '0 changes',
        'manual'
      ),
    }));
    setAiStatusMessage(
      removed > 0
        ? `Removed ${removed} duplicate row(s) and updated all 11 charts.`
        : 'Dataset checked — no duplicate categories found.'
    );
  };

  const handleDataPrepFixMissing = () => {
    let fixedCount = 0;
    const colAverages: Partial<Record<ColKey, number>> = {};
    activeRepo.numericCols.forEach((col) => {
      const nums = activeVersion.rows
        .map((r, idx) => parseNumeric(evaluateCellValue(activeVersion.rows, idx, col)))
        .filter((n) => n !== 0);
      colAverages[col] = nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
    });

    const cleaned = activeVersion.rows.map((r, rIdx) => {
      const nextCells = { ...r.cells };
      COL_KEYS.forEach((col) => {
        if (!nextCells[col] || !nextCells[col].trim()) {
          fixedCount++;
          if (activeRepo.numericCols.includes(col)) {
            nextCells[col] = String(colAverages[col] ?? 0);
          } else if (activeRepo.percentCols.includes(col)) {
            nextCells[col] = `=(D${rIdx + 2}-E${rIdx + 2})/D${rIdx + 2}`;
          } else if (col === 'G') {
            nextCells[col] = 'On Track';
          } else {
            nextCells[col] = 'Unassigned';
          }
        }
      });
      return { ...r, cells: nextCells };
    });

    updateActiveRepo((repo) => ({
      ...repo,
      versions: repo.versions.map((v) =>
        v.id === repo.activeVersionId ? { ...v, rows: cleaned } : v
      ),
      auditLog: appendCommit(
        repo,
        `Quick Clean: imputed ${fixedCount} missing cell(s)`,
        `~${fixedCount} cells`,
        'manual'
      ),
    }));
    setAiStatusMessage(
      fixedCount > 0
        ? `Fixed ${fixedCount} missing value(s) across the sheet.`
        : 'No missing values detected.'
    );
  };

  const handleDataPrepSortDesc = (col: ColKey) => {
    const sorted = [...activeVersion.rows].sort((a, b) => {
      const aIdx = activeVersion.rows.indexOf(a);
      const bIdx = activeVersion.rows.indexOf(b);
      const aVal = parseNumeric(evaluateCellValue(activeVersion.rows, aIdx, col));
      const bVal = parseNumeric(evaluateCellValue(activeVersion.rows, bIdx, col));
      return bVal - aVal;
    });

    updateActiveRepo((repo) => ({
      ...repo,
      versions: repo.versions.map((v) =>
        v.id === repo.activeVersionId ? { ...v, rows: sorted } : v
      ),
      auditLog: appendCommit(
        repo,
        `Sorted rows high-to-low by ${repo.headers[COL_KEYS.indexOf(col)]}`,
        `${sorted.length} rows`,
        'manual'
      ),
    }));
    setAiStatusMessage(`Sorted rows highest-to-lowest by ${activeRepo.headers[COL_KEYS.indexOf(col)]}.`);
  };

  const handleSaveBiWhatIfVersion = () => {
    const nextVersionNumber = activeRepo.versions.length + 1;
    const newVerId = `v${nextVersionNumber}`;
    const label = `v${nextVersionNumber}.0: What-If (${biWhatIf.scaleValuesPct >= 0 ? '+' : ''}${biWhatIf.scaleValuesPct}% Scale)`;

    const simulatedRows: SheetRow[] = activeVersion.rows.map((r, rIdx) => {
      const baseD = parseNumeric(evaluateCellValue(activeVersion.rows, rIdx, 'D'));
      const baseE = parseNumeric(evaluateCellValue(activeVersion.rows, rIdx, 'E'));
      const simD = Math.round(baseD * (1 + biWhatIf.scaleValuesPct / 100));
      const simE = Math.round(baseE * (1 + biWhatIf.targetLinePct / 100));
      const excelRow = rIdx + 2;

      return {
        id: r.id,
        cells: {
          ...r.cells,
          D: String(simD),
          E: String(simE),
          F: `=(D${excelRow}-E${excelRow})/D${excelRow}`,
        },
        flags: r.flags ? { ...r.flags } : undefined,
      };
    });

    updateActiveRepo((repo) => ({
      ...repo,
      activeVersionId: newVerId,
      versions: [
        ...repo.versions,
        {
          id: newVerId,
          label,
          timestamp: nowTimestamp(),
          author: 'Elena Vance',
          summary: `What-If Scenario: Scale ${biWhatIf.scaleValuesPct}%, Target Line ${biWhatIf.targetLinePct}%`,
          rows: simulatedRows,
        },
      ],
      auditLog: appendCommit(
        repo,
        `Saved ${label} scenario`,
        `~${simulatedRows.length} rows`,
        'what-if',
        `v${nextVersionNumber}.0`
      ),
    }));

    setBiWhatIf({ expanded: false, scaleValuesPct: 0, targetLinePct: 0 });
    setAiStatusMessage(`Saved What-If scenario as "${label}".`);
  };

  const handleExtractUnstructuredAi = async (rawText: string) => {
    setExtractingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/parse-unstructured', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to parse unstructured text.');

      const rawRows: Array<Record<ColKey, string>> = Array.isArray(data.rows) ? data.rows : [];
      if (rawRows.length === 0) throw new Error('No numeric categories found in text.');

      const builtRows: SheetRow[] = rawRows.map((cells, idx) => ({
        id: `ai-ext-${Date.now()}-${idx}`,
        cells: {
          A: cells.A || `Category ${idx + 1}`,
          B: cells.B || 'Extracted',
          C: cells.C || 'GridGit AI',
          D: cells.D || '0',
          E: cells.E || '0',
          F: cells.F || `=(D${idx + 2}-E${idx + 2})/D${idx + 2}`,
          G: cells.G || 'On Track',
        },
      }));

      const headersArr =
        Array.isArray(data.headers) && data.headers.length === 7
          ? (data.headers as [string, string, string, string, string, string, string])
          : ([
              'Category',
              'Segment',
              'Source',
              'Primary Value',
              'Comparison',
              'Difference %',
              'Status',
            ] as [string, string, string, string, string, string, string]);

      const detected = detectColumnsFromRows(builtRows, headersArr);
      handleApplyQuickData({
        headers: headersArr,
        rows: builtRows,
        numericCols: detected.numericCols,
        percentCols: detected.percentCols,
        activeColCount: 7,
        labelCol: 'A',
        primaryValueCol: 'D',
        secondaryValueCol: 'E',
        summaryText: data.summaryText || `Extracted ${builtRows.length} rows with GridGit AI`,
      });
      setYCol('D');
      setCompareCol('E');
      setFilters({ dimensionFilter: 'ALL', region: 'ALL', status: 'ALL' });
      setAiStatusMessage(
        data.summaryText || `Extracted ${builtRows.length} structured rows into all 11 charts.`
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to parse unstructured text.');
    } finally {
      setExtractingAi(false);
    }
  };

  const handleAddRow = () => {
    updateActiveRepo((repo) => {
      const nextExcelRow = activeVersion.rows.length + 2;
      const newRow: SheetRow = {
        id: `row-${Date.now()}`,
        cells: {
          A: 'New Segment',
          B: 'North America',
          C: 'Elena Vance',
          D: '180000',
          E: '115000',
          F: `=(D${nextExcelRow}-E${nextExcelRow})/D${nextExcelRow}`,
          G: 'On Track',
        },
      };
      const updatedVersions = repo.versions.map((v) =>
        v.id === repo.activeVersionId ? { ...v, rows: [...v.rows, newRow] } : v
      );
      return {
        ...repo,
        versions: updatedVersions,
        auditLog: appendCommit(
          repo,
          `Added row ${nextExcelRow} (${newRow.cells.A})`,
          '+1 row',
          'manual'
        ),
      };
    });
  };

  const handleImportSheet = (
    headers: [string, string, string, string, string, string, string],
    rows: SheetRow[],
    fileName: string,
    numericCols: ColKey[],
    percentCols: ColKey[]
  ) => {
    updateActiveRepo((repo) => {
      const newVerId = `v${repo.versions.length + 1}`;
      const newVer: VersionSnapshot = {
        id: newVerId,
        label: `v${repo.versions.length + 1}.0: Imported (${fileName})`,
        timestamp: nowTimestamp(),
        author: 'Elena Vance',
        summary: `Imported ${rows.length} rows via SheetJS`,
        rows,
      };
      return {
        ...repo,
        headers,
        numericCols,
        percentCols,
        activeVersionId: newVerId,
        versions: [...repo.versions, newVer],
        auditLog: appendCommit(
          repo,
          `Imported ${fileName} (${rows.length} rows)`,
          `+${rows.length} rows`,
          'import',
          `v${repo.versions.length + 1}.0`
        ),
      };
    });
  };

  const handleRunAiPrompt = async (promptText: string) => {
    setAiLoading(true);
    setAiError(null);
    setAiStatusMessage(null);
    try {
      const res = await fetch('/api/ai/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          repoTitle: activeRepo.title,
          activeVersion: activeVersion.label,
          headers: activeRepo.headers,
          rows: activeVersion.rows.map((r) => ({ id: r.id, cells: r.cells })),
          v1Rows: v1Rows.map((r) => ({ id: r.id, cells: r.cells })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'GridGit AI command failed.');
      }

      const cellEdits: Array<{
        rowIndex: number;
        colKey: string;
        value: string;
        flag?: string;
      }> = Array.isArray(data.cellEdits) ? data.cellEdits : [];
      const removeIndices = new Set<number>(
        Array.isArray(data.removeRowIndices) ? data.removeRowIndices : []
      );
      const newInsights: string[] = Array.isArray(data.newInsights) ? data.newInsights : [];
      const updatedHeaders =
        Array.isArray(data.updatedHeaders) && data.updatedHeaders.length === 7
          ? (data.updatedHeaders as [string, string, string, string, string, string, string])
          : null;
      const sortBy = data.sortBy as { colKey?: string; direction?: string } | undefined;

      updateActiveRepo((repo) => {
        const nextHeaders = updatedHeaders ?? repo.headers;
        let nextNumericCols = repo.numericCols;
        let nextPercentCols = repo.percentCols;

        const updatedVersions = repo.versions.map((v) => {
          if (v.id !== repo.activeVersionId) return v;
          const nextRows = cloneRows(v.rows);

          cellEdits.forEach((edit) => {
            const target = nextRows[edit.rowIndex];
            const col = edit.colKey?.toUpperCase() as ColKey;
            if (!target || !COL_KEYS.includes(col)) return;
            target.cells[col] = edit.value;
            if (edit.flag && ['red', 'amber', 'emerald', 'none'].includes(edit.flag)) {
              target.flags = { ...(target.flags || {}), [col]: edit.flag as CellFlag };
            }
          });

          let finalRows = nextRows.filter((_, idx) => !removeIndices.has(idx));

          if (sortBy?.colKey && COL_KEYS.includes(sortBy.colKey.toUpperCase() as ColKey)) {
            const sCol = sortBy.colKey.toUpperCase() as ColKey;
            const desc = (sortBy.direction || '').toLowerCase() !== 'asc';
            finalRows = [...finalRows].sort((a, b) => {
              const aIdx = finalRows.indexOf(a);
              const bIdx = finalRows.indexOf(b);
              const aVal = parseNumeric(evaluateCellValue(finalRows, aIdx, sCol));
              const bVal = parseNumeric(evaluateCellValue(finalRows, bIdx, sCol));
              return desc ? bVal - aVal : aVal - bVal;
            });
          }

          if (updatedHeaders) {
            const detected = detectColumnsFromRows(finalRows, nextHeaders);
            nextNumericCols = detected.numericCols;
            nextPercentCols = detected.percentCols;
          }

          return { ...v, rows: finalRows };
        });

        const diffParts: string[] = [];
        if (cellEdits.length > 0) diffParts.push(`~${cellEdits.length} cells`);
        if (removeIndices.size > 0) diffParts.push(`-${removeIndices.size} rows`);
        if (sortBy?.colKey) diffParts.push(`sorted by ${sortBy.colKey}`);

        return {
          ...repo,
          headers: nextHeaders,
          numericCols: nextNumericCols,
          percentCols: nextPercentCols,
          versions: updatedVersions,
          executiveInsights:
            newInsights.length > 0 ? newInsights.slice(0, 4) : repo.executiveInsights,
          auditLog: appendCommit(
            repo,
            data.commitMessage || promptText,
            diffParts.join(' · ') || 'AI insight sync',
            'ai'
          ),
        };
      });

      if (/compare\s+v1/i.test(promptText)) {
        setCompareDiff(true);
      }
      setAiStatusMessage(data.summary || 'AI command executed and committed.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach GridGit AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveWhatIfVersion = () => {
    const nextVersionNumber = activeRepo.versions.length + 1;
    const newVerId = `v${nextVersionNumber}`;
    const label = `v${nextVersionNumber}.0: What-If (${whatIf.revenueGrowthPct >= 0 ? '+' : ''}${whatIf.revenueGrowthPct}% Rev)`;

    const simulatedRows: SheetRow[] = activeVersion.rows.map((r, rIdx) => {
      const baseRev = parseNumeric(evaluateCellValue(activeVersion.rows, rIdx, 'D'));
      const baseCost = parseNumeric(evaluateCellValue(activeVersion.rows, rIdx, 'E'));
      const isMarketingOrOps = /marketing|ops|advisory|demand|supply/i.test(r.cells.A || '');
      const simRev = Math.round(baseRev * (1 + whatIf.revenueGrowthPct / 100));
      const opsAdj = isMarketingOrOps ? whatIf.opsSpendPct / 100 : 0;
      const simCost = Math.round(baseCost * (1 + whatIf.costVariancePct / 100 + opsAdj));
      const excelRow = rIdx + 2;

      return {
        id: r.id,
        cells: {
          ...r.cells,
          D: String(simRev),
          E: String(simCost),
          F: `=(D${excelRow}-E${excelRow})/D${excelRow}`,
        },
        flags: r.flags ? { ...r.flags } : undefined,
      };
    });

    updateActiveRepo((repo) => ({
      ...repo,
      activeVersionId: newVerId,
      versions: [
        ...repo.versions,
        {
          id: newVerId,
          label,
          timestamp: nowTimestamp(),
          author: 'Elena Vance',
          summary: `Saved What-If scenario (Rev ${whatIf.revenueGrowthPct}%, Cost ${whatIf.costVariancePct}%, Ops ${whatIf.opsSpendPct}%)`,
          rows: simulatedRows,
        },
      ],
      auditLog: appendCommit(
        repo,
        `Saved ${label} snapshot`,
        `~${simulatedRows.length} rows`,
        'what-if',
        `v${nextVersionNumber}.0`
      ),
    }));

    setWhatIf({ expanded: false, revenueGrowthPct: 0, costVariancePct: 0, opsSpendPct: 0 });
    setAiStatusMessage(`Saved scenario snapshot "${label}" and updated version history.`);
  };

  const handleRefreshInsights = async () => {
    setInsightsLoading(true);
    setAiError(null);
    try {
      const totalRev = activeVersion.rows.reduce(
        (acc, _r, idx) => acc + parseNumeric(evaluateCellValue(activeVersion.rows, idx, 'D')),
        0
      );
      const totalCost = activeVersion.rows.reduce(
        (acc, _r, idx) => acc + parseNumeric(evaluateCellValue(activeVersion.rows, idx, 'E')),
        0
      );
      const res = await fetch('/api/ai/executive-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoTitle: activeRepo.title,
          kpis: {
            totalRevenue: totalRev,
            totalCost,
            netMarginPct: totalRev > 0 ? ((totalRev - totalCost) / totalRev) * 100 : 0,
          },
          rows: activeVersion.rows.map((r) => ({ id: r.id, cells: r.cells })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to refresh executive insights.');
      if (Array.isArray(data.bullets) && data.bullets.length > 0) {
        updateActiveRepo((repo) => ({
          ...repo,
          executiveInsights: data.bullets.slice(0, 4),
          auditLog: appendCommit(repo, 'Refreshed AI executive summary', '3 insights', 'ai'),
        }));
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to refresh insights.');
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleResolveWithAi = async (reviewId: string) => {
    const targetReview = activeRepo.reviews.find((r) => r.id === reviewId);
    if (!targetReview) return;
    setResolvingId(reviewId);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/resolve-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commentText: targetReview.comment,
          targetRef: targetReview.targetRef,
          headers: activeRepo.headers,
          rows: activeVersion.rows.map((r) => ({ id: r.id, cells: r.cells })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resolve review with AI.');

      const cellEdits: Array<{
        rowIndex: number;
        colKey: string;
        value: string;
        flag?: string;
      }> = Array.isArray(data.cellEdits) ? data.cellEdits : [];

      updateActiveRepo((repo) => {
        const updatedVersions = repo.versions.map((v) => {
          if (v.id !== repo.activeVersionId) return v;
          const nextRows = cloneRows(v.rows);
          cellEdits.forEach((edit) => {
            const row = nextRows[edit.rowIndex];
            const col = edit.colKey?.toUpperCase() as ColKey;
            if (!row || !COL_KEYS.includes(col)) return;
            row.cells[col] = edit.value;
            if (edit.flag && ['red', 'amber', 'emerald', 'none'].includes(edit.flag)) {
              row.flags = { ...(row.flags || {}), [col]: edit.flag as CellFlag };
            }
          });
          return { ...v, rows: nextRows };
        });

        const updatedReviews = repo.reviews.map((rev) =>
          rev.id === reviewId
            ? {
                ...rev,
                resolved: true,
                replies: [
                  ...rev.replies,
                  {
                    id: `rep-${Date.now()}`,
                    author: 'GridGit AI',
                    text: data.resolutionSummary || 'Applied AI-recommended adjustment.',
                    timestamp: 'Just now',
                  },
                ],
              }
            : rev
        );

        return {
          ...repo,
          versions: updatedVersions,
          reviews: updatedReviews,
          auditLog: appendCommit(
            repo,
            data.commitMessage || `Resolved PR review on ${targetReview.targetRef}`,
            `~${cellEdits.length} cells`,
            'ai'
          ),
        };
      });

      setAiStatusMessage(
        data.resolutionSummary || `Resolved review on ${targetReview.targetRef}.`
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to resolve comment with AI.');
    } finally {
      setResolvingId(null);
    }
  };

  const handleSetSignOff = (reviewId: string, signOff: SignOffType) => {
    updateActiveRepo((repo) => ({
      ...repo,
      reviews: repo.reviews.map((r) =>
        r.id === reviewId
          ? { ...r, signOff, resolved: signOff !== 'none' ? true : r.resolved }
          : r
      ),
      auditLog: appendCommit(
        repo,
        signOff === 'none'
          ? 'Cleared review sign-off status'
          : `Signed off review (${signOff === 'faculty_verified' ? 'Faculty Verified' : 'Manager Approved'})`,
        'PR sign-off',
        'manual'
      ),
    }));
  };

  const handleAddReviewThread = (
    targetType: ReviewTargetType,
    targetRef: string,
    comment: string
  ) => {
    const newThread: PRReviewThread = {
      id: `rev-${Date.now()}`,
      targetType,
      targetRef,
      authorName: 'Elena Vance',
      authorRole: 'Finance Lead',
      authorAvatar:
        collaborators[0]?.avatar || '/src/assets/images/avatar_finance_lead_1796224632095.jpg',
      comment,
      timestamp: 'Just now',
      resolved: false,
      signOff: 'none',
      replies: [],
    };
    updateActiveRepo((repo) => ({
      ...repo,
      reviews: [newThread, ...repo.reviews],
    }));
  };

  const handleAddReply = (reviewId: string, text: string) => {
    updateActiveRepo((repo) => ({
      ...repo,
      reviews: repo.reviews.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              replies: [
                ...r.replies,
                { id: `rep-${Date.now()}`, author: 'Elena Vance', text, timestamp: 'Just now' },
              ],
            }
          : r
      ),
    }));
  };

  const handleForkRepo = () => {
    const forkedId = `${activeRepo.id}-fork-${Date.now()}`;
    const forkedRepo: GridRepo = {
      ...activeRepo,
      id: forkedId,
      title: `${activeRepo.title} (Fork)`,
      slug: `workspace/${activeRepo.slug.split('/').pop()}-fork`,
      privacy: 'private',
      forksCount: 0,
      versions: activeRepo.versions.map((v) => ({ ...v, rows: cloneRows(v.rows) })),
      reviews: [...activeRepo.reviews],
      auditLog: [
        {
          id: `c-${Date.now()}`,
          hash: makeHash(),
          timestamp: nowTimestamp(),
          author: 'Elena Vance',
          versionTag: 'v2.0',
          message: `Forked repository from ${activeRepo.slug}`,
          diffStats: `${activeVersion.rows.length} rows`,
          source: 'fork',
        },
        ...activeRepo.auditLog,
      ],
    };
    setRepos((prev) => [
      ...prev.map((r) =>
        r.id === activeRepo.id ? { ...r, forksCount: r.forksCount + 1 } : r
      ),
      forkedRepo,
    ]);
    setActiveRepoId(forkedId);
    setAiStatusMessage(`Forked "${activeRepo.title}" into your Private Vault.`);
  };

  const handleForkTemplate = (tpl: PublicTemplate) => {
    const newId = `fork-${tpl.id}-${Date.now()}`;
    const v1RowsCopy = tpl.rows.map((r) => ({
      id: r.id,
      cells: { ...r.cells, F: '25.0' },
    }));
    const newRepo: GridRepo = {
      id: newId,
      title: `${tpl.title} (Fork)`,
      slug: `my-team/${tpl.slug.split('/').pop()}`,
      description: tpl.description,
      privacy: 'private',
      category: tpl.category,
      forksCount: 0,
      headers: tpl.headers,
      numericCols: ['D', 'E'],
      percentCols: ['F'],
      activeVersionId: 'v2',
      versions: [
        {
          id: 'v1',
          label: 'v1.0: Template Baseline',
          timestamp: nowTimestamp(),
          author: tpl.author,
          summary: 'Original public template baseline.',
          rows: v1RowsCopy,
        },
        {
          id: 'v2',
          label: 'v2.0: Forked Active Model',
          timestamp: nowTimestamp(),
          author: 'Elena Vance',
          summary: `Forked from ${tpl.slug} with live Excel formulas.`,
          rows: cloneRows(tpl.rows),
        },
      ],
      executiveInsights: [...tpl.insights],
      reviews: [],
      auditLog: [
        {
          id: `c-${Date.now()}`,
          hash: makeHash(),
          timestamp: nowTimestamp(),
          author: 'Elena Vance',
          versionTag: 'v2.0',
          message: `Forked public template "${tpl.title}" by ${tpl.author}`,
          diffStats: `+${tpl.rows.length} rows`,
          source: 'fork',
        },
      ],
    };

    setTemplates((prev) =>
      prev.map((t) => (t.id === tpl.id ? { ...t, forksCount: t.forksCount + 1 } : t))
    );
    setRepos((prev) => [...prev, newRepo]);
    setActiveRepoId(newId);
    setActiveView('spreadsheet');
    setLayoutMode('stacked');
    setAiStatusMessage(`Forked template "${tpl.title}" — all 11 charts ready.`);
  };

  const handleGenerateWorkspace = async (prompt: string, privacy: PrivacyMode) => {
    setGeneratingWorkspace(true);
    setAiError(null);
    setAiStatusMessage(null);
    try {
      const res = await fetch('/api/ai/generate-workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, privacy }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate workspace.');

      const rawRows: Array<Record<ColKey, string>> = Array.isArray(data.rows) ? data.rows : [];
      const builtRows: SheetRow[] = rawRows.map((cells, idx) => ({
        id: `gen-row-${Date.now()}-${idx}`,
        cells: {
          A: cells.A || `Line Item ${idx + 1}`,
          B: cells.B || 'North America',
          C: cells.C || 'Elena Vance',
          D: cells.D || '100000',
          E: cells.E || '70000',
          F: cells.F || `=(D${idx + 2}-E${idx + 2})/D${idx + 2}`,
          G: cells.G || 'On Track',
        },
      }));

      const headersArr =
        Array.isArray(data.headers) && data.headers.length === 7
          ? (data.headers as [string, string, string, string, string, string, string])
          : ([
              'Line Item',
              'Region',
              'Owner',
              'Revenue ($)',
              'Cost ($)',
              'Margin %',
              'Status',
            ] as [string, string, string, string, string, string, string]);

      const newId = `gen-${Date.now()}`;
      const newRepo: GridRepo = {
        id: newId,
        title: data.title || 'AI Generated Model',
        slug: data.slug || `gridgit/model-${Date.now().toString().slice(-4)}`,
        description: data.description || prompt,
        privacy,
        category: 'AI Generated',
        forksCount: 0,
        headers: headersArr,
        numericCols: ['D', 'E'],
        percentCols: ['F'],
        activeVersionId: 'v2',
        versions: [
          {
            id: 'v1',
            label: 'v1.0: Initial Draft',
            timestamp: nowTimestamp(),
            author: 'GridGit AI',
            summary: 'Initial draft prior to formula normalization.',
            rows: builtRows.map((r) => ({ id: r.id, cells: { ...r.cells, F: '25.0' } })),
          },
          {
            id: 'v2',
            label: 'v2.0: AI Generated & Linked',
            timestamp: nowTimestamp(),
            author: 'GridGit AI',
            summary: `Generated from prompt: "${prompt}"`,
            rows: builtRows,
          },
        ],
        executiveInsights:
          Array.isArray(data.insights) && data.insights.length > 0
            ? data.insights
            : ['Workspace generated with live formula linkage to all 11 charts.'],
        reviews: data.initialReviewComment
          ? [
              {
                id: `rev-gen-${Date.now()}`,
                targetType: 'cell',
                targetRef: 'Cell E2',
                authorName: 'Prof. David Miller',
                authorRole: 'Academic Reviewer',
                authorAvatar: '/src/assets/images/avatar_academic_reviewer_1796224633425.jpg',
                comment: data.initialReviewComment,
                timestamp: 'Just now',
                resolved: false,
                signOff: 'none',
                replies: [],
              },
            ]
          : [],
        auditLog: [
          {
            id: `c-gen-${Date.now()}`,
            hash: makeHash(),
            timestamp: nowTimestamp(),
            author: 'GridGit AI',
            versionTag: 'v2.0',
            message: `Generated multi-tab workbook + visual gallery from prompt`,
            diffStats: `+${builtRows.length} rows`,
            source: 'ai',
          },
        ],
      };

      setRepos((prev) => [...prev, newRepo]);
      setActiveRepoId(newId);
      setActiveView('spreadsheet');
      setLayoutMode('stacked');
      setAiStatusMessage(`Created "${newRepo.title}" with all 11 live charts.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate workspace.');
    } finally {
      setGeneratingWorkspace(false);
    }
  };

  const handleRecruitCandidate = (candidate: Collaborator) => {
    setCollaborators((prev) => {
      if (prev.some((c) => c.id === candidate.id)) return prev;
      return [...prev, { ...candidate, availability: 'Added to active repo' }];
    });
    updateActiveRepo((repo) => ({
      ...repo,
      auditLog: appendCommit(
        repo,
        `Added ${candidate.name} (${candidate.role}) to repository team`,
        '+1 member',
        'manual'
      ),
    }));
  };

  const handleInviteEmail = (email: string, role: string) => {
    const cleanName = email.split('@')[0].replace(/[._-]/g, ' ');
    const displayName = cleanName.replace(/\b\w/g, (c) => c.toUpperCase());
    const newCollab: Collaborator = {
      id: `invited-${Date.now()}`,
      name: displayName || email,
      role,
      department: 'Invited Collaborator',
      avatar: '/src/assets/images/avatar_data_analyst_1796224632663.jpg',
      accentColor: '#4F46E5',
      specialty: role,
      availability: 'Invited via Share modal',
      assignedRows: 1,
      completedRows: 0,
    };
    setCollaborators((prev) => [...prev, newCollab]);
    updateActiveRepo((repo) => ({
      ...repo,
      auditLog: appendCommit(repo, `Invited ${email} as ${role}`, '+1 member', 'manual'),
    }));
  };

  const unresolvedReviewCount = activeRepo.reviews.filter((r) => !r.resolved).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopWorkspaceBar
        activeView={activeView}
        onSelectView={setActiveView}
        repos={repos}
        activeRepo={activeRepo}
        onSelectRepo={(id) => {
          setActiveRepoId(id);
          setCompareDiff(false);
          setFilters({ dimensionFilter: 'ALL', region: 'ALL', status: 'ALL' });
          setAiStatusMessage(null);
          setAiError(null);
        }}
        onTogglePrivacy={(privacy) =>
          updateActiveRepo((repo) => ({ ...repo, privacy }))
        }
        onSelectVersion={(versionId) =>
          updateActiveRepo((repo) => ({ ...repo, activeVersionId: versionId }))
        }
        compareDiff={compareDiff}
        onToggleCompareDiff={() => setCompareDiff((prev) => !prev)}
        collaborators={collaborators}
        onForkRepo={handleForkRepo}
        onOpenInvite={() => setInviteOpen(true)}
        onOpenPresentation={() => setPresentationOpen(true)}
        aiStatusMessage={aiStatusMessage}
        aiError={aiError}
        onDismissAiBanner={() => {
          setAiStatusMessage(null);
          setAiError(null);
        }}
        unresolvedReviewCount={unresolvedReviewCount}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-5 no-print">
        {activeView === 'spreadsheet' && (
          <SpreadsheetView
            repo={activeRepo}
            activeRows={activeVersion.rows}
            v1Rows={v1Rows}
            compareDiff={compareDiff}
            onToggleCompareDiff={() => setCompareDiff((prev) => !prev)}
            collaborators={collaborators}
            layoutMode={layoutMode}
            onChangeLayoutMode={(mode) => {
              setLayoutMode(mode);
              setActiveView('spreadsheet');
            }}
            onLiveCellChange={handleLiveCellChange}
            onCommitCellEdit={handleCommitCellEdit}
            onAddRow={handleAddRow}
            onImportSheet={handleImportSheet}
            onApplyQuickData={handleApplyQuickData}
            onSaveChartSnapshot={handleSaveChartSnapshot}
            onDataPrepRemoveDuplicates={handleDataPrepRemoveDuplicates}
            onDataPrepFixMissing={handleDataPrepFixMissing}
            onDataPrepSortDesc={handleDataPrepSortDesc}
            currency={currency}
            onToggleCurrency={() => setCurrency((c) => (c === '$' ? '₹' : '$'))}
            dimensionCol={dimensionCol}
            onChangeDimensionCol={setDimensionCol}
            yCol={yCol}
            onChangeYCol={setYCol}
            compareCol={compareCol}
            onChangeCompareCol={setCompareCol}
            aggregation={aggregation}
            onChangeAggregation={setAggregation}
            filters={filters}
            onChangeFilters={setFilters}
            whatIf={biWhatIf}
            onChangeWhatIf={setBiWhatIf}
            onSaveWhatIfVersion={handleSaveBiWhatIfVersion}
            biModel={biModel}
            aiPrompt={aiPrompt}
            onChangeAiPrompt={setAiPrompt}
            onRunAiPrompt={handleRunAiPrompt}
            aiLoading={aiLoading}
            onExtractUnstructuredAi={handleExtractUnstructuredAi}
            extractingAi={extractingAi}
            onApiError={(msg) => setAiError(msg)}
          />
        )}

        {activeView === 'dashboard' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-4 py-2.5">
              <span className="text-xs font-medium text-slate-600">
                Executive Summary &amp; Scenario Modeling · Live synced with Visual Studio
              </span>
              <button
                type="button"
                onClick={() => setActiveView('spreadsheet')}
                className="px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
              >
                Back to Visual Studio
              </button>
            </div>
            <PowerBIDashboardView
              repo={activeRepo}
              activeRows={activeVersion.rows}
              v1Rows={v1Rows}
              whatIf={whatIf}
              onChangeWhatIf={setWhatIf}
              onSaveWhatIfVersion={handleSaveWhatIfVersion}
              onRefreshInsights={handleRefreshInsights}
              insightsLoading={insightsLoading}
            />
          </div>
        )}

        {activeView === 'reviews' && (
          <ReviewsAuditView
            repo={activeRepo}
            collaborators={collaborators}
            onResolveWithAi={handleResolveWithAi}
            resolvingId={resolvingId}
            onSetSignOff={handleSetSignOff}
            onAddReviewThread={handleAddReviewThread}
            onAddReply={handleAddReply}
          />
        )}

        {activeView === 'templates' && (
          <TemplatesGalleryView
            templates={templates}
            candidates={RECRUITABLE_CANDIDATES}
            activeCollaborators={collaborators}
            onForkTemplate={handleForkTemplate}
            onRecruitCandidate={handleRecruitCandidate}
            onGenerateWorkspace={handleGenerateWorkspace}
            generatingWorkspace={generatingWorkspace}
          />
        )}
      </main>

      <InviteShareModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        repo={activeRepo}
        collaborators={collaborators}
        onInviteEmail={handleInviteEmail}
      />

      <PresentationStoryModal
        open={presentationOpen}
        onClose={() => setPresentationOpen(false)}
        repo={activeRepo}
        model={biModel}
        currency={currency}
        isPercent={activeRepo.percentCols.includes(yCol)}
        isCount={aggregation === 'count'}
        onRefreshInsights={handleRefreshInsights}
        insightsLoading={insightsLoading}
        activeDimensionFilter={filters.dimensionFilter}
        onCrossFilterDimension={(label) =>
          setFilters((prev) => ({
            ...prev,
            dimensionFilter: prev.dimensionFilter === label ? 'ALL' : label,
          }))
        }
      />
    </div>
  );
}
