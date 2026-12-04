import React from 'react';
import {
  GitBranch,
  GitCompare,
  ChevronDown,
  AlertCircle,
  X,
  Presentation,
  Save,
  FolderOpen,
} from 'lucide-react';
import { GridRepo } from '../types/gridgit';

interface TopWorkspaceBarProps {
  repos: GridRepo[];
  activeRepo: GridRepo;
  onSelectRepo: (repoId: string) => void;
  onSelectVersion: (versionId: string) => void;
  compareDiff: boolean;
  onToggleCompareDiff: () => void;
  onOpenPresentation: () => void;
  onOpenSaveWorkspace: () => void;
  onOpenSavedProjects: () => void;
  savedProjectsCount: number;
  pinnedChartsCount: number;
  aiStatusMessage: string | null;
  aiError: string | null;
  onDismissAiBanner: () => void;
}

export const TopWorkspaceBar: React.FC<TopWorkspaceBarProps> = ({
  repos,
  activeRepo,
  onSelectRepo,
  onSelectVersion,
  compareDiff,
  onToggleCompareDiff,
  onOpenPresentation,
  onOpenSaveWorkspace,
  onOpenSavedProjects,
  savedProjectsCount,
  pinnedChartsCount,
  aiStatusMessage,
  aiError,
  onDismissAiBanner,
}) => {
  return (
    <div className="bg-white border-b border-slate-200 no-print">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between gap-8 border-b border-slate-100">
        {/* Zone 1: Single-element Brand Wordmark */}
        <div className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          <span className="w-7 h-7 rounded-md bg-[#0F172A] text-white flex items-center justify-center">
            <GitBranch className="w-4 h-4 text-[#F59E0B]" />
          </span>
          <span>GridGit</span>
        </div>

        {/* Zone 2: Clean Single-Line Nav Tab (Visual Studio) */}
        <nav className="flex items-center gap-7 h-full overflow-x-auto" aria-label="Workspace Views">
          <span className="relative h-full flex items-center text-sm font-semibold text-[#0F172A] whitespace-nowrap shrink-0">
            Visual Studio
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4F46E5] rounded-t-full" />
          </span>
        </nav>

        {/* Zone 3: 1 Primary CTA (Present to Leadership) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenPresentation}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <Presentation className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>
              {pinnedChartsCount > 0
                ? `Present to Leadership (${pinnedChartsCount})`
                : 'Present to Leadership'}
            </span>
          </button>
        </div>
      </header>

      {/* Dataset, Version Snapshot & Saved Workspace Strip */}
      <div className="max-w-[1440px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 bg-[#F8FAFC] border-b border-slate-200/80">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="relative flex items-center">
            <label htmlFor="repo-select" className="sr-only">
              Active Dataset
            </label>
            <select
              id="repo-select"
              value={activeRepo.id}
              onChange={(e) => onSelectRepo(e.target.value)}
              className="appearance-none bg-white border border-slate-200 hover:border-slate-300 rounded-lg pl-3 pr-8 py-1.5 text-sm font-semibold text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute right-2.5" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative flex items-center">
            <label htmlFor="version-select" className="sr-only">
              Version Snapshot
            </label>
            <select
              id="version-select"
              value={activeRepo.activeVersionId}
              onChange={(e) => onSelectVersion(e.target.value)}
              className="appearance-none bg-white border border-slate-200 hover:border-slate-300 rounded-lg pl-3 pr-8 py-1.5 text-xs font-mono font-medium text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              {activeRepo.versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 pointer-events-none absolute right-2.5" />
          </div>

          <button
            type="button"
            onClick={onToggleCompareDiff}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              compareDiff
                ? 'bg-indigo-50 border-[#4F46E5] text-[#4F46E5]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Compare Diff</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaveWorkspace}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Workspace</span>
          </button>

          <button
            type="button"
            onClick={onOpenSavedProjects}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Saved Projects</span>
            {savedProjectsCount > 0 && (
              <span className="font-mono text-slate-500 tabular-nums">({savedProjectsCount})</span>
            )}
          </button>
        </div>
      </div>

      {(aiStatusMessage || aiError) && (
        <div className="max-w-[1440px] mx-auto px-6 py-2 bg-white border-t border-slate-100 space-y-2">
          {aiStatusMessage && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
              <span>{aiStatusMessage}</span>
              <button
                type="button"
                onClick={onDismissAiBanner}
                aria-label="Dismiss status message"
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {aiError && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{aiError}</span>
              </div>
              <button
                type="button"
                onClick={onDismissAiBanner}
                aria-label="Dismiss error"
                className="text-red-700 hover:text-red-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
