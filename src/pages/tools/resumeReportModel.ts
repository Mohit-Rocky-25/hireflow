// Pure helpers for the Resume Checker report (no React). Kept apart so tests and the lazily loaded
// report can use them without the page.

import { v6AuditParts } from '../../features/ats/v6/auditParts';
import { CANONICAL_SCORING_SPEC } from '@/scoring/spec/canonicalSpec';
import type { buildQuickSummary, QuickSummary } from '../../features/suite/engine/quickSummary';
import type { RoasterReportV6 } from '../../features/ats/v6/types';
import { fitWithheld } from '../../features/ats/v6/labels';
import type { AtsEngineResult } from '../../lib/ats';
import type { ApplicationGuidance, QuickRoastProjection } from '../../features/ats/engine/types';
import { gradeLabel } from '../../features/ats/v6/labels';
import type { AuthoritativeReportSnapshot } from '../../features/ats/engine/authoritativeSnapshot';
import { slug } from '../../domain/ids';
import type { AuditEntry } from '../../domain/types';


/**
 * The card at the top of the report, built from the same V6 rows as the rest of it, so it can never say
 * "just reword Python" about a resume that does not mention Python.
 */
export function quickSummaryFromV6(v6: RoasterReportV6, eligibility: QuickSummary['eligibility']): QuickSummary {
  const byGrade = { A: 'Strong fit', B: 'Competitive', C: 'Needs work', D: 'Weak match' } as const;
  const rows = v6.requirements.filter((r) => !r.notScored && r.tag !== 'duties');
  const shown = rows.filter((r) => r.level === 'work' || r.level === 'project');
  const listed = rows.filter((r) => r.level === 'listed');
  const absent = rows.filter((r) => r.level === 'missing' || r.level === 'learning' || r.level === 'contradicted');
  const order = (r: (typeof rows)[number]) => (r.tag === 'required' ? 0 : 2) + (r.level === 'listed' ? 1 : 0);
  const topFixes = [...absent, ...listed]
    .sort((a, b) => order(a) - order(b))
    .slice(0, 3)
    .map((r) => ({
      skillId: r.id,
      skillName: r.label,
      required: r.tag === 'required' ? ('must' as const) : ('nice' as const),
      gapClass: r.level === 'listed' ? ('wording' as const) : ('learn' as const),
      gain: 0,
      weight: 0,
      proficiencyDistance: 0,
      priority: 0,
      evidenceSnippet: r.level === 'listed' ? r.resumeQuote ?? undefined : undefined,
    }));
  const withheld = fitWithheld(v6);
  return {
    verdict: withheld ? 'Insufficient input' : byGrade[v6.fit.grade],
    verdictReason: v6.summary,
    eligibility,
    topFixes,
    effortSplit: { wording: listed.length, learn: absent.filter((r) => r.level !== 'learning').length, inProgress: absent.filter((r) => r.level === 'learning').length || undefined },
    nextStep: v6.fixFirst[0]?.text ?? 'Nothing urgent to fix. Read it once more and send it.',
    counts: { exact: shown.length, alias: listed.length, implied: 0, related: 0, missing: absent.length },
  };
}

export function buildQuickRoastProjection(engineResult: AtsEngineResult): QuickRoastProjection {
  const v6 = engineResult.v6;
  if (v6) {
    const rows = v6.requirements;
    return {
      finalScore: v6.fit.value,
      oneLineVerdict: `${gradeLabel(v6)}. ${v6.summary}`,
      strengths: rows
        .filter((r) => (r.level === 'work' || r.level === 'project') && r.resumeQuote)
        .slice(0, 3)
        .map((r) => ({ title: r.label, evidenceQuote: r.resumeQuote ?? '' })),
      gaps: rows
        .filter((r) => r.tag !== 'duties' && r.level !== 'work' && r.level !== 'project')
        .slice(0, 3)
        .map((r) => ({ title: r.label, gapType: r.level === 'listed' ? 'only_listed' : r.level === 'learning' ? 'learning' : r.level === 'contradicted' ? 'says_not_used' : 'missing_' + r.tag })),
      prioritizedActions: v6.fixFirst.map((f) => ({
        title: f.rowId ? rows.find((r) => r.id === f.rowId)?.label ?? 'Fix' : f.rule === 'quality' ? 'Resume quality' : 'Eligibility',
        action: f.text,
      })),
    };
  }
  if (engineResult.quickRoast) return engineResult.quickRoast;
  const verifiedStrengths = (engineResult.skillResults || [])
    .filter((s) => s.status === 'verified' && s.evidence?.length > 0)
    .slice(0, 3)
    .map((s) => ({
      title: s.canonical || s.skillId,
      evidenceQuote: s.evidence[0]?.quote || '',
    }));
  const priorityGaps = (engineResult.skillResults || [])
    .filter((s) => s.status === 'missing' || s.status === 'weak')
    .slice(0, 3)
    .map((s) => ({
      title: s.canonical || s.skillId,
      gapType: s.status === 'missing' ? 'missing_skill' : 'weak_evidence',
    }));
  const prioritizedActions = (engineResult.fixFirst || []).slice(0, 3).map((f) => ({
    title: f.title,
    action: f.reason,
  }));
  return {
    finalScore: engineResult.trace?.composite ?? engineResult.score,
    oneLineVerdict: engineResult.headline,
    strengths: verifiedStrengths,
    gaps: priorityGaps,
    prioritizedActions,
  };
}

