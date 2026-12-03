// ============================================================
// HireFlow V5.1 P0 — Phase 6: Resume Fact & Evidence Ledgers
// Completely independent of JD extraction.
// Enforces stable block IDs, duplicate detection without deleting
// distinct roles, and strict separation of internship vs full-time tenure.
// ============================================================

import { splitResumeSections } from '../../engine/sectionSplitter';
import { extractContactInfo } from '../../engine/contactExtractor';
import { parseExperienceSection } from '../../engine/experienceParser';
import { parseProjectSection, classifyProjectOrigin } from '../../engine/projectParser';
import { extractStructuredCandidateProfile, extractUnmappedTerminology } from '../../engine/evidenceExtractor';
import { isTrainingRole } from '../../engine/trainingRoleUtils';
import {
  CanonicalWorkUnit,
  EvidenceAssessment,
  ExperienceCategorySummary,
  IdentityResolutionStatus,
  ResumeEvidenceEntry,
  ResumeFactLedger,
  ResumeFactLedgerSchema,
  ResumeFactRecord,
  ResumeFactType,
  SourceDocumentRecord,
  SourceLocationSpan,
  WorkUnitContextType,
} from '../types';
import {
  getDefaultKnowledgeGovernanceRegistry,
  KnowledgeGovernanceRegistry,
} from '../knowledge/knowledgeGovernance';
import { computeDeterministicHash, locateQuoteInSource } from '../source/sourceDocumentLedger';

export const RESUME_FACT_LEDGER_VERSION = 'v5.1.1-resume-ledger';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveSkillsViaGovernedKb(
  quote: string,
  kb: KnowledgeGovernanceRegistry,
  existingIds: string[],
  existingPhrases: string[]
): { canonicalIds: string[]; matchedPhrases: string[] } {
  const idSet = new Set<string>();
  const phraseSet = new Set<string>();
  const claimedLower = new Set<string>();

  // Filter inherited V5 IDs through Module 1 governed context/ambiguity rules (prevents "can" -> hardware_protocols)
  for (let i = 0; i < existingIds.length; i++) {
    const id = existingIds[i];
    const phrase = existingPhrases[i] || kb.getCanonicalSkillById(id)?.canonical || id;
    if (kb.isAliasMatchValidInContext(phrase, quote, id)) {
      idSet.add(id);
      if (existingPhrases[i]) {
        phraseSet.add(existingPhrases[i]);
        claimedLower.add(existingPhrases[i].toLowerCase());
      }
    }
  }

  for (const { entry: { alias, id }, matchedText } of kb.findMatchingAliasPairs(quote)) {
    if (idSet.has(id)) continue;
    const lowerMatched = matchedText.toLowerCase();
    if (claimedLower.has(lowerMatched)) continue;
    if (!kb.isAliasMatchValidInContext(alias, quote, id)) continue;
    idSet.add(id);
    claimedLower.add(lowerMatched);
    phraseSet.add(matchedText);
  }

  return {
    canonicalIds: Array.from(idSet),
    matchedPhrases: Array.from(phraseSet),
  };
}

function extractDemonstratedAction(quote: string): string | null {
  const m = quote.trim().match(/^([A-Z][a-z]{2,18}(?:ed|ing|s)?)\b/);
  if (!m) return null;
  const word = m[1];
  if (/^(?:The|This|That|With|Using|From|Under|Over|Into|Across|Skills|Tools|Technologies)$/i.test(word)) {
    return null;
  }
  return word;
}

function buildEvidenceLimitations(params: {
  claimSupport: ResumeEvidenceEntry['claim_support'];
  contextType: WorkUnitContextType;
  attribution: ResumeEvidenceEntry['attribution'];
  quoteValidity: ResumeEvidenceEntry['quote_validity'];
  workUnitId: string | null;
}): string[] {
  const limits: string[] = [];
  if (params.claimSupport === 'LISTED_ONLY') limits.push('listed_only');
  if (params.claimSupport === 'ASSISTED') limits.push('assisted_contribution');
  if (params.contextType === 'PERSONAL_PROJECT') limits.push('personal_project_context');
  if (params.contextType === 'ACADEMIC_PROJECT' || params.contextType === 'COURSEWORK') limits.push('academic_context');
  if (params.contextType === 'OPEN_SOURCE' && params.attribution !== 'DIRECT_OWNER') limits.push('open_source_non_owner');
  if (params.workUnitId === null && params.claimSupport !== 'LISTED_ONLY') limits.push('missing_work_unit');
  if (params.quoteValidity === 'NORMALIZED_QUOTE') limits.push('normalized_quote');
  if (params.quoteValidity === 'UNVERIFIED') limits.push('unverified_quote');
  return limits;
}

function toSpan(
  source: SourceDocumentRecord,
  quote: string,
  fallbackSectionId?: string,
  searchHintStart = 0
): SourceLocationSpan {
  const located = locateQuoteInSource(source, quote, searchHintStart);
  if (located) return located;
  return {
    documentId: source.documentId,
    page: 1,
    sectionId: fallbackSectionId,
    sectionPath: [],
    lineStart: 1,
    lineEnd: 1,
    charStart: 0,
    charEnd: Math.min(source.extractedText.length, quote.length),
  };
}

function estimateEntryMonths(startYear?: number, endYear?: number, isCurrent?: boolean, rawDate?: string): number {
  if (!startYear) {
    // Check explicit "6 months" / "N months" in date string
    const mosMatch = (rawDate || '').match(/(\d+)\s*months?/i);
    if (mosMatch) return parseInt(mosMatch[1], 10);
    return 0;
  }
  const effectiveEnd = isCurrent ? 2026 : (endYear ?? startYear);
  if (effectiveEnd < startYear) return 0;
  const years = effectiveEnd - startYear;
  return Math.max(1, years * 12);
}

/**
 * Builds an independent ResumeFactLedger from a SourceDocumentRecord.
 * Never reads JD data.
 */
