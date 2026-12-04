// ============================================================
// ATS Resume Roaster — Live Claim Integrity Checks (V5)
// Flags resume claims that the resume's own dated evidence does not support.
// Findings are advisory: they never change the V5 numeric score.
// Pure function: no clock, no randomness, no I/O.
// ============================================================

import type { ParsedSection } from './types';
import { scanSkillMentions } from './jdSpecification';

export type ClaimIntegrityKind =
  | 'YEARS_CLAIM_EXCEEDS_DATED_ROLES'
  | 'SENIOR_TITLE_WITH_SHORT_TENURE'
  | 'LEADERSHIP_CLAIM_IN_INTERNSHIP'
  | 'EXPERT_CLAIM_WITHOUT_EVIDENCE';

export interface ClaimIntegrityFinding {
  kind: ClaimIntegrityKind;
  severity: 'high' | 'medium' | 'low';
  /** Exact resume text the finding is about. */
  quote: string;
  /** Plain-English explanation and what to do about it. */
  message: string;
}

export interface ClaimIntegrityReport {
  findings: ClaimIntegrityFinding[];
}

interface RoleLike {
  title?: string;
  jobTitle?: string;
  company?: string;
  employerName?: string;
  employmentType?: string;
  bullets?: Array<{ rawText: string }>;
}

interface EvidenceLike {
  sourceType?: string;
  competencyIds?: string[];
  isNegated?: boolean;
}

