// ============================================================
// ATS Resume Roaster — Canonical 5-Pillar Adapter (v5)
// Maps Roaster's high-accuracy evidence layer into ScoringContext
// and ResumeScoringInput.resolvedEvidence for runScoringEngine.
// ============================================================

import { CANONICAL_SCORING_SPEC } from '../../../scoring/spec/canonicalSpec';
import type { RoleFamily } from '../../../scoring/spec/types';
import type {
  ScoringContext,
  ConfirmedRequirement,
  JdSeniorityLevel,
} from '../../../scoring/core/types';
import type {
  ResumeScoringInput,
  ResolvedRoasterEvidence,
  ResolvedRequirementEvidence,
  ResolvedBulletEvidence,
} from '../../../scoring/core/calculators';
import type { MentionContext } from '../../../scoring/core/evidenceCredit';
import type {
  SkillResult,
  ExperienceEntry,
  ProjectEntry,
  ContactInfo,
  ParsedSection,
  JdAnalysis,
  TargetTierId,
} from './types';
import type { SeniorityMatchResult } from './seniorityMatcher';
import { evaluateResumeImpact, ImpactBulletInput } from './metricExtractor';
import { isWeakBulletWording } from './bulletAnalyzer';
import { isTrainingRole } from './trainingRoleUtils';
import { detectStatementPolarity } from './statementExtractor';
import {
  buildCompetencyAliases,
  calculateUniqueCoveredMonths,
  extractIntervalFromEntry,
} from './tenureCalculator';
import { inferStatementEnvironmentMaturity } from './statementExtractor';

const INLINE_EDUCATION_REGEX =
  /\b(?:b\.?tech|b\.?e\.?|b\.?s\.?|b\.?sc\.?|m\.?tech|m\.?s\.?|m\.?sc\.?|mba|ph\.?d\.?|bachelor(?:'s)?|master(?:'s)?|university|institute\s+of\s+technology|cgpa|gpa)\b/i;

const BUSINESS_IMPACT_REGEX =
  /\b(?:reduc(?:ed|ing)|improv(?:ed|ing)|increas(?:ed|ing)|sav(?:ed|ing)|cut|eliminat(?:ed|ing)|boost(?:ed|ing)|accelerat(?:ed|ing)|optimiz(?:ed|ing)|scal(?:ed|ing)|revenue|cost|latency|throughput|uptime|availability|conversion|retention|p99|p95|sla|mttr)\b/i;

export interface PillarAdapterInput {
  resumeText?: string;
  wordCount: number;
  skillResults: SkillResult[];
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  contactInfo: ContactInfo;
  sections: ParsedSection[];
  candidateYears: number;
  requiredYears?: number;
  targetTier: TargetTierId;
  jdText?: string;
  jobAnalysis?: JdAnalysis;
  seniorityMatchResult?: SeniorityMatchResult;
  roleFamily?: RoleFamily;
}

export interface PillarAdapterOutput {
  context: ScoringContext;
  resumeData: ResumeScoringInput;
  dedupedSkills: SkillResult[];
  isCandidateFresher: boolean;
  experienceImpactEval: ReturnType<typeof evaluateResumeImpact>;
  projectImpactEval: ReturnType<typeof evaluateResumeImpact>;
  allImpactEval: ReturnType<typeof evaluateResumeImpact>;
  missingStandardSections: string[];
  hasContactInfo: boolean;
  parseFlags: string[];
  zeroMatchOverride: boolean;
  inferredOrAmbiguousRatio: number;
}

function dedupeSkillResults(skillResults: SkillResult[]): SkillResult[] {
  const map = new Map<string, SkillResult>();
  for (const s of skillResults) {
    // D6: OR-alternatives ("Kafka or RabbitMQ") become ONE requirement credited by the best alternative
    const dedupKey = s.satisfiedBySkillId
      ? `or_${[s.skillId, s.satisfiedBySkillId].sort().join('_')}`
      : s.skillId;
    const existing = map.get(dedupKey);
    if (!existing) {
      map.set(dedupKey, s);
    } else {
      const rank = (st: string) => (st === 'verified' ? 3 : st === 'inferred' ? 2 : st === 'weak' ? 1 : 0);
      if (rank(s.status) > rank(existing.status)) {
        map.set(dedupKey, s);
      }
    }
  }
  return Array.from(map.values());
}