export function buildResumeFactLedger(
  resumeSource: SourceDocumentRecord,
  options?: {
    candidateId?: string;
    candidateProfileId?: string | null;
    evaluationId?: string;
    kb?: KnowledgeGovernanceRegistry;
  }
): ResumeFactLedger {
  const kb = options?.kb || getDefaultKnowledgeGovernanceRegistry();
  const resumeText = resumeSource.extractedText;
  const sections = splitResumeSections(resumeText);
  const contactInfo = extractContactInfo(resumeText);
  const expSections = sections.filter(s => s.type === 'experience');
  const projSections = sections.filter(s => s.type === 'projects');

  const experienceEntries = parseExperienceSection(expSections, {
    documentId: resumeSource.documentId,
    resumeText,
  });
  const projectEntries = parseProjectSection(projSections, {
    documentId: resumeSource.documentId,
    resumeText,
  });

  const structuredProfile = extractStructuredCandidateProfile(
    resumeText,
    sections,
    experienceEntries,
    projectEntries,
    contactInfo,
    { documentId: resumeSource.documentId }
  );

  const candidateName = contactInfo.name && contactInfo.name !== 'Candidate'
    ? contactInfo.name
    : 'Unknown Candidate';
  const candidateId = options?.candidateId || `cand_${resumeSource.documentHash}`;

  // Extract explicit location from header block (without conflating with candidate name)
  const headerLines = resumeText.split(/\r?\n/).slice(0, 8).map(l => l.trim()).filter(Boolean);
  let contactLocation: string | undefined;
  for (const hl of headerLines) {
    const locMatch = hl.match(/\b([A-Z][a-zA-Z\s]{1,25},\s*(?:[A-Z]{2}|India|USA|UK|Canada|Germany|Singapore|Australia))\b/);
    if (locMatch) {
      contactLocation = locMatch[1].trim();
      break;
    }
  }

  const identityConflicts: string[] = [];
  const isRedacted = /\[?\b(?:redacted|anonymous|name\s+withheld)\b\]?/i.test(headerLines.join(' '));
  // Detect multiple distinct person-name-like lines in the header preamble before first section heading
  const preambleNameCandidates: string[] = [];
  for (const hl of headerLines) {
    if (/^(?:summary|profile|objective|experience|work\s+experience|projects|skills|education|certifications)\b/i.test(hl)) {
      break;
    }
    const cleanHl = hl.replace(/^#{1,6}\s+/, '').trim();
    if (
      cleanHl.length >= 4 &&
      cleanHl.length < 45 &&
      !cleanHl.includes('@') &&
      !cleanHl.includes('http') &&
      !/\d/.test(cleanHl) &&
      !/,/.test(cleanHl) &&
      /^[\p{L}\s.'-]+$/u.test(cleanHl) &&
      cleanHl.split(/\s+/).length >= 2 &&
      cleanHl.split(/\s+/).length <= 4
    ) {
      preambleNameCandidates.push(cleanHl);
    }
  }
  if (preambleNameCandidates.length >= 2) {
    identityConflicts.push(`Multiple candidate-name-like lines found in header: ${preambleNameCandidates.join(' | ')}.`);
  }
  if (
    !contactInfo.name ||
    contactInfo.name === 'Candidate' ||
    /[|\d]/.test(contactInfo.name) ||
    /^(?:experience|skills|education|projects|summary|resume|curriculum\s+vitae|software\s+engineer|developer|alpha\s+corp|beta\s+corp)$/i.test(
      contactInfo.name.trim()
    )
  ) {
    identityConflicts.push('Candidate name could not be confidently resolved from resume header.');
  }
  if (contactInfo.email && contactInfo.name && contactInfo.name !== 'Candidate') {
    const stripAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const emailLocal = stripAccents(contactInfo.email.split('@')[0]).toLowerCase().replace(/[^a-z]/g, '');
    const nameTokens = stripAccents(contactInfo.name).toLowerCase().split(/\s+/).filter(t => t.length >= 3);
    if (emailLocal.length >= 4 && nameTokens.length > 0 && !nameTokens.some(t => emailLocal.includes(t))) {
      identityConflicts.push(
        `Candidate header name "${contactInfo.name}" conflicts with email handle "${contactInfo.email}".`
      );
    }
  }

  const identityResolutionStatus: IdentityResolutionStatus =
    isRedacted || candidateName === 'Unknown Candidate'
      ? isRedacted
        ? 'REDACTED_OR_MISSING'
        : 'UNRESOLVED'
      : identityConflicts.length > 0
        ? 'AMBIGUOUS'
        : 'RESOLVED';

  const facts: ResumeFactRecord[] = [];
  const workUnits: CanonicalWorkUnit[] = [];
  const evidence: ResumeEvidenceEntry[] = [];
  const evidenceAssessments: EvidenceAssessment[] = [];
  const duplicateBlockIds: string[] = [];
  const seenBlockHashes = new Map<string, string>(); // hash -> first block_id
  const entryIdToFactId = new Map<string, string>();
  const factIdToWorkUnitId = new Map<string, string>();
  const factIdToContextType = new Map<string, WorkUnitContextType>();
  let factCounter = 0;

  // 1. Identity fact
  if (contactInfo.name) {
    const idFactId = `fact_${++factCounter}`;
    facts.push({
      fact_id: idFactId,
      block_id: `blk_identity_${resumeSource.documentHash}`,
      candidate_id: candidateId,
      fact_type: 'IDENTITY',
      role_title: contactInfo.name,
      is_duplicate_block: false,
      source_quote: contactInfo.name,
      source_location: toSpan(resumeSource, contactInfo.name),
    });
  }

  // 2. Experience facts & category accumulation
  let totalProfMonths = 0;
  let relevantProfMonths = 0;
  let adjacentTechMonths = 0;
  let internshipMonths = 0;
  let contractMonths = 0;
  let apprenticeshipMonths = 0;
  let trainingMonths = 0;
  const overlappingDateFlags: string[] = [];
  const inconsistentDurationFlags: string[] = [];

  const seenIntervals: Array<{ start: number; end: number; label: string }> = [];

  for (const exp of experienceEntries) {
    const rawRoleTitle = exp.jobTitle || exp.title || '';
    const rawCompanyName = exp.employerName || exp.company || '';
    // Never inherit fabricated V5 defaults or carry-over company names from a previous role when absent from this entry's own text
    const roleTitle =
      rawRoleTitle === 'Software Engineer' && !resumeText.toLowerCase().includes('software engineer')
        ? ''
        : rawRoleTitle;
    const entryWindow = resumeText.slice(Math.max(0, exp.charStart), Math.min(resumeText.length, exp.charStart + 240));
    const companyName =
      rawCompanyName === 'Engineering Organization' && !resumeText.includes('Engineering Organization')
        ? ''
        : rawCompanyName && !entryWindow.toLowerCase().includes(rawCompanyName.toLowerCase())
          ? ''
          : rawCompanyName;
    const durationText = exp.originalDateText || '';
    const rawHeader = `${roleTitle} ${companyName} ${durationText}`.trim() || exp.bullets[0]?.rawText || 'Experience Entry';
    const contentSignature = `${companyName.toLowerCase()}|${roleTitle.toLowerCase()}|${durationText.toLowerCase()}|${exp.bullets.map(b => b.rawText.toLowerCase()).join(';')}`;
    const blockHash = computeDeterministicHash(contentSignature);
    const blockId = `blk_exp_${blockHash}`;
    const existingBlock = seenBlockHashes.get(blockHash);
    const isDup = Boolean(existingBlock);

    if (isDup) {
      duplicateBlockIds.push(blockId);
    } else {
      seenBlockHashes.set(blockHash, blockId);
    }

    const empType =
      /\b(?:research\s+assistant|postdoctoral|graduate\s+researcher|research\s+fellow)\b/i.test(roleTitle)
        ? 'RESEARCH_APPOINTMENT'
        : exp.employmentType || 'UNKNOWN';
    let factType: ResumeFactType = 'PROFESSIONAL_EMPLOYMENT';
    if (empType === 'INTERNSHIP') factType = 'INTERNSHIP';
    else if (empType === 'CONTRACT' || empType === 'FREELANCE') factType = 'CONTRACT';
    else if (empType === 'APPRENTICESHIP') factType = 'APPRENTICESHIP';
    else if (empType === 'RESEARCH_APPOINTMENT') factType = 'RESEARCH';
    else if (isTrainingRole({ title: roleTitle, company: companyName })) factType = 'TRAINING';

    const months = estimateEntryMonths(exp.startYear, exp.endYear, exp.isCurrent, durationText);
    if (exp.startYear && exp.endYear && exp.endYear < exp.startYear) {
      inconsistentDurationFlags.push(
        `Role "${roleTitle}" at "${companyName}" has endYear (${exp.endYear}) before startYear (${exp.startYear}).`
      );
    }

    if (!isDup) {
      if (factType === 'INTERNSHIP') {
        internshipMonths += months;
      } else if (factType === 'CONTRACT') {
        contractMonths += months;
        totalProfMonths += months;
        relevantProfMonths += months;
      } else if (factType === 'APPRENTICESHIP') {
        apprenticeshipMonths += months;
      } else if (factType === 'TRAINING') {
        trainingMonths += months;
      } else {
        totalProfMonths += months;
        const techBulletRegex = /\b(?:sql|python|java|javascript|typescript|golang|go\b|rust|c\+\+|bash|powershell|script(?:ing|ed|s)?|automat(?:e|ed|ing|ion)|api|microservices?|backend|frontend|linux|monitoring|prometheus|grafana|ci\/cd|docker|kubernetes|etl|elt|data\s+model(?:l?ing)?|analytical\s+modell?ing|reporting\s+dashboards?|database|postgres|redis|kafka)\b/i;
        const techBulletsCount = exp.bullets.filter(b => techBulletRegex.test(b.rawText)).length;
        const totalBulletsCount = exp.bullets.length;
        const techRatio = totalBulletsCount > 0 ? techBulletsCount / totalBulletsCount : 0;
        const isBackendCoreRole = exp.bullets.some(b => /\b(?:apis?|microservices?|backend|frontend|full[\s-]?stack|distributed|architecture|system\s+design)\b/i.test(b.rawText));
        if (isBackendCoreRole && techRatio >= 0.6 && (techBulletsCount >= 2 || totalBulletsCount === 1)) {
          relevantProfMonths += months;
        } else if (techRatio >= 0.4 && (techBulletsCount >= 2 || totalBulletsCount === 1)) {
          // Partial/adjacent technical responsibility without sub-period dates: conservative proportional credit
          adjacentTechMonths += Math.round(months * techRatio);
        }
      }

      if (exp.startYear) {
        const sY = exp.startYear;
        const eY = exp.isCurrent ? 2026 : (exp.endYear ?? exp.startYear);
        for (const prev of seenIntervals) {
          if (sY < prev.end && eY > prev.start && factType === 'PROFESSIONAL_EMPLOYMENT') {
            overlappingDateFlags.push(
              `Overlapping employment dates: "${roleTitle}" (${sY}-${eY}) overlaps "${prev.label}" (${prev.start}-${prev.end}).`
            );
          }
        }
        seenIntervals.push({ start: sY, end: eY, label: `${roleTitle} @ ${companyName}` });
      }
    }

    const factId = `fact_${++factCounter}`;
    if (exp.id) entryIdToFactId.set(exp.id, factId);

    const expLoc = toSpan(
      resumeSource,
      companyName || roleTitle || exp.bullets[0]?.rawText || rawHeader,
      undefined,
      exp.charStart
    );

    const isFreelanceText = /\b(?:freelance|freelancer|independent\s+consultant|self[\s-]*employed|upwork|fiverr)\b/i.test(
      `${roleTitle} ${companyName} ${exp.bullets.map(b => b.rawText).join(' ')}`
    );
    const workContext: WorkUnitContextType =
      factType === 'INTERNSHIP'
        ? 'INTERNSHIP'
        : factType === 'RESEARCH'
          ? 'RESEARCH'
          : isFreelanceText || empType === 'FREELANCE' || factType === 'CONTRACT'
            ? 'FREELANCING'
            : factType === 'TRAINING'
              ? 'COURSEWORK'
              : roleTitle || companyName
                ? 'EMPLOYMENT'
                : 'UNRESOLVED';

    const wuId = `wu_${computeDeterministicHash(`exp|${factType}|${companyName.toLowerCase()}|${roleTitle.toLowerCase()}|${durationText.toLowerCase()}|${blockId}`)}`;
    factIdToWorkUnitId.set(factId, wuId);
    factIdToContextType.set(factId, workContext);

    const wuAmbiguity: string[] = [];
    if (!companyName) wuAmbiguity.push('Organization not explicitly stated in source.');
    if (!roleTitle) wuAmbiguity.push('Role title not explicitly stated in source.');
    if (!durationText) wuAmbiguity.push('Date range not explicitly stated in source.');

    workUnits.push({
      work_unit_id: wuId,
      document_id: resumeSource.documentId,
      candidate_id: candidateId,
      evaluation_id: options?.evaluationId,
      fact_id: factId,
      label: roleTitle && companyName ? `${roleTitle} at ${companyName}` : roleTitle || companyName || rawHeader,
      context_type: workContext,
      organization: companyName || null,
      role: roleTitle || null,
      start_year: exp.startYear ?? null,
      end_year: exp.endYear ?? null,
      is_current: Boolean(exp.isCurrent),
      date_range: durationText || null,
      source_location: expLoc,
      fact_ids: [factId],
      classification_status:
        workContext === 'UNRESOLVED' ? 'UNRESOLVED' : !roleTitle && !companyName ? 'AMBIGUOUS' : 'CLASSIFIED',
      ambiguity_diagnostics: wuAmbiguity,
    });

    facts.push({
      fact_id: factId,
      block_id: blockId,
      candidate_id: candidateId,
      fact_type: factType,
      organization: companyName || undefined,
      role_title: roleTitle || undefined,
      employment_type: empType,
      date_range: durationText || undefined,
      duration_months: months,
      is_duplicate_block: isDup,
      duplicate_status: isDup ? 'EXACT_DUPLICATE' : 'UNIQUE',
      duplicate_of_block_id: existingBlock,
      total_bullets: exp.bullets.length,
      bullet_texts: exp.bullets.map(b => b.rawText),
      validation_status: roleTitle || companyName ? 'VALIDATED' : 'UNRESOLVED',
      source_quote: rawHeader,
      source_location: expLoc,
    });

    // Preserve nested projects inside employment (linked via parent_fact_id)
    for (const b of exp.bullets) {
      const nestedProjMatch = b.rawText.match(/^(?:[-•*]\s*)?(?:project|key\s+project|initiative)\s*:\s*(.+)$/i);
      if (nestedProjMatch) {
        const npTitle = nestedProjMatch[1].trim();
        const npHash = computeDeterministicHash(`nested_proj|${factId}|${npTitle.toLowerCase()}`);
        const npBlockId = `blk_proj_${npHash}`;
        const npFactId = `fact_${++factCounter}`;
        const npLoc = toSpan(resumeSource, b.rawText, undefined, exp.charStart);
        const npWuId = `wu_${npHash}`;
        factIdToWorkUnitId.set(npFactId, npWuId);
        factIdToContextType.set(npFactId, 'PERSONAL_PROJECT');
        workUnits.push({
          work_unit_id: npWuId,
          document_id: resumeSource.documentId,
          candidate_id: candidateId,
          evaluation_id: options?.evaluationId,
          fact_id: npFactId,
          label: npTitle,
          context_type: 'PERSONAL_PROJECT',
          organization: companyName || null,
          role: null,
          start_year: exp.startYear ?? null,
          end_year: exp.endYear ?? null,
          is_current: Boolean(exp.isCurrent),
          date_range: durationText || null,
          source_location: npLoc,
          fact_ids: [npFactId],
          classification_status: 'CLASSIFIED',
          ambiguity_diagnostics: [],
        });
        facts.push({
          fact_id: npFactId,
          block_id: npBlockId,
          parent_fact_id: factId,
          candidate_id: candidateId,
          fact_type: 'PERSONAL_PROJECT',
          organization: companyName || undefined,
          role_title: npTitle,
          is_duplicate_block: false,
          duplicate_status: 'UNIQUE',
          validation_status: 'VALIDATED',
          source_quote: b.rawText,
          source_location: npLoc,
        });
      }
    }
  }

  // 3. Project facts
  let personalProjCount = 0;
  let academicProjCount = 0;

  for (const proj of projectEntries) {
    const contentSig = `proj|${proj.title.toLowerCase()}|${proj.bullets.map(b => b.rawText.toLowerCase()).join(';')}`;
    const blockHash = computeDeterministicHash(contentSig);
    const blockId = `blk_proj_${blockHash}`;
    const existingBlock = seenBlockHashes.get(blockHash);
    const isDup = Boolean(existingBlock);
    if (isDup) duplicateBlockIds.push(blockId);
    else seenBlockHashes.set(blockHash, blockId);

    const projText = proj.bullets.map(b => b.rawText).join(' ');
    const origin = classifyProjectOrigin(proj.title, projText);
    const factType: ResumeFactType = origin === 'ACADEMIC_PROJECT' ? 'ACADEMIC_PROJECT' : 'PERSONAL_PROJECT';
    if (!isDup) {
      if (factType === 'ACADEMIC_PROJECT') academicProjCount++;
      else personalProjCount++;
    }

    const isOpenSource =
      /\b(?:open[\s-]?source|oss\s+contribut|pull\s+request|upstream\s+repo|merged\s+pr)\b/i.test(`${proj.title} ${projText}`);
    const isCoursework =
      /\b(?:coursework|lab\s+assignment|homework|semester\s+assignment|class\s+project)\b/i.test(`${proj.title} ${projText}`);
    const projContext: WorkUnitContextType = isOpenSource
      ? 'OPEN_SOURCE'
      : isCoursework
        ? 'COURSEWORK'
        : factType === 'ACADEMIC_PROJECT'
          ? 'ACADEMIC_PROJECT'
          : 'PERSONAL_PROJECT';

    const projFactId = `fact_${++factCounter}`;
    if (proj.id) entryIdToFactId.set(proj.id, projFactId);
    const projLoc = toSpan(resumeSource, proj.title, undefined, proj.charStart);
    const projWuId = `wu_${blockHash}`;
    factIdToWorkUnitId.set(projFactId, projWuId);
    factIdToContextType.set(projFactId, projContext);

    workUnits.push({
      work_unit_id: projWuId,
      document_id: resumeSource.documentId,
      candidate_id: candidateId,
      evaluation_id: options?.evaluationId,
      fact_id: projFactId,
      label: proj.title,
      context_type: projContext,
      organization: null,
      role: null,
      start_year: null,
      end_year: null,
      is_current: false,
      date_range: null,
      source_location: projLoc,
      fact_ids: [projFactId],
      classification_status: 'CLASSIFIED',
      ambiguity_diagnostics: [],
    });

    facts.push({
      fact_id: projFactId,
      block_id: blockId,
      candidate_id: candidateId,
      fact_type: factType,
      role_title: proj.title,
      is_duplicate_block: isDup,
      duplicate_status: isDup ? 'EXACT_DUPLICATE' : 'UNIQUE',
      duplicate_of_block_id: existingBlock,
      total_bullets: proj.bullets.length,
      bullet_texts: proj.bullets.map(b => b.rawText),
      validation_status: 'VALIDATED',
      source_quote: proj.title,
      source_location: projLoc,
    });
  }

  // 3b. Education, Certifications, Publications & Achievement facts (source-grounded)
  for (const sec of sections) {
    if (!sec.content.trim()) continue;
    let mappedType: ResumeFactType | null = null;
    if (sec.type === 'education') mappedType = 'EDUCATION';
    else if (sec.type === 'certifications') mappedType = 'CERTIFICATION';
    else if (sec.type === 'achievements') {
      mappedType = /\b(?:publications?|papers?|patents?|journals?|conferences?|proceedings)\b/i.test(sec.rawTitle + ' ' + sec.content)
        ? 'PUBLICATION'
        : /\b(?:research)\b/i.test(sec.rawTitle)
          ? 'RESEARCH'
          : 'ACHIEVEMENT';
    }
    if (!mappedType) continue;

    const secLines = sec.content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length >= 4);
    for (const sLine of secLines) {
      const cleanLine = sLine.replace(/^[-•*▪●]\s+/, '').trim();
      if (!cleanLine) continue;
      const bHash = computeDeterministicHash(`${mappedType}|${cleanLine.toLowerCase()}`);
      const bId = `blk_${mappedType.toLowerCase()}_${bHash}`;
      const existingB = seenBlockHashes.get(bHash);
      const isDupSec = Boolean(existingB);
      if (isDupSec) duplicateBlockIds.push(bId);
      else seenBlockHashes.set(bHash, bId);

      facts.push({
        fact_id: `fact_${++factCounter}`,
        block_id: bId,
        candidate_id: candidateId,
        fact_type: mappedType,
        role_title: cleanLine.slice(0, 120),
        is_duplicate_block: isDupSec,
        duplicate_status: isDupSec ? 'EXACT_DUPLICATE' : 'UNIQUE',
        duplicate_of_block_id: existingB,
        validation_status: 'VALIDATED',
        source_quote: cleanLine,
        source_location: toSpan(resumeSource, cleanLine, sec.sectionId, sec.charStart),
      });
    }
  }

  // Dedicated fact for skills-list-only claims (never attached to arbitrary employment/project work unit)
  let skillsListFactId: string | null = null;
  const ensureSkillsListFact = (): string => {
    if (skillsListFactId) return skillsListFactId;
    const fId = `fact_${++factCounter}`;
    const skSec = sections.find(s => s.type === 'skills');
    const skQuote = (skSec?.content || 'Skills Section').trim().slice(0, 200) || 'Skills Section';
    facts.push({
      fact_id: fId,
      block_id: `blk_skills_${computeDeterministicHash(skQuote)}`,
      candidate_id: candidateId,
      fact_type: 'SKILLS_LIST',
      is_duplicate_block: false,
      duplicate_status: 'UNIQUE',
      validation_status: 'VALIDATED',
      source_quote: skQuote,
      source_location: toSpan(resumeSource, skQuote, skSec?.sectionId, skSec?.charStart ?? 0),
    });
    skillsListFactId = fId;
    return fId;
  };

  // 4. Evidence records from structuredProfile with bullet-level & cross-section duplicate detection
  const seenEvidenceHashes = new Map<string, string>(); // section|quote hash -> block_id
  const seenNormalizedQuotes = new Map<string, string>(); // normalized quote -> first evidence_id
  const coveredBulletQuotes = new Set<string>();
  let evidenceSearchCursor = 0;
  for (const rec of structuredProfile.allEvidenceRecords) {
    const quote = rec.originalText.trim();
    if (!quote) continue;
    const normQuote = quote.toLowerCase().replace(/\s+/g, ' ').trim();
    coveredBulletQuotes.add(quote.toLowerCase());
    const evHash = computeDeterministicHash(`${rec.sourceSection}|${normQuote}`);
    const blockId = `blk_ev_${evHash}`;
    const isExactSecDup = seenEvidenceHashes.has(evHash);
    const firstCrossSecEvId = rec.sourceType !== 'SKILLS_SECTION' ? seenNormalizedQuotes.get(normQuote) : undefined;
    const isDup = isExactSecDup || Boolean(firstCrossSecEvId);
    if (isExactSecDup) duplicateBlockIds.push(blockId);
    else seenEvidenceHashes.set(evHash, blockId);
    if (!firstCrossSecEvId && rec.sourceType !== 'SKILLS_SECTION') {
      seenNormalizedQuotes.set(normQuote, rec.id);
    }
    if (isDup) duplicateBlockIds.push(blockId);
    else seenEvidenceHashes.set(evHash, blockId);

    const claimSupport =
      rec.isNegated || rec.negationSentiment === 'NEGATED_USAGE' || rec.negationSentiment === 'MIGRATED_AWAY'
        ? 'NEGATED'
        : rec.candidateContribution === 'ASSISTED_ACTIVITY'
          ? 'ASSISTED'
          : rec.sourceType === 'SKILLS_SECTION'
            ? 'LISTED_ONLY'
            : 'DEMONSTRATED';

    const provenance =
      rec.sourceType === 'INTERNSHIP'
        ? 'INTERNSHIP'
        : rec.sourceType === 'PERSONAL_PROJECT' || rec.sourceType === 'ACADEMIC_PROJECT' || rec.sourceType === 'HACKATHON' || rec.sourceType === 'OPEN_SOURCE'
          ? 'PROJECT'
          : rec.sourceType === 'SKILLS_SECTION'
            ? 'SKILLS_LIST'
            : rec.sourceType === 'COURSEWORK'
              ? 'EDUCATION'
              : rec.sourceType === 'CERTIFICATION'
                ? 'CERTIFICATION'
                : 'EXPERIENCE';

    const maturity =
      rec.environmentMaturity === 'PRODUCTION'
        ? 'PRODUCTION'
        : rec.environmentMaturity === 'STAGING'
          ? 'STAGING'
          : rec.environmentMaturity === 'PROTOTYPE' || rec.environmentMaturity === 'LOCAL' || rec.environmentMaturity === 'DEVELOPMENT'
            ? 'PROJECT'
            : rec.environmentMaturity === 'COURSEWORK_ENVIRONMENT' || rec.environmentMaturity === 'RESEARCH_ENVIRONMENT'
              ? 'COURSEWORK'
              : 'UNKNOWN';

    const attribution =
      rec.candidateContribution === 'OWNERSHIP' || rec.candidateContribution === 'ARCHITECTURE_DESIGN' || rec.candidateContribution === 'DIRECT_IMPLEMENTATION'
        ? 'DIRECT_OWNER'
        : rec.candidateContribution === 'ASSISTED_ACTIVITY' || rec.candidateContribution === 'SUPPORTING_CONTRIBUTION'
          ? 'TEAM_CONTRIBUTOR'
          : rec.candidateContribution === 'EVALUATION_ONLY' || rec.candidateContribution === 'FAMILIARITY_ONLY'
            ? 'OBSERVER'
            : 'UNKNOWN';

    const matchedEntryFactId = rec.entryId ? entryIdToFactId.get(rec.entryId) : undefined;
    const resolvedFactId =
      matchedEntryFactId ||
      (rec.sourceType === 'SKILLS_SECTION'
        ? ensureSkillsListFact()
        : facts.find(f => f.fact_type === 'EDUCATION' || f.fact_type === 'CERTIFICATION')?.fact_id ||
          ensureSkillsListFact());
    const resolvedWorkUnitId = matchedEntryFactId ? (factIdToWorkUnitId.get(matchedEntryFactId) ?? null) : null;
    const resolvedContextType: WorkUnitContextType =
      rec.sourceType === 'SKILLS_SECTION'
        ? 'UNRESOLVED'
        : rec.sourceType === 'OPEN_SOURCE'
          ? 'OPEN_SOURCE'
          : rec.sourceType === 'COURSEWORK'
            ? 'COURSEWORK'
            : rec.sourceType === 'CERTIFICATION'
              ? 'CERTIFICATION'
              : (matchedEntryFactId ? factIdToContextType.get(matchedEntryFactId) : undefined) ||
                (rec.sourceType === 'INTERNSHIP'
                  ? 'INTERNSHIP'
                  : rec.sourceType === 'ACADEMIC_PROJECT'
                    ? 'ACADEMIC_PROJECT'
                    : rec.sourceType === 'PERSONAL_PROJECT'
                      ? 'PERSONAL_PROJECT'
                      : 'UNRESOLVED');

    const evSpan = toSpan(resumeSource, quote, undefined, isDup ? evidenceSearchCursor : 0);
    if (!isDup && evSpan.charEnd > evidenceSearchCursor) {
      evidenceSearchCursor = evSpan.charEnd;
    }

    const kbResolved = resolveSkillsViaGovernedKb(quote, kb, rec.competencyIds, rec.matchedTerminology);
    const unmappedTerms = extractUnmappedTerminology(quote, new Set(kbResolved.matchedPhrases.map(t => t.toLowerCase())));
    const isExactInRaw =
      evSpan.matchKind === 'EXACT' &&
      (!resumeSource.rawExtractedText || resumeSource.rawExtractedText.includes(quote));
    const quoteValidity: ResumeEvidenceEntry['quote_validity'] = isExactInRaw
      ? 'EXACT_QUOTE'
      : evSpan.matchKind
        ? 'NORMALIZED_QUOTE'
        : 'UNVERIFIED';
    const limitations = buildEvidenceLimitations({
      claimSupport,
      contextType: resolvedContextType,
      attribution,
      quoteValidity,
      workUnitId: resolvedWorkUnitId,
    });
    const dupOfEvId = firstCrossSecEvId ?? (isExactSecDup ? seenEvidenceHashes.get(evHash) ?? null : null);

    evidence.push({
      evidence_id: rec.id,
      document_id: resumeSource.documentId,
      fact_id: resolvedFactId,
      work_unit_id: resolvedWorkUnitId,
      candidate_id: candidateId,
      block_id: blockId,
      canonical_skill_ids: kbResolved.canonicalIds,
      matched_phrases: kbResolved.matchedPhrases,
      quote_validity: quoteValidity,
      claim_support: claimSupport,
      provenance,
      context_type: resolvedContextType,
      maturity,
      attribution,
      independent_verification: /\d/.test(quote) ? 'VERIFIED_BY_OUTCOME' : 'SELF_REPORTED',
      raw_claim: quote,
      demonstrated_action: extractDemonstratedAction(quote),
      extraction_method: rec.sourceType === 'SKILLS_SECTION' ? 'SKILLS_SECTION' : 'STRUCTURED_PROFILE',
      evidence_limitations: limitations,
      resolution_status:
        kbResolved.canonicalIds.length > 0
          ? 'RESOLVED'
          : unmappedTerms.length > 0
            ? 'PROVISIONAL'
            : 'UNRESOLVED',
      source_quote: quote,
      source_location: evSpan,
      unmapped_terms: unmappedTerms.length > 0 ? unmappedTerms : undefined,
      duplicate_status: isDup ? 'EXACT_DUPLICATE' : 'UNIQUE',
      duplicate_of_evidence_id: dupOfEvId,
      duplicate_reason: isDup
        ? firstCrossSecEvId
          ? 'Repeated identical statement across resume sections.'
          : 'Duplicate block within same section.'
        : null,
      is_duplicate: isDup,
    });

    evidenceAssessments.push({
      assessment_id: `assess_${rec.id}`,
      evidence_id: rec.id,
      work_unit_id: resolvedWorkUnitId,
      extraction_confidence: resumeSource.extractionConfidence,
      ownership_attribution: attribution,
      evidence_strength: claimSupport,
      verification_status: /\d/.test(quote) ? 'OUTCOME_CLAIMED' : 'SELF_REPORTED',
      evidence_limitations: limitations,
      source_integrity: quoteValidity,
    });
  }

  // 4b. Preserve employment/project statements containing unknown/unfamiliar terms or KB-pack skills
  let unmappedEvCounter = 0;
  for (const exp of experienceEntries) {
    const parentFactId = exp.id ? entryIdToFactId.get(exp.id) : undefined;
    if (!parentFactId) continue;
    const parentWuId = factIdToWorkUnitId.get(parentFactId) ?? null;
    const parentCtx = factIdToContextType.get(parentFactId) || 'EMPLOYMENT';
    for (const b of exp.bullets) {
      const cleanQuote = b.rawText.replace(/^[-•*▪●]\s+/, '').trim();
      if (!cleanQuote || coveredBulletQuotes.has(cleanQuote.toLowerCase())) continue;
      const normClean = cleanQuote.toLowerCase().replace(/\s+/g, ' ').trim();
      const kbResolved = resolveSkillsViaGovernedKb(cleanQuote, kb, [], []);
      const unmapped = extractUnmappedTerminology(cleanQuote, new Set(kbResolved.matchedPhrases.map(p => p.toLowerCase())));
      const evHash = computeDeterministicHash(`unmapped_exp|${parentFactId}|${normClean}`);
      const blockId = `blk_ev_${evHash}`;
      const isExactSecDup = seenEvidenceHashes.has(evHash);
      const firstCrossEvId = seenNormalizedQuotes.get(normClean);
      const isDup = isExactSecDup || Boolean(firstCrossEvId);
      const evId = `ev_unmapped_${++unmappedEvCounter}`;
      if (!isExactSecDup) seenEvidenceHashes.set(evHash, blockId);
      if (!firstCrossEvId) seenNormalizedQuotes.set(normClean, evId);

      const claimSup: ResumeEvidenceEntry['claim_support'] = b.isNegated ? 'NEGATED' : 'DEMONSTRATED';
      const quoteVal: ResumeEvidenceEntry['quote_validity'] = resumeText.includes(cleanQuote) ? 'EXACT_QUOTE' : 'NORMALIZED_QUOTE';
      const limits = buildEvidenceLimitations({
        claimSupport: claimSup,
        contextType: parentCtx,
        attribution: 'UNKNOWN',
        quoteValidity: quoteVal,
        workUnitId: parentWuId,
      });

      evidence.push({
        evidence_id: evId,
        document_id: resumeSource.documentId,
        fact_id: parentFactId,
        work_unit_id: parentWuId,
        candidate_id: candidateId,
        block_id: blockId,
        canonical_skill_ids: kbResolved.canonicalIds,
        matched_phrases: kbResolved.matchedPhrases,
        quote_validity: quoteVal,
        claim_support: claimSup,
        provenance: exp.employmentType === 'INTERNSHIP' ? 'INTERNSHIP' : 'EXPERIENCE',
        context_type: parentCtx,
        maturity: 'UNKNOWN',
        attribution: 'UNKNOWN',
        independent_verification: /\d/.test(cleanQuote) ? 'VERIFIED_BY_OUTCOME' : 'SELF_REPORTED',
        raw_claim: cleanQuote,
        demonstrated_action: extractDemonstratedAction(cleanQuote),
        extraction_method: 'UNMAPPED_STATEMENT',
        evidence_limitations: limits,
        resolution_status:
          kbResolved.canonicalIds.length > 0
            ? 'RESOLVED'
            : unmapped.length > 0
              ? 'PROVISIONAL'
              : 'UNRESOLVED',
        source_quote: cleanQuote,
        source_location: toSpan(resumeSource, cleanQuote, undefined, exp.charStart),
        unmapped_terms: unmapped.length > 0 ? unmapped : undefined,
        duplicate_status: isDup ? 'EXACT_DUPLICATE' : 'UNIQUE',
        duplicate_of_evidence_id: firstCrossEvId ?? null,
        duplicate_reason: isDup ? 'Repeated statement across resume sections.' : null,
        is_duplicate: isDup,
      });

      evidenceAssessments.push({
        assessment_id: `assess_${evId}`,
        evidence_id: evId,
        work_unit_id: parentWuId,
        extraction_confidence: resumeSource.extractionConfidence,
        ownership_attribution: 'UNKNOWN',
        evidence_strength: claimSup,
        verification_status: /\d/.test(cleanQuote) ? 'OUTCOME_CLAIMED' : 'SELF_REPORTED',
        evidence_limitations: limits,
        source_integrity: quoteVal,
      });
    }
  }

  // 4c. Capture Summary/Profile claims:
  //   - Duration-only claims -> SUMMARY_DURATION_CLAIM fact + SUMMARY provenance + LISTED_ONLY (never demonstrated proficiency/metric)
  //   - Technical/quantified achievements -> SUMMARY provenance + DEMONSTRATED (eligible, deduplicated against stronger work-unit records)
  let summaryEvCounter = 0;
  for (const sec of sections) {
    if (sec.type !== 'summary' || !sec.content.trim()) continue;
    const sumLines = sec.content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length >= 8);
    for (const sLine of sumLines) {
      const cleanQuote = sLine.replace(/^[-•*▪●]\s+/, '').trim();
      if (!cleanQuote) continue;
      const normClean = cleanQuote.toLowerCase().replace(/\s+/g, ' ').trim();
      const firstCrossEvId = seenNormalizedQuotes.get(normClean);
      const isRepeatedAcrossSections = Boolean(firstCrossEvId) || coveredBulletQuotes.has(cleanQuote.toLowerCase());
      const hasDurationClaim = /\b\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?|months?|mos?)\s+(?:of\s+)?(?:[a-zA-Z0-9+#./,&-]+\s+){0,8}experience\b/i.test(cleanQuote);
      const kbResolved = resolveSkillsViaGovernedKb(cleanQuote, kb, [], []);
      const hasActionOrMetric =
        /\d/.test(cleanQuote) ||
        extractDemonstratedAction(cleanQuote) !== null;
      const isLegitimateAchievement = !hasDurationClaim && hasActionOrMetric && (kbResolved.canonicalIds.length > 0 || /\d/.test(cleanQuote));

      if (!isRepeatedAcrossSections && !hasDurationClaim && !isLegitimateAchievement) continue;

      const evHash = computeDeterministicHash(`summary|${normClean}`);
      const blockId = `blk_ev_${evHash}`;
      const evId = `ev_summary_${++summaryEvCounter}`;
      const quoteVal: ResumeEvidenceEntry['quote_validity'] = resumeText.includes(cleanQuote) ? 'EXACT_QUOTE' : 'NORMALIZED_QUOTE';
      const claimSup: ResumeEvidenceEntry['claim_support'] =
        hasDurationClaim || isRepeatedAcrossSections ? 'LISTED_ONLY' : 'DEMONSTRATED';
      const limits = buildEvidenceLimitations({
        claimSupport: claimSup,
        contextType: 'UNRESOLVED',
        attribution: 'UNKNOWN',
        quoteValidity: quoteVal,
        workUnitId: null,
      });
      if (!limits.includes('summary_section_claim')) limits.push('summary_section_claim');
      const summarySpan = toSpan(resumeSource, cleanQuote, sec.sectionId, sec.charStart);

      let summaryFactId = ensureSkillsListFact();
      if (!isRepeatedAcrossSections && hasDurationClaim) {
        const durMatch = cleanQuote.match(/\b(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\b/i);
        const mosMatch = cleanQuote.match(/\b(\d+)\s*\+?\s*(?:months?|mos?)\b/i);
        const claimedMos = durMatch ? Math.round(parseFloat(durMatch[1]) * 12) : mosMatch ? parseInt(mosMatch[1], 10) : undefined;
        summaryFactId = `fact_${++factCounter}`;
        facts.push({
          fact_id: summaryFactId,
          block_id: `blk_sum_dur_${evHash}`,
          candidate_id: candidateId,
          fact_type: 'SUMMARY_DURATION_CLAIM',
          duration_months: claimedMos,
          is_duplicate_block: false,
          duplicate_status: 'UNIQUE',
          validation_status: 'VALIDATED',
          source_quote: cleanQuote,
          source_location: summarySpan,
        });
      }

      evidence.push({
        evidence_id: evId,
        document_id: resumeSource.documentId,
        fact_id: summaryFactId,
        work_unit_id: null,
        candidate_id: candidateId,
        block_id: blockId,
        canonical_skill_ids: kbResolved.canonicalIds,
        matched_phrases: kbResolved.matchedPhrases,
        quote_validity: quoteVal,
        claim_support: claimSup,
        provenance: isRepeatedAcrossSections ? 'ACHIEVEMENT' : 'SUMMARY',
        context_type: 'UNRESOLVED',
        maturity: 'UNKNOWN',
        attribution: 'UNKNOWN',
        independent_verification: /\d/.test(cleanQuote) && !hasDurationClaim ? 'VERIFIED_BY_OUTCOME' : 'SELF_REPORTED',
        raw_claim: cleanQuote,
        demonstrated_action: extractDemonstratedAction(cleanQuote),
        extraction_method: 'UNMAPPED_STATEMENT',
        evidence_limitations: limits,
        resolution_status: kbResolved.canonicalIds.length > 0 ? 'RESOLVED' : 'UNRESOLVED',
        source_quote: cleanQuote,
        source_location: summarySpan,
        duplicate_status: isRepeatedAcrossSections ? 'EXACT_DUPLICATE' : 'UNIQUE',
        duplicate_of_evidence_id: firstCrossEvId ?? null,
        duplicate_reason: isRepeatedAcrossSections ? 'Repeated identical statement across resume sections.' : null,
        is_duplicate: isRepeatedAcrossSections,
      });

      evidenceAssessments.push({
        assessment_id: `assess_${evId}`,
        evidence_id: evId,
        work_unit_id: null,
        extraction_confidence: resumeSource.extractionConfidence,
        ownership_attribution: 'UNKNOWN',
        evidence_strength: claimSup,
        verification_status: /\d/.test(cleanQuote) && !hasDurationClaim ? 'OUTCOME_CLAIMED' : 'SELF_REPORTED',
        evidence_limitations: limits,
        source_integrity: quoteVal,
      });
    }
  }

  const experienceSummary: ExperienceCategorySummary = {
    total_professional_experience_months: totalProfMonths,
    relevant_professional_experience_months: relevantProfMonths,
    adjacent_technical_experience_months: adjacentTechMonths,
    internship_experience_months: internshipMonths,
    contract_experience_months: contractMonths,
    apprenticeship_experience_months: apprenticeshipMonths,
    training_experience_months: trainingMonths,
    personal_project_experience_count: personalProjCount,
    academic_project_experience_count: academicProjCount,
    overlapping_date_flags: overlappingDateFlags,
    inconsistent_duration_flags: inconsistentDurationFlags,
  };

  return ResumeFactLedgerSchema.parse({
    ledger_id: `resume_ledger_${resumeSource.documentHash}`,
    resume_document_id: resumeSource.documentId,
    resume_hash: resumeSource.documentHash,
    evaluation_id: options?.evaluationId,
    candidate_id: candidateId,
    candidate_profile_id: options?.candidateProfileId ?? null,
    candidate_name: candidateName,
    identity_resolution_status: identityResolutionStatus,
    contact_location: contactLocation,
    identity_conflicts: identityConflicts,
    facts,
    work_units: workUnits,
    evidence,
    evidence_assessments: evidenceAssessments,
    experience_summary: experienceSummary,
    duplicate_block_ids: Array.from(new Set(duplicateBlockIds)),
    version: RESUME_FACT_LEDGER_VERSION,
  });
}
