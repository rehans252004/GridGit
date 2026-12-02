import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Save,
  FolderOpen,
  Copy,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  FileJson,
  Check,
} from 'lucide-react';
import { PresentationTheme, SavedProjectRecord } from '../types/gridgit';
import { exportRepoToXlsx, importSpreadsheetFile } from '../utils/xlsxUtils';
import { detectColumnsFromRows } from '../utils/instantDataParser';

interface SavedProjectsModalProps {
  open: boolean;
  initialFocusSave?: boolean;
  onClose: () => void;
  projects: SavedProjectRecord[];
  activeProjectName: string;
  activePinnedCount: number;
  activeTheme: PresentationTheme;
  onSaveProject: (name: string) => void;
  onOpenProject: (project: SavedProjectRecord) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onImportProjectRecord: (project: SavedProjectRecord) => void;
  onImportWorkbookIntoNewProject: (
    name: string,
    parsed: Awaited<ReturnType<typeof importSpreadsheetFile>>
  ) => void;
}

const THEME_LABEL: Record<PresentationTheme, string> = {
  executive_navy: 'Executive Navy',
  slate_minimal: 'Slate Minimal',
  emerald_growth: 'Emerald Growth',
};

export const SavedProjectsModal: React.FC<SavedProjectsModalProps> = ({
  open,
  initialFocusSave = false,
  onClose,
  projects,
  activeProjectName,
  activePinnedCount,
  activeTheme,
  onSaveProject,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectRecord,
  onImportWorkbookIntoNewProject,
}) => {
  const [nameInput, setNameInput] = useState(activeProjectName);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setNameInput(activeProjectName);
      setStatusMsg(null);
      setErrorMsg(null);
    }
  }, [open, activeProjectName]);

  if (!open) return null;

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim() || 'Untitled Workspace';
    onSaveProject(trimmed);
    setErrorMsg(null);
    setStatusMsg(`Saved "${trimmed}" to My Saved Projects.`);
  };

  const handleDownloadJson = (proj: SavedProjectRecord) => {
    const payload = JSON.stringify(proj, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = proj.name.replace(/[^a-z0-9_-]/gi, '_').toLowerCase() || 'gridgit_project';
    link.href = url;
    link.download = `${safeName}.gridgit.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadXlsx = (proj: SavedProjectRecord) => {
    const ver =
      proj.repo.versions.find((v) => v.id === proj.repo.activeVersionId) ??
      proj.repo.versions[proj.repo.versions.length - 1];
    if (!ver) return;
    exportRepoToXlsx(
      proj.name,
      proj.repo.headers,
      ver.rows,
      proj.repo.numericCols,
      proj.repo.percentCols
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (ext === 'json') {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<SavedProjectRecord>;
        if (
          parsed &&
          typeof parsed === 'object' &&
          parsed.repo &&
          Array.isArray(parsed.repo.headers) &&
          Array.isArray(parsed.repo.versions) &&
          parsed.repo.versions.length > 0
        ) {
          const restored: SavedProjectRecord = {
            id: `proj-${Date.now()}`,
            name: String(parsed.name || file.name.replace(/\.json$/i, '')),
            updatedAt: new Date().toLocaleString(),
            repo: parsed.repo,
            pinnedCharts: Array.isArray(parsed.pinnedCharts) ? parsed.pinnedCharts : [],
            presentationTheme:
              parsed.presentationTheme === 'slate_minimal' ||
              parsed.presentationTheme === 'emerald_growth'
                ? parsed.presentationTheme
                : 'executive_navy',
            dimensionCol: parsed.dimensionCol || 'A',
            yCol: parsed.yCol || 'D',
            compareCol: parsed.compareCol || 'AVG',
            aggregation: parsed.aggregation || 'sum',
            currency: parsed.currency === '₹' ? '₹' : '$',
          };
          onImportProjectRecord(restored);
          setStatusMsg(`Imported saved project "${restored.name}".`);
        } else {
          const fallbackParsed = await importSpreadsheetFile(file);
          const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
          onImportWorkbookIntoNewProject(cleanTitle, fallbackParsed);
          setStatusMsg(`Imported data from "${file.name}" into a new project.`);
        }
      } else {
        const wbParsed = await importSpreadsheetFile(file);
        const detected = detectColumnsFromRows(wbParsed.rows, wbParsed.headers);
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        onImportWorkbookIntoNewProject(cleanTitle, {
          ...wbParsed,
          numericCols: wbParsed.numericCols || detected.numericCols,
          percentCols: wbParsed.percentCols || detected.percentCols,
        });
        setStatusMsg(`Imported workbook "${file.name}" as a saved project.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to import project file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="My Saved Projects"
    >
      <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-[#F59E0B]" />
            <div>
              <h2 className="text-base font-bold">My Saved Projects</h2>
              <p className="text-xs text-slate-300">
                Save datasets, pinned charts, and presentation themes locally or export .json / .xlsx
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Saved Projects"
            className="p-1.5 text-slate-300 hover:text-white rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Save Current Workspace Box */}
          <form
            onSubmit={handleSaveSubmit}
            className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F172A]">Save Current Workspace</span>
              <span className="text-[11px] font-mono text-slate-500">
                {activePinnedCount} pinned · {THEME_LABEL[activeTheme]}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                autoFocus={initialFocusSave}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter project name..."
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Workspace</span>
              </button>
            </div>

            {statusMsg && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
            {errorMsg && <div className="text-xs text-red-600 font-medium">{errorMsg}</div>}
          </form>

          {/* Import .json / .xlsx Section */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <div className="text-xs font-bold text-[#0F172A]">
                Saved Workbooks ({projects.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Stored in browser storage · Export or re-import anytime
              </div>
            </div>

            <div>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,.xlsx,.xls,.csv"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-[#4F46E5]" />
                <span>Import .json / .xlsx</span>
              </button>
            </div>
          </div>

          {/* Saved Projects List */}
          {projects.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl px-4">
              <p className="text-sm font-medium text-slate-700">No saved projects yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Name your workspace above and click Save Workspace to keep your dataset, pinned charts, and theme.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {projects.map((proj) => {
                const activeVer =
                  proj.repo.versions.find((v) => v.id === proj.repo.activeVersionId) ??
                  proj.repo.versions[proj.repo.versions.length - 1];
                const rowCount = activeVer?.rows.length ?? 0;

                return (
                  <article
                    key={proj.id}
                    className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#0F172A] truncate">{proj.name}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                          <span>{rowCount} rows</span>
                          <span aria-hidden="true">·</span>
                          <span>{proj.pinnedCharts.length} pinned</span>
                          <span aria-hidden="true">·</span>
                          <span>{THEME_LABEL[proj.presentationTheme]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{proj.updatedAt}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProject(proj);
                          onClose();
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Open
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadJson(proj)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                        >
                          <FileJson className="w-3 h-3 text-[#4F46E5]" />
                          <span>.json</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadXlsx(proj)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3 h-3 text-[#059669]" />
                          <span>.xlsx</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
                        >
                          <Copy className="w-3 h-3 text-slate-500" />
                          <span>Duplicate</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj.id)}
                        aria-label={`Delete ${proj.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" />
            Export .json preserves pinned slides &amp; theme
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 font-semibold text-slate-700 hover:text-[#0F172A] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
