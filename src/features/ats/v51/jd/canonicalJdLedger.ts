// ============================================================
// HireFlow V5.1 P0 — Phase 2: Canonical JD Extraction & Requirement Ledger
// Source-grounded JD extraction into one authoritative CanonicalJdLedger.
// Never injects role-archetype defaults, never drops unknown explicit skills,
// never converts responsibilities/context into mandatory skills.
// ============================================================

import {
  getDefaultKnowledgeGovernanceRegistry,
  KnowledgeGovernanceRegistry,
} from '../knowledge/knowledgeGovernance';
import {
  CanonicalJdLedger,
  CanonicalJdLedgerSchema,
  CanonicalJdRequirement,
  LogicalOperatorType,
  RequirementCategory,
  RequirementLogicNode,
  RequirementPriority,
  SourceDocumentRecord,
  SourceLocationSpan,
  SourceOrigin,
} from '../types';
import { locateQuoteInSource } from '../source/sourceDocumentLedger';
import {
  detectAmbiguousBooleanExpression,
  parseAtLeastNPrefix,
  parseNestedBooleanExpression,
} from './requirementLogicEngine';

export const CANONICAL_JD_LEDGER_VERSION = 'v5.1.0-jd-ledger';

const NICE_CLAUSE_REGEX = /\b(?:nice[\s-]*to[\s-]*have|preferred|bonus|plus|good[\s-]*to[\s-]*have|optional|desired|desirable|preferably)\b/i;
const MUST_CLAUSE_REGEX = /\b(?:must[\s-]*have|required|mandatory|minimum|essential)\b/i;
const EXPLICIT_NOT_REGEX = /\b(?:not\s+required|no\s+[a-z0-9+#.\s]+\s+required|excluding|do\s+not\s+need)\b/i;
const EDUCATION_REGEX = /\b(?:bachelor'?s?|master'?s?|phd|doctorate|b\.?tech|b\.?e\.?|m\.?tech|b\.?s\.?|m\.?s\.?|degree)\b/i;
const EXPERIENCE_YEARS_REGEX = /\b(?:(?:\d+(?:\s*[-–—to]+\s*\d+)?\+?)\s*(?:years?|yrs?|months?|mos?)\s*(?:(?:of|in)\s+)?(?:[a-zA-Z0-9+#./,&-]+\s+){0,6}(?:experience|exp|working\s+in)|experience\s+with\s+.{1,60}?\bfor\s+(?:at\s+least\s+)?\d+\+?\s*(?:years?|yrs?|months?|mos?))\b/i;
const AMBIGUOUS_EXPERIENCE_REGEX = /\b(?:combined\s+education|followed\s+by\s+\d+\s+years?|including\s+unrelated\s+roles)\b/i;
const ELIGIBILITY_REGEX = /\b(?:work\s+authorization|citizen(?:ship)?|visa|clearance|eligible\s+to\s+work|graduating\s+in|cgpa|gpa)\b/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSpanForLine(
  source: SourceDocumentRecord,
  lineText: string,
  lineIdx: number,
  sectionId?: string,
  sectionType?: string
): SourceLocationSpan {
  const located = locateQuoteInSource(source, lineText);
  if (located) return located;
  return {
    documentId: source.documentId,
    page: 1,
    sectionId,
    sectionPath: sectionType ? [sectionType] : [],
    lineStart: lineIdx + 1,
    lineEnd: lineIdx + 1,
    charStart: 0,
    charEnd: lineText.length,
  };
}

interface ExtractedSkillToken {
  canonical_skill_id: string;
  normalized_name: string;
  raw_phrase: string;
  is_provisional: boolean;
}

/**
 * Extracts explicit skill tokens from a clause using governed KB + provisional preservation
 * for capitalized/technical unknown terms.
 */
function extractExplicitSkillTokens(
  clause: string,
  kb: KnowledgeGovernanceRegistry
): ExtractedSkillToken[] {
  const found: ExtractedSkillToken[] = [];
  const seenIds = new Set<string>();
  const claimedLowerPhrases = new Set<string>();

  // 1. Match known unified KB skills under strict ambiguity & case/context governance
  // Uses pre-sorted deterministic alias index with precompiled regexes & ASCII prefilter
  for (const { entry: { alias, id, canonical }, matchedText } of kb.findMatchingAliasPairs(clause)) {
    if (seenIds.has(id)) continue;
    const lowerMatched = matchedText.toLowerCase();
    // Prevent duplicate requirements claiming the exact same source phrase (e.g., caching vs caching_strategies)
    if (claimedLowerPhrases.has(lowerMatched)) continue;
    if (!kb.isAliasMatchValidInContext(alias, clause, id)) continue;
    seenIds.add(id);
    claimedLowerPhrases.add(lowerMatched);
    found.push({
      canonical_skill_id: id,
      normalized_name: canonical,
      raw_phrase: matchedText,
      is_provisional: false,
    });
  }

  // 2. Preserve unknown explicit technical terms when clause lists concrete technologies
  // e.g. "Experience with ZigzagDB, QuantumFlow" or "Must know FooLang"
  const stripped = clause
    .replace(/^[-•*▪●]\s*/, '')
    .replace(/^(?:required|mandatory|must[\s-]*have|preferred|nice[\s-]*to[\s-]*have|skills?|technologies|experience\s+with|proficiency\s+in|knowledge\s+of)\s*[:\-]?\s*/i, '');

  const candidateChunks = stripped
    .split(/\s*(?:,|\/|\band\b|\bor\b|;)\s*/i)
    .map(c => c.trim())
    .filter(c => c.length >= 2 && c.length <= 45);

  const PROSE_STOP = new Set([
    'experience', 'knowledge', 'skills', 'understanding', 'ability', 'strong',
    'solid', 'good', 'excellent', 'fundamentals', 'basics', 'concepts', 'principles',
    'engineering', 'development', 'software', 'backend', 'frontend', 'systems',
    'applications', 'services', 'testing', 'debugging', 'required', 'preferred',
    'mandatory', 'optional', 'minimum', 'years', 'degree', 'bachelor', 'master',
    'with', 'using', 'including', 'such', 'like', 'the', 'and', 'for', 'from',
  ]);

  for (const chunk of candidateChunks) {
    const cleanChunk = chunk.replace(/[().:;]+$/g, '').trim();
    if (!cleanChunk) continue;
    const lower = cleanChunk.toLowerCase();
    if (PROSE_STOP.has(lower)) continue;
    // Only capture as provisional if it wasn't already matched by a known skill
    // AND looks like a technical identifier (CamelCase, PascalCase, contains digits/+#/., or ALLCAPS acronym >= 2)
    const alreadyCovered = found.some(f => {
      const fRaw = f.raw_phrase.toLowerCase();
      const fNorm = f.normalized_name.toLowerCase();
      if (fRaw === lower || fNorm === lower || lower.includes(fRaw)) return true;
      // Suppress provisional sub-tokens extracted from inside matched slash/compound terms (e.g. "CI" inside "CI/CD")
      const subTokens = fRaw.split(/[\/\s-]+/).filter(Boolean);
      return subTokens.includes(lower);
    });
    if (alreadyCovered) continue;

    const looksTechnical =
      /[A-Z][a-z]+[A-Z]/.test(cleanChunk) || // CamelCase / PascalCase like ZigzagDB, GraphQL
      /^[A-Z]{2,}[0-9]*$/.test(cleanChunk) || // Acronym like gRPC, SIMD, CUDA
      /[+#.]/.test(cleanChunk) || // C++, F#, Node.js
      /^[A-Za-z]+(?:DB|SQL|JS|TS|ML|AI|OS|VM|UI|API)$/i.test(cleanChunk) ||
      (/^[A-Z][A-Za-z0-9_-]{2,}$/.test(cleanChunk) && /^[-•*▪●]/.test(clause.trim())); // Standalone capitalized bullet item like "- Qiskit"

    if (looksTechnical) {
      const resolved = kb.resolveExplicitPhrase(cleanChunk, clause);
      if (!seenIds.has(resolved.canonical_skill_id)) {
        seenIds.add(resolved.canonical_skill_id);
        found.push({
          canonical_skill_id: resolved.canonical_skill_id,
          normalized_name: resolved.canonical_name,
          raw_phrase: cleanChunk,
          is_provisional: resolved.is_provisional,
        });
      }
    }
  }

  return found;
}

function splitOrTokens(clause: string): string[] {
  return clause
    .split(/\s+(?:or|\/)\s+/i)
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * Extracts a CanonicalJdLedger from an ingested JD SourceDocumentRecord.
 */
export function buildCanonicalJdLedger(
  jdSource: SourceDocumentRecord,
  kb: KnowledgeGovernanceRegistry = new KnowledgeGovernanceRegistry()
): CanonicalJdLedger {
  const lines = jdSource.extractedText.split('\n');
  const requirements: CanonicalJdRequirement[] = [];
  const astRoots: RequirementLogicNode[] = [];
  const provisionalConcepts: CanonicalJdLedger['provisional_concepts'] = [];

  let reqCounter = 0;
  let groupCounter = 0;
  let activeSectionType = 'preamble';
  let activeSectionId = jdSource.sectionHierarchy[0]?.sectionId;
  let currentParentReqId: string | null = null;
  let currentParentNode: RequirementLogicNode | null = null;

  // Detect role title & level from top lines
  let roleTitle = 'Software Engineer';
  let detectedLevel: CanonicalJdLedger['detected_level'];
  let detectedYears: number | undefined;

  for (const rawLine of lines.slice(0, 12)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const labeled = trimmed.match(/^(?:position|role|job\s*title|title)\s*[:\-]\s*(.+)$/i);
    if (labeled && labeled[1]) {
      roleTitle = labeled[1].trim();
      break;
    }
    if (
      !/^(?:job\s*description|about|company|location|requirements?|qualifications?|responsibilities)/i.test(trimmed) &&
      trimmed.length <= 100 &&
      !trimmed.endsWith('.')
    ) {
      roleTitle = trimmed.replace(/^#{1,6}\s+/, '').trim();
      break;
    }
  }

  const lowerAll = jdSource.extractedText.toLowerCase();
  if (/\b(?:staff|principal|lead|architect)\b/i.test(roleTitle)) detectedLevel = 'lead';
  else if (/\b(?:senior|sr\.?)\b/i.test(roleTitle)) detectedLevel = 'senior';
  else if (/\b(?:mid[\s-]*level|intermediate)\b/i.test(roleTitle)) detectedLevel = 'mid';
  else if (/\b(?:entry[\s-]*level|junior|fresher|associate|intern|graduate)\b/i.test(roleTitle)) detectedLevel = 'entry';

  const yrsMatch = jdSource.extractedText.match(/\b(\d+)\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp)\b/i);
  if (yrsMatch) detectedYears = parseInt(yrsMatch[1], 10);
  else if (/\b(?:fresher|entry[\s-]*level|intern|new\s*grad)\b/i.test(lowerAll)) detectedYears = 0;

  const seenReqKeys = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) {
      currentParentReqId = null;
      currentParentNode = null;
      continue;
    }

    // Check if this line starts a new section in sourceDocumentRecord
    const secStart = jdSource.sectionHierarchy.find(s => s.lineStart === i + 1);
    if (secStart) {
      activeSectionType = secStart.normalizedType;
      activeSectionId = secStart.sectionId;
      currentParentReqId = null;
      currentParentNode = null;
      continue;
    }

    // Skip title line if it was line 0
    if (i === 0 && trimmed.replace(/^#{1,6}\s+/, '').trim() === roleTitle) {
      continue;
    }

    const clauseId = `clause_${i + 1}`;
    const span = buildSpanForLine(jdSource, trimmed, i, activeSectionId, activeSectionType);

    // Non-scoreable contextual sections & metadata lines: never convert to mandatory skills!
    const isMetadataLine = /^(?:company|location|salary|compensation|department|team|employment\s+type|job\s+level|seniority|work\s+mode)\s*:/i.test(trimmed);
    if (
      isMetadataLine ||
      activeSectionType === 'contextual_information' ||
      activeSectionType === 'work_conditions'
    ) {
      const reqId = `req_${++reqCounter}`;
      requirements.push({
        requirement_id: reqId,
        jd_document_id: jdSource.documentId,
        jd_hash: jdSource.documentHash,
        clause_id: clauseId,
        source_quote: trimmed,
        source_location: span,
        canonical_skill_id: `context_${reqId}`,
        raw_skill_phrase: trimmed,
        normalized_name: trimmed,
        requirement_category:
          activeSectionType === 'work_conditions' ? 'WORK_CONDITION' : 'CONTEXTUAL_INFORMATION',
        requirement_priority: 'INFORMATIONAL',
        parent_requirement_id: null,
        group_id: null,
        logical_operator: 'LEAF',
        minimum_satisfied_count: 1,
        source_origin: 'EXPLICIT_JD',
        derivation_type: 'DIRECT_EXTRACTION',
        validation_status: 'VALIDATED',
        confidence: 1.0,
        scoreable: false,
        is_provisional_concept: false,
        version: CANONICAL_JD_LEDGER_VERSION,
      });
      continue;
    }

    // Responsibilities & Deliverables: preserve as RESPONSIBILITY/DELIVERABLE (never mandatory SKILL)
    if (activeSectionType === 'responsibilities' || activeSectionType === 'deliverables') {
      const reqId = `req_${++reqCounter}`;
      requirements.push({
        requirement_id: reqId,
        jd_document_id: jdSource.documentId,
        jd_hash: jdSource.documentHash,
        clause_id: clauseId,
        source_quote: trimmed,
        source_location: span,
        canonical_skill_id: `resp_${reqId}`,
        raw_skill_phrase: trimmed,
        normalized_name: trimmed,
        requirement_category: activeSectionType === 'deliverables' ? 'DELIVERABLE' : 'RESPONSIBILITY',
        requirement_priority: 'INFORMATIONAL',
        parent_requirement_id: null,
        group_id: null,
        logical_operator: 'LEAF',
        minimum_satisfied_count: 1,
        source_origin: 'EXPLICIT_RESPONSIBILITY',
        derivation_type: 'DIRECT_EXTRACTION',
        validation_status: 'VALIDATED',
        confidence: 1.0,
        scoreable: false,
        is_provisional_concept: false,
        version: CANONICAL_JD_LEDGER_VERSION,
      });
      continue;
    }

    // Determine priority from section + inline cues
    let priority: RequirementPriority =
      activeSectionType === 'preferred_skills' ? 'PREFERRED' : 'MANDATORY';
    let sourceOrigin: SourceOrigin =
      priority === 'PREFERRED' ? 'EXPLICIT_PREFERENCE' : 'EXPLICIT_JD';

    if (NICE_CLAUSE_REGEX.test(trimmed) && !MUST_CLAUSE_REGEX.test(trimmed)) {
      priority = 'PREFERRED';
      sourceOrigin = 'EXPLICIT_PREFERENCE';
    } else if (MUST_CLAUSE_REGEX.test(trimmed) && !NICE_CLAUSE_REGEX.test(trimmed)) {
      priority = 'MANDATORY';
      sourceOrigin = 'EXPLICIT_JD';
    }

    // Check for Parent header line ending with ":" followed by sub-bullets (e.g. "Software Testing and Debugging:" or "- Software Testing and Debugging:")
    const isIndentedOrSubBullet = /^\s{2,}[-•*]/.test(rawLine) || (!/^[-•*]/.test(trimmed) && currentParentReqId !== null);
    const nextLine = lines[i + 1] || '';
    const hasIndentedChildNext = /^\s{2,}[-•*]/.test(nextLine);
    if (trimmed.endsWith(':') && !trimmed.includes(',') && (!/^[-•*]/.test(trimmed) || hasIndentedChildNext)) {
      const parentLabel = trimmed.replace(/^[-•*▪●]\s*/, '').replace(/:$/, '').trim();
      const parentReqId = `req_${++reqCounter}`;
      const parentGroupId = `grp_${++groupCounter}`;
      const parentNode: RequirementLogicNode = {
        nodeId: parentGroupId,
        operator: 'PARENT_CHILD',
        requirementId: parentReqId,
        rawPhrase: parentLabel,
        normalizedName: parentLabel,
        children: [],
      };
      requirements.push({
        requirement_id: parentReqId,
        jd_document_id: jdSource.documentId,
        jd_hash: jdSource.documentHash,
        clause_id: clauseId,
        source_quote: trimmed,
        source_location: span,
        canonical_skill_id: `group_${parentLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        raw_skill_phrase: parentLabel,
        normalized_name: parentLabel,
        requirement_category: 'SKILL_GROUP',
        requirement_priority: priority,
        parent_requirement_id: null,
        group_id: parentGroupId,
        logical_operator: 'PARENT_CHILD',
        minimum_satisfied_count: 1,
        logic_ast: parentNode,
        source_origin: sourceOrigin,
        derivation_type: 'DIRECT_EXTRACTION',
        validation_status: 'VALIDATED',
        confidence: 1.0,
        scoreable: true,
        is_provisional_concept: false,
        version: CANONICAL_JD_LEDGER_VERSION,
      });
      astRoots.push(parentNode);
      currentParentReqId = parentReqId;
      currentParentNode = parentNode;
      continue;
    }

    // Check for ambiguous Boolean expressions (e.g., "Python or Java and SQL" without parens)
    const ambigCheck = detectAmbiguousBooleanExpression(trimmed);
    if (ambigCheck.ambiguous) {
      const reqId = `req_${++reqCounter}`;
      const unresolvedNode: RequirementLogicNode = {
        nodeId: `ast_${reqId}`,
        operator: 'UNRESOLVED',
        requirementId: reqId,
        rawPhrase: trimmed,
        unresolvedReason: ambigCheck.reason,
      };
      requirements.push({
        requirement_id: reqId,
        jd_document_id: jdSource.documentId,
        jd_hash: jdSource.documentHash,
        clause_id: clauseId,
        source_quote: trimmed,
        source_location: span,
        canonical_skill_id: `unresolved_${reqId}`,
        raw_skill_phrase: trimmed,
        normalized_name: trimmed,
        requirement_category: 'COMPOUND_SKILL',
        requirement_priority: priority,
        parent_requirement_id: isIndentedOrSubBullet ? currentParentReqId : null,
        group_id: null,
        logical_operator: 'UNRESOLVED',
        minimum_satisfied_count: 1,
        logic_ast: unresolvedNode,
        source_origin: sourceOrigin,
        derivation_type: 'DIRECT_EXTRACTION',
        validation_status: 'AMBIGUOUS',
        confidence: 0.5,
        scoreable: false,
        is_provisional_concept: false,
        version: CANONICAL_JD_LEDGER_VERSION,
      });
      astRoots.push(unresolvedNode);
      continue;
    }

    // Check EXPLICIT_NOT
    if (EXPLICIT_NOT_REGEX.test(trimmed)) {
      const skills = extractExplicitSkillTokens(trimmed, kb);
      for (const sk of skills) {
        const reqId = `req_${++reqCounter}`;
        const notNode: RequirementLogicNode = {
          nodeId: `ast_${reqId}`,
          operator: 'EXPLICIT_NOT',
          requirementId: reqId,
          canonicalSkillId: sk.canonical_skill_id,
          rawPhrase: sk.raw_phrase,
          normalizedName: sk.normalized_name,
        };
        requirements.push({
          requirement_id: reqId,
          jd_document_id: jdSource.documentId,
          jd_hash: jdSource.documentHash,
          clause_id: clauseId,
          source_quote: trimmed,
          source_location: span,
          canonical_skill_id: sk.canonical_skill_id,
          raw_skill_phrase: sk.raw_phrase,
          normalized_name: sk.normalized_name,
          requirement_category: 'SKILL',
          requirement_priority: 'INFORMATIONAL',
          parent_requirement_id: null,
          group_id: null,
          logical_operator: 'EXPLICIT_NOT',
          minimum_satisfied_count: 1,
          logic_ast: notNode,
          source_origin: sourceOrigin,
          derivation_type: 'DIRECT_EXTRACTION',
          validation_status: 'VALIDATED',
          confidence: 0.95,
          scoreable: false,
          is_provisional_concept: sk.is_provisional,
          version: CANONICAL_JD_LEDGER_VERSION,
        });
        astRoots.push(notNode);
      }
      continue;
    }

    // Check AT_LEAST_N
    const atLeastN = parseAtLeastNPrefix(trimmed);
    if (atLeastN) {
      const tokens = extractExplicitSkillTokens(atLeastN.remainder, kb);
      if (tokens.length > 0) {
        const groupId = `grp_${++groupCounter}`;
        const reqId = `req_${++reqCounter}`;
        const children: RequirementLogicNode[] = tokens.map((t, idx) => ({
          nodeId: `${groupId}_leaf_${idx}`,
          operator: 'LEAF',
          canonicalSkillId: t.canonical_skill_id,
          rawPhrase: t.raw_phrase,
          normalizedName: t.normalized_name,
        }));
        const ast: RequirementLogicNode = {
          nodeId: groupId,
          operator: 'AT_LEAST_N',
          minimumCount: atLeastN.minimumCount,
          requirementId: reqId,
          rawPhrase: trimmed,
          normalizedName: `At least ${atLeastN.minimumCount} of: ${tokens.map(t => t.normalized_name).join(', ')}`,
          children,
        };
        requirements.push({
          requirement_id: reqId,
          jd_document_id: jdSource.documentId,
          jd_hash: jdSource.documentHash,
          clause_id: clauseId,
          source_quote: trimmed,
          source_location: span,
          canonical_skill_id: groupId,
          raw_skill_phrase: trimmed,
          normalized_name: ast.normalizedName!,
          requirement_category: 'SKILL_GROUP',
          requirement_priority: priority,
          parent_requirement_id: isIndentedOrSubBullet ? currentParentReqId : null,
          group_id: groupId,
          logical_operator: 'AT_LEAST_N',
          minimum_satisfied_count: atLeastN.minimumCount,
          logic_ast: ast,
          source_origin: sourceOrigin,
          derivation_type: 'DIRECT_EXTRACTION',
          validation_status: 'VALIDATED',
          confidence: 0.95,
          scoreable: true,
          is_provisional_concept: tokens.some(t => t.is_provisional),
          version: CANONICAL_JD_LEDGER_VERSION,
        });
        astRoots.push(ast);
        continue;
      }
    }

    // Check parenthesized compound expressions (arbitrary nesting: "(A AND B) OR (C AND D)", "A AND (B OR C)", etc.)
    if (trimmed.includes('(') && trimmed.includes(')')) {
      const groupId = `grp_${++groupCounter}`;
      const nestedAst = parseNestedBooleanExpression(
        trimmed,
        seg =>
          extractExplicitSkillTokens(seg, kb).map(t => ({
            canonicalSkillId: t.canonical_skill_id,
            rawPhrase: t.raw_phrase,
            normalizedName: t.normalized_name,
            isProvisional: t.is_provisional,
          })),
        groupId
      );
      if (nestedAst && nestedAst.operator !== 'LEAF' && nestedAst.operator !== 'UNRESOLVED' && (nestedAst.children?.length || 0) >= 2) {
        const reqId = `req_${++reqCounter}`;
        nestedAst.requirementId = reqId;
        const collectLeafProvisional = (n: RequirementLogicNode): boolean =>
          n.operator === 'LEAF'
            ? n.canonicalSkillId?.startsWith('provisional_') ?? false
            : (n.children || []).some(collectLeafProvisional);

        requirements.push({
          requirement_id: reqId,
          jd_document_id: jdSource.documentId,
          jd_hash: jdSource.documentHash,
          clause_id: clauseId,
          source_quote: trimmed,
          source_location: span,
          canonical_skill_id: groupId,
          raw_skill_phrase: trimmed,
          normalized_name: nestedAst.normalizedName || trimmed,
          requirement_category: 'COMPOUND_SKILL',
          requirement_priority: priority,
          parent_requirement_id: isIndentedOrSubBullet ? currentParentReqId : null,
          group_id: groupId,
          logical_operator: nestedAst.operator,
          minimum_satisfied_count: nestedAst.children?.length || 1,
          logic_ast: nestedAst,
          source_origin: sourceOrigin,
          derivation_type: 'DIRECT_EXTRACTION',
          validation_status: 'VALIDATED',
          confidence: 0.96,
          scoreable: true,
          is_provisional_concept: collectLeafProvisional(nestedAst),
          version: CANONICAL_JD_LEDGER_VERSION,
        });
        astRoots.push(nestedAst);
        continue;
      }
    }

    // Check ANY_OF (OR / "/")
    const hasOr = /\s+(?:or|\/)\s+/i.test(trimmed);
    if (hasOr) {
      const parts = splitOrTokens(trimmed);
      const partSkills = parts.flatMap(p => extractExplicitSkillTokens(p, kb));
      const uniquePartSkills: ExtractedSkillToken[] = [];
      const seenPart = new Set<string>();
      for (const ps of partSkills) {
        if (!seenPart.has(ps.canonical_skill_id)) {
          seenPart.add(ps.canonical_skill_id);
          uniquePartSkills.push(ps);
        }
      }
      if (uniquePartSkills.length >= 2) {
        const groupId = `grp_${++groupCounter}`;
        const reqId = `req_${++reqCounter}`;
        const children: RequirementLogicNode[] = uniquePartSkills.map((t, idx) => ({
          nodeId: `${groupId}_leaf_${idx}`,
          operator: 'LEAF',
          canonicalSkillId: t.canonical_skill_id,
          rawPhrase: t.raw_phrase,
          normalizedName: t.normalized_name,
        }));
        const groupName = uniquePartSkills.map(t => t.normalized_name).join(' OR ');
        const ast: RequirementLogicNode = {
          nodeId: groupId,
          operator: 'ANY_OF',
          requirementId: reqId,
          rawPhrase: trimmed,
          normalizedName: groupName,
          children,
        };
        const dedupKey = `or:${uniquePartSkills.map(t => t.canonical_skill_id).sort().join('|')}`;
        if (!seenReqKeys.has(dedupKey)) {
          seenReqKeys.add(dedupKey);
          requirements.push({
            requirement_id: reqId,
            jd_document_id: jdSource.documentId,
            jd_hash: jdSource.documentHash,
            clause_id: clauseId,
            source_quote: trimmed,
            source_location: span,
            canonical_skill_id: groupId,
            raw_skill_phrase: trimmed,
            normalized_name: groupName,
            requirement_category: 'SKILL_GROUP',
            requirement_priority: priority,
            parent_requirement_id: isIndentedOrSubBullet ? currentParentReqId : null,
            group_id: groupId,
            logical_operator: 'ANY_OF',
            minimum_satisfied_count: 1,
            logic_ast: ast,
            source_origin: sourceOrigin,
            derivation_type: 'DIRECT_EXTRACTION',
            validation_status: 'VALIDATED',
            confidence: 0.98,
            scoreable: true,
            is_provisional_concept: uniquePartSkills.some(t => t.is_provisional),
            version: CANONICAL_JD_LEDGER_VERSION,
          });
          if (isIndentedOrSubBullet && currentParentNode) {
            currentParentNode.children = currentParentNode.children || [];
            currentParentNode.children.push(ast);
          } else {
            astRoots.push(ast);
          }
        }
        continue;
      }
    }

    // Standard single or comma/AND-separated skills
    const skills = extractExplicitSkillTokens(trimmed, kb);
    for (const sk of skills) {
      const dedupKey = `skill:${sk.canonical_skill_id}`;
      if (seenReqKeys.has(dedupKey)) {
        // If seen as PREFERRED earlier and now MANDATORY, promote priority
        const existing = requirements.find(r => r.canonical_skill_id === sk.canonical_skill_id);
        if (existing && existing.requirement_priority === 'PREFERRED' && priority === 'MANDATORY') {
          existing.requirement_priority = 'MANDATORY';
          existing.source_origin = 'EXPLICIT_JD';
          existing.source_quote = trimmed;
          existing.source_location = span;
        }
        continue;
      }
      seenReqKeys.add(dedupKey);

      const reqId = `req_${++reqCounter}`;
      const leafNode: RequirementLogicNode = {
        nodeId: `ast_${reqId}`,
        operator: 'LEAF',
        requirementId: reqId,
        canonicalSkillId: sk.canonical_skill_id,
        rawPhrase: sk.raw_phrase,
        normalizedName: sk.normalized_name,
      };
      const parentId = isIndentedOrSubBullet ? currentParentReqId : null;
      const isChildOfParent = parentId !== null;
      const req: CanonicalJdRequirement = {
        requirement_id: reqId,
        jd_document_id: jdSource.documentId,
        jd_hash: jdSource.documentHash,
        clause_id: clauseId,
        source_quote: trimmed,
        source_location: span,
        canonical_skill_id: sk.canonical_skill_id,
        raw_skill_phrase: sk.raw_phrase,
        normalized_name: sk.normalized_name,
        requirement_category: 'SKILL',
        requirement_priority: priority,
        parent_requirement_id: parentId,
        group_id: parentId ? currentParentNode?.nodeId || null : null,
        logical_operator: 'LEAF',
        minimum_satisfied_count: 1,
        logic_ast: leafNode,
        source_origin: sourceOrigin,
        derivation_type: sk.is_provisional ? 'DIRECT_EXTRACTION' : 'SEMANTIC_NORMALIZATION',
        validation_status: sk.is_provisional ? 'NEEDS_REVIEW' : 'VALIDATED',
        confidence: sk.is_provisional ? 0.75 : 1.0,
        // NEEDS_REVIEW provisional concepts & children of PARENT_CHILD groups are NOT independently scoreable
        scoreable: !sk.is_provisional && !isChildOfParent,
        is_provisional_concept: sk.is_provisional,
        requires_production_context: /\b(?:production|prod\s+environment|live\s+traffic|live\s+deployment)\b/i.test(trimmed),
        version: CANONICAL_JD_LEDGER_VERSION,
      };
      requirements.push(req);

      if (sk.is_provisional) {
        provisionalConcepts.push({
          concept_id: sk.canonical_skill_id,
          raw_phrase: sk.raw_phrase,
          source_quote: trimmed,
          clause_id: clauseId,
          review_status: 'UNMAPPED_PROVISIONAL',
        });
      }

      if (parentId && currentParentNode) {
        if (!sk.is_provisional) {
          currentParentNode.children = currentParentNode.children || [];
          currentParentNode.children.push(leafNode);
        }
      } else {
        astRoots.push(leafNode);
      }
    }

    // Also capture non-skill explicit requirements (Education, Experience, Eligibility)
    // Experience duration lines can co-occur with a skill mention (e.g. "5 years of hands-on cybersecurity experience")
    if (EXPERIENCE_YEARS_REGEX.test(trimmed) && skills.length > 0 && !EDUCATION_REGEX.test(trimmed)) {
      const isAmbiguousExp = AMBIGUOUS_EXPERIENCE_REGEX.test(trimmed);
      const reqId = `req_${++reqCounter}`;
      requirements.push({
        requirement_id: reqId,
        jd_document_id: jdSource.documentId,
        jd_hash: jdSource.documentHash,
        clause_id: clauseId,
        source_quote: trimmed,
        source_location: span,
        canonical_skill_id: `experience_${reqId}`,
        raw_skill_phrase: trimmed,
        normalized_name: trimmed,
        requirement_category: 'EXPERIENCE',
        requirement_priority: priority,
        parent_requirement_id: isIndentedOrSubBullet ? currentParentReqId : null,
        group_id: null,
        logical_operator: isAmbiguousExp ? 'UNRESOLVED' : 'LEAF',
        minimum_satisfied_count: 1,
        source_origin: sourceOrigin,
        derivation_type: 'DIRECT_EXTRACTION',
        validation_status: isAmbiguousExp ? 'AMBIGUOUS' : 'VALIDATED',
        confidence: isAmbiguousExp ? 0.5 : 0.95,
        scoreable: false,
        is_provisional_concept: false,
        version: CANONICAL_JD_LEDGER_VERSION,
      });
    }

    // OR preserve unrecognized explicit skill phrases (e.g. "Performance optimization", "Application debugging") as NEEDS_REVIEW
    if (skills.length === 0) {
      let category: RequirementCategory | null = null;
      if (ELIGIBILITY_REGEX.test(trimmed) || activeSectionType === 'eligibility') category = 'ELIGIBILITY';
      else if (EDUCATION_REGEX.test(trimmed) || activeSectionType === 'education') category = 'EDUCATION';
      else if (EXPERIENCE_YEARS_REGEX.test(trimmed) || activeSectionType === 'experience') category = 'EXPERIENCE';

      if (category) {
        const isAmbiguousExp = category === 'EXPERIENCE' && AMBIGUOUS_EXPERIENCE_REGEX.test(trimmed);
        const reqId = `req_${++reqCounter}`;
        requirements.push({
          requirement_id: reqId,
          jd_document_id: jdSource.documentId,
          jd_hash: jdSource.documentHash,
          clause_id: clauseId,
          source_quote: trimmed,
          source_location: span,
          canonical_skill_id: `${category.toLowerCase()}_${reqId}`,
          raw_skill_phrase: trimmed,
          normalized_name: trimmed,
          requirement_category: category,
          requirement_priority: priority,
          parent_requirement_id: isIndentedOrSubBullet ? currentParentReqId : null,
          group_id: null,
          logical_operator: isAmbiguousExp ? 'UNRESOLVED' : 'LEAF',
          minimum_satisfied_count: 1,
          source_origin: category === 'ELIGIBILITY' ? 'EXPLICIT_ELIGIBILITY' : sourceOrigin,
          derivation_type: 'DIRECT_EXTRACTION',
          validation_status: isAmbiguousExp ? 'AMBIGUOUS' : 'VALIDATED',
          confidence: isAmbiguousExp ? 0.5 : 0.95,
          scoreable: false,
          is_provisional_concept: false,
          version: CANONICAL_JD_LEDGER_VERSION,
        });
      } else if (
        (activeSectionType === 'mandatory_skills' || activeSectionType === 'preferred_skills') &&
        /^[-•*▪●]\s+/.test(trimmed)
      ) {
        const cleanPhrase = trimmed.replace(/^[-•*▪●]\s+/, '').replace(/[.:;]+$/, '').trim();
        if (cleanPhrase.length >= 3 && cleanPhrase.length <= 80) {
          const resolved = kb.resolveExplicitPhrase(cleanPhrase, trimmed);
          const reqId = `req_${++reqCounter}`;
          const parentId = isIndentedOrSubBullet ? currentParentReqId : null;
          const leafNode: RequirementLogicNode = {
            nodeId: `ast_${reqId}`,
            operator: 'LEAF',
            requirementId: reqId,
            canonicalSkillId: resolved.canonical_skill_id,
            rawPhrase: cleanPhrase,
            normalizedName: cleanPhrase,
          };
          requirements.push({
            requirement_id: reqId,
            jd_document_id: jdSource.documentId,
            jd_hash: jdSource.documentHash,
            clause_id: clauseId,
            source_quote: trimmed,
            source_location: span,
            canonical_skill_id: resolved.canonical_skill_id,
            raw_skill_phrase: cleanPhrase,
            normalized_name: cleanPhrase,
            requirement_category: 'SKILL',
            requirement_priority: priority,
            parent_requirement_id: parentId,
            group_id: parentId ? currentParentNode?.nodeId || null : null,
            logical_operator: 'LEAF',
            minimum_satisfied_count: 1,
            logic_ast: leafNode,
            source_origin: sourceOrigin,
            derivation_type: 'DIRECT_EXTRACTION',
            validation_status: 'NEEDS_REVIEW',
            confidence: 0.7,
            scoreable: false,
            is_provisional_concept: true,
            version: CANONICAL_JD_LEDGER_VERSION,
          });
          provisionalConcepts.push({
            concept_id: resolved.canonical_skill_id,
            raw_phrase: cleanPhrase,
            source_quote: trimmed,
            clause_id: clauseId,
            review_status: 'UNMAPPED_PROVISIONAL',
          });
          // Do NOT add NEEDS_REVIEW / provisional children into parent's scoring AST denominator;
          // they remain linked in requirements[] via parent_requirement_id for transparency only.
          if (!parentId) {
            astRoots.push(leafNode);
          }
        }
      }
    }
  }

  const enrichedRequirements = requirements.map(req => enrichRequirementMetadata(req, kb));

  const ledger: CanonicalJdLedger = {
    ledger_id: `jd_ledger_${jdSource.documentHash}`,
    jd_document_id: jdSource.documentId,
    jd_hash: jdSource.documentHash,
    role_title: roleTitle,
    detected_level: detectedLevel,
    detected_years: detectedYears,
    requirements: enrichedRequirements,
    ast_roots: astRoots,
    provisional_concepts: provisionalConcepts,
    version: CANONICAL_JD_LEDGER_VERSION,
    created_at: jdSource.createdAt,
  };

  return CanonicalJdLedgerSchema.parse(ledger);
}

function enrichRequirementMetadata(
  req: CanonicalJdRequirement,
  kb: KnowledgeGovernanceRegistry
): CanonicalJdRequirement {
  const quote = req.source_quote;
  const lower = quote.toLowerCase();

  let classification: CanonicalJdRequirement['requirement_classification'] = 'INFORMATIONAL';
  if (req.validation_status === 'AMBIGUOUS' || req.logical_operator === 'UNRESOLVED') {
    classification = 'UNRESOLVED';
  } else if (req.requirement_priority === 'INFORMATIONAL' || (!req.scoreable && req.requirement_category === 'CONTEXTUAL_INFORMATION')) {
    classification = 'INFORMATIONAL';
  } else if (req.derivation_type === 'RESPONSIBILITY_DERIVATION' || req.derivation_type === 'KB_SUGGESTION') {
    classification = 'INFERRED_REQUIREMENT';
  } else if (/\b(?:if\s+applicable|where\s+required|depending\s+on|when\s+working\s+with)\b/i.test(lower)) {
    classification = 'EXPLICIT_CONDITIONAL';
  } else if (req.requirement_priority === 'PREFERRED') {
    classification = 'EXPLICIT_PREFERRED';
  } else if (req.requirement_priority === 'MANDATORY') {
    classification = 'EXPLICIT_MANDATORY';
  }

  let durationReq: CanonicalJdRequirement['duration_requirement'] = null;
  const durWordMap: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10 };
  const durMatch = lower.match(/\b(?:at\s+least\s+|minimum\s+(?:of\s+)?)?(\d+|one|two|three|four|five|six|seven|eight|ten)\+?\s*(years?|yrs?|months?|mos?)\b/);
  if (durMatch) {
    const rawNum = durMatch[1];
    const num = durWordMap[rawNum] ?? parseInt(rawNum, 10);
    const isMonths = /^m/.test(durMatch[2]);
    const durationMonths = Number.isFinite(num) ? (isMonths ? num : num * 12) : 0;
    const context: NonNullable<CanonicalJdRequirement['duration_requirement']>['context'] =
      /\b(?:professional|industry|production|commercial)\b/.test(lower)
        ? 'PROFESSIONAL'
        : /\binternship\b/.test(lower)
          ? 'INTERNSHIP'
          : /\bpersonal\b/.test(lower)
            ? 'PERSONAL_PROJECT'
            : /\bacademic\b/.test(lower)
              ? 'ACADEMIC'
              : /\bfreelance\b/.test(lower)
                ? 'FREELANCE'
                : 'ANY';

    durationReq = {
      skill_id: req.logical_operator === 'LEAF' && !req.canonical_skill_id.startsWith('context_') ? req.canonical_skill_id : null,
      duration_months: durationMonths,
      context,
      comparator: 'MINIMUM',
      source: 'EXPLICIT_JD',
    };
  }

  let requiredProficiency: CanonicalJdRequirement['required_proficiency_expectation'] = null;
  if (/\b(?:architectural|architecture\s+design|deep\s+expertise|expert\s+level)\b/.test(lower)) {
    requiredProficiency = 'ADVANCED_ARCHITECTURAL';
  } else if (/\b(?:independent(?:ly)?\s+develop|full\s+ownership|production\s+engineering|end-to-end)\b/.test(lower)) {
    requiredProficiency = 'INDEPENDENT_DEVELOPMENT';
  } else if (/\b(?:hands-on|practical\s+implementation|implementing|building\s+with)\b/.test(lower)) {
    requiredProficiency = 'PRACTICAL_IMPLEMENTATION';
  } else if (/\b(?:familiarity|basic\s+knowledge|exposure\s+to|awareness)\b/.test(lower)) {
    requiredProficiency = 'FAMILIARITY';
  }

  const versionMatches = quote.match(/\b(?:Python|Java|React|Angular|Node(?:\.js)?|TypeScript|PostgreSQL|MySQL|Kubernetes)\s+\d+(?:\.\d+)?\+?\b/gi) || [];
  const certMatch = quote.match(/\b(?:AWS\s+Certified[^,.;]*|CKA|CKAD|CISSP|PMP|GCP\s+Professional[^,.;]*)\b/i);

  return {
    ...req,
    atomic_requirement_id: req.requirement_id,
    requirement_classification: classification,
    is_explicit: req.derivation_type === 'DIRECT_EXTRACTION' || req.derivation_type === 'SEMANTIC_NORMALIZATION',
    required_proficiency_expectation: requiredProficiency,
    duration_requirement: durationReq,
    certification_requirement: certMatch ? certMatch[0].trim() : null,
    version_or_tech_constraints: Array.from(new Set(versionMatches)),
    provenance_meta: {
      extraction_source: req.source_origin,
      parser_version: CANONICAL_JD_LEDGER_VERSION,
      kb_version: kb.getVersion(),
      interpretation_version: 'v5.1.7-req-intel',
    },
  };
}