function resolveBestContextForSkill(
  s: SkillResult,
  hasGithubOrDemoLink: boolean
): MentionContext {
  if (s.status === 'missing') return 'none';

  const contexts = s.matchResult?.evidenceContexts || [];
  const evSections = (s.evidence || []).map((e) => e.section);

  // Check explicit evidenceContexts from competencyMatcher first
  if (
    contexts.some((c) => c.startsWith('PROFESSIONAL_EXPERIENCE') || c.startsWith('INTERNSHIP')) ||
    evSections.includes('experience')
  ) {
    return 'experience';
  }
  if (
    contexts.some(
      (c) =>
        c.startsWith('PERSONAL_PROJECT') ||
        c.startsWith('OPEN_SOURCE') ||
        c.startsWith('CLIENT_PROJECT') ||
        c.startsWith('FREELANCE_PROJECT')
    ) ||
    evSections.includes('projects')
  ) {
    return hasGithubOrDemoLink ? 'projectWithLink' : 'academicProject';
  }
  if (
    contexts.some(
      (c) =>
        c.startsWith('ACADEMIC_PROJECT') ||
        c.startsWith('HACKATHON') ||
        c.startsWith('RESEARCH_PROJECT') ||
        c.startsWith('COURSEWORK') ||
        c.startsWith('CERTIFICATION')
    )
  ) {
    return 'academicProject';
  }
  if (
    contexts.some((c) => c.startsWith('SKILLS_SECTION')) ||
    evSections.includes('skills')
  ) {
    return 'skillsBlockOnly';
  }

  // Fallback for verified/inferred/weak without explicit context tags
  if (s.status === 'verified' || s.status === 'inferred') {
    return 'experience';
  }
  return 'skillsBlockOnly';
}

function mapJdLevel(
  detectedLevel?: JdAnalysis['detectedLevel']
): JdSeniorityLevel {
  if (!detectedLevel) return 'unknown';
  if (detectedLevel === 'lead') return 'senior';
  return detectedLevel;
}

export function matchSignalWordBoundary(text: string, term: string): boolean {
  if (!text || !term) return false;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(text);
}

export function resolveRoleFamily(input: PillarAdapterInput): RoleFamily {
  if (input.roleFamily) return input.roleFamily;

  const jdText = (input.jdText || '').trim();
  const hasJd = jdText.length > 30;
  const titleSource = hasJd
    ? [
        input.jobAnalysis?.internalClassification || '',
        input.jobAnalysis?.roleId || '',
        input.jobAnalysis?.employerProvidedTitle || '',
        input.jobAnalysis?.roleTitle || '',
      ]
        .join(' ')
        .toLowerCase()
    : input.experience.map((e) => e.title || '').join(' ').toLowerCase();

  const classifyText = (src: string, includeBroadInfra: boolean): RoleFamily | null => {
    if (/\b(?:full[- ]?stack|mern|mean)\b/.test(src)) return 'Full-stack';
    if (/\b(?:data scientist|machine learning|ml engineer|data engineer|ai engineer)\b/.test(src)) return 'Data/ML';
    if (/\b(?:android\s+(?:engineer|developer)|ios\s+(?:engineer|developer)|mobile\s+(?:engineer|developer)|react native|flutter)\b/.test(src)) return 'Mobile';
    if (/\b(?:frontend|front-end|ui engineer|react developer)\b/.test(src)) return 'Frontend';
    if (/\b(?:devops|sre|site reliability|platform engineer|cloud infrastructure)\b/.test(src)) return 'DevOps';
    if (/\b(?:backend|back-end|server-side|distributed systems)\b/.test(src)) return 'Backend';
    if (!includeBroadInfra) return null;
    if (/\b(?:pytorch|tensorflow|etl|airflow|spark)\b/.test(src)) return 'Data/ML';
    if (/\b(?:swiftui|jetpack compose|kotlin)\b/.test(src)) return 'Mobile';
    if (/\b(?:angular|vue\.js|next\.js|lighthouse|wcag)\b/.test(src)) return 'Frontend';
    if (/\b(?:microservices|spring boot|golang|go\b|postgresql|kafka|redis)\b/.test(src)) return 'Backend';
    if (/\b(?:kubernetes|k8s|terraform)\b/.test(src)) return 'DevOps';
    return null;
  };

  const fromTitle = classifyText(titleSource, false);
  if (fromTitle) return fromTitle;

  const combinedSource = hasJd
    ? `${titleSource} ${jdText.slice(0, 600).toLowerCase()}`
    : [
        titleSource,
        ...input.experience.map((e) => e.bullets.map((b) => b.rawText).join(' ')),
        ...input.projects.map((p) => `${p.title} ${p.bullets.map((b) => b.rawText).join(' ')}`),
        input.sections.filter((s) => s.type === 'skills').map((s) => s.content).join(' '),
      ]
        .join(' ')
        .toLowerCase();

  return classifyText(combinedSource, true) || 'General';
}

