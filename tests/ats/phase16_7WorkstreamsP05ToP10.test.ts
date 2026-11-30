import { describe, it, expect } from 'vitest';
import { runAtsEngine } from '../../src/features/ats/engine';
import { extractMetricsFromText } from '../../src/features/ats/engine/metricExtractor';
import { parseLogicalRequirement, evaluateLogicalExpression } from '../../src/features/ats/engine/logicalExpression';
import { analyzeJobDescription } from '../../src/features/ats/engine/jdAnalyzer';
import { resolveCompetency, areNonEquivalent, isPermissibleAlternative } from '../../src/features/ats/knowledge/ontology';
import { resolveSkillByTerm } from '../../src/features/ats/knowledge/taxonomy';
import { parseExperienceSection } from '../../src/features/ats/engine/experienceParser';
import { splitResumeSections } from '../../src/features/ats/engine/sectionSplitter';
import { calculateTenure } from '../../src/features/ats/engine/tenureCalculator';

describe('Phase 16.7: Consolidated Workstreams P04 Carry-Forward & P05–P10', () => {
  describe('P04 Carry-Forward: Preferred skill fixFirst classification', () => {
    it('preserves missing_preferred type instead of relabeling preferred skills as missing_must_have', () => {
      const jd = `
        Junior Backend Engineer
        Required:
        - Java
        - SQL
        Preferred:
        - Spring Boot
      `;
      const resume = `
        Aarav Mehta
        aarav.mehta@example.com | +91 98765 43210
        SUMMARY
        Backend Engineer experienced in Java and SQL.
        EXPERIENCE
        Software Engineer | FinCore | Jan 2023 - Dec 2024
        - Built Java REST APIs and SQL queries reducing latency by 25%
        EDUCATION
        B.Tech CS, NIT Surat (2019 - 2023)
        SKILLS
        Java, SQL
      `;
      const { result } = runAtsEngine(resume, jd, 'auto');
      const springFix = result.fixFirst.find((f) => f.skillId === 'spring_boot');
      expect(springFix).toBeDefined();
      expect(springFix?.type).toBe('missing_preferred');
      expect(springFix?.reason).toContain('Preferred requirement');
    });
  });

  describe('P05: Context-Aware Experience & Project Evaluation', () => {
    it('distinguishes personal, academic, internship, and enterprise contexts without collapsing provenance', () => {
      const jd = 'Backend Engineer\nRequirements:\n- Java\n- PostgreSQL';

      const personalResume = `
        Riya Sharma
        riya@example.com | +91 91234 56789
        PROJECTS
        ShopEase — Personal Project
        - Built Java and PostgreSQL e-commerce backend locally with Docker Compose
        EDUCATION
        B.Tech CS (2021 - 2025)
        SKILLS
        Java, PostgreSQL
      `;
      const personalRes = runAtsEngine(personalResume, jd, 'auto').result;
      const personalJava = personalRes.skillResults.find((s) => s.skillId === 'java');
      expect(personalJava?.found).toBe(true);
      expect(personalJava?.provenance).toBe('PERSONAL_PROJECT');

      const academicResume = `
        Riya Sharma
        riya@example.com | +91 91234 56789
        PROJECTS
        CampusGrid — Academic Capstone Project
        - Implemented Java and PostgreSQL scheduling service for university coursework
        EDUCATION
        B.Tech CS (2021 - 2025)
        SKILLS
        Java, PostgreSQL
      `;
      const academicRes = runAtsEngine(academicResume, jd, 'auto').result;
      const academicJava = academicRes.skillResults.find((s) => s.skillId === 'java');
      expect(academicJava?.found).toBe(true);
      expect(academicJava?.provenance).toBe('ACADEMIC_PROJECT');

      const prodPersonalResume = `
        Riya Sharma
        riya@example.com | +91 91234 56789
        PROJECTS
        PayLite — Personal Project
        - Deployed Java and PostgreSQL service live in production serving paying customers
        EDUCATION
        B.Tech CS (2021 - 2025)
        SKILLS
        Java, PostgreSQL
      `;
      const prodPersonalRes = runAtsEngine(prodPersonalResume, jd, 'auto').result;
      const prodRec = prodPersonalRes.evidenceRecords.find((r) => r.sourceType === 'PERSONAL_PROJECT');
      expect(prodRec?.environmentMaturity).toBe('PRODUCTION');
      expect(prodPersonalRes.seniorityMatchResult?.tenureBreakdown.totalProfessionalMonths).toBe(0);
    });
  });

  describe('P06: Metric Extraction & False-Positive Safeguards', () => {
    it('extracts valid percentage, before-after, time-saving, scale, currency, and reliability metrics while rejecting bare counts/years/versions', () => {
      const pct = extractMetricsFromText('Reduced latency by 25%', { sourceType: 'PROFESSIONAL_EXPERIENCE', environmentMaturity: 'PRODUCTION' });
      expect(pct.length).toBeGreaterThanOrEqual(1);
      expect(pct[0].value).toBe(25);
      expect(pct[0].unit).toBe('%');

      const beforeAfter = extractMetricsFromText('Improved response time from 500 ms to 250 ms', { sourceType: 'PROFESSIONAL_EXPERIENCE', environmentMaturity: 'PRODUCTION' });
      expect(beforeAfter.length).toBeGreaterThanOrEqual(1);
      expect(beforeAfter[0].baselineValue).toBe(500);
      expect(beforeAfter[0].resultValue).toBe(250);

      const timeSaved = extractMetricsFromText('Saved 5 hours per week via automated CI scripts', { sourceType: 'PROFESSIONAL_EXPERIENCE', environmentMaturity: 'PRODUCTION' });
      expect(timeSaved.length).toBeGreaterThanOrEqual(1);

      const scale = extractMetricsFromText('Processed 100,000 records daily', { sourceType: 'PROFESSIONAL_EXPERIENCE', environmentMaturity: 'PRODUCTION' });
      expect(scale.length).toBeGreaterThanOrEqual(1);

      const currency = extractMetricsFromText('Reduced infrastructure costs by ₹50,000', { sourceType: 'PROFESSIONAL_EXPERIENCE', environmentMaturity: 'PRODUCTION' });
      expect(currency.length).toBeGreaterThanOrEqual(1);

      const uptime = extractMetricsFromText('Improved uptime to 99.9%', { sourceType: 'PROFESSIONAL_EXPERIENCE', environmentMaturity: 'PRODUCTION' });
      expect(uptime.length).toBeGreaterThanOrEqual(1);

      // False-positive rejections: bare project count, graduation year, software version, course ID
      const bareCount = extractMetricsFromText('Worked on 5 projects in college');
      expect(bareCount.filter((m) => m.unit && m.changeType !== 'UNKNOWN')).toEqual([]);

      const versionAndYear = extractMetricsFromText('Completed CS101 using Java 17 and Python 3.11 in 2024');
      expect(versionAndYear.filter((m) => m.unit && m.changeType !== 'UNKNOWN')).toEqual([]);
    });
  });

  describe('P07: Compound Boolean JD Requirement Evaluation', () => {
    it('evaluates AND, OR, Either/Or, One-of, and along-with expressions accurately', () => {
      const andExpr = parseLogicalRequirement('Experience with Java AND Spring Boot');
      expect(andExpr?.operator).toBe('AND');
      const onlyJava = evaluateLogicalExpression(andExpr!, (id) => ({ satisfied: id === 'java', status: id === 'java' ? 'verified' : 'missing' }));
      expect(onlyJava.satisfied).toBe(false);
      const bothJavaSpring = evaluateLogicalExpression(andExpr!, (id) => ({
        satisfied: id === 'java' || id === 'spring_boot',
        status: id === 'java' || id === 'spring_boot' ? 'verified' : 'missing',
      }));
      expect(bothJavaSpring.satisfied).toBe(true);

      const alongWithExpr = parseLogicalRequirement('React along with TypeScript');
      expect(alongWithExpr?.operator).toBe('AND');

      const eitherOrExpr = parseLogicalRequirement('Either AWS or Azure');
      expect(eitherOrExpr?.operator).toBe('OR');
      expect(evaluateLogicalExpression(eitherOrExpr!, (id) => ({ satisfied: id === 'aws', status: id === 'aws' ? 'verified' : 'missing' })).satisfied).toBe(true);

      const oneOfExpr = parseLogicalRequirement('One of Java, Python, or C++');
      expect(oneOfExpr?.operator).toBe('OR');
      expect(evaluateLogicalExpression(oneOfExpr!, (id) => ({ satisfied: id === 'python', status: id === 'python' ? 'verified' : 'missing' })).satisfied).toBe(true);

      const jd = `
        Backend Engineer
        Requirements:
        - Java OR Python
        Preferred:
        - Docker OR Kubernetes
      `;
      const analysis = analyzeJobDescription(jd);
      expect(
        analysis.requiredSkills.find((r) => r.skillId === 'java' || r.orAlternatives?.includes('java'))?.required
      ).toBe('must');
      expect(
        analysis.requiredSkills.find((r) => r.skillId === 'docker' || r.orAlternatives?.includes('docker'))?.required
      ).toBe('nice');
    });
  });

  describe('P08: Knowledge Base & Skill Relationship Integrity', () => {
    it('normalizes canonical aliases symmetrically while preserving non-equivalence guards', () => {
      expect(resolveSkillByTerm('Postgres')?.id).toBe('postgresql');
      expect(resolveSkillByTerm('k8s')?.id).toBe('kubernetes');
      expect(resolveSkillByTerm('TypeScript')?.id).toBe('typescript');
      expect(resolveSkillByTerm('Java17')?.id).toBe('java');
      expect(resolveCompetency('Postgres')?.id).toBe('postgresql');

      expect(areNonEquivalent('docker', 'kubernetes')).toBe(true);
      expect(areNonEquivalent('kubernetes', 'docker')).toBe(true);
      expect(areNonEquivalent('rabbitmq', 'kafka')).toBe(true);
      expect(isPermissibleAlternative('postgresql', 'mysql')).toBe(true);
      expect(isPermissibleAlternative('mysql', 'postgresql')).toBe(true);
    });
  });

  describe('P09: Resume Parsing, Wrapped Bullets & Citation Integrity', () => {
    it('merges wrapped multiline bullets and preserves exact source spans without cross-section contamination', () => {
      const resume = [
        'Aarav Mehta',
        'aarav@example.com | +91 98765 43210',
        '',
        'SKILLS',
        'Java, Spring Boot, PostgreSQL',
        '',
        'EXPERIENCE',
        'Software Engineer | FinCore | Jan 2023 - Dec 2024',
        '- Engineered Java and Spring Boot REST APIs backed by PostgreSQL',
        '  reducing p95 latency from 240ms to 120ms across 12,000 requests/min',
        '',
        'EDUCATION',
        'B.Tech CS, NIT Surat (2019 - 2023)',
      ].join('\n');

      const sections = splitResumeSections(resume);
      const expSec = sections.filter((s) => s.type === 'experience');
      const parsedExp = parseExperienceSection(expSec, { resumeText: resume });
      expect(parsedExp[0].bullets.length).toBe(1);
      expect(parsedExp[0].bullets[0].rawText).toContain('reducing p95 latency from 240ms to 120ms');

      const { result } = runAtsEngine(resume, 'Backend Engineer\nRequirements:\n- Java\n- PostgreSQL', 'auto');
      const expEv = result.evidenceRecords.find((r) => r.sourceSection === 'experience');
      expect(expEv?.locator).toBeDefined();
      const sliced = resume.slice(expEv!.locator!.charStart, expEv!.locator!.charEnd);
      expect(sliced).toContain('Engineered Java');
      expect(sliced).toContain('12,000 requests/min');
    });
  });

  describe('P10: Tenure, Date Precision & Seniority Accuracy', () => {
    it('computes month-level precision, preserves year-only uncertainty, avoids overlap double-counting, and separates categories', () => {
      const tenure = calculateTenure([
        {
          employerName: 'AlphaCorp',
          jobTitle: 'Software Engineer',
          originalDateText: 'March 2023 - August 2025',
          employmentType: 'FULL_TIME',
        },
        {
          employerName: 'BetaCorp',
          jobTitle: 'Backend Consultant',
          originalDateText: 'January 2024 - June 2024', // overlaps AlphaCorp!
          employmentType: 'CONTRACT',
        },
        {
          employerName: 'InternCorp',
          jobTitle: 'Software Engineering Intern',
          originalDateText: 'January 2022 - June 2022',
          employmentType: 'INTERNSHIP',
        },
      ]);

      // March 2023 to August 2025 is 30 months; overlapping Jan-Jun 2024 does NOT inflate to 36
      expect(tenure.totalProfessionalMonths).toBe(30);
      expect(tenure.internshipMonths).toBe(6);
      expect(tenure.intervals.length).toBe(3);

      const yearOnly = calculateTenure([
        {
          employerName: 'GammaCorp',
          jobTitle: 'Software Engineer',
          originalDateText: '2022 - 2023',
          employmentType: 'FULL_TIME',
        },
      ]);
      expect(yearOnly.hasYearOnlyIntervals).toBe(true);
      expect(yearOnly.intervals[0].uncertaintyMonths).toBeGreaterThan(0);
    });
  });
});
