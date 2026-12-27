// The phone report, for the Resume Checker and for a company role. Same numbers and same parts as the desktop report
// (RoasterReportV6; nothing here computes a score), arranged as a score, one row of actions and tabs.
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, useReducedMotion } from 'motion/react';
import { Ellipsis, FileText, ScanLine } from 'lucide-react';
import type { RoasterReportV6 } from '../../ats/v6/types';
import { LEVEL_ORDER, NOT_SCORED, fitMethodLines, fitWithheld, gradeLabel, provisionalText, rangeText } from '../../ats/v6/labels';
import { V6ChangesPanel, V6EligibilityStrip, V6FixFirst, V6LevelBreakdown, V6Questions, V6ReportWrong, requiredShown, type AnswerUse, type Rewriting } from '../../ats/components/v6/V6Report';
import { BottomSheet, Row, TextEditor } from '../ui';

export type ReportTab = 'fix' | 'changes' | 'skills' | 'projects' | 'checks';

const TABS: { id: ReportTab; label: string }[] = [
  { id: 'fix', label: 'Fix first' },
  { id: 'changes', label: 'What to change' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'checks', label: 'Resume checks' },
];

export interface ReportScreenProps {
  report: RoasterReportV6;
  targetRole?: string | null;
  notices: React.ReactNode;
  /** Yes / No answer to one of the report's questions. */
  onAnswer?: AnswerUse;
  /** Where a fresh scan's AI rewrites stand. */
  rewriting?: Rewriting;
  /** "+4 since your last scan", when there is one. */
  change?: string | null;
  download: React.ReactNode;
  skills: React.ReactNode;
  projects: React.ReactNode;
  checks: React.ReactNode;
  /** Shown under the fixes (TalentLens: read this match with AI). */
  extra?: React.ReactNode;
  footer?: React.ReactNode;
  resumeText: string;
  jobText: string;
  /** What the "..." button offers, before the two texts and My Space. */
  menu: ReportAction[];
}

export interface ReportAction {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  sub?: string;
  run: () => void;
}

const R = 84;
const LENGTH = 2 * Math.PI * R * 0.75; // a three-quarter dial

