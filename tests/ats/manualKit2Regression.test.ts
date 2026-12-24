import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';
import { extractMetricsFromText } from '../../src/features/ats/engine/metricExtractor';
import { readBullet } from '../../src/features/ats/v6/bulletProof';
import { rewriteWeakLines, withAnswer } from '../../src/features/ats/v6/rewrites';

// Locks in the defects found with the second manual kit (fixtures/manual-test-kit-2).
const KIT = path.resolve(__dirname, '../../fixtures/manual-test-kit-2');
const read = (name: string) => fs.readFileSync(path.join(KIT, name), 'utf8');
const TODAY = new Date('2026-12-04T12:00:00Z');

const run = (jd: string, resume: string) => {
  const res = runAtsEngine(read(resume), read(jd), { today: TODAY });
  if (!res.success) throw new Error(res.message);
  return res.result;
};
const skill = (r: ReturnType<typeof run>, id: string) => r.skillResults.find((s) => s.skillId === id);
const reqIds = (jd: string) => analyzeJobDescription(read(jd)).requiredSkills;

describe('Manual test kit 2 regressions', () => {
  it('SRE: on-call and postmortems evidence SRE; a cost cut is an improvement', () => {
    const r = run('JD4_SRE_Platform_Engineer.txt', 'Resume4_Karthik_Menon_SRE.txt');
    expect(skill(r, 'site_reliability_engineering')?.status).toBe('verified');
    const bill = r.metricEvidences.find((m) => /AWS bill/.test(m.sourceQuote || ''));
    expect(bill?.polarity).toBe('POSITIVE');
    // "Set up ..." opens with a decisive verb and is not sent for rewriting
    expect(r.learningPath.rewrites.some((w) => w.originalBullet.startsWith('Set up'))).toBe(false);
  });

  it('Android: "Must-have skills:" stays must; "(Java is a plus)" is optional; Room satisfies Room-or-SQLite', () => {
    const reqs = reqIds('JD5_Android_Developer.txt');
    const imp = (id: string) => reqs.find((q) => q.skillId === id)?.required;
    expect(imp('kotlin')).toBe('must');
    expect(imp('git')).toBe('must');
    expect(imp('retrofit')).toBe('must');
    expect(imp('java')).toBe('nice');
    const r = run('JD5_Android_Developer.txt', 'Resume5_Divya_Nair_Android.txt');
    expect(skill(r, 'room_db')?.status).toBe('verified');
    const rating = extractMetricsFromText('Play Store rating went from 3.9 to 4.6 over two releases.');
    expect(rating[0]?.polarity).toBe('POSITIVE');
    // It names the fix, the tool and the before and after, so it is left alone; a bare result asks for the action,
    // and never gets a verb glued onto "Crash rate".
    const full = 'Crash rate dropped from 2.1% to 0.4% after fixing lifecycle leaks found through Firebase Crashlytics.';
    expect(readBullet(full).clear).toBe(true);
    expect(r.learningPath.rewrites.some((w) => w.originalBullet.startsWith('Crash rate'))).toBe(false);
    const [bare] = rewriteWeakLines(['Crash rate dropped from 2.1% to 0.4%'], { jdText: 'Android Developer', skillResults: [] });
    expect(bare.structuredRewrite).toBe('Crash rate dropped from 2.1% to 0.4%');
    expect(bare.question).toMatch(/^What did you do yourself/);
    expect(withAnswer(bare.structuredRewrite!, bare.questionLead!, 'Fixed two memory leaks')).toBe('Fixed two memory leaks; crash rate dropped from 2.1% to 0.4%');
  });

  it('PM: role title is not Backend; "SQL and dashboards in Metabase or Looker" keeps SQL required', () => {
    const jd = analyzeJobDescription(read('JD6_Product_Manager_Payments.txt'));
    expect(jd.roleId).not.toBe('backend_engineer');
    const sql = jd.requiredSkills.find((q) => q.skillId === 'sql');
    expect(sql?.required).toBe('must');
    expect(sql?.orAlternatives ?? []).toEqual([]);
    // "An MBA is not mandatory." is not a requirement of any kind
    expect((jd.unmappedRequirements ?? []).some((u) => /MBA/.test(u.text))).toBe(false);
    const r = run('JD6_Product_Manager_Payments.txt', 'Resume6_Arjun_Kapoor_PM.txt');
    expect(skill(r, 'payments_domain')?.required).toBe('nice');
    expect(skill(r, 'payments_domain')?.status).toBe('verified');
  });

  it('ML: examples in "(FastAPI, TorchServe or similar)" are not must-haves; skill-years inflation is flagged', () => {
    const ids = reqIds('JD7_ML_Engineer_NLP.txt').map((q) => q.skillId);
    expect(ids).not.toContain('fastapi');
    const r = run('JD7_ML_Engineer_NLP.txt', 'Resume7_Neha_Reddy_ML.txt');
    expect(skill(r, 'python')?.status).toBe('inferred');
    const claims = (r.claimIntegrity?.findings || []).map((f) => f.quote);
    expect(claims.some((q) => /10 years of Python experience/.test(q))).toBe(true);
    // NLP work (intent classification, summariser) is evidence: no "expert in NLP without evidence" finding
    expect((r.claimIntegrity?.findings || []).some((f) => /Natural Language Processing/.test(f.message))).toBe(false);
    expect(r.metricEvidences.some((m) => /F1 improved from 0\.81 to 0\.89/.test(m.sourceQuote || '') && m.polarity === 'POSITIVE')).toBe(true);
  });

  it('Embedded: not classified as Backend; C inferred from Embedded C; eligibility line is not a skill', () => {
    const jd = analyzeJobDescription(read('JD8_Embedded_Firmware_Fresher.txt'));
    expect(jd.roleId).not.toBe('backend_engineer');
    expect((jd.unmappedRequirements ?? []).some((u) => /CGPA/.test(u.text))).toBe(false);
    expect(jd.excludedRequirements?.map((e) => e.skillId)).toContain('matlab');
    const r = run('JD8_Embedded_Firmware_Fresher.txt', 'Resume8_Pooja_Iyer_Embedded.txt');
    expect(skill(r, 'c')?.status).toBe('inferred');
    const balancing = r.metricEvidences.find((m) => /balancing time/.test(m.sourceQuote || ''));
    expect(balancing?.polarity).toBe('POSITIVE');
  });
});