export function deriveApplicationGuidance(engineResult: AtsEngineResult): ApplicationGuidance {
  if (engineResult.v6) return engineResult.v6.guidance;
  if (engineResult.applicationGuidance) return engineResult.applicationGuidance;
  if (engineResult.confidence === 'Low') return 'Insufficient evidence to evaluate';
  const score = engineResult.trace?.composite ?? engineResult.score;
  if (score >= 80) return 'Ready to apply';
  if (score >= 60) return 'Apply after high-priority fixes';
  return 'Significant gaps to address';
}

export function buildFallbackAuditEntry(params: {
  engineResult: AtsEngineResult;
  quickRoast: QuickRoastProjection | null;
  effectiveSnapshot: AuthoritativeReportSnapshot | null;
  quickSummary: ReturnType<typeof buildQuickSummary> | null;
  detectedTargetCompany?: string;
  detectedRoleTitle: string;
  resumeFileName: string | null;
  jobRoleBridgeSkills: Array<{ name: string; isMandatory: boolean; status: 'verified' | 'gap' }>;
}): AuditEntry {
  const {
    engineResult,
    quickRoast,
    effectiveSnapshot,
    quickSummary,
    detectedTargetCompany,
    detectedRoleTitle,
    resumeFileName,
    jobRoleBridgeSkills,
  } = params;

  const authoritativeScore = engineResult.v6 ? engineResult.v6.fit.value : engineResult.trace?.composite ?? engineResult.score;
  const v6Parts = engineResult.v6 ? v6AuditParts(engineResult.v6) : null;
  const effectiveCompany = engineResult.employerName || detectedTargetCompany;
  const fallbackBreakdown = engineResult.trace?.pillars
    ? engineResult.trace.pillars
        .filter((p) => p.applicable && p.effectiveWeight > 0)
        .map((p) => {
          const maxPts = Math.round(p.effectiveWeight * 100);
          return {
            key: p.id,
            label: p.label,
            score: maxPts > 0 ? Math.round((p.contribution / maxPts) * 100) : 0,
            weight: p.effectiveWeight,
          };
        })
    : CANONICAL_SCORING_SPEC.pillars.map((p) => {
        const wMap = (engineResult.activeWeights || {}) as Record<string, number>;
        const weightPct = wMap[p.id] ?? p.nominalWeights.experienced;
        const val = ((engineResult.subscores || {}) as Record<string, number | undefined>)[p.id] ?? 0;
        return {
          key: p.id,
          label: p.label,
          score: weightPct > 0 ? Math.round((val / weightPct) * 100) : 0,
          weight: weightPct / 100,
        };
      });

  return {
    schemaVersion: 1,
    id: 'audit-' + Date.now(),
    targetKey: `ats:${effectiveCompany ? slug(effectiveCompany) : 'target'}:${detectedRoleTitle ? slug(detectedRoleTitle) : 'role'}`,
    kind: 'ats_roast',
    engineVersion: engineResult.engineVersion || engineResult.trace?.engineVersion || '4.0.0',
    runKey: 'local-ats-run',
    overallScore: authoritativeScore,
    createdAt: new Date().toISOString(),
    resume: {
      workspaceId: null,
      versionId: null,
      label: resumeFileName || 'Scanned Resume',
      snapshotHash: 'res-snapshot-local',
    },
    jd: {
      origin: 'pasted',
      company: effectiveCompany || undefined,
      roleTitle: detectedRoleTitle || undefined,
      snapshotHash: 'jd-snapshot-local',
    },
    breakdown: v6Parts ? v6Parts.breakdown : fallbackBreakdown,
    strengths: v6Parts ? v6Parts.strengths : (quickRoast?.strengths || [])
      .map((s) => s.title || String(s))
      .concat(
        (engineResult.skillResults || [])
          .filter((s) => s.status === 'verified')
          .slice(0, 3)
          .map((s) => `${s.canonical || s.skillId}: verified`)
      )
      .slice(0, 5),
    gaps: v6Parts ? v6Parts.gaps : (engineResult.skillResults || [])
      .filter((s) => s.status === 'missing' && s.required === 'must')
      .map((m, idx) => ({
        id: `gap-${idx}`,
        category: 'skill' as const,
        label: m.canonical || m.skillId || 'Requirement gap',
        severity: 3 as const,
        detail: `Must-have skill "${m.canonical || m.skillId}" not satisfied.`,
      })),
    delta: null,
    findingsJson: {
      kind: 'ats_roast',
      engineResult,
      authoritativeSnapshot: effectiveSnapshot,
      quickSummary,
      candidateName: engineResult.candidateName || engineResult.audit?.contactInfo?.name || undefined,
      targetCompany: effectiveCompany,
      targetRole: detectedRoleTitle,
      bridgeSkills: jobRoleBridgeSkills,
    },
    evidence: [],
  };
}