function ScoreDial({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const run = animate(0, value, { duration: 1.1, delay: 0.15, ease: [0.2, 0, 0, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => run.stop();
  }, [value, reduce]);
  return (
    <div className="hm-dial">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="hm-dial-line" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#faff69" />
            <stop offset="1" stopColor="#7cc8ff" />
          </linearGradient>
        </defs>
        <g transform="rotate(135 100 100)" fill="none" strokeWidth="12" strokeLinecap="round">
          <circle cx="100" cy="100" r={R} stroke="var(--hm-surface-3)" strokeDasharray={`${LENGTH} 999`} />
          {shown > 0 && <circle cx="100" cy="100" r={R} stroke="url(#hm-dial-line)" strokeDasharray={`${(LENGTH * shown) / 100} 999`} />}
        </g>
      </svg>
      <div className="hm-dial__value">
        <span className="sr-only">Fit score {value} out of 100</span>
        <strong aria-hidden="true" data-testid="v6-fit-score">{shown}</strong>
        <span aria-hidden="true">out of 100</span>
      </div>
    </div>
  );
}

export function ReportScreen(p: ReportScreenProps) {
  const { report } = p;
  const [tab, setTab] = useState<ReportTab>('fix');
  const [menu, setMenu] = useState(false);
  const [reading, setReading] = useState<'resume' | 'job' | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const withheld = fitWithheld(report);
  const provisional = provisionalText(report);
  const req = requiredShown(report);
  const pref = report.counts.preferred;
  const prefTotal = LEVEL_ORDER.reduce((n, l) => n + pref[l], 0);

  const open = (t: ReportTab) => {
    setTab(t);
    const el = tabsRef.current;
    if (!el) return;
    // A new tab starts at its first line, with the tabs still on screen.
    const top = el.getBoundingClientRect().top + window.scrollY - 56;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' as ScrollBehavior });
    el.querySelector<HTMLElement>(`[data-tab="${t}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  const act = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };

  return (
    <div data-testid="phone-report">
      <section aria-label="Fit score" data-testid="v6-fit-header" className="hm-result">
        {withheld ? (
          <>
            <p className="hm-h1" data-testid="v6-fit-score">{NOT_SCORED}</p>
            <p className="hm-note" data-testid="v6-fit-withheld" style={{ marginTop: 8 }}>No number is shown, because it would not be fair.</p>
          </>
        ) : (
          <ScoreDial value={report.fit.value} />
        )}
        <h1 className="hm-h1" style={{ marginTop: withheld ? 16 : -8 }}>{gradeLabel(report)}</h1>
        {!withheld && (
          <p className="hm-note" style={{ marginTop: 6 }}>
            <span data-testid="v6-grade">Grade {report.fit.grade}</span>, <span data-testid="v6-fit-range">range {rangeText(report.fit)}</span>
            {p.change && <span style={{ color: 'var(--hm-sky)' }}>, {p.change}</span>}
          </p>
        )}
        <p className="hm-lead" data-testid="v6-summary" style={{ color: 'var(--hm-body)' }}>{report.summary}</p>
        {p.targetRole && <p className="hm-note" style={{ marginTop: 6 }}>For {p.targetRole}</p>}
      </section>

      <dl className="hm-stats">
        <div><dt>Required</dt><dd>{req.total ? `${req.shown}/${req.total}` : 'None'}</dd></div>
        <div><dt>Preferred</dt><dd>{prefTotal ? `${pref.work + pref.project + pref.listed}/${prefTotal}` : 'None'}</dd></div>
        <div><dt>Resume quality</dt><dd data-testid="v6-quality-score">{report.quality.value}</dd></div>
      </dl>

      <div className="hm-actions">
        {p.download}
        <button type="button" className="hm-btn" aria-label="More actions" onClick={() => setMenu(true)}><Ellipsis aria-hidden="true" /></button>
      </div>

      {p.notices && <div style={{ marginTop: 16 }} className="hm-pane">{p.notices}</div>}
      <div className="hm-pane"><V6EligibilityStrip report={report} variant="classic" /></div>
      {p.onAnswer && <div className="hm-pane"><V6Questions report={report} variant="classic" onAnswer={p.onAnswer} /></div>}

      <div ref={tabsRef} className="hm-tabs" role="tablist" aria-label="Report sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" data-tab={t.id} aria-selected={tab === t.id} onClick={() => open(t.id)}>{t.label}</button>
        ))}
      </div>

      <div role="tabpanel" className="hm-pane" key={tab}>
        {tab === 'fix' && (
          <>
            {report.fixFirst.length > 0 ? <V6FixFirst report={report} variant="classic" /> : <p className="hm-lead">Nothing urgent to fix for this job.</p>}
            <button type="button" className="hm-btn" style={{ width: '100%', marginTop: 16 }} onClick={() => open('changes')}>See every change to make</button>
            {p.extra}
          </>
        )}
        {tab === 'changes' && (
          <>
            <V6ChangesPanel report={report} variant="classic" rewriting={p.rewriting} role={p.targetRole} onShowAll={(t) => open(t === 'skills' ? 'skills' : t === 'audit' ? 'checks' : 'projects')} />
            <V6LevelBreakdown report={report} variant="classic" />
          </>
        )}
        {tab === 'skills' && p.skills}
        {tab === 'projects' && <Suspense fallback={<p className="hm-lead" role="status">Finding projects…</p>}>{p.projects}</Suspense>}
        {tab === 'checks' && (
          <>
            {p.checks}
            <details className="hm-card" style={{ padding: 18, marginTop: 16 }}>
              <summary className="hm-row__title">How the fit score works</summary>
              <ul className="hm-note" style={{ marginTop: 10, paddingLeft: 18, listStyle: 'disc', display: 'grid', gap: 6 }}>
                {fitMethodLines().map((l) => <li key={l}>{l}</li>)}
              </ul>
              {report.limits.length > 0 && (
                <>
                  <p className="hm-row__title" style={{ marginTop: 16 }}>Limits of this report</p>
                  <ul className="hm-note" data-testid="v6-limits" style={{ marginTop: 10, paddingLeft: 18, listStyle: 'disc', display: 'grid', gap: 6 }}>
                    {report.limits.map((l) => <li key={l}>{l}</li>)}
                  </ul>
                </>
              )}
            </details>
          </>
        )}
      </div>
      {provisional && <p className="hm-note" data-testid="v6-provisional" style={{ marginTop: 24 }}>{provisional}. <Link to="/methodology">How scoring works</Link></p>}

      <V6ReportWrong report={report} targetRole={p.targetRole} className="hm-foot" />

      <BottomSheet open={menu} onClose={() => setMenu(false)} title="Your report">
        <div style={{ margin: '0 -20px' }}>
          {p.menu.map((m) => <Row key={m.title} icon={m.icon} title={m.title} sub={m.sub} onClick={act(m.run)} />)}
          <Row icon={FileText} title="Resume text we read" onClick={act(() => setReading('resume'))} />
          <Row icon={FileText} title="Job text we read" onClick={act(() => setReading('job'))} />
          <Row icon={ScanLine} title="All my scans" to="/my-space/scans" onClick={() => setMenu(false)} />
        </div>
      </BottomSheet>
      <TextEditor
        open={reading !== null}
        readOnly
        title={reading === 'job' ? 'Job text' : 'Resume text'}
        value={reading === 'job' ? p.jobText : p.resumeText}
        placeholder=""
        onChange={() => undefined}
        onClose={() => setReading(null)}
      />
      {p.footer}
    </div>
  );
}
