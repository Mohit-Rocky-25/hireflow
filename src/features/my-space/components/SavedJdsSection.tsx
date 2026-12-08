import React, { useMemo, useState } from 'react';
import { scanUrlForSavedJd } from '../mySpaceLinks';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Search, Trash2, Compass } from 'lucide-react';
import { useSavedJdStore } from '@/store/savedJdStore';
import { useSavedRoleStore } from '@/store/savedRoleStore';
import { useResumeStore } from '@/features/resumes/useResumeStore';

export const SavedJdsSection: React.FC = () => {
  const navigate = useNavigate();
  const savedJds = useSavedJdStore((s) => s.jds);
  const deleteJd = useSavedJdStore((s) => s.deleteJd);
  const savedRoles = useSavedRoleStore((s) => s.roles);
  const unsaveRole = useSavedRoleStore((s) => s.unsaveRole);

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'title'>('recent');

  const filteredJds = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = savedJds.filter((jd) =>
      !q
        ? true
        : jd.title.toLowerCase().includes(q) ||
          (jd.company || '').toLowerCase().includes(q) ||
          jd.tags.some((t) => t.toLowerCase().includes(q))
    );
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [savedJds, query, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--ms-muted)] uppercase mb-1">
            Target Roles
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ms-ink)]">Saved JDs</h2>
          <p className="text-sm text-[var(--ms-muted)] mt-1">
            Job descriptions saved for ATS scans, gap tracking and project briefs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/tools/resume-checker"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--ms-border)] bg-[var(--ms-surface)] text-xs font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/40"
          >
            <span>Run ATS Scan</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/jd-library"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--ms-accent)] text-[var(--ms-on-accent)] text-xs font-bold hover:bg-[var(--ms-accent-hover)]"
          >
            <span>Full JD Library</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Filter & Sort Controls */}
      {savedJds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--ms-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, company, or tag..."
              aria-label="Filter saved job descriptions"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)] text-xs text-[var(--ms-ink)] placeholder-[var(--ms-muted)]/70 focus:outline-none focus:border-[var(--ms-accent)]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'title')}
            aria-label="Sort saved job descriptions"
            className="px-3 py-1.5 rounded-lg bg-[var(--ms-surface)] border border-[var(--ms-border)] text-xs text-[var(--ms-ink)] focus:outline-none focus:border-[var(--ms-accent)]"
          >
            <option value="recent">Sort: Saved Order</option>
            <option value="title">Sort: Title (A–Z)</option>
          </select>
        </div>
      )}

      {savedJds.length === 0 ? (
        <div className="p-8 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-center space-y-3">
          <p className="text-sm text-[var(--ms-muted)]">No saved job descriptions in this session yet.</p>
          <Link
            to="/jd-library"
            className="inline-block px-5 py-2 rounded-full border border-[var(--ms-border)] text-xs font-semibold text-[var(--ms-accent-text)] hover:border-[var(--ms-accent)]/40"
          >
            Manage Saved JDs
          </Link>
        </div>
      ) : filteredJds.length === 0 ? (
        <div className="p-6 rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] text-center text-sm text-[var(--ms-muted)]">
          No saved JDs match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="divide-y divide-[var(--ms-hairline)] border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] px-5">
          {filteredJds.map((jd) => (
            <div key={jd.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--ms-ink)] truncate">{jd.title}</div>
                <div className="text-xs text-[var(--ms-muted)] mt-0.5">
                  {jd.company || 'Company'} &middot; {jd.tags.slice(0, 4).join(', ') || 'No tags'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={scanUrlForSavedJd(jd.id)}
                  aria-label={`Scan my resume against ${jd.title}`}
                  className="px-3.5 py-1.5 rounded-full border border-[var(--ms-border)] text-xs font-semibold text-[var(--ms-ink)] hover:border-[var(--ms-accent)]/40"
                >
                  Scan against this JD
                </Link>
                <button
                  type="button"
                  onClick={() => deleteJd(jd.id)}
                  aria-label={`Delete ${jd.title}`}
                  className="p-2 rounded-full text-[var(--ms-muted)] hover:text-[var(--ms-danger)] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Saved TalentLens Role Benchmarks */}
      {savedRoles.length > 0 && (
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ms-ink)] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--ms-accent-text)]" />
              <span>Saved TalentLens Roles ({savedRoles.length})</span>
            </h2>
            <Link to="/demo" className="text-xs text-[var(--ms-muted)] hover:text-[var(--ms-accent-text)]">
              Explore TalentLens
            </Link>
          </div>
          <div className="divide-y divide-[var(--ms-hairline)] border border-[var(--ms-border)] rounded-xl bg-[var(--ms-surface)] px-5">
            {savedRoles.map((role) => (
              <div key={role.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--ms-ink)] truncate">
                    {role.companyName} — {role.roleTitle}
                  </div>
                  <div className="text-xs text-[var(--ms-muted)]">
                    Saved {new Date(role.savedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/demo/company/${encodeURIComponent(role.companyId || role.companyName.toLowerCase())}`}
                    className="px-3 py-1 rounded-full border border-[var(--ms-border)] text-xs font-semibold text-[var(--ms-accent-text)] hover:border-[var(--ms-accent)]/40"
                  >
                    Open Benchmark
                  </Link>
                  <button
                    type="button"
                    onClick={() => unsaveRole(role.id)}
                    aria-label={`Remove saved role ${role.roleTitle}`}
                    className="p-1.5 rounded-full text-[var(--ms-muted)] hover:text-[var(--ms-danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
