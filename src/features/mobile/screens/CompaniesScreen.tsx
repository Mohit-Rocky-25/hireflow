// The Companies tab. Step 1 adds a resume; step 2 is a searchable list of employers. The third step
// (roles and the report) is the company's own page.
import React, { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router-dom';
import { ListFilter, Search, X } from 'lucide-react';
import { CompanyLogo } from '../../../components/common/CompanyLogo';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { validateResumeAuthenticity } from '../../../lib/resumeValidator';
import type { Company } from '../../../pages/demo/talentLensData';
import { INDUSTRIES, TIERS, getCompanySlug } from '../../../pages/demo/talentLensUi';
import { fresherCompanyRoles } from '../../../pages/demo/engine/roleOrder';
import { RESUME_FILE_TYPES } from '../../../pages/demo/engine/readResumeFile';
import { BottomSheet, CtaBar, DocumentSlot, Row } from '../ui';

const FIRST_ROWS = 30;

export interface CompaniesScreenProps {
  step: number;
  goStep: (n: 1 | 2) => void;
  resumeText: string;
  resumeFileName: string;
  setResume: (text: string, fileName?: string) => void;
  onFile: (file: File) => void;
  fileError: string;
  loading: boolean;
  total: number;
  roleCount: number;
  results: Company[];
  didYouMean: string | null;
  search: string;
  setSearch: (s: string) => void;
  depth: string;
  setDepth: (s: string) => void;
  counts: { fresher: number; live: number; full: number };
  industry: string;
  setIndustry: (s: string) => void;
  tier: string;
  setTier: (s: string) => void;
}

export function CompaniesScreen(p: CompaniesScreenProps) {
  const type = useNavigationType();
  const first = useRef(true);
  const listing = p.step >= 2 && !!p.resumeText.trim();
  // Each step starts at its top; going back keeps the place in the list.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing]);
  return listing ? <CompanyList {...p} /> : <ResumeStep {...p} />;
}

function ResumeStep(p: CompaniesScreenProps) {
  const has = !!p.resumeText.trim();
  const validity = has ? validateResumeAuthenticity(p.resumeText) : null;
  return (
    <main id="main-content" className="hm-screen hm-screen--cta hm-in">
      <div style={{ paddingTop: 8, marginBottom: 24 }}>
        <h1 className="hm-h1">See where you fit</h1>
        <p className="hm-lead">
          Add your resume once, then open any of {p.loading ? 'the' : p.total} employers to see the skills you show and the ones to add.
        </p>
      </div>
      <DocumentSlot
        title="Your resume"
        emptyHint="PDF, Word file or pasted text"
        text={p.resumeText}
        fileName={p.resumeFileName || null}
        ready={has}
        minWords={1}
        placeholder="Paste your full resume here"
        accept={RESUME_FILE_TYPES}
        onText={(t) => p.setResume(t)}
        onFile={p.onFile}
        onClear={() => p.setResume('', '')}
        error={p.fileError || null}
      />
      {validity && !validity.isValid && (
        <p role="alert" className="hm-note" style={{ marginTop: 12, color: '#fde68a' }}>
          This does not look like a full resume yet. {validity.reason || 'Add your experience, skills and education.'}
        </p>
      )}
      <About {...p} />
      <CtaBar>
        <button type="button" className="hm-btn hm-btn--main" disabled={!has} onClick={() => p.goStep(2)}>
          {has ? 'Choose a company' : 'Add your resume to start'}
        </button>
      </CtaBar>
    </main>
  );
}

function CompanyList(p: CompaniesScreenProps) {
  const [filters, setFilters] = useState(false);
  const results = useDeferredValue(p.results);
  // The rows under the fold follow in the next frame, so the list opens at once.
  const [all, setAll] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setAll(true), 60);
    return () => window.clearTimeout(t);
  }, []);
  const more = Number(p.industry !== 'All') + Number(p.tier !== 'All');
  const chips = [
    { id: 'All', label: 'All' },
    { id: 'fresher', label: `Fresher and intern (${p.counts.fresher})` },
    { id: 'live_ats', label: `From job boards (${p.counts.live})` },
    { id: 'full_only', label: `Full profiles (${p.counts.full})` },
  ];
  return (
    <main id="main-content" className="hm-screen">
      <h1 className="hm-h1" style={{ paddingTop: 8 }}>Companies</h1>
      <button type="button" className="hm-btn hm-btn--text" style={{ padding: 0, maxWidth: '100%' }} onClick={() => p.goStep(1)}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Using {p.resumeFileName || 'your pasted resume'}. Change</span>
      </button>

      <div className="hm-search" style={{ marginTop: 8 }}>
        <Search aria-hidden="true" strokeWidth={1.9} />
        <input
          type="search"
          enterKeyHint="search"
          className="hm-field"
          value={p.search}
          onChange={(e) => p.setSearch(e.target.value)}
          placeholder="Search companies, roles or skills"
          aria-label="Search companies"
        />
        {p.search && <button type="button" className="hm-iconbtn" aria-label="Clear search" onClick={() => p.setSearch('')}><X strokeWidth={1.9} /></button>}
      </div>
      <div className="hm-rail" style={{ marginTop: 12, paddingBottom: 4 }}>
        <button type="button" className="hm-chip" data-on={more > 0 || undefined} onClick={() => setFilters(true)}>
          <ListFilter aria-hidden="true" strokeWidth={1.9} /> Filters{more > 0 ? ` (${more})` : ''}
        </button>
        {chips.map((c) => (
          <button key={c.id} type="button" className="hm-chip" aria-pressed={p.depth === c.id} onClick={() => p.setDepth(c.id)}>{c.label}</button>
        ))}
      </div>

      <p className="hm-note" role="status" style={{ margin: '12px 4px' }}>
        {p.loading ? 'Loading employers…' : p.didYouMean ? `Showing results for ${p.didYouMean}` : `${results.length} of ${p.total} employers`}
      </p>
      {results.length > 0 && (
        <ul className="hm-list hm-companies">
          {(all ? results : results.slice(0, FIRST_ROWS)).map((c, i) => (
            <li key={`${c.id}-${i}`}>
              <Row
                to={`/demo/company/${getCompanySlug(c.name)}`}
                logo={<CompanyLogo company={c} size="md" showBorder={false} interactive={false} />}
                title={c.name}
                sub={[c.industry, rolesText(c, p.depth)].filter(Boolean).join(', ')}
              />
            </li>
          ))}
        </ul>
      )}
      {!p.loading && results.length === 0 && (
        <div className="hm-card" style={{ padding: 24 }}>
          <h2 className="hm-h2">No match{p.search ? ` for “${p.search}”` : ''}</h2>
          <p className="hm-note" style={{ marginTop: 6 }}>Check the spelling, or clear the filters to see everyone.</p>
          <button
            type="button"
            className="hm-btn"
            style={{ marginTop: 16 }}
            onClick={() => {
              p.setSearch('');
              p.setDepth('All');
              p.setIndustry('All');
              p.setTier('All');
            }}
          >
            Show all companies
          </button>
        </div>
      )}
      <About {...p} />

      <BottomSheet open={filters} onClose={() => setFilters(false)} title="Filters">
        <Group label="Type of company" values={TIERS} value={p.tier} onChange={p.setTier} />
        <Group label="Industry" values={INDUSTRIES} value={p.industry} onChange={p.setIndustry} />
        <button type="button" className="hm-btn hm-btn--main" style={{ marginTop: 24 }} onClick={() => setFilters(false)}>
          Show {p.results.length} {p.results.length === 1 ? 'employer' : 'employers'}
        </button>
      </BottomSheet>
    </main>
  );
}

