// Phone version of the Resume Checker's inputs: two documents, two options, one button.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { HireFlowMark } from '../../../components/brand/HireFlowLogo';
import type { ExperienceLevel, TargetTier } from '../../ats/components/SegmentedSelectors';
import { EXPERIENCE_LEVELS, TARGET_TIERS } from '../../ats/components/SegmentedSelectors';
import { BottomSheet, CtaBar, DocumentSlot, Row } from '../ui';
import type { AiReadingProps } from '../../ats/components/AiReadingToggle';
import { AI_NOTICE, pauseBody, pauseTitle, RETRY_BUTTON, RULES_ONLY_BUTTON } from '../../ats/aiPause';
import { ScansLeft } from '../../ats/components/AiReadingToggle';

const FILES = '.pdf,.docx,.txt,.md';

export interface CheckFormProps {
  resume: { text: string; fileName: string | null; ready: boolean; minWords: number };
  job: { text: string; fileName: string | null; ready: boolean; minWords: number };
  fileError: string | null;
  onResumeText: (t: string) => void;
  onJobText: (t: string) => void;
  onFile: (file: File, type: 'resume' | 'job') => void;
  onClearResume: () => void;
  onClearJob: () => void;
  onSampleResume: () => void;
  onSampleJob: (preset: string) => void;
  /** A resume already added in Companies. */
  onUseCompaniesResume?: () => void;
  tier: TargetTier;
  level: ExperienceLevel;
  onTier: (t: TargetTier) => void;
  onLevel: (l: ExperienceLevel) => void;
  /** AI reads every scan; pause is set when the AI could not answer. */
  ai?: AiReadingProps;
  canAnalyze: boolean;
  disabledReason?: string | null;
  onAnalyze: () => void;
  scanning: boolean;
  extracting: boolean;
  stage: number;
  stages: string[];
}

export function CheckForm(p: CheckFormProps) {
  const [options, setOptions] = useState(false);
  const optionText = p.tier === 'Auto' && p.level === 'Auto' ? 'Set automatically from the job' : `${p.tier === 'Auto' ? 'Any employer' : p.tier}, ${p.level === 'Auto' ? 'any experience' : p.level}`;
  return (
    <div style={{ display: 'grid', gap: 12, paddingBottom: 112 }} data-testid="phone-check-form">
      <DocumentSlot
        title="Your resume"
        emptyHint="PDF, Word file or pasted text"
        text={p.resume.text}
        fileName={p.resume.fileName}
        ready={p.resume.ready}
        minWords={p.resume.minWords}
        placeholder="Paste your full resume here"
        accept={FILES}
        onText={p.onResumeText}
        onFile={(f) => p.onFile(f, 'resume')}
        onClear={p.onClearResume}
        samples={[...(p.onUseCompaniesResume ? [{ label: 'your last resume', use: p.onUseCompaniesResume }] : []), { label: 'a sample resume', use: p.onSampleResume }]}
      />
      <DocumentSlot
        title="Job post"
        emptyHint="The job you want to apply for"
        text={p.job.text}
        fileName={p.job.fileName}
        ready={p.job.ready}
        minWords={p.job.minWords}
        placeholder="Paste the whole job post here"
        accept={FILES}
        onText={p.onJobText}
        onFile={(f) => p.onFile(f, 'job')}
        onClear={p.onClearJob}
        samples={[{ label: 'a fresher job', use: () => p.onSampleJob('fullstack') }, { label: 'a senior job', use: () => p.onSampleJob('senior-backend') }]}
      />
      {p.fileError && <p role="alert" className="hm-note" style={{ color: '#ff9b9b', padding: '0 4px' }}>{p.fileError}</p>}

      <div className="hm-list">
        <Row icon={SlidersHorizontal} title="Employer and experience" sub={optionText} onClick={() => setOptions(true)} />
      </div>

      {p.ai?.pause ? (
        <section role="alert" className="hm-card" style={{ display: 'block', padding: 18 }} data-testid="ai-pause">
          <span className="hm-row__title">{pauseTitle(p.ai.pause)}</span>
          <span className="hm-note" style={{ display: 'block', marginTop: 8, color: '#fff' }}>{p.ai.pause.message}</span>
          <span className="hm-note" style={{ display: 'block', marginTop: 6 }}>{pauseBody(p.ai.pause)}</span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {p.ai.pause.reason !== 'daily_limit' && <button type="button" className="hm-btn hm-btn--main" onClick={p.ai.onRetry}>{RETRY_BUTTON}</button>}
            <button type="button" className="hm-btn" onClick={p.ai.onRulesOnly}>{RULES_ONLY_BUTTON}</button>
          </span>
        </section>
      ) : (
        p.ai && (
          <p className="hm-card hm-note" style={{ display: 'block', padding: 18 }} data-testid="ai-reading-notice">
            {AI_NOTICE}
            <ScansLeft className="block mt-2 font-semibold text-white" />
          </p>
        )
      )}
      <p className="hm-note" style={{ padding: '0 4px' }}>
        By checking you agree to the <Link to="/terms">terms</Link>. How your resume is handled: <Link to="/privacy">privacy policy</Link>.
      </p>

      <CtaBar>
        <button type="button" className="hm-btn hm-btn--main" disabled={!p.canAnalyze} onClick={p.onAnalyze}>
          {p.extracting ? 'Reading your file…' : p.canAnalyze ? 'Check my resume' : !p.resume.ready ? 'Add your resume to start' : !p.job.ready ? 'Now add the job post' : p.disabledReason || 'Check my resume'}
        </button>
      </CtaBar>

      <BottomSheet open={options} onClose={() => setOptions(false)} title="Employer and experience">
        <OptionGroup label="Employer type" hint="Sets how strict the bar is" values={TARGET_TIERS} value={p.tier} onChange={p.onTier} />
        <OptionGroup label="Experience" hint="Auto reads it from the job" values={EXPERIENCE_LEVELS} value={p.level} onChange={p.onLevel} />
        <button type="button" className="hm-btn hm-btn--main" style={{ marginTop: 24 }} onClick={() => setOptions(false)}>Done</button>
      </BottomSheet>

      {p.scanning && (
        <div className="hm-scan" role="status" aria-live="polite">
          <span className="hm-scan__mark"><HireFlowMark size={72} /></span>
          <p className="hm-h2" style={{ marginTop: 16, fontFamily: 'var(--font-display)', fontWeight: 600 }}>Reading your resume against the job</p>
          <p className="hm-note">{p.stages[p.stage] || 'Checking your resume against the job description...'}</p>
          <span className="hm-scan__track" aria-hidden="true"><i style={{ width: `${((p.stage + 1) / p.stages.length) * 100}%` }} /></span>
        </div>
      )}
    </div>
  );
}

function OptionGroup<T extends string>({ label, hint, values, value, onChange }: { label: string; hint: string; values: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset style={{ marginTop: 16 }}>
      <legend className="hm-row__title">{label}</legend>
      <p className="hm-note" style={{ marginBottom: 10 }}>{hint}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {values.map((v) => (
          <button key={v} type="button" className="hm-chip" style={value === v ? undefined : { background: 'var(--hm-surface-3)' }} aria-pressed={value === v} onClick={() => onChange(v)}>{v}</button>
        ))}
      </div>
    </fieldset>
  );
}
