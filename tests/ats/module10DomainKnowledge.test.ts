import { describe, expect, it } from 'vitest';
import {
  buildKnowledgeCoverageInventory,
  extractV51MetricSpans,
  getDefaultKnowledgeGovernanceRegistry,
  resolveProficiencyProfileForSkill,
  runV51Evaluation,
} from '../../src/features/ats/v51';

describe('Module 10 — Governed Domain Knowledge Coverage & Inherited Issues A–C', () => {
  const kb = getDefaultKnowledgeGovernanceRegistry();

  it('1. Achieves 100% proficiency profile coverage across all governed approved skills including core_engineering', () => {
    const inventory = buildKnowledgeCoverageInventory(kb, resolveProficiencyProfileForSkill);
    expect(inventory.length).toBeGreaterThan(360);
    const unprofiledApproved = inventory.filter(i => i.classification === 'NO_COMPETENCY_PROFILE');
    expect(unprofiledApproved).toEqual([]);
  });

  it('2. Evaluates end-to-end across previously weak domains (Security, Embedded, Mobile, Finance, Business, Ops, UX, Research, Leadership)', () => {
    const scenarios = [
      {
        domain: 'Security',
        jd: 'Security Engineer\nRequired:\n- Threat Modelling\n- SIEM & Security Monitoring',
        resume: 'Sam\nsam@x.com\nExperience\nSecurity Engineer | SecCo | 2022 - 2025\n- Conducted STRIDE threat modelling and configured SIEM log correlation and incident response.',
        skill: 'threat_modelling',
      },
      {
        domain: 'Embedded',
        jd: 'Firmware Engineer\nRequired:\n- Microcontrollers\n- RTOS',
        resume: 'Sam\nsam@x.com\nExperience\nFirmware Engineer | ChipCo | 2022 - 2025\n- Developed bare-metal firmware on STM32 microcontrollers using FreeRTOS, SPI, and I2C.',
        skill: 'microcontrollers',
      },
      {
        domain: 'Mobile',
        jd: 'iOS Engineer\nRequired:\n- SwiftUI\n- Mobile Architecture',
        resume: 'Sam\nsam@x.com\nExperience\niOS Engineer | AppCo | 2022 - 2025\n- Built SwiftUI screens with MVVM Mobile architecture and XCTest suites.',
        skill: 'swiftui',
      },
      {
        domain: 'Finance',
        jd: 'Financial Analyst\nRequired:\n- Financial Modelling\n- Variance Analysis',
        resume: 'Sam\nsam@x.com\nExperience\nAnalyst | FinCo | 2022 - 2025\n- Built DCF Model for financial modelling and conducted monthly budget variance analysis.',
        skill: 'financial_modelling',
      },
      {
        domain: 'Business Analysis',
        jd: 'Business Analyst\nRequired:\n- Business Analysis\n- Stakeholder Management',
        resume: 'Sam\nsam@x.com\nExperience\nAnalyst | BizCo | 2022 - 2025\n- Led business analysis, BRD authoring, and executive stakeholder management.',
        skill: 'business_analysis',
      },
      {
        domain: 'Operations',
        jd: 'Operations Manager\nRequired:\n- Inventory Management\n- Process Improvement',
        resume: 'Sam\nsam@x.com\nExperience\nOps Manager | SupplyCo | 2022 - 2025\n- Managed inventory management and Lean Six Sigma process improvement reducing lead time by 20%.',
        skill: 'inventory_management',
      },
      {
        domain: 'UX/Design',
        jd: 'Product Designer\nRequired:\n- UX Research\n- Wireframing & Prototyping',
        resume: 'Sam\nsam@x.com\nExperience\nDesigner | DesignCo | 2022 - 2025\n- Conducted user research interviews, wireframing, prototyping, and WCAG accessibility testing.',
        skill: 'ux_research',
      },
      {
        domain: 'Research',
        jd: 'Research Scientist\nRequired:\n- Experimental Design\n- Scientific Writing',
        resume: 'Sam\nsam@x.com\nExperience\nResearcher | LabCo | 2022 - 2025\n- Designed controlled experiment studies with statistical hypothesis testing and peer-reviewed publication.',
        skill: 'experimental_design',
      },
      {
        domain: 'Leadership/Comm',
        jd: 'Staff Engineer\nRequired:\n- Technical Communication\n- Mentoring & Coaching',
        resume: 'Sam\nsam@x.com\nExperience\nStaff Engineer | TechCo | 2022 - 2025\n- Authored technical RFCs for technical communication and led engineering mentorship.',
        skill: 'technical_communication',
      },
    ];

    for (const sc of scenarios) {
      const ev = runV51Evaluation({ jdText: sc.jd, resumeText: sc.resume });
      const comp = ev.competencyAssessment.assessments.find(a => a.canonical_skill_id === sc.skill);
      expect(comp, `Missing competency for ${sc.domain}`).toBeDefined();
      expect(comp!.assessment_state, `State for ${sc.domain}`).toBe('ASSESSED');
      expect(comp!.assessed_tier_id, `Tier for ${sc.domain}`).not.toBeNull();
      const req = ev.requirementEvaluation.assessments.find(r => r.canonical_skill_id === sc.skill);
      expect(req?.outcome, `Req outcome for ${sc.domain}`).toBe('SATISFIED');
    }
  });

  it('3. Issue B: Undated experience preserves competency and returns UNKNOWN_DURATION instead of zero', () => {
    const jd = 'Backend Engineer\nRequired:\n- At least 3 years of professional Python experience';
    const resume = `
Sam Lee
sam@example.com
Experience
Software Engineer | Acme
- Built Python backend services and RESTful APIs.
`;
    const ev = runV51Evaluation({ jdText: jd, resumeText: resume });
    const pyComp = ev.competencyAssessment.assessments.find(a => a.canonical_skill_id === 'python');
    expect(pyComp?.assessment_state).toBe('ASSESSED');

    const pyReq = ev.requirementEvaluation.assessments.find(r => r.canonical_skill_id === 'python');
    expect(pyReq?.duration_check?.documented_months).toBeNull();
    expect(pyReq?.duration_check?.duration_status).toBe('UNKNOWN_DURATION');
    expect(pyReq?.duration_check?.satisfied).toBe(false);
    expect(pyReq?.outcome).toBe('PARTIALLY_SATISFIED');
  });

  it('4. Issue C: Independent V5.1 metric extractor recognizes p95, currencies, rates, and ignores dates/versions', () => {
    const spans = extractV51MetricSpans(
      'Reduced p95 API latency from 400 ms to 120 ms, saved $50k annually, and handled 6000 requests per minute on Python 3.11 in 2024.'
    );
    expect(spans.some(s => s.baselineRaw === '400 ms' && s.resultRaw === '120 ms' && s.percentile === 'p95')).toBe(true);
    expect(spans.some(s => s.unit === '$' && s.value === 50000)).toBe(true);
    expect(spans.some(s => s.value === 6000 && /requests per minute/i.test(s.unit))).toBe(true);
    expect(spans.some(s => s.value === 2024 || s.value === 3.11)).toBe(false);
  });
});
