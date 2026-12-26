import { describe, it, expect } from 'vitest';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';
import {  runAtsEngine as _runAtsEngineBase  } from '../../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, o);
import { previewJdRequirementsForModal } from '../../src/features/ats/hooks/jdPreview';

const CANDIDATE_JAVA_SQL_RESUME = `
  Aarav Mehta
  aarav.mehta@example.com | +91 98765 43210

  SUMMARY
  Junior Backend Engineer experienced with Java and SQL.

  EXPERIENCE
  Junior Software Engineer | FinCore Systems | Jan 2023 - Dec 2024
  - Built Java REST services and wrote SQL queries reducing query latency by 25%
  - Automated unit and integration tests for core Java backend modules

  EDUCATION
  B.Tech in Computer Science, NIT Surat (2019 - 2023)

  SKILLS
  Java, SQL
`;

const RESUME = 'Asha Rao\nasha@example.com | 9000000000\nEXPERIENCE\nSoftware Engineer, Sample Labs, Jan 2023 - Present\n- Built a billing page in Python for 200 users.\nSKILLS\nPython, Git\nEDUCATION\nB.Tech, Sample Institute, 2022';

describe('Priority 4: Eliminate Role-Archetype Hallucination & Unsupported JD Seeding', () => {
  it('1 & 7 & 8. JD with 2 explicit must-haves (Java, SQL) and 1 preferred (Spring Boot) retains exact counts and classifications without seeding Docker/Kubernetes/AWS', () => {
    const jd = `
      Junior Backend Engineer
      Required:
      - Java
      - SQL
      Preferred:
      - Spring Boot
    `;
    const analysis = analyzeJobDescription(jd);
    const musts = analysis.requiredSkills.filter((r) => r.required === 'must');
    const nices = analysis.requiredSkills.filter((r) => r.required === 'nice');

    expect(musts.map((m) => m.skillId).sort()).toEqual(['java', 'sql']);
    expect(nices.map((n) => n.skillId)).toEqual(['spring_boot']);
    expect(analysis.requiredSkills.some((r) => ['docker', 'kubernetes', 'aws'].includes(r.skillId))).toBe(false);
    expect((analysis.inferredRecommendations || []).length).toBeGreaterThan(0);
    for (const rec of analysis.inferredRecommendations || []) {
      expect(analysis.requiredSkills.some((r) => r.skillId === rec.skillId)).toBe(false);
    }

    const preview = previewJdRequirementsForModal(RESUME, jd)!;
    expect(preview.extractedRequirements.filter((r) => r.type === 'must').map((r) => r.text).sort()).toEqual(['Java', 'SQL']);
    expect(preview.extractedRequirements.filter((r) => r.type === 'nice').map((r) => r.text)).toEqual(['Spring Boot']);
  });

  it('2. JD with 1 explicit mandatory requirement is not expanded to an artificial minimum of 4', () => {
    const jd = `
      Backend Engineer
      Requirements:
      - Python
    `;
    const analysis = analyzeJobDescription(jd);
    const musts = analysis.requiredSkills.filter((r) => r.required === 'must');

    expect(musts.map((m) => m.skillId)).toEqual(['python']);
    expect(analysis.requiredSkills.length).toBe(1);
  });

  it('3. JD containing only preferred competencies acquires zero fabricated mandatory requirements', () => {
    const jd = `
      Software Engineer
      Nice to have:
      - Docker
      - Redis
    `;
    const analysis = analyzeJobDescription(jd);
    const musts = analysis.requiredSkills.filter((r) => r.required === 'must');
    const nices = analysis.requiredSkills.filter((r) => r.required === 'nice');

    expect(musts).toEqual([]);
    expect(nices.map((n) => n.skillId).sort()).toEqual(['docker', 'redis']);
  });

  it('4. Short/sparse graduate-level JD (including single-line JD) receives no unrelated role-template requirements', () => {
    const singleLineJd = 'Graduate Engineer Trainee: Java and SQL';
    const analysis = analyzeJobDescription(singleLineJd);
    const musts = analysis.requiredSkills.filter((r) => r.required === 'must');

    expect(musts.map((m) => m.skillId).sort()).toEqual(['java', 'sql']);
    expect(analysis.requiredSkills.some((r) => ['kubernetes', 'terraform', 'aws'].includes(r.skillId))).toBe(false);
  });

  it('5. Specialised JD does not receive unrelated generic competencies from broad role mapping', () => {
    const jd = `
      Embedded Firmware Software Engineer
      Requirements:
      - C++
      - Linux
    `;
    const analysis = analyzeJobDescription(jd);
    const musts = analysis.requiredSkills.filter((r) => r.required === 'must');

    expect(musts.map((m) => m.skillId).sort()).toEqual(['cpp', 'linux']);
    expect(analysis.requiredSkills.some((r) => ['react', 'docker', 'kubernetes'].includes(r.skillId))).toBe(false);
  });

  it('6. Empty/no-JD text produces zero inferred employer requirements in requiredSkills', () => {
    const analysis = analyzeJobDescription('');
    expect(analysis.requiredSkills).toEqual([]);
  });

  it('9 & 10. Candidate with Java and SQL receives 2/2 must-haves met and zero missing must-have gaps/penalties for unmentioned roles.json skills', () => {
    const jd = `
      Junior Backend Engineer
      Required:
      - Java
      - SQL
      Preferred:
      - Spring Boot
    `;
    const { result } = runAtsEngine(CANDIDATE_JAVA_SQL_RESUME, jd, 'auto');

    expect(result.mustHavesMet).toBe('2/2');
    expect(result.mustHavesMetRatio).toBe(1);
    expect(result.subscores.requirement_coverage).toBeGreaterThan(0);

    const mustResults = result.skillResults.filter((s) => s.required === 'must');
    expect(mustResults.map((s) => s.skillId).sort()).toEqual(['java', 'sql']);
    expect(mustResults.every((s) => s.status === 'verified')).toBe(true);

    // Preferred Spring Boot stays 'nice' and no unmentioned roles.json skills appear in skillResults or fixFirst
    const springResult = result.skillResults.find((s) => s.skillId === 'spring_boot');
    expect(springResult?.required).toBe('nice');
    expect(result.skillResults.map((s) => s.skillId).sort()).toEqual(['java', 'spring_boot', 'sql']);
    expect(result.fixFirst.every((f) => !f.skillId || f.skillId === 'spring_boot')).toBe(true);
    expect(result.headline).toContain('2/2');
  });
});
