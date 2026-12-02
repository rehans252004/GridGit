import React, { useState } from 'react';
import {
  CheckCircle2,
  GitCommitHorizontal,
  MessageSquarePlus,
  Sparkles,
  Loader2,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';
import { Collaborator, GridRepo, ReviewTargetType, SignOffType } from '../types/gridgit';

interface ReviewsAuditViewProps {
  repo: GridRepo;
  collaborators: Collaborator[];
  onResolveWithAi: (reviewId: string) => void;
  resolvingId: string | null;
  onSetSignOff: (reviewId: string, signOff: SignOffType) => void;
  onAddReviewThread: (targetType: ReviewTargetType, targetRef: string, comment: string) => void;
  onAddReply: (reviewId: string, text: string) => void;
}

export const ReviewsAuditView: React.FC<ReviewsAuditViewProps> = ({
  repo,
  collaborators,
  onResolveWithAi,
  resolvingId,
  onSetSignOff,
  onAddReviewThread,
  onAddReply,
}) => {
  const [filterType, setFilterType] = useState<'all' | ReviewTargetType>('all');
  const [newTargetType, setNewTargetType] = useState<ReviewTargetType>('cell');
  const [newTargetRef, setNewTargetRef] = useState('Cell E4');
  const [newComment, setNewComment] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const filteredReviews = repo.reviews.filter((r) =>
    filterType === 'all' ? true : r.targetType === filterType
  );

  const handleCreateReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !newTargetRef.trim()) return;
    onAddReviewThread(newTargetType, newTargetRef.trim(), newComment.trim());
    setNewComment('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left 7 cols: Contextual Cell & Visual PR Reviews */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Contextual PR Reviews</h2>
            <p className="text-xs text-slate-500">
              Pin variance reviews to specific cells or chart visuals with manager &amp; faculty sign-off
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg text-xs">
            {(
              [
                { id: 'all', label: 'All Reviews' },
                { id: 'cell', label: 'Spreadsheet Cells' },
                { id: 'visual', label: 'Dashboard Visuals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterType === tab.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Add New Review Comment */}
        <form
          onSubmit={handleCreateReview}
          className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
        >
          <div className="text-xs font-semibold text-[#0F172A]">Open New Review Thread</div>
          <div className="flex flex-wrap gap-2">
            <select
              value={newTargetType}
              onChange={(e) => {
                const next = e.target.value as ReviewTargetType;
                setNewTargetType(next);
                setNewTargetRef(next === 'cell' ? 'Cell D5' : 'Revenue vs Cost Chart');
              }}
              className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="cell">Spreadsheet Cell</option>
              <option value="visual">Dashboard Visual</option>
            </select>
            <input
              type="text"
              value={newTargetRef}
              onChange={(e) => setNewTargetRef(e.target.value)}
              placeholder="e.g. Cell E4 or Category Share Donut"
              className="w-44 px-3 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-slate-200 rounded-lg text-[#0F172A]"
            />
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write audit question, budget note, or rubric feedback..."
              className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Post Review</span>
            </button>
          </div>
        </form>

        {/* Review Threads */}
        <div className="space-y-3">
          {filteredReviews.map((review) => (
            <div
              key={review.id}
              className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={review.authorAvatar}
                    alt={review.authorName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover bg-slate-200"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#0F172A]">{review.authorName}</span>
                      <span className="text-slate-500">{review.authorRole}</span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono font-semibold text-[#4F46E5]">
                        {review.targetRef}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-400">{review.timestamp}</span>
                    </div>
                  </div>
                </div>

                {/* Verified Sign-Off Status */}
                <div className="flex items-center gap-2">
                  {review.signOff === 'manager_approved' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Manager / Client Approved</span>
                    </span>
                  )}
                  {review.signOff === 'faculty_verified' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                      <GraduationCap className="w-4 h-4" />
                      <span>Faculty Verified</span>
                    </span>
                  )}
                  {review.resolved && review.signOff === 'none' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Resolved</span>
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{review.comment}</p>

              {/* Replies */}
              {review.replies.length > 0 && (
                <div className="pl-4 border-l border-slate-200 space-y-2">
                  {review.replies.map((rep) => (
                    <div key={rep.id} className="text-xs text-slate-600">
                      <span className="font-semibold text-[#0F172A]">{rep.author}</span>{' '}
                      <span className="text-slate-400">· {rep.timestamp}</span>
                      <p className="mt-0.5 text-slate-700">{rep.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Actions & Inline Reply */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {!review.resolved && (
                    <button
                      type="button"
                      disabled={resolvingId === review.id}
                      onClick={() => onResolveWithAi(review.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      {resolvingId === review.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>Resolve with AI Prompt</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onSetSignOff(
                        review.id,
                        review.signOff === 'manager_approved' ? 'none' : 'manager_approved'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      review.signOff === 'manager_approved'
                        ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Manager Sign-Off</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSetSignOff(
                        review.id,
                        review.signOff === 'faculty_verified' ? 'none' : 'faculty_verified'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      review.signOff === 'faculty_verified'
                        ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Faculty Verify</span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = replyDrafts[review.id] || '';
                    if (!text.trim()) return;
                    onAddReply(review.id, text.trim());
                    setReplyDrafts((prev) => ({ ...prev, [review.id]: '' }));
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={replyDrafts[review.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [review.id]: e.target.value }))
                    }
                    placeholder="Add reply..."
                    className="w-40 px-2.5 py-1 text-xs bg-[#F8FAFC] border border-slate-200 rounded-md focus:outline-none focus:border-[#4F46E5]"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                  >
                    Reply
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right 5 cols: Team Accountability & Git Version Audit Log */}
      <div className="lg:col-span-5 space-y-5">
        {/* Team Accountability */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#0F172A]">Team Accountability</h3>
          <p className="text-xs text-slate-500 mb-4">
            Assigned spreadsheet sections & review completion progress
          </p>

          <div className="space-y-3.5">
            {collaborators.map((member) => {
              const pct =
                member.assignedRows > 0
                  ? Math.round((member.completedRows / member.assignedRows) * 100)
                  : 100;
              return (
                <div key={member.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={member.avatar}
                        alt={member.name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover bg-slate-200"
                      />
                      <div>
                        <span className="font-semibold text-[#0F172A]">{member.name}</span>
                        <span className="text-slate-400"> · {member.role}</span>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600">
                      {member.completedRows}/{member.assignedRows} rows ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: member.accentColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Timestamped Git Audit Log */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Git Version Audit Log</h3>
              <p className="text-xs text-slate-500">
                Immutable history of prompts, formula edits & scenarios
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {repo.auditLog.length} commits
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {repo.auditLog.map((commit) => (
              <div key={commit.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-mono">
                    <GitCommitHorizontal className="w-3.5 h-3.5 text-[#4F46E5]" />
                    <span className="font-semibold text-[#0F172A]">{commit.hash}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-[#4F46E5] font-semibold">{commit.versionTag}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {commit.timestamp}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-800">{commit.message}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{commit.author}</span>
                  <span className="font-mono tabular-nums">{commit.diffStats}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
