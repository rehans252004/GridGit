import React, { useState } from 'react';
import {
  GitBranch,
  GitCompare,
  Lock,
  Globe,
  Share2,
  GitFork,
  ChevronDown,
  AlertCircle,
  X,
  Presentation,
  Save,
  FolderOpen,
} from 'lucide-react';
import { ActiveView, Collaborator, GridRepo, PrivacyMode } from '../types/gridgit';

interface TopWorkspaceBarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  repos: GridRepo[];
  activeRepo: GridRepo;
  onSelectRepo: (repoId: string) => void;
  onTogglePrivacy: (privacy: PrivacyMode) => void;
  onSelectVersion: (versionId: string) => void;
  compareDiff: boolean;
  onToggleCompareDiff: () => void;
  collaborators: Collaborator[];
  onForkRepo: () => void;
  onOpenInvite: () => void;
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
  activeView,
  onSelectView,
  repos,
  activeRepo,
  onSelectRepo,
  onTogglePrivacy,
  onSelectVersion,
  compareDiff,
  onToggleCompareDiff,
  collaborators,
  onForkRepo,
  onOpenInvite,
  onOpenPresentation,
  onOpenSaveWorkspace,
  onOpenSavedProjects,
  savedProjectsCount,
  pinnedChartsCount,
  aiStatusMessage,
  aiError,
  onDismissAiBanner,
}) => {
  const [hoveredCollab, setHoveredCollab] = useState<string | null>(null);

  return (
    <div className="bg-white border-b border-slate-200 no-print">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between gap-8 border-b border-slate-100">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('spreadsheet')}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded-md"
        >
          <span className="w-7 h-7 rounded-md bg-[#0F172A] text-white flex items-center justify-center">
            <GitBranch className="w-4 h-4 text-[#F59E0B]" />
          </span>
          <span>GridGit</span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Tabs (Visual Studio & Templates) */}
        <nav className="flex items-center gap-7 h-full overflow-x-auto" aria-label="Workspace Views">
          {(
            [
              { id: 'spreadsheet', label: 'Visual Studio' },
              { id: 'templates', label: 'Templates & Repos' },
            ] as const
          ).map((tab) => {
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectView(tab.id)}
                className={`relative h-full flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-[#4F46E5] ${
                  isActive
                    ? 'text-[#0F172A] font-semibold'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4F46E5] rounded-t-full" />
                )}
              </button>
            );
          })}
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

      {/* Repository Context & Collaboration Strip */}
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

          <span className="text-xs font-mono text-slate-500 hidden lg:inline truncate max-w-[220px]">
            {activeRepo.slug}
          </span>

          <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
            ·
          </span>

          <div
            className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg"
            role="group"
            aria-label="Repository Visibility"
          >
            <button
              type="button"
              onClick={() => onTogglePrivacy('private')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeRepo.privacy === 'private'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>Private Vault</span>
            </button>
            <button
              type="button"
              onClick={() => onTogglePrivacy('public')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeRepo.privacy === 'public'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>Public Portfolio</span>
            </button>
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

          <div className="flex items-center -space-x-2 pl-1" aria-label="Active Collaborators">
            {collaborators.map((collab) => (
              <div
                key={collab.id}
                className="relative"
                onMouseEnter={() => setHoveredCollab(collab.id)}
                onMouseLeave={() => setHoveredCollab(null)}
              >
                <img
                  src={collab.avatar}
                  alt={collab.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover ring-2 ring-white bg-slate-200"
                />
                {hoveredCollab === collab.id && (
                  <div className="absolute right-0 top-9 z-40 w-52 p-2.5 bg-[#0F172A] text-white rounded-lg shadow-lg text-xs pointer-events-none">
                    <div className="font-semibold">{collab.name}</div>
                    <div className="text-slate-300">{collab.role}</div>
                    {collab.activeCell && (
                      <div className="mt-1 font-mono text-[11px] text-amber-300">
                        Active on Cell {collab.activeCell}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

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

          <button
            type="button"
            onClick={onForkRepo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitFork className="w-3.5 h-3.5 text-slate-600" />
            <span>Fork</span>
            <span className="font-mono text-slate-500">{activeRepo.forksCount}</span>
          </button>

          <button
            type="button"
            onClick={onOpenInvite}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4F46E5] bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Invite / Share</span>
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
