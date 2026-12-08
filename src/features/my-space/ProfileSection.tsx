import React, { useState } from 'react';
import { useProfileStore } from '@/features/profile/useProfileStore';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { toast } from '@/components/ui/Toast';
import { RefreshCw, Trash2, Check } from 'lucide-react';

export const ProfileSection: React.FC<{ authOverride?: { status?: string; isDemo?: boolean } }> = ({
  authOverride,
}) => {
  const { profile, updateProfile } = useProfileStore();
  const { status: storeStatus, isDemo: storeIsDemo, deleteAllCloudData, displayName: authName } = useAuthStore();
  const status = authOverride?.status ?? storeStatus;
  const isDemo = authOverride?.isDemo ?? storeIsDemo;
  const isCloudSignedIn = status === 'authenticated' && !isDemo;

  const [displayName, setDisplayName] = useState(profile.displayName || authName || '');
  const [degree, setDegree] = useState(profile.degree || '');
  const [branch, setBranch] = useState(profile.branch || '');
  const [graduationYear, setGraduationYear] = useState<number | string>(
    profile.graduationYear || ''
  );
  const [targetTier, setTargetTier] = useState(profile.targetTier || 'Tier A');
  const [targetRolesText, setTargetRolesText] = useState(
    profile.targetRoles?.join(', ') || ''
  );
  const [isSaved, setIsSaved] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const roles = targetRolesText
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);

    updateProfile({
      displayName,
      degree: degree || undefined,
      branch: branch || undefined,
      graduationYear: graduationYear ? Number(graduationYear) : undefined,
      targetTier,
      targetRoles: roles,
    });

    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
    toast('success', 'Profile details updated.');
  };

  const handleDeleteCloud = async () => {
    const ok = window.confirm(
      'Delete all your cloud data? This permanently removes all synced evaluations and items.'
    );
    if (!ok) return;

    try {
      setIsDeleting(true);
      await deleteAllCloudData();
      toast('info', 'Cloud data removed.');
    } catch {
      toast('error', 'Failed to delete cloud data.');
    } finally {
      setIsDeleting(false);
    }
  };

  const syncStatusDescription = isCloudSignedIn
    ? 'Synced to your Supabase Cloud account. Evaluations, targets, and plan items follow you across devices.'
    : isDemo
    ? 'Demo Mode active (session memory only). Preloaded records are labelled Sample / Demo and do not sync permanently to cloud storage.'
    : 'Running in transient Guest memory. Sign in with Google to save your work privately in the cloud.';

  return (
    <div className="max-w-[700px]">
      <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--ms-muted)] uppercase mb-2">
        Candidate Identity
      </div>
      <h2 className="text-2xl font-semibold tracking-tight text-[var(--ms-ink)] mb-6">
        Profile
      </h2>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="p-6 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] space-y-4">
          <div>
            <label className="block text-xs font-mono uppercase text-[var(--ms-muted)] mb-1.5">
              First Name or Display Name
            </label>
            <input
              type="text"
              value={displayName}
              placeholder="e.g. Ananya"
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--ms-muted)] mb-1.5">
                Degree
              </label>
              <input
                type="text"
                placeholder="e.g. B.Tech"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--ms-muted)] mb-1.5">
                Branch or Major
              </label>
              <input
                type="text"
                placeholder="e.g. Computer Science"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase text-[var(--ms-muted)] mb-1.5">
                Graduation Year
              </label>
              <input
                type="number"
                value={graduationYear}
                placeholder="e.g. 2027"
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-[var(--ms-muted)] mb-1.5">
                Target Tier
              </label>
              <select
                value={targetTier}
                onChange={(e) => setTargetTier(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
              >
                <option value="Tier A">Tier A (Google, Razorpay, Uber)</option>
                <option value="Tier B">Tier B (Fast-growing product)</option>
                <option value="Tier C">Tier C (Service or IT enterprise)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-[var(--ms-muted)] mb-1.5">
              Target Roles (comma-separated)
            </label>
            <input
              type="text"
              value={targetRolesText}
              placeholder="e.g. Backend Engineer, Data Analyst"
              onChange={(e) => setTargetRolesText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[var(--ms-surface-2)] border border-[var(--ms-border)] text-[var(--ms-ink)] text-sm outline-none focus:border-[var(--ms-accent)]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--ms-accent)] text-[var(--ms-on-accent)] font-bold text-xs uppercase tracking-wider hover:bg-[var(--ms-accent-hover)] transition-colors cursor-pointer"
            >
              {isSaved ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Saved</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </div>

        {/* Sync Settings */}
        <div className="p-6 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] space-y-4">
          <div className="font-mono text-xs font-semibold tracking-wider text-[var(--ms-muted)] uppercase">
            Cloud Account Storage
          </div>
          <p className="text-sm text-[var(--ms-muted)] leading-relaxed">
            {syncStatusDescription}
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            {isCloudSignedIn && (
              <button
                type="button"
                onClick={handleDeleteCloud}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--ms-danger)]/40 bg-[var(--ms-surface-2)] text-xs font-semibold text-[var(--ms-danger)] hover:bg-[var(--ms-danger)]/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Deleting...' : 'Delete my cloud data'}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};