// "10 years of Python experience": a skill-specific years claim
const SKILL_YEARS_CLAIM_REGEX =
  /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+of\s+(?!(?:hands[\s-]?on|professional|industry|work|relevant|total)\b)([A-Z][\w+#.\/-]*(?:\s+[A-Z][\w+#.\/-]*)?)\s+(?:experience|exp)\b/;

const YEARS_CLAIM_REGEX =
  /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:(?:hands[\s-]?on|professional|industry|work|relevant|total)\s+)?(?:experience|exp)\b/i;
const SENIOR_WORD_REGEX = /\b(?:senior|sr\.?|lead|principal|staff|architect|head\s+of)\b/i;
const LEADERSHIP_REGEX =
  /\b(?:led|managed|headed|supervised|directed|ran)\s+(?:a\s+|an\s+)?(?:team|squad|group|cross-functional\s+team)\s+of\s+(\d+)|\b(?:led|managed|headed|supervised)\s+(\d+)\s+(?:engineers?|developers?|people|members|interns?)\b/i;
const EXPERT_REGEX = /\b(?:expert|expertise)\s+(?:in|with|at)\s+([^.;\n]{2,80})|\b(?:advanced|deep)\s+(?:knowledge|expertise|proficiency)\s+(?:in|of|with)\s+([^.;\n]{2,80})/i;

function formatYears(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} month${m === 1 ? '' : 's'}`;
  return m === 0 ? `${y} year${y === 1 ? '' : 's'}` : `${y} year${y === 1 ? '' : 's'} ${m} month${m === 1 ? '' : 's'}`;
}

export function analyzeClaimIntegrity(input: {
  sections: ParsedSection[];
  employment: RoleLike[];
  professionalMonths: number;
  totalWorkMonths: number;
  evidenceRecords: EvidenceLike[];
}): ClaimIntegrityReport {
  const findings: ClaimIntegrityFinding[] = [];
  const claimText = input.sections
    .filter((s) => s.type === 'summary' || s.type === 'header' || s.type === 'contact' || s.rawTitle === 'Contact & Header')
    .map((s) => s.content)
    .join('\n');

  // 1. "6+ years of experience" vs dated roles
  const yearsMatch = claimText.match(YEARS_CLAIM_REGEX);
  if (yearsMatch && input.employment.length > 0) {
    const claimedMonths = Math.round(parseFloat(yearsMatch[1]) * 12);
    const datedMonths = Math.max(input.professionalMonths, 0);
    if (claimedMonths - datedMonths >= 12) {
      findings.push({
        kind: 'YEARS_CLAIM_EXCEEDS_DATED_ROLES',
        severity: claimedMonths - datedMonths >= 24 ? 'high' : 'medium',
        quote: yearsMatch[0],
        message: `Your summary claims ${yearsMatch[0]}, but your dated professional roles add up to ${formatYears(datedMonths)}. Recruiters check dates; either add the missing roles with dates or change the claim to match.`,
      });
    }
  }

  // 1b. "10 years of Python experience" vs everything dated on the resume (jobs and internships). Softer
  // than 1: skill years can include study or personal work, so this asks for clarity, not correction.
  const skillYearsMatch = claimText.match(SKILL_YEARS_CLAIM_REGEX);
  if (skillYearsMatch && input.employment.length > 0) {
    const claimedMonths = Math.round(parseFloat(skillYearsMatch[1]) * 12);
    const datedMonths = Math.max(input.totalWorkMonths, input.professionalMonths, 0);
    if (claimedMonths - datedMonths >= 24) {
      findings.push({
        kind: 'YEARS_CLAIM_EXCEEDS_DATED_ROLES',
        severity: 'medium',
        quote: skillYearsMatch[0],
        message: `Your summary claims ${skillYearsMatch[0]}, but all your dated roles add up to ${formatYears(datedMonths)}. If the extra years are study or personal projects, say so; otherwise a recruiter will read it as an overstatement.`,
      });
    }
  }

  // 2. Senior/lead titles with short professional tenure
  const professionalMonths = input.professionalMonths;
  if (professionalMonths < 24) {
    const seniorSource =
      input.employment.map((r) => r.title || r.jobTitle || '').find((t) => SENIOR_WORD_REGEX.test(t)) ||
      (claimText.match(/^.*\b(?:senior|lead|principal|staff)\b.*$/im) || [])[0];
    if (seniorSource) {
      findings.push({
        kind: 'SENIOR_TITLE_WITH_SHORT_TENURE',
        severity: 'medium',
        quote: seniorSource.trim().slice(0, 140),
        message: `The resume uses a senior-level title, but dated professional experience is ${formatYears(professionalMonths)}. If the title was real, keep it and make the scope clear in the bullets; if not, use the title you actually held.`,
      });
    }
  }

  // 3. Leadership claims inside internships
  for (const role of input.employment) {
    const type = (role.employmentType || '').toUpperCase();
    const title = role.title || role.jobTitle || '';
    const isIntern = type === 'INTERNSHIP' || /\bintern(?:ship)?\b/i.test(title);
    if (!isIntern) continue;
    for (const b of role.bullets || []) {
      const m = b.rawText.match(LEADERSHIP_REGEX);
      if (m) {
        findings.push({
          kind: 'LEADERSHIP_CLAIM_IN_INTERNSHIP',
          severity: 'medium',
          quote: b.rawText.slice(0, 200),
          message: `This internship bullet claims you led or managed ${m[1] || m[2]} people. Interviewers will probe this; describe your own contribution precisely (e.g. "coordinated 3 interns on …").`,
        });
      }
    }
  }

  // 4. "Expert in X" where X has no evidence outside the skills list
  const expertMatch = claimText.match(EXPERT_REGEX);
  if (expertMatch) {
    const claimed = scanSkillMentions(expertMatch[1] || expertMatch[2] || '');
    const unsupported = claimed.filter(
      (m) =>
        !input.evidenceRecords.some(
          (e) =>
            !e.isNegated &&
            e.sourceType !== 'SKILLS_SECTION' &&
            e.sourceType !== 'SUMMARY' &&
            (e.competencyIds || []).includes(m.skill.id)
        )
    );
    if (unsupported.length > 0) {
      findings.push({
        kind: 'EXPERT_CLAIM_WITHOUT_EVIDENCE',
        severity: 'low',
        quote: expertMatch[0].slice(0, 160),
        message: `The summary claims expertise in ${unsupported.map((u) => u.skill.canonical).join(', ')}, but no experience or project bullet shows that work. Add a bullet that proves it, or soften the claim.`,
      });
    }
  }

  return { findings };
}