export function buildPillarInputsFromRoaster(input: PillarAdapterInput): PillarAdapterOutput {
  const spec = CANONICAL_SCORING_SPEC;
  const {
    wordCount,
    skillResults,
    experience,
    projects,
    contactInfo,
    sections,
    candidateYears,
    requiredYears,
    targetTier,
    jdText,
    jobAnalysis,
    seniorityMatchResult,
  } = input;

  // Linked practical artifacts
  const hasGithubOrDemoLink =
    Boolean(contactInfo.github) ||
    projects.some((p) => Boolean(p.url || /github\.com|gitlab\.com|https?:\/\//i.test(p.title || '')));

  const linkedArtifactsCount =
    (contactInfo.github ? 1 : 0) +
    projects.filter((p) => Boolean(p.url || /github\.com|gitlab\.com|https?:\/\//i.test(p.title || ''))).length;

  // D6: Dedupe OR-alternatives; exclude role-typical (handled upstream by only passing skillResults)
  const dedupedSkills = dedupeSkillResults(skillResults);

  // D5: Map each requirement to its best context + status modifier
  const resolvedRequirements: ResolvedRequirementEvidence[] = dedupedSkills.map((s) => {
    const matchStatus = s.matchResult?.status;
    const isNegatedOrNonEquiv =
      matchStatus === 'CONTRADICTED' ||
      matchStatus === 'RELATED_BUT_NOT_EQUIVALENT' ||
      matchStatus === 'NOT_DEMONSTRATED' ||
      matchStatus === 'AMBIGUOUS';

    const effectiveStatus: 'verified' | 'inferred' | 'weak' | 'missing' =
      isNegatedOrNonEquiv || s.status === 'missing'
        ? 'missing'
        : s.status === 'inferred'
          ? 'inferred'
          : s.status === 'weak'
            ? 'weak'
            : 'verified';

    const bestContext =
      effectiveStatus === 'missing'
        ? 'none'
        : resolveBestContextForSkill(s, hasGithubOrDemoLink);

    let creditModifier: ResolvedRequirementEvidence['creditModifier'];
    if (effectiveStatus === 'missing') {
      creditModifier = { multiplier: 0 };
    } else if (effectiveStatus === 'inferred') {
      creditModifier = { multiplier: spec.roasterParameters.inferenceCredit };
    } else if (effectiveStatus === 'weak') {
      creditModifier = { cap: spec.roasterParameters.partialCreditCap };
    }

    return {
      id: s.skillId,
      canonical: s.canonical,
      class: s.required === 'must' ? 'must' : 'preferred',
      bestContext,
      status: effectiveStatus,
      creditModifier,
    };
  });

  const jdPresentBaseline = Boolean(jdText && jdText.trim().length > 30);
  const roleFamilyForBaseline = resolveRoleFamily(input);
  const roleLibForBaseline =
    spec.roleSignalLibraries[roleFamilyForBaseline] || spec.roleSignalLibraries.General;

  let effectiveResolvedRequirements = resolvedRequirements;
  if (!jdPresentBaseline && effectiveResolvedRequirements.length === 0) {
    const expTextLower = experience
      .filter((e) => !isTrainingRole({ title: e.title, company: e.company }))
      .flatMap((e) => e.bullets)
      .map((b) => b.rawText.toLowerCase())
      .join('\n');
    const projTextLower = projects
      .flatMap((p) => p.bullets)
      .map((b) => b.rawText.toLowerCase())
      .join('\n');
    const skillsTextLower = sections
      .filter((s) => s.type === 'skills')
      .map((s) => s.content.toLowerCase())
      .join('\n');

    effectiveResolvedRequirements = (roleLibForBaseline.baselineRequirements || []).map((reqName, idx) => {
      const low = reqName.toLowerCase();
      let bestContext: MentionContext = 'none';
      let status: 'verified' | 'weak' | 'missing' = 'missing';
      if (expTextLower.includes(low)) {
        bestContext = 'experience';
        status = 'verified';
      } else if (projTextLower.includes(low)) {
        bestContext = hasGithubOrDemoLink ? 'projectWithLink' : 'academicProject';
        status = 'verified';
      } else if (skillsTextLower.includes(low)) {
        bestContext = 'skillsBlockOnly';
        status = 'weak';
      }
      return {
        id: `baseline_req_${idx + 1}_${low.replace(/[^a-z0-9]/g, '_')}`,
        canonical: reqName,
        class: 'must' as const,
        bestContext,
        status,
        creditModifier:
          status === 'missing'
            ? { multiplier: 0 }
            : status === 'weak'
              ? { cap: spec.roasterParameters.partialCreditCap }
              : undefined,
      };
    });
  }

  const confirmedRequirements: ConfirmedRequirement[] = effectiveResolvedRequirements.map((r) => ({
    id: r.id,
    text: r.canonical,
    category: r.class,
    confidence: 1.0,
    inTaxonomy: true,
  }));

  const jdRequiredTerms = dedupedSkills.map((s) => s.canonical);
  const jdTermsLower = jdRequiredTerms.map((t) => t.toLowerCase());

  // Bullets provenance separation (D7: experience vs project)
  const expEntries = experience.filter((e) => !isTrainingRole({ title: e.title, company: e.company }));
  const expBullets = expEntries.flatMap((e) => e.bullets);
  const projBullets = projects.flatMap((p) => p.bullets);
  const allBullets = [...expBullets, ...projBullets];

  const expImpactInputs: ImpactBulletInput[] = expEntries.flatMap((e) => {
    const isIntern = /\b(?:intern|internship|trainee|apprentice)\b/i.test(e.title || '');
    const sourceType: import('./evidenceModel').EvidenceSource = isIntern
      ? 'INTERNSHIP'
      : 'PROFESSIONAL_EXPERIENCE';
    return e.bullets.map((b) => ({
      rawText: b.rawText,
      metricEvidences: b.metricEvidences,
      sourceType,
      environmentMaturity: (isIntern ? 'DEVELOPMENT' : 'PRODUCTION') as import('./evidenceModel').EnvironmentMaturity,
      entryId: (e as any).id,
      sectionType: 'experience' as const,
      hasStrongVerb: b.hasStrongVerb,
      isNegated: b.isNegated,
    }));
  });

  const projImpactInputs: ImpactBulletInput[] = projects.flatMap((p) =>
    p.bullets.map((b) => ({
      rawText: b.rawText,
      metricEvidences: b.metricEvidences,
      sourceType: 'PERSONAL_PROJECT' as import('./evidenceModel').EvidenceSource,
      environmentMaturity: ((p as any).environmentMaturity || 'PROTOTYPE') as import('./evidenceModel').EnvironmentMaturity,
      entryId: (p as any).id,
      sectionType: 'projects' as const,
      hasStrongVerb: b.hasStrongVerb,
      isNegated: b.isNegated,
    }))
  );

  const experienceImpactEval = evaluateResumeImpact({
    bullets: expImpactInputs,
    jdText,
    jdRequiredTerms,
    impactWeight: 100,
    targetTier,
  });
  const projectImpactEval =
    projImpactInputs.length > 0
      ? evaluateResumeImpact({
          bullets: projImpactInputs,
          jdText,
          jdRequiredTerms,
          impactWeight: 100,
          targetTier,
        })
      : {
          ...experienceImpactEval,
          impactMetricsScore: 0,
          metricScoreFactor: 0,
          totalMetricsExtracted: 0,
          creditedMetricsCount: 0,
          excludedMetricsCount: 0,
          quantifiedBulletRatio: 0,
          evaluatedMetrics: [],
          impactTrace: [],
        };
  const allImpactEval =
    projImpactInputs.length === 0
      ? experienceImpactEval
      : expImpactInputs.length === 0
        ? projectImpactEval
        : evaluateResumeImpact({
            bullets: [...expImpactInputs, ...projImpactInputs],
            jdText,
            jdRequiredTerms,
            impactWeight: 100,
            targetTier,
          });

  // Build per-bullet resolved evidence
  const creditedExpQuotes = experienceImpactEval.impactTrace
    .filter((t) => t.credited && t.sourceQuote)
    .map((t) => t.sourceQuote.toLowerCase());
  const creditedProjQuotes = projectImpactEval.impactTrace
    .filter((t) => t.credited && t.sourceQuote)
    .map((t) => t.sourceQuote.toLowerCase());

  const buildResolvedBullet = (
    b: (typeof allBullets)[number],
    provenance: 'experience' | 'project'
  ): ResolvedBulletEvidence => {
    const lower = b.rawText.toLowerCase();
    const quotes = provenance === 'experience' ? creditedExpQuotes : creditedProjQuotes;
    const isCredited = quotes.some((q) => lower.includes(q));
    const hasSkillInBullet =
      b.hasTechMention ||
      jdTermsLower.some((t) => t.length >= 2 && lower.includes(t));

    return {
      weak: isWeakBulletWording(b),
      creditedMetricType: isCredited ? 'outcome' : 'none',
      provenance,
      hasTechInContext: hasSkillInBullet && !b.hasWeakPhrase,
      hasBusinessImpact: isCredited || BUSINESS_IMPACT_REGEX.test(b.rawText),
    };
  };

  const resolvedBullets: ResolvedBulletEvidence[] = [
    ...expBullets.map((b) => buildResolvedBullet(b, 'experience')),
    ...projBullets.map((b) => buildResolvedBullet(b, 'project')),
  ];

  // Architecture & Production rigor counts across experience & project bullets (D13 word-boundary + D19 gaming resistance)
  const roleFamily: RoleFamily = roleFamilyForBaseline;
  const roleLib =
    spec.roasterSignalFamilies?.[roleFamily] ||
    spec.roleSignalLibraries[roleFamily] ||
    spec.roleSignalLibraries.General;

  const gamingCfg = spec.roasterParameters.projectReadinessGaming ?? {
    minDistinctFamiliesForFullCredit: 2,
    minDistinctBulletsForFullCredit: 2,
    maxPerBulletShare: 0.5,
    targetDistinctFamilies: 3,
  };

  const isRealEngineeringStatement = (text: string): boolean => {
    const trimmed = text.trim();
    if (trimmed.length < 15) return false;
    const commaCount = (trimmed.match(/,/g) || []).length;
    const words = trimmed.split(/\s+/).length;
    const hasStatementVerb =
      /\b(?:built|designed|architected|implemented|developed|deployed|managed|configured|created|optimized|reduced|improved|led|wrote|automated|monitored|migrated|integrated|scaled|handled|maintained|tested|instrumented|refactored|engineered|shipped|ran|established|set\s+up|using|with|for|cut|eliminated|achieved|served|supported)\b/i.test(
        trimmed
      );
    if (commaCount >= 3 && words <= commaCount * 3 && !hasStatementVerb) return false;
    return hasStatementVerb || commaCount < 3;
  };

  const computeGamingResistantMatches = (keywords: string[]): number => {
    const nonNegatedRealBullets = allBullets.filter(
      (b) => !b.isNegated && isRealEngineeringStatement(b.rawText)
    );
    const maxPerBullet = Math.max(
      1,
      Math.floor(gamingCfg.targetDistinctFamilies * gamingCfg.maxPerBulletShare)
    );
    const distinctMatchedKeywords = new Set<string>();
    const bulletsWithMatches = new Set<number>();
    let cappedContributionSum = 0;

    nonNegatedRealBullets.forEach((b, idx) => {
      let matchedInThisBullet = 0;
      for (const kw of keywords) {
        if (matchSignalWordBoundary(b.rawText, kw)) {
          distinctMatchedKeywords.add(kw.toLowerCase());
          matchedInThisBullet++;
        }
      }
      if (matchedInThisBullet > 0) {
        bulletsWithMatches.add(idx);
        cappedContributionSum += Math.min(maxPerBullet, matchedInThisBullet);
      }
    });

    const rawCount = Math.min(distinctMatchedKeywords.size, cappedContributionSum);
    const meetsDiversityGate =
      distinctMatchedKeywords.size >= gamingCfg.minDistinctFamiliesForFullCredit &&
      bulletsWithMatches.size >= gamingCfg.minDistinctBulletsForFullCredit;
    if (!meetsDiversityGate) {
      return Math.min(
        rawCount,
        gamingCfg.targetDistinctFamilies * gamingCfg.maxPerBulletShare
      );
    }
    return rawCount;
  };

  const architectureSignalsCount = computeGamingResistantMatches(roleLib.architectureKeywords);
  const productionRigorSignalsCount = computeGamingResistantMatches(roleLib.productionPatterns);

  // Candidate tenure & D2/D14 evaluation profile
  const effectiveProfessionalYears =
    seniorityMatchResult !== undefined ? seniorityMatchResult.demonstratedYears : candidateYears;
  const isCandidateFresher = effectiveProfessionalYears <= 1;

  const jdPresent = Boolean(jdText && jdText.trim().length > 30);
  const explicitRequiredYears =
    seniorityMatchResult !== undefined
      ? seniorityMatchResult.requiredYears
      : (requiredYears ?? 0);

  let effectiveRequiredYears = explicitRequiredYears;
  let requirementSource: 'explicit_jd' | 'implied_by_title' | 'none' =
    explicitRequiredYears > 0 ? 'explicit_jd' : 'none';

  // D14: When JD states no explicit years and detectedLevel is mid/senior/lead, imply years from level
  if (jdPresent && explicitRequiredYears === 0) {
    const detLevel = jobAnalysis?.detectedLevel;
    const impliedMap = spec.roasterParameters.impliedYearsByLevel;
    if (detLevel && detLevel !== 'entry' && impliedMap && impliedMap[detLevel]) {
      effectiveRequiredYears = impliedMap[detLevel];
      requirementSource = 'implied_by_title';
    }
  }

  let evaluationExperienceLevel: ScoringContext['experienceLevel'];
  if (jdPresent) {
    evaluationExperienceLevel = effectiveRequiredYears === 0 ? '0-2 yrs' : '2+ yrs';
  } else {
    evaluationExperienceLevel = effectiveProfessionalYears < 2 ? '0-2 yrs' : '2+ yrs';
  }

  let jdLevel = mapJdLevel(jobAnalysis?.detectedLevel);
  if (effectiveRequiredYears > 0 && jdLevel === 'unknown') {
    jdLevel = effectiveRequiredYears >= 4 ? 'senior' : effectiveRequiredYears >= 2 ? 'mid' : 'entry';
  }

  const baseDemonstratedMonths =
    seniorityMatchResult !== undefined
      ? seniorityMatchResult.demonstratedMonths
      : Math.round(effectiveProfessionalYears * 12);
  const requiredMonths = Math.round(effectiveRequiredYears * 12);

  // D21: Internship, co-op, and trainee tenure credit (50% when requiredMonths <= 24 and JD has no explicit internship rule)
  const rawInternTraineeMonths =
    (seniorityMatchResult?.tenureBreakdown?.internshipMonths ?? 0) +
    (seniorityMatchResult?.tenureBreakdown?.trainingMonths ?? 0);
  const maxReqForInternCredit = spec.roasterParameters.internshipCreditMaxRequiredMonths ?? 24;
  const internCreditRatio = spec.roasterParameters.internshipTenureCredit ?? 0.5;
  const jdExplicitlyExcludesInternships = /\b(?:excluding|no|not\s+including|without)\s+internships?\b/i.test(jdText || '');
  const jdExplicitlyIncludesInternships = seniorityMatchResult?.scope === 'TOTAL';
  const jdStrictProductionOnly = seniorityMatchResult?.scope === 'PRODUCTION';
  const canApplyInternCredit =
    rawInternTraineeMonths > 0 &&
    requiredMonths > 0 &&
    requiredMonths <= maxReqForInternCredit &&
    !jdExplicitlyExcludesInternships &&
    !jdExplicitlyIncludesInternships &&
    !jdStrictProductionOnly;
  const internshipMonthsCredited = canApplyInternCredit ? rawInternTraineeMonths : 0;
  const internshipCreditApplied = canApplyInternCredit
    ? Math.round(rawInternTraineeMonths * internCreditRatio * 10) / 10
    : 0;

  let demonstratedMonths = baseDemonstratedMonths + internshipCreditApplied;
  let shortfallMonths = Math.max(0, requiredMonths - demonstratedMonths);

  // D23: Skill-specific tenure for SPECIFIC_COMPETENCY requirements
  let d23SkillTenureActive = false;
  const specCompId =
    seniorityMatchResult?.scope === 'SPECIFIC_COMPETENCY'
      ? seniorityMatchResult.parsedRequirements?.[0]?.competency
      : undefined;
  if (specCompId && requiredMonths > 0) {
    const { matchTerms } = buildCompetencyAliases(specCompId);
    const termRegexes = matchTerms.map((t) => {
      const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-_]/g, '[-\\s_]?');
      return new RegExp(`(?<![A-Za-z0-9+#.])${escaped}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'i');
    });
    const profSkillIntervals: Array<{ start: number; end: number }> = [];
    const internSkillIntervals: Array<{ start: number; end: number }> = [];
    for (const exp of experience) {
      const interval = extractIntervalFromEntry(exp as any);
      if (!interval) continue;
      const hasEntryEvidence = exp.bullets.some((b) => {
        if (b.isNegated) return false;
        if (b.negationSentiment === 'LEARNING' || b.negationSentiment === 'ASPIRATIONAL') return false;
        const isTechLine = /^\s*(?:technolog(?:y|ies)|tech\s*stack|tools|stack)\s*:/i.test(b.rawText);
        if (isTechLine) return termRegexes.some((rx) => rx.test(b.rawText));
        const clauses = detectStatementPolarity(b.rawText).clausePolarities;
        if (clauses && clauses.length > 0) {
          return clauses.some(
            (c) =>
              !c.isNegated &&
              c.negationSentiment !== 'LEARNING' &&
              c.negationSentiment !== 'ASPIRATIONAL' &&
              c.candidateContribution !== 'FAMILIARITY_ONLY' &&
              termRegexes.some((rx) => rx.test(c.text))
          );
        }
        return termRegexes.some((rx) => rx.test(b.rawText));
      });
      if (!hasEntryEvidence) continue;
      const span = { start: interval.startMonthIndex, end: interval.endMonthIndex };
      if (interval.professionalClassification === 'PROFESSIONAL') {
        profSkillIntervals.push(span);
      } else if (
        /\b(?:intern|internship|co-?op)\b/i.test(`${exp.title || ''} ${exp.company || ''}`) ||
        isTrainingRole({ title: exp.title, company: exp.company })
      ) {
        internSkillIntervals.push(span);
      }
    }
    const profSkillM = calculateUniqueCoveredMonths(profSkillIntervals);
    const internSkillM =
      canApplyInternCredit && !jdExplicitlyExcludesInternships
        ? Math.round(calculateUniqueCoveredMonths(internSkillIntervals) * internCreditRatio * 10) / 10
        : 0;
    const rawSkillM = profSkillM + internSkillM;
    if (rawSkillM > 0) {
      const totalCapMonths =
        (seniorityMatchResult?.tenureBreakdown?.totalProfessionalMonths ?? baseDemonstratedMonths) +
        internshipCreditApplied;
      demonstratedMonths = Math.min(rawSkillM, totalCapMonths);
      shortfallMonths = Math.max(0, requiredMonths - demonstratedMonths);
      d23SkillTenureActive = true;
    }
  }

  let tenureScoreFactor = 1.0;
  if ((requirementSource === 'implied_by_title' || internshipCreditApplied > 0 || d23SkillTenureActive) && requiredMonths > 0) {
    if (shortfallMonths === 0) {
      tenureScoreFactor = 1.0;
    } else if (shortfallMonths <= 2) {
      tenureScoreFactor = Math.round((1.0 - (shortfallMonths / Math.max(1, requiredMonths)) * 0.5) * 100) / 100;
    } else {
      tenureScoreFactor = Math.max(0.1, Math.round((1.0 - shortfallMonths / Math.max(1, requiredMonths)) * 100) / 100);
    }
  } else if (seniorityMatchResult !== undefined) {
    tenureScoreFactor = seniorityMatchResult.scoreFactor;
  } else if (effectiveRequiredYears > 0 && effectiveProfessionalYears < effectiveRequiredYears) {
    tenureScoreFactor = Math.max(0.1, effectiveProfessionalYears / Math.max(1, effectiveRequiredYears));
  }

  // D14: NEVER use implied years for the overqualification flag (explicit years only)
  const overqualified =
    explicitRequiredYears > 0 &&
    effectiveProfessionalYears >=
      explicitRequiredYears + spec.roasterParameters.overqualificationSurplusYears;

  // Section & parse flags (keep candidate-based isCandidateFresher ONLY for form checks per D2)
  const sectionTypes = sections.map((s) => s.type);
  const expectedSections = isCandidateFresher
    ? ['experience', 'education', 'skills']
    : ['experience', 'education', 'projects', 'skills'];
  const missingStandardSections = expectedSections.filter((sec) => !sectionTypes.includes(sec as any));

  const hasContactInfo = Boolean(contactInfo.email || contactInfo.phone || contactInfo.linkedin);
  const parseFlags: string[] = [];
  if (sections.length <= 1) parseFlags.push('SINGLE_SECTION_LAYOUT');
  if (allBullets.length === 0) parseFlags.push('NO_EXTRACTABLE_BULLETS');
  const eduSec = sections.find((s) => s.type === 'education');
  if (eduSec && (!eduSec.content || eduSec.content.trim().length === 0)) {
    parseFlags.push('EMPTY_EDUCATION');
  } else if (!eduSec && sections.some((s) => INLINE_EDUCATION_REGEX.test(s.content || ''))) {
    parseFlags.push('INLINE_EDUCATION');
  }

  const mustSkills = resolvedRequirements.filter((r) => r.class === 'must');
  const mustMetCount = mustSkills.filter((r) => r.status !== 'missing').length;
  const totalFoundCount = resolvedRequirements.filter((r) => r.status !== 'missing').length;
  const zeroMatchOverride =
    mustSkills.length > 0 &&
    mustMetCount === 0 &&
    allBullets.length === 0 &&
    totalFoundCount === 0;

  const inferredOrAmbiguousCount = dedupedSkills.filter(
    (s) =>
      s.status === 'inferred' ||
      s.matchResult?.status === 'AMBIGUOUS'
  ).length;
  const inferredOrAmbiguousRatio =
    dedupedSkills.length > 0 ? inferredOrAmbiguousCount / dedupedSkills.length : 0;

  const mustSkillsForRel = dedupedSkills.filter((s) => s.required === 'must');
  const verMustRel = mustSkillsForRel.filter((s) => s.status === 'verified').length;
  const infMustRel = mustSkillsForRel.filter((s) => s.status === 'inferred').length;
  const weightedMustRel = verMustRel + infMustRel * spec.roasterParameters.inferenceCredit;
  const domainRelevance = {
    coverage: mustSkillsForRel.length > 0 ? weightedMustRel / mustSkillsForRel.length : 1,
    evidenced: weightedMustRel,
    mustHaveCount: mustSkillsForRel.length,
  };

  const resolvedEvidence: ResolvedRoasterEvidence = {
    requirements: effectiveResolvedRequirements,
    bullets: resolvedBullets,
    experienceMetricScoreFactor: experienceImpactEval.metricScoreFactor,
    projectCreditedMetricCount: projectImpactEval.creditedMetricsCount,
    projectMetricScoreFactor: projectImpactEval.metricScoreFactor,
    architectureSignalsCount,
    productionRigorSignalsCount,
    linkedArtifactsCount,
    sectionFlags: {
      missingStandardSections,
      hasContactInfo,
    },
    parseFlags,
    tenure: {
      demonstratedYears: effectiveProfessionalYears,
      requiredYears: effectiveRequiredYears,
      demonstratedMonths,
      requiredMonths,
      shortfallMonths,
      internshipMonthsCredited,
      requirementSource,
      scoreFactor: tenureScoreFactor,
      overqualified,
    },
    domainRelevance,
    zeroRequirementMatch: zeroMatchOverride,
  };

  const context: ScoringContext = {
    experienceLevel: evaluationExperienceLevel,
    roleFamily,
    jdPresent,
    confirmedRequirements,
    jdLevel,
    resumeSectionsFound: sectionTypes,
    candidateYearsExperience: effectiveProfessionalYears,
    requiredYearsExperience: effectiveRequiredYears,
  };

  const skillsSection = sections.find((s) => s.type === 'skills');
  const resumeData: ResumeScoringInput = {
    rawText: input.resumeText || '',
    sectionsFound: sectionTypes,
    experienceBullets: expBullets.map((b) => b.rawText),
    projectBullets: projBullets.map((b) => b.rawText),
    skillsBlockText: skillsSection?.content || '',
    hasGithubOrDemoLink,
    hasPhoto: false,
    hasDeclaration: false,
    hasFatherNameOrFullAddress: false,
    detectedWordCount: wordCount,
    resolvedEvidence,
  };

  return {
    context,
    resumeData,
    dedupedSkills,
    isCandidateFresher,
    experienceImpactEval,
    projectImpactEval,
    allImpactEval,
    missingStandardSections,
    hasContactInfo,
    parseFlags,
    zeroMatchOverride,
    inferredOrAmbiguousRatio,
  };
}
