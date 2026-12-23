// Phone version of a company's page: who they are, then their roles as a list. A role opens in a sheet
// with its full details and the one button that matters.
import React, { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { FresherProgram } from '../../../careers-core';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { ReportErrorModal } from '../../../components/common/ReportErrorModal';
import { getVerifiedCompanyUrl } from '../../../data/market/verifiedCompanyUrls';
import { ExperiencedRoleCard } from '../../../pages/demo/components/ExperiencedRoleCard';
import { FresherProgramCard } from '../../../pages/demo/components/FresherProgramCard';
import { roleKey } from '../../../pages/demo/engine/roleOrder';
import type { Company, Role } from '../../../pages/demo/talentLensData';
import { Link } from 'react-router-dom';
import { BottomSheet, Row } from '../ui';

export interface CandidateFacts {
  branch: string;
  cgpa: number;
  backlogs: number;
}

const BRANCHES: [string, string][] = [['cs', 'CS'], ['it', 'IT'], ['ece', 'ECE'], ['ee', 'EE'], ['mech', 'Mechanical'], ['civil', 'Civil']];
const CGPAS = [9, 8, 7.5, 7, 6.5, 6];
const BACKLOGS: [number, string][] = [[0, 'None'], [1, '1'], [2, '2 or more']];

export interface CompanyScreenProps {
  company: Company;
  programs: FresherProgram[];
  fresherRoles: Role[];
  roles: Role[];
  mode: 'fresher' | 'experienced';
  setMode: (m: 'fresher' | 'experienced') => void;
  search: string;
  setSearch: (s: string) => void;
  facts: CandidateFacts;
  setFacts: (f: CandidateFacts) => void;
  candidateFacts: unknown;
  resumeText: string;
  activeResume: unknown;
  analyzing: boolean;
  error: string;
  onSelectRole: (r: Role) => void;
  onEvaluateRole: (r: Role) => void;
  onEvaluateProgram: (p: FresherProgram) => void;
}

type Open = { kind: 'program'; program: FresherProgram } | { kind: 'role'; role: Role } | null;

export function CompanyScreen(p: CompanyScreenProps) {
  const { company } = p;
  const [open, setOpen] = useState<Open>(null);
  const [about, setAbout] = useState(false);
  const site = company.officialSiteUrl || getVerifiedCompanyUrl(company.id) || getVerifiedCompanyUrl(company.name);
  const campusCount = p.programs.length + p.fresherRoles.length;
  const q = p.search.trim();
  const branch = BRANCHES.find(([id]) => id === p.facts.branch)?.[1] ?? p.facts.branch;

  // The report opens on this page once the evaluation is done.
  useEffect(() => {
    if (p.error) setOpen(null);
  }, [p.error]);

  const roleRow = (r: Role, i: number) => (
    <li key={`${roleKey(r)}-${i}`}>
      <Row
        plain
        onClick={() => {
          p.onSelectRole(r);
          setOpen({ kind: 'role', role: r });
        }}
        title={r.title}
        sub={[r.level || 'Standard', r.location, r.isLiveVerified ? `live on ${String(r.lastVerified || '').slice(0, 10)}` : null].filter(Boolean).join(', ')}
      />
    </li>
  );

  return (
    <main id="main-content" className="hm-screen hm-in">
      <header style={{ display: 'flex', alignItems: 'center', gap: 16, paddingTop: 4 }}>
        <span className="hm-company__logo"><CompanyLogo company={company} size="lg" showBorder={false} interactive={false} /></span>
        <div style={{ minWidth: 0 }}>
          <h1 className="hm-h1" style={{ fontSize: 26, overflowWrap: 'anywhere' }}>{company.name}</h1>
          <p className="hm-note">{[company.industry, company.hq].filter(Boolean).join(', ')}</p>
        </div>
      </header>

      <dl className="hm-stats" style={{ marginTop: 20 }}>
        <div><dt>Pay (est.)</dt><dd style={{ fontSize: 16 }}>{company.avgPackage || 'Not known'}</dd></div>
        <div><dt>Roles here</dt><dd style={{ fontSize: 16 }}>{company.roles.length}</dd></div>
        <div><dt>Glassdoor</dt><dd style={{ fontSize: 16 }}>{company.glassdoor != null ? `${company.glassdoor} / 5` : 'Not known'}</dd></div>
      </dl>
      <div className="hm-rail" style={{ marginTop: 12 }}>
        {site && <a className="hm-chip" href={site} target="_blank" rel="noopener noreferrer">Careers site</a>}
        <Link className="hm-chip" to={`/tools/career-path/company-levels?company=${company.id}`}>Levels and pay</Link>
        <Link className="hm-chip" to={`/tools/credential-engine?q=${encodeURIComponent(company.name)}`}>Programs</Link>
      </div>
      {p.error && <p role="alert" className="hm-note" style={{ marginTop: 16, color: '#ff9b9b' }}>{p.error}</p>}

      <div className="hm-segment" role="tablist" aria-label="Kind of role" style={{ marginTop: 24 }}>
        <button type="button" role="tab" aria-selected={p.mode === 'fresher'} onClick={() => p.setMode('fresher')}>Fresher ({campusCount})</button>
        <button type="button" role="tab" aria-selected={p.mode === 'experienced'} onClick={() => p.setMode('experienced')}>All roles ({company.roles.length})</button>
      </div>

      {company.roles.length > 8 && (
        <div className="hm-search" style={{ marginTop: 12 }}>
          <Search aria-hidden="true" strokeWidth={1.9} />
          <input type="search" enterKeyHint="search" className="hm-field" value={p.search} onChange={(e) => p.setSearch(e.target.value)} placeholder="Search roles" aria-label={`Search roles at ${company.name}`} />
          {p.search && <button type="button" className="hm-iconbtn" aria-label="Clear search" onClick={() => p.setSearch('')}><X strokeWidth={1.9} /></button>}
        </div>
      )}

      {p.mode === 'fresher' && p.programs.length > 0 && (
        <>
          {p.programs.some((x) => x.eligibility.minCgpa !== null) && <div className="hm-list" style={{ marginTop: 12 }}>
            <Row icon={SlidersHorizontal} onClick={() => setAbout(true)} title="Check who can apply" sub={`${branch}, CGPA ${p.facts.cgpa}, ${p.facts.backlogs === 0 ? 'no backlogs' : `${p.facts.backlogs}${p.facts.backlogs > 1 ? ' or more' : ''} backlog${p.facts.backlogs > 1 ? 's' : ''}`}`} />
          </div>}
          <h2 className="hm-h2" style={{ margin: '24px 0 12px' }}>Campus programs</h2>
          <ul className="hm-list">
            {p.programs.map((prog, i) => (
              <li key={`${prog.id}-${i}`}>
                <Row plain onClick={() => setOpen({ kind: 'program', program: prog })} title={prog.programName} sub={[prog.roleTitle, payOf(prog)].filter(Boolean).join(', ')} />
              </li>
            ))}
          </ul>
        </>
      )}
      {p.mode === 'fresher' && p.fresherRoles.length > 0 && (
        <div data-testid="fresher-company-roles">
          <h2 className="hm-h2" style={{ margin: '24px 0 12px' }}>Intern and entry roles</h2>
          <ul className="hm-list hm-companies">{p.fresherRoles.map(roleRow)}</ul>
        </div>
      )}
      {p.mode === 'fresher' && campusCount === 0 && (
        <Empty
          title="No fresher roles listed"
          text={`HireFlow has no campus program on file for ${company.name}. Check their careers site for current openings.`}
          action={company.roles.length > 0 ? { label: `See all ${company.roles.length} roles`, run: () => p.setMode('experienced') } : undefined}
        />
      )}
      {p.mode === 'experienced' && (
        <div style={{ marginTop: 16 }}>
          {p.roles.length > 0 ? (
            <ul className="hm-list hm-companies">{p.roles.map(roleRow)}</ul>
          ) : (
            <Empty
              title={q ? `No role matches “${q}”` : 'No roles right now'}
              text={q ? 'Try a shorter word.' : (company as { noRolesNote?: string }).noRolesNote || `Check ${company.name}'s careers site.`}
              action={q ? { label: 'Show all roles', run: () => p.setSearch('') } : undefined}
            />
          )}
        </div>
      )}

      <div className="hm-note" style={{ marginTop: 28, padding: '0 4px' }}>
        <p>Pay bands and role summaries come from public information. HireFlow is not affiliated with {company.name}. Hiring status is not checked, so confirm openings on their site.</p>
        <div style={{ display: 'flex', gap: 20 }}>
          <DataProvenanceModal triggerButtonText="Data sources" triggerButtonClassName="hm-foot" />
          <ReportErrorModal entityId={company.id} entityName={company.name} entityType="company" triggerButtonText="Report an error" triggerButtonClassName="hm-foot" />
        </div>
      </div>

      <BottomSheet open={open !== null} onClose={() => setOpen(null)} title={open?.kind === 'program' ? open.program.programName : open?.role.title ?? ''}>
        {open && (
          <>
            <div className="hm-role">
              {open.kind === 'program' ? (
                <FresherProgramCard prog={open.program} company={company} isSelected={false} candidateFacts={p.candidateFacts} resumeText={p.resumeText} activeResume={p.activeResume} analyzing={p.analyzing} onSelect={() => undefined} onRunAnalysis={() => p.onEvaluateProgram(open.program)} />
              ) : (
                <ExperiencedRoleCard role={open.role} company={company} isSelected resumeText={p.resumeText} analyzing={p.analyzing} onSelect={() => undefined} onRunAnalysis={() => p.onEvaluateRole(open.role)} />
              )}
            </div>
            <div className="hm-sheet__foot">
              <button type="button" className="hm-btn hm-btn--main" disabled={p.analyzing} onClick={() => (open.kind === 'program' ? p.onEvaluateProgram(open.program) : p.onEvaluateRole(open.role))}>
                {p.analyzing ? 'Checking…' : 'See how I fit'}
              </button>
            </div>
          </>
        )}
      </BottomSheet>

      <BottomSheet open={about} onClose={() => setAbout(false)} title="Check who can apply">
        <p className="hm-note">Compared with the cut-offs the company states on its own page.</p>
        <Pick label="Branch" values={BRANCHES} value={p.facts.branch} onChange={(branchId) => p.setFacts({ ...p.facts, branch: branchId })} />
        <Pick label="CGPA" values={CGPAS.map((c) => [c, `${c} or more`] as [number, string])} value={p.facts.cgpa} onChange={(cgpa) => p.setFacts({ ...p.facts, cgpa })} />
        <Pick label="Active backlogs" values={BACKLOGS} value={p.facts.backlogs} onChange={(backlogs) => p.setFacts({ ...p.facts, backlogs })} />
        <button type="button" className="hm-btn hm-btn--main" style={{ marginTop: 24 }} onClick={() => setAbout(false)}>Done</button>
      </BottomSheet>
    </main>
  );
}

function payOf(p: FresherProgram): string {
  const c = p.compensation;
  return c?.fixedMinLPA ? `₹${c.fixedMinLPA}${c.fixedMaxLPA ? ` to ${c.fixedMaxLPA}` : ''} LPA` : '';
}

function Pick<T extends string | number>({ label, values, value, onChange }: { label: string; values: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset style={{ marginTop: 16 }}>
      <legend className="hm-row__title" style={{ marginBottom: 10 }}>{label}</legend>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {values.map(([id, text]) => (
          <button key={String(id)} type="button" className="hm-chip" style={value === id ? undefined : { background: 'var(--hm-surface-3)' }} aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

function Empty({ title, text, action }: { title: string; text: string; action?: { label: string; run: () => void } }) {
  return (
    <div className="hm-card" style={{ padding: 24, marginTop: 16 }} data-testid={action ? undefined : 'no-live-roles'}>
      <h2 className="hm-h2">{title}</h2>
      <p className="hm-note" style={{ marginTop: 6 }}>{text}</p>
      {action && <button type="button" className="hm-btn" style={{ marginTop: 16 }} onClick={action.run}>{action.label}</button>}
    </div>
  );
}
