// Pure helpers for the Resume Checker report (no React). Kept apart so tests and the lazily loaded
// report can use them without the page.

import { v6AuditParts } from '../../features/ats/v6/auditParts';
import { CANONICAL_SCORING_SPEC } from '@/scoring/spec/canonicalSpec';
import type { buildQuickSummary } from '../../features/suite/engine/quickSummary';
import type { AtsEngineResult } from '../../lib/ats';
import type { ApplicationGuidance, QuickRoastProjection } from '../../features/ats/engine/types';
import { gradeLabel } from '../../features/ats/v6/labels';
import type { AuthoritativeReportSnapshot } from '../../features/ats/engine/authoritativeSnapshot';
import { slug } from '../../domain/ids';
import type { AuditEntry } from '../../domain/types';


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
        .filter((r) => r.tag !== 'duties' && (r.level === 'missing' || r.level === 'listed' || r.level === 'contradicted'))
        .slice(0, 3)
        .map((r) => ({ title: r.label, gapType: r.level === 'listed' ? 'only_listed' : r.level === 'contradicted' ? 'says_not_used' : 'missing_' + r.tag })),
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
