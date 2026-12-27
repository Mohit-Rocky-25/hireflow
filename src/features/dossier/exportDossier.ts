import { versionLabel } from '@/config/release';
import { coursesAndOpenSource } from '@/features/suggest/doc';
import { afterText, v6HeadlineText, v6Markdown } from './v6Content';
import { generateAtsRoasterReport } from './exportAtsReport';
import { talentLensReportResult, talentLensSuggestions } from './talentLensReport';
import { runAtsEngine } from '@/features/ats/engine';
import type { AtsEngineResult } from '@/features/ats/engine/types';
import type { AuditEntry, PlanItem, TextSnapshot } from '@/domain/types';
import { buildDossierModel, fixGapLabel, quoteValidityLabel, resolveDossierDimensions, type DossierModel } from './dossierModel';
import { SCORE_DESCRIPTOR } from '../../scoring/spec/canonicalSpec';
import { generatePdfDossier } from './exportPdf';
import { generateDocxDossier } from './exportDocx';
import { cloudRepository } from '@/lib/cloud/cloudRepository';
import { useAuthStore } from '@/features/auth/useAuthStore';
import { useAuditStore } from '@/features/journal/useAuditStore';
import { useMySpaceStore } from '@/features/my-space/useMySpaceStore';

export type DossierFormat = 'pdf' | 'docx' | 'json' | 'md' | 'txt';

export interface ExportDossierOptions {
  audit: AuditEntry;
  resumeText?: string;
  jdText?: string;
  format: DossierFormat;
  /** The result on the screen. A Resume Roaster download then shows exactly what the person is looking at. */
  engineResult?: AtsEngineResult | null;
}

export function escapeMarkdownCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`');
}

function appendExperimentalCompetencyMarkdown(lines: string[], model: DossierModel): void {
  if (!model.experimentalCompetencyIntelligence) return;
  const exp = model.experimentalCompetencyIntelligence;
  lines.push(``);
  lines.push(`### Experimental Competency Intelligence (${exp.experimental_scoring.designation})`);
  lines.push(`- **Evaluation ID**: ${exp.evaluation_id}`);
  lines.push(`- **Document ID**: ${exp.document_id}`);
  lines.push(`- **Candidate Profile ID**: ${exp.candidate_profile_id ?? 'UNBOUND'}`);
  lines.push(`- **Parsed Candidate Name**: ${exp.parsed_candidate_identity.candidate_name ?? 'REDACTED/MISSING'} (${exp.integrity_and_confidence.identity_resolution_status})`);
  if (exp.integrity_and_confidence.identity_conflicts.length > 0) {
    lines.push(`- **Identity Conflicts**: ${exp.integrity_and_confidence.identity_conflicts.join('; ')}`);
  }
  for (const item of exp.competency_inventory) {
    const tierLabel = item.assessed_tier_id ?? (item.assessment_state === 'PROFILE_UNAVAILABLE' ? 'PROFILE_UNAVAILABLE' : 'UNASSESSED');
    lines.push(`- **${escapeMarkdownCell(item.canonical_name)}** (${item.domain}): ${item.assessment_state} — Tier: ${tierLabel}`);
  }
}