function rolesText(c: Company, depth: string): string {
  const roles = c.roles || [];
  const n = depth === 'fresher' ? fresherCompanyRoles(roles).length + roles.filter((r) => r.isCampusProgram).length : roles.length;
  return n === 0 ? 'no roles listed' : `${n} ${depth === 'fresher' ? 'fresher or intern ' : ''}${n === 1 ? 'role' : 'roles'}`;
}

function Group({ label, values, value, onChange }: { label: string; values: readonly string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset style={{ marginTop: 16 }}>
      <legend className="hm-row__title" style={{ marginBottom: 10 }}>{label}</legend>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {values.map((v) => (
          <button key={v} type="button" className="hm-chip" style={value === v ? undefined : { background: 'var(--hm-surface-3)' }} aria-pressed={value === v} onClick={() => onChange(v)}>{v}</button>
        ))}
      </div>
    </fieldset>
  );
}

function About({ total, roleCount, loading }: CompaniesScreenProps) {
  return (
    <div className="hm-note" style={{ marginTop: 28, padding: '0 4px' }}>
      <p>
        {loading ? '' : `${total} employers and ${roleCount.toLocaleString('en-IN')} roles. `}
        Role descriptions, pay bands and interview rounds are HireFlow&rsquo;s own summaries from public information. Confirm openings, pay and rounds on each company&rsquo;s careers site.
      </p>
      <DataProvenanceModal triggerButtonText="Data sources" triggerButtonClassName="hm-foot" />
    </div>
  );
}
