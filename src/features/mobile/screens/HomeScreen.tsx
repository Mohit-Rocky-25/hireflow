// Phone home: the first thing the app does is the thing people came for. Paste a job post, attach a
// resume, go. Everything else sits below in one short scroll.
import React, { Suspense, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, Building2, FileText, GraduationCap, Hammer, Paperclip, Route as RouteIcon } from 'lucide-react';
import { PLATFORM_DATA_META, formatCount } from '../../../data/meta';
import { LANDING_TOP_COMPANIES } from '../../../data/landingCompanies';
import { DataProvenanceModal } from '../../../components/common/DataProvenanceModal';
import { prefetchMainTools } from '../../../lib/perf/prefetchTools';
import { useAuthStore } from '../../auth/useAuthStore';
import { useAuditStore } from '../../journal/useAuditStore';
import { EvidenceLedger } from '../../landing/EvidenceLedger';
import { useIntroDone } from '../../landing/landingMotion';
import { openPrivacyChoices } from '../../privacy/privacyChoices';
import { useTalentLensStore } from '../../../pages/demo/useTalentLensStore';
import { readResumeFile, RESUME_FILE_TYPES } from '../../../pages/demo/engine/readResumeFile';
import { TOOLS_HELD } from '../../../config/heldTools';
import { Row } from '../ui';

const CompanyLogo = React.lazy(() => import('../../../components/common/CompanyLogo').then((m) => ({ default: m.CompanyLogo })));

const EMPLOYERS = PLATFORM_DATA_META.companyCounts.totalPlatformListings;
const ROLES = formatCount(PLATFORM_DATA_META.companyCounts.totalRoles);

/** What was typed stays while the visitor looks around the app. */
let draft = '';