export function generateMarkdownDossier(model: DossierModel): string {
  const isTalentLens = model.meta?.kind === 'talentlens';
  const isAtsRoast = model.meta?.kind === 'ats_roast';

  const lines: string[] = [];
  const readiness = String(model.headline?.readinessStatus || 'Evaluated').toUpperCase();
  const band = String(model.headline?.scoreBand || 'Standard').toUpperCase();
  const targetRole = model.target?.roleTitle || 'Unspecified Role';
  const roleLevel = model.target?.level ? ` (${model.target.level})` : '';
  const targetCompany = model.target?.company || 'Unspecified Employer';
  const targetTier = model.target?.tier ? ` [${model.target.tier} Tier]` : '';
  const candidateName = model.candidate?.name || 'Unresolved Candidate';
  const resumeLabel = model.candidate?.resumeLabel || 'Current Resume';
  const genDate = model.meta?.generatedAt ? new Date(model.meta.generatedAt).toLocaleString() : new Date().toLocaleString();
  const engineVer = versionLabel(Boolean(model.v6));

  if (isTalentLens) {
    lines.push(`# HireFlow Candidate Audit Report — TalentLens™ Competency Intelligence & Market Benchmark Report`);
    lines.push(``);
    lines.push(`- **Target Role**: ${targetRole}${roleLevel} at ${targetCompany}${targetTier}`);
    lines.push(`- **Industry & Domain**: ${model.target?.industry || 'Technology & Software'}`);
    lines.push(`- **Candidate**: ${candidateName}`);
    lines.push(`- **Source File**: ${resumeLabel}`);
    lines.push(`- **Date**: ${genDate}`);
    lines.push(`- **Version**: ${engineVer}`);
    lines.push(`- **Placement Readiness**: ${readiness}`);
    if (model.headline?.guidance) {
      lines.push(`- **Recruiter Guidance**: ${model.headline.guidance} (Confidence: ${model.headline.confidence || 'High'})`);
    }
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
    lines.push(`## Overall Benchmark Score: ${model.headline?.score ?? 0} / 100 ${model.headline?.deltaText ? `(${model.headline.deltaText})` : ''} [Band: ${band}]`);
    lines.push(``);

    if (model.companyContext) {
      const trendStr = model.companyContext.trend ? `(${String(model.companyContext.trend).toUpperCase()} YoY)` : '';
      lines.push(`### Company Hiring Context — ${targetCompany}`);
      lines.push(`- **Hires 2024**: ${model.companyContext.hires2024 || 'Active'} ${trendStr}`.trim());
      lines.push(`- **Open Roles**: ${model.companyContext.openRoles || 'Multiple'}`);
      lines.push(`- **Avg Package**: ${model.companyContext.avgPackage || 'Market Competitive'}`);
      lines.push(`- **Glassdoor Rating**: ${model.companyContext.glassdoor || 'Not available'}`);
      lines.push(``);
    }

    lines.push(`### Executive Summary & Company Calibration`);
    for (const s of (Array.isArray(model.summary) ? model.summary : [])) {
      lines.push(`- ${s}`);
    }
    lines.push(``);

    if (Array.isArray(model.breakdown) && model.breakdown.length > 0) {
      lines.push(`### Section 1: Multi-Layer Competency Framework Breakdown`);
      lines.push(`| Competency / Dimension | Score | Req Level | Status | Layer Scores (L1-L5) |`);
      lines.push(`| :--- | :--- | :--- | :--- | :--- |`);
      for (const b of model.breakdown) {
        const ls = b.layerScores ? `${b.layerScores.l1}/${b.layerScores.l2}/${b.layerScores.l3}/${b.layerScores.l4}/${b.layerScores.l5}` : '—';
        lines.push(`| **${escapeMarkdownCell(b.label || b.key)}** | ${b.score ?? 0} / 100 | ${escapeMarkdownCell(b.reqLevel || 'Strong')} | ${escapeMarkdownCell(String(b.status || 'Verified').toUpperCase())} | ${escapeMarkdownCell(ls)} |`);
      }
      lines.push(``);

      lines.push(`#### Extracted Evidence & Skill Citations`);
      for (const b of model.breakdown) {
        if (Array.isArray(b.evidenceQuotes) && b.evidenceQuotes.length > 0) {
          lines.push(`- **${b.label || b.key}**:`);
          for (const eq of b.evidenceQuotes) {
            lines.push(`  - Matched Quote: "${eq}"`);
          }
        }
        if (Array.isArray(b.gaps) && b.gaps.length > 0) {
          for (const g of b.gaps) {
            lines.push(`  - Open Gap: ${g}`);
          }
        }
      }
      lines.push(``);
    }

    if (model.learningPath && Array.isArray(model.learningPath.plans) && model.learningPath.plans.length > 0) {
      lines.push(`---`);
      lines.push(`### Section 2: TalentLens™ Career Acceleration Plan (${model.learningPath.plans.length} Action Milestones)`);
      lines.push(``);
      for (const [idx, plan] of model.learningPath.plans.entries()) {
        const priorityStr = String(plan.priority || 'High').toUpperCase();
        lines.push(`#### Plan ${idx + 1}: [${priorityStr}] ${plan.title || 'Action'} (${plan.timeframe || 'Immediate'}${plan.hypotheticalScoreGain && plan.hypotheticalScoreGain !== 'Not simulated' ? ` • ${plan.hypotheticalScoreGain}` : ''})`);
        lines.push(`- **Strategy & Detail**: ${plan.detail || ''}`);
        if (plan.suggestedAction) {
          lines.push(`- **Suggested Action**: ${plan.suggestedAction}`);
        }
        if (plan.bulletTemplate) {
          lines.push(`- **Portfolio STAR Bullet**: \`${plan.bulletTemplate}\``);
        }
        if (Array.isArray(plan.resources) && plan.resources.length > 0) {
          lines.push(`- **Curated Resources**:`);
          for (const [ri, r] of plan.resources.entries()) {
            lines.push(`  ${ri + 1}. ${r}`);
          }
        }
        lines.push(``);
      }
    }

    if (model.talentLensIntel) {
      const tl = model.talentLensIntel;
      const modern = Array.isArray(tl.modernPractices) ? tl.modernPractices.join(', ') : '';
      const outdated = Array.isArray(tl.outdatedSignals) ? tl.outdatedSignals.join(', ') : '';
      const emerging = Array.isArray(tl.emergingAdoption) ? tl.emergingAdoption.join(', ') : '';

      lines.push(`---`);
      lines.push(`### Section 3: TalentLens™ Market Intelligence & Build Verification Report`);
      lines.push(`- **Market Standing**: ${String(tl.marketPosition || 'Market Current').toUpperCase()}`);
      lines.push(`- **Overall Market Fit**: ${tl.overallMarketFit ?? 70}% (vs curated benchmark)`);
      lines.push(`- **Tech Currency Score**: ${tl.techCurrencyScore ?? 75}% (Modern vs legacy stack)`);
      lines.push(`- **Delivery Signals (CI/CD, Tests, Monitoring)**: ${tl.buildAuthenticity ?? 70}%`);
      lines.push(`- **Fundamental Engineering Depth**: ${tl.fundamentalDepth ?? 75}%`);
      lines.push(`- **Build Research Verdict**: ${tl.buildVerdict || 'Verified against market requirements.'}`);
      lines.push(``);

      if (modern) {
        lines.push(`- **Modern Practices Verified**: ${modern}`);
      }
      if (outdated) {
        lines.push(`- **Legacy / Outdated Signals**: ${outdated}`);
      }
      if (emerging) {
        lines.push(`- **Emerging Tech Adoption**: ${emerging}`);
      }
      lines.push(``);

      if (Array.isArray(tl.findings) && tl.findings.length > 0) {
        lines.push(`#### Per-Competency Market Findings`);
        for (const f of tl.findings) {
          lines.push(`- **[${String(f.status || 'Verified').toUpperCase()}] ${String(f.category || 'Competency').toUpperCase()}**: ${f.finding || ''}`);
          if (Array.isArray(f.evidence) && f.evidence.length > 0) {
            lines.push(`  - Verified Signals: ${f.evidence.join(', ')}`);
          }
          if (f.marketContext) {
            lines.push(`  - Market Context: ${f.marketContext}`);
          }
        }
        lines.push(``);
      }
    }

    if (Array.isArray(model.projectDrops) && model.projectDrops.length > 0) {
      lines.push(`---`);
      lines.push(`### Section 4: Recommended Proof-of-Work Project Drops`);
      lines.push(`Targeted production-grade portfolio projects designed to close your identified competency gaps:`);
      lines.push(``);
      for (const [idx, p] of model.projectDrops.entries()) {
        lines.push(`#### Project Drop ${idx + 1}: ${p.title}${p.domain ? ` (${[p.domain, String(p.difficulty || '').toUpperCase(), p.estimatedHours ? `~${p.estimatedHours} hrs` : ''].filter(Boolean).join(' • ')})` : ''}`);
        if (p.whyThisProject) {
          lines.push(`- **Why this project**: ${p.whyThisProject}`);
        }
        if (Array.isArray(p.closes) && p.closes.length > 0) {
          lines.push(`- **Closes**: ${p.closes.join(', ')}`);
        }
        lines.push(`- **Covered Skills**: ${Array.isArray(p.coveredSkills) ? p.coveredSkills.join(', ') : ''}`);
        lines.push(`- **Problem Statement**: ${p.problemStatement || ''}`);
        lines.push(`- **Architecture & Stack**: ${p.architecture || ''}`);
        lines.push(`- **Recruiter Signal**: ${p.recruiterSignal || ''}`);
        lines.push(`- **Portfolio STAR Bullet**: \`${p.portfolioBulletFormula || ''}\``);
        lines.push(``);
      }
    }
    const more = model.suggestions ? coursesAndOpenSource(model.suggestions) : [];
    if (more.length) lines.push(`#### Certificates and open source for this job`, ...more.map((x) => `- ${x}`), ``);

    lines.push(`---`);
    lines.push(`### Cryptographic Integrity Hashes`);
    lines.push(`- **Resume SHA-256**: \`${model.meta?.integrity?.resumeHash || 'N/A'}\``);
    lines.push(`- **JD SHA-256**: \`${model.meta?.integrity?.jdHash || 'N/A'}\``);
    lines.push(``);
    lines.push(`> ${SCORE_DESCRIPTOR}`);
    lines.push(``);
    appendExperimentalCompetencyMarkdown(lines, model);

    return lines.join('\n');
  }

  if (isAtsRoast) {
    lines.push(model.v6
      ? `# HireFlow Candidate Audit Report — ATS Resume Roaster Fit Report`
      : `# HireFlow Candidate Audit Report — ATS Resume Roaster™ 4-Layer Diagnostic Audit`);
    lines.push(``);
    lines.push(`- **Target Role**: ${targetRole} at ${targetCompany}`);
    lines.push(`- **Candidate**: ${candidateName}`);
    lines.push(`- **Source File**: ${resumeLabel}`);
    lines.push(`- **Date**: ${genDate}`);
    lines.push(`- **Version**: ${engineVer}`);
    lines.push(`- **Screening Readiness**: ${readiness}`);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
    lines.push(model.v6
      ? `## ${v6HeadlineText(model.v6)}${model.headline?.deltaText ? ` (${model.headline.deltaText})` : ''}`
      : `## Overall Benchmark Score: ${model.headline?.score ?? 0} / 100 ${model.headline?.deltaText ? `(${model.headline.deltaText})` : ''} [Band: ${band}]`);
    lines.push(``);
    lines.push(model.v6 ? `### Summary` : `### Executive Screening Roast Summary`);
    for (const s of (Array.isArray(model.summary) ? model.summary : [])) {
      lines.push(`- ${s}`);
    }
    lines.push(``);

    const ats = model.atsDiagnostics || {
      subscores: { mustHaveCoverage: 0, evidenceDepth: 0, impactMetrics: 0, projectsAndOss: 0, seniorityFit: 0, formatAndParse: 0, tierFit: 0 },
      penalties: [],
      fixFirst: [],
      skillsInventory: [],
      formattingAudit: { wordCount: 0, parseQuality: 'Unknown', contactInfo: { email: null, phone: null, linkedin: null, github: null, portfolio: null }, sectionsFound: [], missingStandardSections: [], weakBulletsCount: 0, metricsRatio: 0, stuffedSkills: [] },
    };
    const resolvedDimensions = resolveDossierDimensions(ats);

    if (model.v6) {
      lines.push(`---`);
      lines.push(`## ATS Resume Roaster — Fit Report`);
      lines.push(``);
      lines.push(...v6Markdown(model.v6, model.suggestions));
    }
    if (!model.v6) {
    lines.push(`---`);
    lines.push(`## ATS Resume Roaster — 4-Layer In-Depth Evaluation`);
    lines.push(``);
    lines.push(`### Layer 1: 5-Pillar Weighted Subscores`);
    if (ats.scoreRange) {
      lines.push(`- **Score Range:** ${ats.scoreRange.low}–${ats.scoreRange.high}${ats.borderline ? ' (borderline)' : ''}`);
    }
    if (ats.overqualified) {
      lines.push(`- **Tenure Advisory:** Overqualified (tenure exceeds requirement by 3+ years; no deduction)`);
    }
    for (const dim of resolvedDimensions) {
      const maxPts = Math.round((dim.effectiveWeight ?? 0) * 100);
      const isApplicable = dim.applicable !== false && maxPts > 0;
      if (isApplicable) {
        const hasRelScale = dim.relevanceFactor !== undefined && dim.relevanceFactor < 1 && dim.rawContribution !== undefined;
        const scaleSuffix = hasRelScale
          ? ` (raw ${dim.rawContribution} x ${dim.relevanceFactor!.toFixed(2)} = ${dim.contribution ?? 0})`
          : '';
        lines.push(`- **${dim.label}**: ${dim.contribution ?? 0} / ${maxPts} pts (${maxPts}%)${scaleSuffix}`);
      } else {
        lines.push(`- **${dim.label}**: N/A (Redistributed) (0%)${dim.notApplicableReason ? ` — ${dim.notApplicableReason}` : ''}`);
      }
    }
    lines.push(``);
    }

    if (ats.seniorityMode) {
      const senStatus = ats.seniorityMode.status || 'EVALUATED';
      const isEligible = ats.seniorityMode.isEligible ?? true;
      const gateActive = ats.seniorityMode.isMandatoryGateActive ?? false;
      const gateLabel = gateActive ? (isEligible ? 'ELIGIBLE' : 'GATE SHORTFALL') : 'NOT MANDATORY';
      const provenanceStr = ats.seniorityMode.provenance ? ` [Provenance: ${ats.seniorityMode.provenance}]` : '';
      const scopeStr = ats.seniorityMode.scope ? ` | Scope: ${ats.seniorityMode.scope}` : '';
      const monthDetail =
        ats.seniorityMode.demonstratedMonths !== undefined && ats.seniorityMode.completedMonths !== undefined
          ? ` (${ats.seniorityMode.demonstratedMonths}m touched, ${ats.seniorityMode.completedMonths}m completed vs ${ats.seniorityMode.requiredMonths ?? ats.seniorityMode.requiredYears * 12}m required${ats.seniorityMode.shortfallMonths ? `, shortfall: ${ats.seniorityMode.shortfallMonths}m` : ''})`
          : '';
      lines.push(`### Seniority & Eligibility Assessment`);
      lines.push(`- **Status**: ${senStatus} | **Gate**: ${gateLabel}${scopeStr}${provenanceStr}`);
      const trainingStr = (ats.seniorityMode.trainingMonths ?? 0) > 0
        ? ` | Training: ${ats.seniorityMode.trainingMonths}m (excluded from professional tenure)`
        : '';
      lines.push(`- **Experience**: Demonstrated ${ats.seniorityMode.candidateYears} yrs vs Required ${ats.seniorityMode.requiredYears} yrs${monthDetail}${trainingStr}. ${ats.seniorityMode.fitExplanation || ''}`.trim());
      lines.push(``);
    }

    if (model.v6 && ats.roleTypicalSkills && ats.roleTypicalSkills.length > 0) {
      lines.push(`- **Role-typical, not stated in this JD** (not counted in the Fit score): ${ats.roleTypicalSkills.map((r) => r.canonical).join(', ')}`);
      lines.push(``);
    }

    if (!model.v6) {
    if (Array.isArray(ats.penalties) && ats.penalties.length > 0) {
      lines.push(`#### Deductions & Scoring Penalties`);
      for (const p of ats.penalties) {
        lines.push(`- [${p.points} pts] **${p.label}**: ${p.reason}`);
      }
      lines.push(``);
    }

    const reconRawSub = ats.rawSubtotal ?? resolvedDimensions.reduce((sum, d) => sum + (d.contribution ?? 0), 0);
    const reconBonuses = ats.totalBonuses ?? 0;
    const reconDeductions = ats.totalDeductions ?? (ats.penalties || []).reduce((s, p) => s + Math.abs(p.points || 0), 0);
    const reconPreClamp = ats.preClampScore ?? Math.round((reconRawSub + reconBonuses - reconDeductions) * 10) / 10;
    lines.push(`**Mathematical Score Reconciliation**: Raw Subtotal ${reconRawSub} pts + Bonuses ${reconBonuses} pts - Deductions ${reconDeductions} pts = ${reconPreClamp} pts -> Final Score: ${model.headline?.score ?? 0} / 100`);
    lines.push(``);

    if (Array.isArray(ats.fixFirst) && ats.fixFirst.length > 0) {
      lines.push(`### Layer 2: High-Impact Fix These First (Action Items)`);
      for (const f of ats.fixFirst) {
        lines.push(`- **[${fixGapLabel(f.type)}] ${f.title}**`);
        lines.push(`  - Reason: ${f.reason || ''}`);
        lines.push(`  - Category: ${String(f.type || 'improvement').replace(/_/g, ' ')}`);
      }
      lines.push(``);
    }

    if (Array.isArray(ats.skillsInventory) && ats.skillsInventory.length > 0) {
      lines.push(`### Layer 3: Complete Skills Inventory (Must-Have vs Nice-to-Have)`);
      if (ats.skillDivision) {
        const sd = ats.skillDivision;
        lines.push(`- **Skill Division**: ${sd.total} Total | ${sd.verified} Verified in Bullets | ${sd.inferred ?? 0} Inferred | ${sd.weak} Skills List Only | ${sd.missing} Missing | Must-Have: ${sd.mustVerified}/${sd.mustHave} | Preferred: ${sd.niceVerified}/${sd.preferred}`);
      }
      lines.push(`| Skill / Requirement | Category | Importance | Status | Extracted Citation |`);
      lines.push(`| :--- | :--- | :--- | :--- | :--- |`);
      for (const sk of ats.skillsInventory) {
        const quote = Array.isArray(sk.evidenceQuotes) && sk.evidenceQuotes[0] ? `"${escapeMarkdownCell(sk.evidenceQuotes[0])}"` : 'None';
        lines.push(`| ${escapeMarkdownCell(sk.canonical)} | ${escapeMarkdownCell(sk.category)} | ${escapeMarkdownCell(String(sk.required || 'must').toUpperCase())} | ${escapeMarkdownCell(String(sk.status || 'verified').toUpperCase())} | ${quote} |`);
      }
      if (ats.roleTypicalSkills && ats.roleTypicalSkills.length > 0) {
        lines.push(``);
        lines.push(`- **Role-typical, not stated in this JD** (excluded from Target JD skills): ${ats.roleTypicalSkills.map((r) => r.canonical).join(', ')}`);
      }
      lines.push(``);
    }
    }

    const fmt = ats.formattingAudit || {
      wordCount: 0,
      parseQuality: 'Unknown',
      sectionsFound: [],
      missingStandardSections: [],
      weakBulletsCount: 0,
      metricsRatio: 0,
    };
    const sectionsFoundStr = Array.isArray(fmt.sectionsFound) && fmt.sectionsFound.length > 0 ? fmt.sectionsFound.join(', ') : 'None';
    const missingSectionsStr = Array.isArray(fmt.missingStandardSections) && fmt.missingStandardSections.length > 0
      ? fmt.missingStandardSections.join(', ')
      : 'None (All standard sections present)';

    lines.push(model.v6 ? `### Parsing details (not scored)` : `### Layer 4: Formatting, Structural & Bullet Audit`);
    lines.push(`- **Word Count**: ${fmt.wordCount ?? 0} words (Parse Health: ${fmt.parseQuality || 'Unknown'})`);
    lines.push(`- **Total Bullets**: ${fmt.bulletsCount ?? 0} total bullets`);
    lines.push(`- **Sections Found**: ${sectionsFoundStr}`);
    lines.push(`- **Missing Standard Sections**: ${missingSectionsStr}`);
    lines.push(`- **Weak Bullets**: ${fmt.weakBulletsCount ?? 0} weak bullets detected`);
    lines.push(`- **Credited Impact Metrics**: ${Math.round((fmt.metricsRatio ?? 0) * 100)}% of bullets have credited impact metrics`);
    if (fmt.contactInfo) {
      lines.push(`- **Contact Channels**: Email ${fmt.contactInfo.email || 'Missing'} | Phone ${fmt.contactInfo.phone || 'Missing'} | LinkedIn ${fmt.contactInfo.linkedin || 'Missing'} | GitHub ${fmt.contactInfo.github || 'Missing'}`);
    }
    if (ats.tenureSummary) {
      const ts = ats.tenureSummary;
      lines.push(`- **Tenure Breakdown**: Professional ${ts.professionalMonths}m | Internship ${ts.internshipMonths}m | Apprenticeship ${ts.apprenticeshipMonths}m | Training ${ts.trainingMonths}m | Contract ${ts.contractMonths}m | Project ${ts.projectMonths}m`);
    }
    lines.push(``);

    const citations = ats.citationsList || (ats.authoritativeSnapshot?.evidence?.citations) || [];
    if (citations.length > 0) {
      lines.push(`### Layer 5: Evidence Provenance & Citation Validation Ledger`);
      lines.push(`| Competency | Quote Validity | Claim Support | Verbatim Quote & Provenance |`);
      lines.push(`| :--- | :--- | :--- | :--- |`);
      for (const c of citations) {
        lines.push(`| **${escapeMarkdownCell(c.competencyId)}** | \`${escapeMarkdownCell(quoteValidityLabel(c.validationStatus))}\` (citation status: \`${escapeMarkdownCell(c.validationStatus || 'VERIFIED_EXACT')}\`) | \`${escapeMarkdownCell(c.claimSupport || 'DIRECTLY_SUPPORTED')}\` | "${escapeMarkdownCell(c.originalQuotation)}" (${escapeMarkdownCell(c.sourceType)} \\| ${escapeMarkdownCell(c.sourceSection)}) |`);
      }
      lines.push(``);
    }

    const metricEvidences = ats.metricEvidences || (ats.authoritativeSnapshot?.evidence?.metrics) || [];
    if (metricEvidences.length > 0) {
      lines.push(`### Layer 5B: Quantified Impact & Outcome Metrics Ledger`);
      lines.push(`| Source Quote | Offsets | Category & Attribution | Polarity & Derived Math | Provenance & Credit Decision |`);
      lines.push(`| :--- | :--- | :--- | :--- | :--- |`);
      for (const m of metricEvidences as any[]) {
        const startOff = m.documentStart ?? m.sourceStart ?? 0;
        const endOff = m.documentEnd ?? m.sourceEnd ?? 0;
        const cats = Array.isArray(m.metricCategories) && m.metricCategories.length > 0
          ? m.metricCategories.join(', ')
          : (m.metricCategory || 'UNSPECIFIED');
        const mathText = m.derivedInterpretation || `Unit: ${m.unit || 'unspecified'} | Timeframe: ${m.timeframe || 'unspecified'}`;
        const decision = m.creditedInImpact ? `CREDITED (+${(m.impactCredit ?? 0).toFixed(2)})` : 'EXCLUDED';
        const decisionCell = `${decision}${m.creditDecisionReason ? `: ${m.creditDecisionReason}` : ''} (${m.sourceType || 'UNKNOWN'} / ${m.environmentMaturity || 'UNKNOWN'})`;
        lines.push(
          `| "${escapeMarkdownCell(m.sourceQuote || '')}" | ${startOff}-${endOff} | ${escapeMarkdownCell(cats)} (${escapeMarkdownCell(m.attribution || 'UNKNOWN')}) | ${escapeMarkdownCell(m.polarity || 'NEUTRAL')}: ${escapeMarkdownCell(mathText)} | ${escapeMarkdownCell(decisionCell)} |`
        );
      }
      lines.push(``);
    }

    const lp = ats.atsLearningPath;
    if (lp && lp.items && lp.items.length > 0) {
      lines.push(`### Layer 6: Prerequisite-Ordered Learning Path (${lp.totalSkillsToAcquire} Skills to Acquire)`);
      const stageDefs = [
        { title: 'Stage 1: Foundation', items: lp.byStage.foundation },
        { title: 'Stage 2: Core Role Skills', items: lp.byStage.core },
        { title: 'Stage 3: Differentiators', items: lp.byStage.differentiators },
      ];
      for (const stg of stageDefs) {
        if (!stg.items || stg.items.length === 0) continue;
        lines.push(`#### ${stg.title}`);
        for (const item of stg.items) {
          lines.push(`- **#${item.stageOrder} ${item.canonical}** [${item.required === 'must' ? 'MUST-HAVE' : 'PREFERRED'} | ${item.status.toUpperCase()}]`);
          lines.push(`  - Why it matters: ${item.whyItMatters}`);
          lines.push(`  - 3-Step Mastery: ${item.steps.map((s) => `${s.stepNumber}. ${s.title}: ${s.action}`).join(' | ')}`);
          lines.push(`  - Resume Bullet Template: \`${item.exampleBullet}\``);
          lines.push(`  - Evidence of Done: ${item.evidenceOfDone.join('; ')}`);
        }
      }
      lines.push(``);
    }

    if (lp && lp.rewrites && lp.rewrites.length > 0) {
      lines.push(`### Layer 7: Grounded Resume Bullet Rewrites (${lp.rewrites.length} Upgrades)`);
      for (const rw of lp.rewrites) {
        lines.push(`- **Before**: ${rw.originalBullet}`);
        lines.push(`  - ${afterText(rw)}`);
        if (rw.rewriteIfTrue) lines.push(`  - **Stronger, only if you did this yourself**: ${rw.rewriteIfTrue}`);
        for (const iss of rw.issues || []) lines.push(`    - ${iss}`);
      }
      lines.push(``);
    }

    if (model.gaps && Array.isArray(model.gaps.open) && model.gaps.open.length > 0) {
      lines.push(`### Identified Evidence & Skill Gaps`);
      for (const g of model.gaps.open) {
        lines.push(`- **[GAP]** ${g.label} (Severity: ${g.severity}/3) ${g.detail ? `— ${g.detail}` : ''}`);
      }
      lines.push(``);
    }

    if (Array.isArray(model.planned) && model.planned.length > 0) {
      lines.push(`### Candidate OS Action Items`);
      for (const p of model.planned) {
        lines.push(`- [ ] **${p.title}** (${p.kind}) — Status: ${p.status}`);
      }
      lines.push(``);
    }

    lines.push(`---`);
    lines.push(`### Cryptographic Integrity Hashes`);
    lines.push(`- **Resume SHA-256**: \`${model.meta?.integrity?.resumeHash || 'N/A'}\``);
    lines.push(`- **JD SHA-256**: \`${model.meta?.integrity?.jdHash || 'N/A'}\``);
    lines.push(``);
    lines.push(`> ${SCORE_DESCRIPTOR}`);
    lines.push(``);
    appendExperimentalCompetencyMarkdown(lines, model);

    return lines.join('\n');
  }

  // Composite fallback
  lines.push(`# HireFlow Candidate Audit Report — Technical Career Dossier`);
  lines.push(``);
  lines.push(`- **Target Role**: ${targetRole} at ${targetCompany}`);
  lines.push(`- **Candidate**: ${candidateName}`);
  lines.push(`- **Source File**: ${resumeLabel}`);
  lines.push(`- **Version**: ${engineVer}`);
  appendExperimentalCompetencyMarkdown(lines, model);

  lines.push(``);
  lines.push(`## Overall Benchmark Score: ${model.headline?.score ?? 0} / 100`);
  return lines.join('\n');
}

