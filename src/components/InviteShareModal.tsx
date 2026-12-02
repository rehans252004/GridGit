import React, { useState } from 'react';
import { X, Copy, Check, UserPlus, Lock, Globe } from 'lucide-react';
import { Collaborator, GridRepo } from '../types/gridgit';

interface InviteShareModalProps {
  open: boolean;
  onClose: () => void;
  repo: GridRepo;
  collaborators: Collaborator[];
  onInviteEmail: (email: string, role: string) => void;
}

export const InviteShareModal: React.FC<InviteShareModalProps> = ({
  open,
  onClose,
  repo,
  collaborators,
  onInviteEmail,
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Finance Analyst (Co-Edit)');
  const [copied, setCopied] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  if (!open) return null;

  const shareUrl = `${window.location.origin}/repo/${repo.slug}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onInviteEmail(email.trim(), role);
    setSentMessage(`Added ${email.trim()} as ${role}`);
    setEmail('');
    setTimeout(() => setSentMessage(null), 3500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="invite-modal-title" className="text-base font-bold text-[#0F172A]">
              Invite & Share Workspace
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">{repo.slug}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Visibility summary */}
          <div className="flex items-center justify-between p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs">
            <div className="flex items-center gap-2.5">
              {repo.privacy === 'private' ? (
                <Lock className="w-4 h-4 text-slate-700" />
              ) : (
                <Globe className="w-4 h-4 text-[#4F46E5]" />
              )}
              <div>
                <div className="font-semibold text-[#0F172A]">
                  {repo.privacy === 'private' ? 'Private Team Vault' : 'Public Portfolio'}
                </div>
                <div className="text-slate-500">
                  {repo.privacy === 'private'
                    ? 'Only invited teammates and reviewers can view or edit.'
                    : 'Anyone can inspect and fork this model as a portfolio template.'}
                </div>
              </div>
            </div>
          </div>

          {/* Invite form */}
          <form onSubmit={handleInviteSubmit} className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700">
              Invite Teammate, Client, or Faculty Reviewer
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@company.com or student@university.edu"
                className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="px-2.5 py-2 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#4F46E5]"
              >
                <option>Finance Analyst (Co-Edit)</option>
                <option>Executive Approver (Sign-Off)</option>
                <option>Faculty Reviewer (Verify)</option>
                <option>Client Observer (Read-Only)</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-indigo-700 rounded-lg cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Invite</span>
              </button>
            </div>
            {sentMessage && (
              <div className="text-xs font-medium text-emerald-700">{sentMessage}</div>
            )}
          </form>

          {/* Active members list */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Active Members ({collaborators.length})
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-44 overflow-y-auto">
              {collaborators.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={c.avatar}
                      alt={c.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover bg-slate-200"
                    />
                    <div>
                      <div className="font-semibold text-[#0F172A]">{c.name}</div>
                      <div className="text-slate-500">
                        {c.role} · {c.department}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">Co-Edit</span>
                </div>
              ))}
            </div>
          </div>

          {/* Copy repository link */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-mono text-slate-500 truncate">{shareUrl}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied Link' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
