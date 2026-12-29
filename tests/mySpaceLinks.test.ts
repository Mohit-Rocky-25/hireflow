import { describe, it, expect } from 'vitest';
import {
  actionsForGap,
  gapSkillName,
  rescanUrlForAudit,
  scanUrlForSavedJd,
  scanUrlForTarget,
} from '@/features/my-space/mySpaceLinks';

describe('My Space tool links carry their context', () => {
  it('re-scans a catalogue job with its company and role, and falls back to a plain scan', () => {
    expect(rescanUrlForAudit({ jd: { snapshotHash: 'h', origin: 'talentlens', companyId: 'razorpay', roleTitle: 'SDE II' } } as any))
      .toBe('/tools/resume-checker?company=razorpay&role=SDE%20II');
    expect(rescanUrlForAudit({ jd: { snapshotHash: 'h', origin: 'pasted', company: 'Acme' } } as any)).toBe('/tools/resume-checker');
    expect(rescanUrlForAudit(null)).toBe('/tools/resume-checker');
  });

  it('scans a target and a saved JD', () => {
    expect(scanUrlForTarget({ companyId: 'google', roleTitle: 'SWE' })).toBe('/tools/resume-checker?company=google&role=SWE');
    expect(scanUrlForTarget({})).toBe('/tools/resume-checker');
    expect(scanUrlForSavedJd('jd 1')).toBe('/tools/resume-checker?jd=jd%201');
  });

  it('cleans gap labels and sends each gap kind to the tool that closes it', () => {
    expect(gapSkillName({ label: 'Missing: Kafka (must-have)' })).toBe('Kafka');
    const skill = actionsForGap({ label: 'Kafka', category: 'skill' });
    expect(skill.map((a) => a.to)).toEqual(['/tools/build-briefs?q=Kafka', '/tools/credential-engine?q=Kafka']);
    const impact = actionsForGap({ label: 'No measured results', category: 'impact' });
    expect(impact[0].to).toBe('/tools/resume-checker');
    const exp = actionsForGap({ label: '2 years backend', category: 'experience' });
    expect(exp[0].to).toBe('/tools/career-path/roles');
  });
});