export function triggerDownload(blob: Blob | Uint8Array | ArrayBuffer, filename: string): void {
  if (typeof window === 'undefined') return;
  const safeBlob = blob instanceof Blob
    ? blob
    : new Blob([blob as any], {
        type: filename.endsWith('.docx')
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : filename.endsWith('.pdf')
          ? 'application/pdf'
          : filename.endsWith('.json')
          ? 'application/json'
          : 'text/plain;charset=utf-8',
      });
  const url = URL.createObjectURL(safeBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function createDossierModelFromAudit(audit: AuditEntry): Promise<DossierModel> {
  const userId = useAuthStore.getState().userId;
  const resumeSnap = await cloudRepository.fetchSnapshot(audit.resume.snapshotHash, userId);
  const jdSnap = await cloudRepository.fetchSnapshot(audit.jd.snapshotHash, userId);

  const resumeText = resumeSnap?.text ?? '';
  const jdText = jdSnap?.text ?? '';

  const entries = useAuditStore.getState().entries;
  const previousAuditId = audit.delta?.baselineAuditId;
  const baseline = previousAuditId ? entries[previousAuditId] ?? null : null;

  const planItems = Object.values(useMySpaceStore.getState().planItems);
  const rawFindings = (audit.findingsJson ?? {}) as Record<string, any>;
  const resolvedCandidateName =
    rawFindings.candidateName ||
    rawFindings.audit?.contactInfo?.name ||
    rawFindings.authoritativeSnapshot?.identity?.candidateName ||
    undefined;

  return buildDossierModel({
    entry: audit,
    resumeText,
    jdText,
    baseline,
    candidate: {
      name: resolvedCandidateName,
      email: rawFindings.audit?.contactInfo?.email || undefined,
    },
    planItems,
    generatedAt: new Date().toISOString(),
  });
}

export async function exportDossier(options: ExportDossierOptions): Promise<void> {
  const { audit, format } = options;

  let resumeText = options.resumeText;
  let jdText = options.jdText;

  const userId = useAuthStore.getState().userId;

  const isLocalPlaceholderHash = (h?: string) => !h || h === 'res-snapshot-local' || h === 'jd-snapshot-local';
  const fetchWithTimeout = async (hash: string) => {
    const snap = await Promise.race([
      cloudRepository.fetchSnapshot(hash, userId),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    return snap?.text;
  };

  if (!resumeText && !isLocalPlaceholderHash(audit.resume?.snapshotHash)) {
    try {
      resumeText = await fetchWithTimeout(audit.resume!.snapshotHash!);
    } catch {
      /* ignore */
    }
  }

  if (!jdText && !isLocalPlaceholderHash(audit.jd?.snapshotHash)) {
    try {
      jdText = await fetchWithTimeout(audit.jd!.snapshotHash!);
    } catch {
      /* ignore */
    }
  }

  resumeText = resumeText || '';
  jdText = jdText || (audit.jd?.roleTitle ? (audit.jd.company ? `${audit.jd.roleTitle} at ${audit.jd.company}` : audit.jd.roleTitle) : '');

  const entries = useAuditStore.getState().entries || {};
  const previousAuditId = audit.delta?.baselineAuditId;
  const baseline = previousAuditId ? entries[previousAuditId] ?? null : null;
  const rawFindings = (audit.findingsJson ?? {}) as Record<string, any>;
  // Gate 1 Fix: Do not replace missing candidate identity with signed-in user's profile name!
  const resolvedCandidateName =
    rawFindings.candidateName ||
    rawFindings.audit?.contactInfo?.name ||
    rawFindings.authoritativeSnapshot?.identity?.candidateName ||
    undefined;
  const planItems: PlanItem[] = Object.values(useMySpaceStore.getState().planItems || {});

  const model = buildDossierModel({
    entry: audit,
    resumeText,
    jdText,
    baseline,
    candidate: {
      name: resolvedCandidateName,
      email: rawFindings.audit?.contactInfo?.email || undefined,
    },
    planItems,
    generatedAt: new Date().toISOString(),
  });

  const safeCompany = (model.target.company || 'general').replace(/[^a-zA-Z0-9-_]/g, '_');
  const safeRole = (model.target.roleTitle || 'role').replace(/[^a-zA-Z0-9-_]/g, '_');
  const dateStr = new Date().toISOString().slice(0, 10);
  const prefix = model.meta.kind === 'talentlens' ? 'talentlens-report' : model.meta.kind === 'ats_roast' ? 'ats-roaster-report' : 'hireflow-dossier';
  const baseName = `${prefix}-${safeCompany}-${safeRole}-${dateStr}`;

  if (format === 'json') {
    const jsonStr = JSON.stringify(model, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    triggerDownload(blob, `${baseName}.json`);
    return;
  }

  // Resume Roaster downloads are built from the exact engine result the user saw.
  let engineResult: AtsEngineResult | null = null;
  if (model.meta.kind === 'ats_roast') {
    engineResult = options.engineResult || rawFindings.engineResult || (rawFindings.subscores ? (rawFindings as AtsEngineResult) : null);
    if (!engineResult && resumeText && jdText && jdText.trim().length > 30) {
      try {
        const resp = runAtsEngine(resumeText, jdText, { today: new Date() });
        if (resp.success) engineResult = resp.result;
      } catch {
        /* fall back to the dossier-only report */
      }
    }
  }

  if (model.meta.kind === 'talentlens') engineResult = talentLensReportResult(rawFindings, resumeText, jdText);

  // A V6 scan: one document with everything the report screen shows, laid out for each format.
  if (engineResult?.v6) {
    const { buildRoasterDocument } = await import('./roasterDoc/build');
    const d = buildRoasterDocument({
      title: model.meta.kind === 'talentlens' ? 'TalentLens Report' : undefined,
      result: engineResult as AtsEngineResult & { v6: NonNullable<AtsEngineResult['v6']> },
      resumeText,
      jobText: options.jdText || jdText,
      candidate: model.candidate.name || engineResult.candidateName || 'Candidate',
      roleTitle: model.target.roleTitle || '',
      company: model.target.company || engineResult.employerName || undefined,
      resumeLabel: model.candidate.resumeLabel,
      generatedAt: model.meta.generatedAt,
      suggestions: model.meta.kind === 'talentlens' ? talentLensSuggestions(engineResult.v6, rawFindings, model.target.roleTitle || '', resumeText, jdText, audit.createdAt) : model.suggestions,
      audit,
      planItems,
    });
    if (format === 'pdf') {
      const [{ renderRoasterPdf }, { loadPdfFonts }] = await Promise.all([import('./roasterDoc/pdf'), import('./roasterDoc/fonts')]);
      triggerDownload(new Blob([(await renderRoasterPdf(d, await loadPdfFonts())) as BlobPart], { type: 'application/pdf' }), `${baseName}.pdf`);
    } else if (format === 'docx') {
      const { roasterDocx } = await import('./roasterDoc/text');
      triggerDownload(await roasterDocx(d), `${baseName}.docx`);
    } else {
      const { roasterMarkdown } = await import('./roasterDoc/text');
      const md = roasterMarkdown(d);
      triggerDownload(new Blob([md], { type: `${format === 'md' ? 'text/markdown' : 'text/plain'};charset=utf-8` }), `${baseName}.${format}`);
    }
    return;
  }

  if (format === 'pdf' && model.meta.kind === 'ats_roast') {
    const pdfBytes = await generateAtsRoasterReport(model, engineResult);
    triggerDownload(new Blob([pdfBytes as BlobPart], { type: 'application/pdf' }), `${baseName}.pdf`);
    return;
  }

  if (format === 'pdf') {
    const pdfBytes = await generatePdfDossier(model);
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    triggerDownload(blob, `${baseName}.pdf`);
    return;
  }

  if (format === 'docx') {
    const docxBlob = await generateDocxDossier(model);
    triggerDownload(docxBlob, `${baseName}.docx`);
    return;
  }

  if (format === 'md') {
    const mdContent = generateMarkdownDossier(model);
    const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
    triggerDownload(blob, `${baseName}.md`);
    return;
  }

  if (format === 'txt') {
    const txtContent = generateMarkdownDossier(model);
    const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, `${baseName}.txt`);
    return;
  }
}