function greeting(hour = new Date().getHours()): string {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

export function HomeScreen() {
  const navigate = useNavigate();
  const play = useIntroDone();
  const { status, displayName } = useAuthStore();
  const entries = useAuditStore((s) => s.entries);
  const { resumeText, resumeFileName, setResume } = useTalentLensStore();
  const [job, setJobState] = useState(draft);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (play) prefetchMainTools();
  }, [play]);

  const setJob = (t: string) => {
    draft = t;
    setJobState(t);
  };
  const attach = async (f: File) => {
    setError('');
    setReading(true);
    const res = await readResumeFile(f);
    setReading(false);
    if (res.ok) setResume(res.text, res.fileName);
    else setError(res.message);
  };
  const go = () =>
    navigate('/tools/resume-checker', job.trim() ? { state: { prefillJdText: job, prefillJdTitle: 'Pasted job post' } } : undefined);

  const signedIn = status === 'authenticated';
  const last = signedIn ? Object.values(entries).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] : undefined;
  const firstName = (displayName || '').trim().split(' ')[0];

  return (
    <main id="main-content" className={`hm-screen ${play ? 'hm-in' : ''}`} style={play ? undefined : { opacity: 0 }}>
      <div className="hm-home__hero">
        <h1 className="hm-h1">
          {signedIn && firstName ? (
            <>
              {greeting()},<br />
              {firstName}
            </>
          ) : (
            <>
              Take control of
              <br />
              your career
            </>
          )}
        </h1>
        {TOOLS_HELD ? <p className="hm-lead">Build something real, learn what is missing, and plan the way to the role you want.</p> : (
        <>
        <p className="hm-lead">Paste a job post and see how your resume matches it, line by line.</p>

        <form
          className="hm-composer"
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <textarea value={job} onChange={(e) => setJob(e.target.value)} placeholder="Paste a job post…" aria-label="Job post" rows={3} />
          <div className="hm-composer__bar">
            <button type="button" className="hm-composer__attach" onClick={() => file.current?.click()} disabled={reading}>
              {resumeText.trim() ? <FileText aria-hidden="true" strokeWidth={1.8} /> : <Paperclip aria-hidden="true" strokeWidth={1.8} />}
              <span>{reading ? 'Reading your file…' : resumeText.trim() ? resumeFileName || 'Your resume' : 'Add your resume'}</span>
            </button>
            <button type="submit" className="hm-composer__send" aria-label="Check my resume against this job">
              <ArrowUp aria-hidden="true" strokeWidth={2.2} />
            </button>
          </div>
        </form>
        <input
          ref={file}
          type="file"
          accept={RESUME_FILE_TYPES}
          aria-label="Upload your resume"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void attach(f);
            e.target.value = '';
          }}
        />
        {error && <p role="alert" className="hm-note" style={{ marginTop: 12, color: '#ff9b9b' }}>{error}</p>}
        </>
        )}
      </div>

      {last && (
        <section className="hm-section" aria-labelledby="home-last">
          <h2 id="home-last" style={{ marginBottom: 12 }}>Pick up where you left off</h2>
          <div className="hm-list">
            <Row
              to={`/my-space/scans?audit=${encodeURIComponent(last.id)}`}
              logo={<span className="hm-row__icon" style={{ fontWeight: 700 }}>{last.overallScore}</span>}
              title={[last.jd.company, last.jd.roleTitle].filter(Boolean).join(', ') || 'Your last scan'}
              sub={`${last.gaps.length} ${last.gaps.length === 1 ? 'thing' : 'things'} to improve`}
            />
          </div>
        </section>
      )}

      <section className="hm-section" aria-labelledby="home-more">
        <h2 id="home-more" style={{ marginBottom: 12 }}>{TOOLS_HELD ? 'Start here' : 'What else you can do'}</h2>
        <div className="hm-list">
          {!TOOLS_HELD && <Row to="/demo" icon={Building2} title="See where you fit" sub={`${ROLES} roles at ${EMPLOYERS} employers`} />}
          <Row to="/tools/career-path/dream-job-roadmap" icon={RouteIcon} title="Plan the way to a dream job" sub="Steps, levels and pay in INR" />
          <Row to="/tools/build-briefs" icon={Hammer} title="Prove a skill with a project" sub={`${PLATFORM_DATA_META.catalogCounts.buildBriefs} projects with steps and checks`} />
          <Row to="/tools/credential-engine" icon={GraduationCap} title="Courses and programs" sub={`${PLATFORM_DATA_META.catalogCounts.opportunities} certifications, contests and fellowships`} />
        </div>
      </section>

      {TOOLS_HELD ? (
      <section className="hm-section" aria-labelledby="home-soon">
        <h2 id="home-soon" style={{ marginBottom: 12 }}>Coming soon</h2>
        <div className="hm-list">
          <Row to="/tools/resume-checker" icon={FileText} title="ATS Roaster" sub="When its results are good enough to trust" />
          <Row to="/demo" icon={Building2} title="TalentLens" sub="When its results are good enough to trust" />
        </div>
      </section>
      ) : (
      <>
      <section className="hm-section" aria-labelledby="home-companies">
        <div className="hm-section__head">
          <h2 id="home-companies" className="hm-h2">Companies</h2>
          <Link to="/demo">See all</Link>
        </div>
        <div className="hm-rail">
          {LANDING_TOP_COMPANIES.slice(0, 12).map((c) => (
            <Link key={c.id} to={`/demo/company/${c.id}`} className="hm-logo-card">
              <Suspense fallback={<span style={{ height: 32 }} />}>
                <CompanyLogo company={c} size="sm" showBorder={false} interactive={false} />
              </Suspense>
              <span>{c.name.replace(/ (India|Systems India)( \(.*\))?$/, '')}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="hm-section" aria-labelledby="home-example">
        <h2 id="home-example" style={{ marginBottom: 12 }}>What you get back</h2>
        <EvidenceLedger paused={!play} />
        <p className="hm-note" style={{ marginTop: 12 }}>An example scan. Every result quotes your own resume line, so you can check it.</p>
      </section>
      </>
      )}

      <footer className="hm-section hm-note" style={{ display: 'flex', flexWrap: 'wrap', columnGap: 20, rowGap: 0 }}>
        <Link to="/methodology" className="hm-foot">How scoring works</Link>
        <Link to="/privacy" className="hm-foot">Privacy</Link>
        <button type="button" onClick={openPrivacyChoices} className="hm-foot">Privacy choices</button>
        <Link to="/terms" className="hm-foot">Terms</Link>
        <DataProvenanceModal triggerButtonText="Data sources" triggerButtonClassName="hm-foot" />
      </footer>
    </main>
  );
}
