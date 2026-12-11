import { describe, it, expect } from 'vitest';
import { detectEmploymentType } from '../../src/features/ats/engine/experienceParser';
import { analyzeStatement } from '../../src/features/ats/engine/statementExtractor';
import { calculateTenure } from '../../src/features/ats/engine/tenureCalculator';
import { estimateCandidateExperience } from '../../src/features/ats/engine/experienceEstimator';
import {  runAtsEngine as _runAtsEngineBase  } from '../../src/features/ats/engine';
const runAtsEngine = (r: string, j: string, o?: any) => _runAtsEngineBase(r, j, o);
import type { CandidateEvidenceRecord } from '../../src/features/ats/engine/evidenceModel';
import type { ExperienceEntry } from '../../src/features/ats/engine/types';

describe('Phase 16.3: Trainee & Apprenticeship Evidence Integrity', () => {
  describe('A. Employment-type classification', () => {
    it('distinguishes Trainee, Apprentice, Apprenticeship, and Intern titles consistently', () => {
      expect(detectEmploymentType('Graduate Engineer Trainee', 'Acme Corp 2024 - 2025')).toBe('UNKNOWN');
      expect(detectEmploymentType('Software Engineer Apprentice', 'Acme Corp 2024 - 2025')).toBe('APPRENTICESHIP');
      expect(detectEmploymentType('Software Engineering Apprenticeship', 'Acme Corp 2024 - 2025')).toBe('APPRENTICESHIP');
      expect(detectEmploymentType('Software Engineering Intern', 'Acme Corp 2024 - 2025')).toBe('INTERNSHIP');
    });
  });

  describe('B. Maturity classification', () => {
    it('keeps training roles at UNKNOWN maturity without production cues and preserves explicit production evidence', () => {
      const traineeNoProd = analyzeStatement('Built REST APIs using Java and Spring Boot reducing latency by 20%', {
        sectionType: 'experience',
        employmentType: 'UNKNOWN',
        isTrainingRole: true,
        roleOrProject: 'Graduate Engineer Trainee',
      });
      expect(traineeNoProd.environmentMaturity).toBe('UNKNOWN');
      expect(traineeNoProd.metricEvidences[0]?.sourceType).toBe('UNKNOWN');
      expect(traineeNoProd.metricEvidences[0]?.environmentMaturity).toBe('UNKNOWN');

      const apprenticeNoProd = analyzeStatement('Implemented PostgreSQL queries improving batch throughput by 25%', {
        sectionType: 'experience',
        employmentType: 'APPRENTICESHIP',
        roleOrProject: 'Software Engineer Apprentice',
      });
      expect(apprenticeNoProd.environmentMaturity).toBe('UNKNOWN');
      expect(apprenticeNoProd.metricEvidences[0]?.sourceType).toBe('UNKNOWN');
      expect(apprenticeNoProd.metricEvidences[0]?.environmentMaturity).toBe('UNKNOWN');

      const apprenticeshipNoProd = analyzeStatement('Configured Redis caching reducing response time by 15%', {
        sectionType: 'experience',
        employmentType: 'APPRENTICESHIP',
        roleOrProject: 'Software Engineering Apprenticeship',
      });
      expect(apprenticeshipNoProd.environmentMaturity).toBe('UNKNOWN');

      const traineeExplicitProd = analyzeStatement(
        'Deployed Java microservices to production serving live users with 99.9% uptime',
        {
          sectionType: 'experience',
          employmentType: 'UNKNOWN',
          isTrainingRole: true,
          roleOrProject: 'Graduate Engineer Trainee',
        }
      );
      expect(traineeExplicitProd.environmentMaturity).toBe('PRODUCTION');

      const fullTimeRole = analyzeStatement('Built REST APIs using Java and Spring Boot reducing latency by 20%', {
        sectionType: 'experience',
        employmentType: 'FULL_TIME',
        roleOrProject: 'Backend Software Engineer',
      });
      expect(fullTimeRole.environmentMaturity).toBe('PRODUCTION');
      expect(fullTimeRole.metricEvidences[0]?.sourceType).toBe('PROFESSIONAL_EXPERIENCE');

      const internshipRole = analyzeStatement('Built REST APIs using Java and Spring Boot reducing latency by 20%', {
        sectionType: 'experience',
        employmentType: 'INTERNSHIP',
        roleOrProject: 'Software Engineering Intern',
      });
      expect(internshipRole.environmentMaturity).toBe('DEVELOPMENT');
      expect(internshipRole.metricEvidences[0]?.sourceType).toBe('INTERNSHIP');
    });
  });

  describe('C. Structured evidence integrity across full runAtsEngine pipeline', () => {
    const jdText = `
      Associate Backend Engineer (Java)
      Requirements:
      - Java or Kotlin with Spring Boot
      - SQL (PostgreSQL or MySQL)
      - REST APIs and Docker
    `;

    it('preserves UNKNOWN sourceType and UNKNOWN maturity for Trainee without production cues in runAtsEngine', () => {
      const traineeResume = `
        Rohan Das
        rohan.das@example.com

        SUMMARY
        Backend developer trained in Java and Spring Boot.

        EXPERIENCE
        Graduate Engineer Trainee | CloudMock Systems | Jan 2024 - Dec 2024
        - Built REST APIs with Java and Spring Boot reducing response latency by 30%
        - Optimized PostgreSQL queries improving report generation speed by 25%

        SKILLS
        Java, Spring Boot, PostgreSQL, Docker, REST APIs
      `;

      const { result } = runAtsEngine(traineeResume, jdText, 'auto');
      const role = result.structuredProfile!.employment[0];
      expect(role.employmentType).toBe('UNKNOWN');

      const expRecords = result.evidenceRecords.filter((r) => r.sourceSection === 'experience');
      expect(expRecords.length).toBeGreaterThanOrEqual(2);
      for (const rec of expRecords) {
        expect(rec.sourceType).toBe('UNKNOWN');
        expect(rec.environmentMaturity).toBe('UNKNOWN');
      }

      // (Per-metric impactTrace checks covered the retired V4 scorer's fallback path; V5 scores impact in pillarAdapter.)
    });

    it('classifies Apprenticeship as APPRENTICESHIP while keeping evidence sourceType UNKNOWN and preserving explicit production', () => {
      const apprenticeResume = `
        Ananya Rao
        ananya.rao@example.com

        EXPERIENCE
        Software Engineer Apprentice | FinEdge Labs | Jan 2024 - Dec 2024
        - Implemented Spring Boot services with PostgreSQL reducing query time by 20%
        - Deployed Java billing service to production handling live users and reducing error rate by 35%

        SKILLS
        Java, Spring Boot, PostgreSQL, Docker
      `;

      const { result } = runAtsEngine(apprenticeResume, jdText, 'auto');
      const role = result.structuredProfile!.employment[0];
      expect(role.employmentType).toBe('APPRENTICESHIP');

      const nonProdRec = result.evidenceRecords.find((r) =>
        r.originalText.includes('reducing query time by 20%')
      );
      const prodRec = result.evidenceRecords.find((r) =>
        r.originalText.includes('Deployed Java billing service to production')
      );

      expect(nonProdRec?.sourceType).toBe('UNKNOWN');
      expect(nonProdRec?.environmentMaturity).toBe('UNKNOWN');
      expect(prodRec?.sourceType).toBe('UNKNOWN');
      expect(prodRec?.environmentMaturity).toBe('PRODUCTION');

    });
  });

  describe('E. Tenure integrity', () => {
    it('keeps Trainee and Apprenticeship out of professional and internship tenure while preserving total work history', () => {
      const tenure = calculateTenure([
        {
          employerName: 'TrainingCo',
          jobTitle: 'Graduate Engineer Trainee',
          originalDateText: 'Jan 2023 - Jun 2023',
          employmentType: 'UNKNOWN',
        },
        {
          employerName: 'ApprenticeCo',
          jobTitle: 'Software Engineer Apprentice',
          originalDateText: 'Jul 2023 - Dec 2023',
          employmentType: 'APPRENTICESHIP',
        },
        {
          employerName: 'InternCo',
          jobTitle: 'Software Engineering Intern',
          originalDateText: 'Jan 2024 - Jun 2024',
          employmentType: 'INTERNSHIP',
        },
      ]);

      expect(tenure.totalProfessionalMonths).toBe(0);
      expect(tenure.internshipMonths).toBe(6);
      expect(tenure.apprenticeshipMonths).toBe(6);
      expect(tenure.apprenticeshipYears).toBe(0.5);
      expect(tenure.totalWorkMonths).toBe(18);

      const traineeRecord = tenure.intervals.find((i) => i.employer === 'TrainingCo');
      const apprenticeRecord = tenure.intervals.find((i) => i.employer === 'ApprenticeCo');
      const internRecord = tenure.intervals.find((i) => i.employer === 'InternCo');

      expect(traineeRecord?.type).toBe('UNKNOWN');
      expect(traineeRecord?.professionalClassification).toBe('NON_PROFESSIONAL');
      expect(apprenticeRecord?.type).toBe('APPRENTICESHIP');
      expect(apprenticeRecord?.professionalClassification).toBe('NON_PROFESSIONAL');
      expect(internRecord?.type).toBe('INTERNSHIP');
      expect(internRecord?.professionalClassification).toBe('NON_PROFESSIONAL');

      const estimate = estimateCandidateExperience([
        {
          employerName: 'ApprenticeCo',
          jobTitle: 'Software Engineer Apprentice',
          originalDateText: 'Jul 2023 - Dec 2023',
          employmentType: 'APPRENTICESHIP',
        },
      ]);
      expect(estimate.internshipMonths).toBe(0);
      expect(estimate.apprenticeshipMonths).toBe(6);
      expect(estimate.explanation).toContain('apprenticeship tenure excluded from professional count');
      expect(estimate.explanation).not.toContain('internship tenure');
    });
  });
});
