import React, { useState } from 'react';
import { GitFork, Sparkles, Loader2, UserPlus, Check, Lock, Globe } from 'lucide-react';
import { Collaborator, PrivacyMode, PublicTemplate } from '../types/gridgit';

interface TemplatesGalleryViewProps {
  templates: PublicTemplate[];
  candidates: Collaborator[];
  activeCollaborators: Collaborator[];
  onForkTemplate: (template: PublicTemplate) => void;
  onRecruitCandidate: (candidate: Collaborator) => void;
  onGenerateWorkspace: (prompt: string, privacy: PrivacyMode) => void;
  generatingWorkspace: boolean;
}

export const TemplatesGalleryView: React.FC<TemplatesGalleryViewProps> = ({
  templates,
  candidates,
  activeCollaborators,
  onForkTemplate,
  onRecruitCandidate,
  onGenerateWorkspace,
  generatingWorkspace,
}) => {
  const [genPrompt, setGenPrompt] = useState('');
  const [genPrivacy, setGenPrivacy] = useState<PrivacyMode>('private');
  const [specialtyFilter, setSpecialtyFilter] = useState<string>('ALL');

  const activeIds = new Set(activeCollaborators.map((c) => c.id));

  const filteredCandidates = candidates.filter((c) =>
    specialtyFilter === 'ALL' ? true : c.specialty.toLowerCase().includes(specialtyFilter.toLowerCase())
  );

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!genPrompt.trim() || generatingWorkspace) return;
    onGenerateWorkspace(genPrompt.trim(), genPrivacy);
    setGenPrompt('');
  };

  return (
    <div className="space-y-7">
      {/* Single-Prompt New Workspace Generator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              New Workspace Generator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Describe your financial model, consulting case, or operations audit — GridGit creates a synced spreadsheet and visual gallery in one click.
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setGenPrivacy('private')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-medium rounded-md cursor-pointer ${
                genPrivacy === 'private' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>Private Team Vault</span>
            </button>
            <button
              type="button"
              onClick={() => setGenPrivacy('public')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-medium rounded-md cursor-pointer ${
                genPrivacy === 'public' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>Public Portfolio</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={genPrompt}
            onChange={(e) => setGenPrompt(e.target.value)}
            placeholder="e.g. Build a Series A B2B SaaS regional revenue & burn rate model across North America, EMEA, and APAC..."
            className="flex-1 min-w-[260px] px-3.5 py-2.5 text-sm bg-[#F8FAFC] border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#4F46E5]"
          />
          <button
            type="submit"
            disabled={generatingWorkspace || !genPrompt.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generatingWorkspace ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Repo...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Sheet + Charts</span>
              </>
            )}
          </button>
        </form>
      </section>

      {/* Public Analyst Portfolio & Template Gallery */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Public Portfolio & Verified Templates
            </h2>
            <p className="text-xs text-slate-500">
              Fork peer-reviewed corporate, consulting, and academic models directly into your active workspace
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">{templates.length} public templates</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">{tpl.title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>Public Portfolio</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.audience}</span>
                </div>
                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{tpl.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-[#0F172A]">{tpl.author}</span>
                  <span> · {tpl.authorOrg}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onForkTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] hover:bg-indigo-50 hover:text-[#4F46E5] border border-slate-200 hover:border-indigo-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GitFork className="w-3.5 h-3.5" />
                  <span>Fork Template</span>
                  <span className="font-mono text-slate-500">{tpl.forksCount}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Team & Collaboration Matchmaking Board */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Team & Collaboration Board
            </h2>
            <p className="text-xs text-slate-500">
              Recruit fractional finance leads, visual analysts, or faculty reviewers onto your active repository
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg text-xs">
            {(['ALL', 'FP&A', 'Visual Analytics', 'Supply Chain', 'Academic'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSpecialtyFilter(cat)}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  specialtyFilter === cat
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {cat === 'ALL' ? 'All Roles' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredCandidates.map((cand) => {
            const isAdded = activeIds.has(cand.id);
            return (
              <div
                key={cand.id}
                className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-xl flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={cand.avatar}
                    alt={cand.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover bg-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#0F172A] truncate">{cand.name}</div>
                    <div className="text-xs text-slate-600 truncate">
                      {cand.role} · {cand.department}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {cand.specialty}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isAdded}
                  onClick={() => onRecruitCandidate(cand)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isAdded
                      ? 'bg-emerald-50 text-[#059669] border border-emerald-200 cursor-default'
                      : 'bg-[#0F172A] hover:bg-slate-800 text-white cursor-pointer'
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>On Team</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Invite to Repo</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
