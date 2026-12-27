// ============================================================
// ATS Resume Roaster — JD Analyzer (Stage 6 / Phase 10.2)
// Extracts role requirements, must vs nice skills, AST compound & OR-groups,
// required experience, education, and certifications without phantom seeding.
// ============================================================

import { detectJdKind } from './jdKind';
import { ALL_TAXONOMY_SKILLS, verifyAmbiguityGuard } from '../knowledge/taxonomy';
import { resolveCompetency } from '../knowledge/ontology';
import rolesData from '../knowledge/roles.json';
import { JdAnalysis, JdRequirement, InferredRecommendation } from './types';
import { CS_TITLE } from '../../../config/computerScience';
import { preprocessJdText } from './jdPreprocess';
import { settleUncertain } from './riskyMeaning';
import { ENGINEERING_SKILL_IDS, isPhysicalEngineering } from '../knowledge/taxonomy/engineeringPack';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import {
  LogicalExpression,
  formatLogicalExpression,
  parseLogicalRequirement,
} from './logicalExpression';
import { isNonRequirementYearsLine } from './seniorityMatcher';
import { KnowledgeGovernanceRegistry } from '../v51/knowledge/knowledgeGovernance';
import {
  JdSectionKind,
  classifyJdHeader,
  classifyClauseNegation,
  scopeNegationStart,
  splitRequirementClauses,
  scanSkillMentions,
  groupMentionsByDisjunction,
  cleanJdRoleTitle,
} from './jdSpecification';

const GOVERNED_KB_FOR_JD = new KnowledgeGovernanceRegistry();

const ROLES_LIST = rolesData.roles;
const ROLE_TENURE_CLAUSE =
  /\b\d+(?:\.\d+)?\s*\+?\s*(?:(?:-|–|to)\s*\d+\s*)?(?:years?|yrs?)\b[^.;]*?\b(?:in|as)\s+(?:an?\s+)?[^.;]*?\b(?:role|roles|position|positions|capacity|function)\b/i;
const EXAMPLE_PARENTHETICAL =
  /\(([^()]*\b(?:or\s+similar|or\s+equivalent|or\s+comparable|etc\.?|e\.g\.?|such\s+as|for\s+example|or\s+other\s+\w+)[^()]*)\)/gi;
/** Titles outside the software-engineering role catalog: classified as generic, never by body keywords. */
const NON_SOFTWARE_ROLE_TITLE =
  /\b(?:product\s+(?:manager|owner|lead)|program\s+manager|project\s+manager|business\s+analyst|embedded|firmware|hardware|vlsi|electronics|electrical|mechanical|civil|sales|marketing|designer|recruiter|consultant|accountant)\b/;

/** A list bullet or "1." / "2)" numbering — never a bare number like the 2 in "2+ years". */
const LIST_MARKER_REGEX = /^\s*(?:[-*•▪●]+|\d+[.)](?!\d))\s*/;

const EDUCATION_REQ_REGEX = /\b(?:bachelor'?s?|master'?s?|phd|doctorate|b\.?s\.?|m\.?s\.?|b\.?tech|m\.?tech|degree)\b(?:\s+(?:in|of)\s+([a-zA-Z\s&/]+))?/i;

const CERTS_REGEX = /\b(aws certified|cka|ckad|cissp|ceh|comptia|pmp|itil|azure certified|gcp professional)\b/gi;

const BOILERPLATE_REGEX = /\b(?:equal opportunity|workplace accommodation|reasonable accommodations?|require an accommodation|employment without regard|do(?:es)? not discriminate|will not sponsor|base salary|recruiting partner|affirmative action|benefits|perks|compensation|diversity|inclusive workplace|about us|who we are|health insurance|401k)\b/i;
const NICE_HEADER_REGEX = /\b(?:nice[\s-]*to[\s-]*have|preferred|bonus|plus|good[\s-]*to[\s-]*have|optional|desired|desirable)\b/i;
const MUST_HEADER_REGEX = /\b(?:must[\s-]*have|required|mandatory|minimum|core|essential)\b/i;
const STANDALONE_REQUIREMENTS_HEADER_REGEX = /^(?:requirements?|qualifications?)\s*:?\s*$/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface ClauseSegment {
  text: string;
  importance: 'must' | 'nice';
}

/**
 * Splits a single JD line into sub-clauses if it mixes mandatory and preferred/nice-to-have phrases inline
 * (e.g. "Python AND SQL; preferred: Docker or Kubernetes", "Python (nice to have: AWS or Azure)").
 */
function splitInlineImportanceClauses(
  line: string,
  defaultImportance: 'must' | 'nice'
): ClauseSegment[] {
  // Pattern 0: "<must part> (<nice part> is a plus / is preferred / is a bonus)" -> "Kotlin (Java is a plus)"
  const parenPlusMatch = line.match(
    /^(.+?)\s*\(\s*([^)]+?)\s+(?:is|are|would\s+be)\s+(?:a\s+)?(?:plus|bonus|preferred|nice[\s-]*to[\s-]*have|good[\s-]*to[\s-]*have|an?\s+advantage)\s*\)\s*[.;]?$/i
  );
  if (parenPlusMatch && parenPlusMatch[1].trim() && parenPlusMatch[2].trim()) {
    return [
      { text: parenPlusMatch[1].trim(), importance: defaultImportance },
      { text: parenPlusMatch[2].trim(), importance: 'nice' },
    ];
  }

  // Pattern 1: Parenthesized trailing nice/preferred block: "<must part> (preferred: <nice part>)"
  const parenNiceMatch = line.match(
    /^(.+?)\s*\(\s*(?:nice[\s-]*to[\s-]*have|preferred|bonus|plus|optional|desired|preferably)\s*[:\-]?\s*([^)]+)\)\s*[.;]?$/i
  );
  if (parenNiceMatch && parenNiceMatch[1].trim() && parenNiceMatch[2].trim()) {
    return [
      { text: parenNiceMatch[1].trim(), importance: defaultImportance },
      { text: parenNiceMatch[2].trim(), importance: 'nice' },
    ];
  }

  // Pattern 2: Semicolon or comma-prefixed inline nice/preferred clause
  const inlineSplitMatch = line.match(
    /^(.+?)\s*(?:;|,\s*(?=(?:preferably|nice[\s-]*to[\s-]*have|preferred|bonus|plus)\b))\s*(?:preferably(?:\s+with)?|nice[\s-]*to[\s-]*have|preferred|bonus|plus|optional)\s*[:\-]?\s*(.+)$/i
  );
  if (inlineSplitMatch && inlineSplitMatch[1].trim() && inlineSplitMatch[2].trim()) {
    const first = inlineSplitMatch[1].trim().replace(/^(?:required|must[\s-]*have)\s*[:\-]\s*/i, '').trim();
    const second = inlineSplitMatch[2].trim();
    return [
      { text: first, importance: defaultImportance },
      { text: second, importance: 'nice' },
    ];
  }

  return [{ text: line, importance: defaultImportance }];
}

function extractAndConjuncts(expr: LogicalExpression): LogicalExpression[] {
  if (expr.operator === 'AND' && expr.operands) {
    return expr.operands.flatMap(op => extractAndConjuncts(op));
  }
  return [expr];
}

interface ResolvedLeafSkill {
  id: string;
  canonical: string;
  category: string;
}

function resolveLeafToSkill(leaf: LogicalExpression): ResolvedLeafSkill | null {
  const id = leaf.skillId || '';
  if (!id || id === 'unknown') return null;

  const tax = ALL_TAXONOMY_SKILLS.find(
    s =>
      s.id === id ||
      s.canonical.toLowerCase() === (leaf.canonical || '').toLowerCase()
  );
  if (tax) {
    return { id: tax.id, canonical: tax.canonical, category: tax.category };
  }

  const ont = resolveCompetency(id) || (leaf.canonical ? resolveCompetency(leaf.canonical) : undefined);
  if (ont) {
    return {
      id: ont.id,
      canonical: ont.canonical,
      category: ont.domain || 'General',
    };
  }

  return null;
}

function collectLeafSkills(expr: LogicalExpression): ResolvedLeafSkill[] {
  if (expr.operator === 'LEAF') {
    const resolved = resolveLeafToSkill(expr);
    return resolved ? [resolved] : [];
  }
  const all = (expr.operands || []).flatMap(op => collectLeafSkills(op));
  const unique: ResolvedLeafSkill[] = [];
  const seen = new Set<string>();
  for (const s of all) {
    if (!seen.has(s.id)) {
      seen.add(s.id);
      unique.push(s);
    }
  }
  return unique;
}

const CERTIFICATION_LINE = /\b(?:certif\w*|comptia|security\+|cissp|cism|ceh|oscp|cysa\+?|sc-\d{3}|az-\d{3}|aws\s+certified|pmp|itil|cpa|cfa|ccna|ccnp)\b/i;
const SOFT_SKILL_LINE = /\b(?:communicat\w*|collaborat\w*|team\s*(?:player|work)|stakeholders?|ownership|attention\s+to\s+detail|detail[\s-]oriented|methodical|organi[sz]ed|prioriti[sz]\w*|problem[\s-]solv\w*|analytical\s+(?:skills|thinking|mindset)|curio\w*|self[\s-]starter|proactive|adaptab\w*|leadership|mentor\w*|empath\w*|clear\s+language|explain\w*|present\w*|written|verbal|interpersonal|accountab\w*|time\s+management|multi[\s-]?task\w*|fast[\s-]paced|comfortable\s+working|colleagues|cross[\s-]functional|track\s+record|bias\s+for\s+action|growth\s+mindset|customer[\s-]obsess\w*|influenc\w*|negotiat\w*)\b/i;

function classifyUnmappedLine(text: string): 'soft' | 'certification' | 'other' {
  if (CERTIFICATION_LINE.test(text)) return 'certification';
  if (SOFT_SKILL_LINE.test(text)) return 'soft';
  return 'other';
}

const THREAT_BEFORE = /\b(?:suspicious|malicious|anomalous|unauthori[sz]ed|attacker|adversar\w*|obfuscated)\s+$/i;
const THREAT_AFTER = /^(?:\s+|-)(?:activity|activities|attacks?|abuse|exploits?|exploitation|payloads?|droppers?|downloaders?|misuse|(?:based\s+)?attacks?)\b/i;
const THREAT_CONTEXT = /\b(?:suspicious|malicious|attack\w*|compromis\w*|threats?|phishing|malware|brute[\s-]*force|indicators?|intrusion|exploit\w*)\b/i;

function isThreatIndicatorMention(clause: string, start: number, end: number): boolean {
  const before = clause.slice(Math.max(0, start - 40), start);
  const after = clause.slice(end, end + 30);
  if (THREAT_BEFORE.test(before)) return true;
  return THREAT_AFTER.test(after) && THREAT_CONTEXT.test(clause);
}

const METADATA_LABEL_LINE =
  /^(?:function|work\s+(?:model|mode|location|type)|experience|location|department|team|employment\s+type|job\s+(?:type|family|function|level)|industry|category|shift|salary|ctc|level|reference)$/i;

const TECHNICAL_ENOUGH = 4;

/** An introduction line that asks for someone rather than describing the company. */
const INTRO_ASKS =
  /\b(?:looking\s+for|seeking|in\s+search\s+of|hiring|must\s+have|required|requires|you\s+(?:have|must|should)|ideal\s+candidate|successful\s+candidate|candidates?\s+(?:must|should|will|with)|experience\s+(?:in|with|of|working)|proficien\w*|expertise\s+in|knowledge\s+of|hands[\s-]*on)\b/i;

/** "Strong proficiency in Python", "5+ years of experience with Go": a requirement wherever it is written. */
const ASKS_FOR_SKILL =
  /^(?:[-*•▪●]\s*)?(?:(?:a\s+)?(?:strong|solid|proven|good|excellent|extensive|deep|demonstrated|advanced|working|sound|prior|previous|relevant|basic|thorough|hands[\s-]*on)\s+(?:[a-z-]+\s+){0,3})?(?:experience|proficien\w*|knowledge|understanding|familiar\w*|expertise|fluency|competen\w*|ability|background|track\s+record|skills?)\b|^(?:[-*•▪●]\s*)?(?:at\s+least\s+)?\d+\s*\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?)\b/i;

/** "Collaborate with Machine Learning Engineers", "liaise with marketing and sales": people to work with, not skills to have. */
function isColleagueMention(clause: string, start: number, end: number): boolean {
  const before = clause.slice(0, start);
  const after = clause.slice(end);
  const withPeople = /\b(?:collaborat\w*|work(?:s|ing)?|partner\w*|liais\w*|coordinat\w*|interact\w*|interfac\w*|communicat\w*|alongside|team|teams|groups)\b[^.;]*\b(?:with|between|of|including|such\s+as|alongside)\b[^.;]*$/i;
  if (/^\s+(?:engineers?|engineering|scientists?|developers?|analysts?|designers?|researchers?|teams?|departments?|squads?|colleagues|representatives?|personnel|staff)\b/i.test(after)) {
    return withPeople.test(before) || /\bwork\s+of\b|\bteam\s+of\b|\bjoin\b/i.test(before);
  }
  return /\b(?:groups|teams|departments|(?:business|corporate|internal|other|cross|partner|support|company)[\s-]+functions)\s+(?:such\s+as|like|including)\s+[^.;()]*$/i.test(before) || /^[^.;]{0,60}\b(?:teams|departments)\b/i.test(after) && withPeople.test(before);
}

const LIST_BEFORE_BRACKET = /\b(?:clouds?|languages?|databases?|tools?|frameworks?|platforms?|librar(?:y|ies)|nosql|rdbms|warehous\w*|systems?|technolog(?:y|ies)|providers?|environments?|software|services?|stores?|brokers?|queues?|schedulers?|implementation|experience)\s*$/i;

const LAST_EXAMPLE = /(?:^|[\s,/])(?:or|and|&)\s+(?!(?:another|any|other|similar|equivalent)\b)[^,]+(?=,)/i;
/** "...such as lane keeping and cruise control, Python or MATLAB": the clause goes on after its examples. */
const GOES_ON_AFTER_EXAMPLES = new RegExp(String.raw`\bsuch\s+as\s[^.;()]*?${LAST_EXAMPLE.source}`, 'i');

/** Where a clause lists tools as examples of one need, so any of them answers it. */
function exampleListSpans(clause: string): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = [];
  for (const m of clause.matchAll(/\(([^()]{5,160})\)/g)) {
    const inner = m[1];
    if (/\band\b|&/i.test(inner) || !/,|\/|\bor\b/i.test(inner)) continue;
    if (LIST_BEFORE_BRACKET.test(clause.slice(0, m.index))) spans.push({ start: m.index! + 1, end: m.index! + 1 + inner.length });
  }
  for (const m of clause.matchAll(/\b(?:such\s+as|like|e\.g\.?,?|for\s+example,?)\s+([^.;()]{5,160})/gi)) {
    // "such as FastAPI, Django or Flask, SQL, Git": the examples end with the one after "or".
    const last = LAST_EXAMPLE.exec(m[1]);
    const list = last ? m[1].slice(0, last.index + last[0].length) : m[1];
    if (!/,|\/|\bor\b/i.test(list)) continue;
    // "...like Java, Python, and strong SQL skills": what follows "and" plus an adjective is its own need.
    const stop = list.search(/\s+(?:and|with|to|for|in)\s+(?:strong|good|solid|experience|knowledge|excellent|a|an|the|build|develop|manage|support)\b/i);
    const start = m.index! + m[0].length - m[1].length;
    if (!spans.some((s) => start < s.end && s.start < start + list.length)) spans.push({ start, end: start + (stop >= 0 ? stop : list.length) });
  }
  return spans;
}

/**
 * Skills from outside software ("Scheduling", "Inventory", "Sales") count only when they are what the
 * post is about. A post with four or more technical skills, and more of them than professional ones, is
 * scored on the technical ones alone.
 */
/** Tools of office, accounts, design and site jobs: naming them does not make a post a software post. */
const BUSINESS_TOOLS: ReadonlySet<string> = new Set(['ms_excel', 'ms_office', 'google_sheets', 'tally_accounting', 'gst_tds_compliance', 'sap_erp', 'crm_platforms', 'canva', 'adobe_creative', 'financial_modeling', 'communication_skills', 'stakeholder_communication', 'autocad', 'staad_pro', 'revit_bim', 'social_media_marketing', 'seo_growth', 'paid_ads', 'web_analytics', 'video_editing']);

/** "Degree in industrial engineering, embedded systems or a related field": subjects of study, not skills to show. */
function isDegreeSubject(clause: string, m: { start: number; skill: { id: string } }): boolean {
  if (!ENGINEERING_SKILL_IDS.has(m.skill.id)) return false;
  const before = clause.slice(0, m.start);
  const degree = /\b(?:degree|bachelor'?s?|master'?s?|ph\.?\s?d|b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|diploma|graduates?)\b(?![^]*\b(?:degree|bachelor'?s?|master'?s?|diploma)\b)/i.exec(before);
  if (!degree) return /^[^.;]{0,60}\bdegree\b/i.test(clause.slice(m.start)) && !/\b(?:with|and|plus)\b/i.test(clause.slice(m.start).split(/\bdegree\b/i)[0]);
  return !/\b(?:with|experience|knowledge|skills?|who|having|must|plus|proficien\w*|years?)\b|[.;]/i.test(before.slice(degree.index + degree[0].length));
}

const PHYSICAL_ENOUGH = 2;
const ENGINEERING_TRADES: ReadonlySet<string> = new Set([
  'quality_control', 'safety_compliance', 'lean_operations', 'civil_site', 'quantity_estimation', 'structural_design', 'surveying',
  'electrical_design', 'electrical_maintenance', 'mechanical_maintenance', 'manufacturing_production', 'hvac', 'food_safety', 'auditing', 'training_development',
]);

function keepProfessionalSkills<T extends { skillId: string; orAlternatives?: string[] }>(all: T[]): T[] {
  // Writing the test or site report is part of an engineer's job; "clear documentation" in a code post is a soft skill.
  const skills = all.filter((s) => s.skillId !== 'technical_reporting' || all.filter((x) => x !== s && isPhysicalEngineering(x.skillId)).length >= PHYSICAL_ENOUGH);
  const professional = skills.filter((s) => PROFESSIONAL_SKILL_IDS.has(s.skillId));
  const technical = skills.filter((s) => !PROFESSIONAL_SKILL_IDS.has(s.skillId) && !BUSINESS_TOOLS.has(s.skillId)).length;
  if (professional.length === 0 || technical < TECHNICAL_ENOUGH || professional.length > technical) return skills;
  // In a plant, a site office or a test lab, "quality inspection" and "surveying" are the job itself.
  const ownTrade = skills.filter((s) => isPhysicalEngineering(s.skillId)).length >= PHYSICAL_ENOUGH;
  return skills.filter((s) => !PROFESSIONAL_SKILL_IDS.has(s.skillId) || s.skillId === 'wordpress_cms' || (ownTrade && ENGINEERING_TRADES.has(s.skillId)));
}

export function analyzeJobDescription(
  rawJdText: string,
  confirmedRequirements?: Array<{ text: string; type: 'must' | 'nice' }>
): JdAnalysis {
  // Layout repair only (page furniture, recruiter tags, wrapped sentences); never rewrites words.
  const jdText = preprocessJdText(rawJdText);
  const lowerJd = jdText.toLowerCase();

  // 1. Detect target role from title or keywords
  let detectedRole = ROLES_LIST.find(r => r.id === 'software_engineer_generic') || ROLES_LIST[0];
  let highestRoleScore = 0;
  /** The score for one mention of the role's name anywhere in the post; skills alone give 1 each. */
  const ROLE_NAMED = 10;

  // The job title decides first: body keywords (an "About us" stack line, a tool list) must not turn a
  // Product Manager or Embedded Firmware posting into "Backend Engineer".
  // Brackets are dropped so "Security Operations Center (SOC) Analyst" still matches the "SOC Analyst" alias.
  const titleLine = (jdText.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length > 0) || '')
    .toLowerCase()
    .replace(/[()[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const titleHasRoleAlias = ROLES_LIST.some((r) =>
    r.titleAliases.some((a: string) => new RegExp(`\\b${a.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(titleLine))
  );
  const nonSoftwareTitle = !titleHasRoleAlias && NON_SOFTWARE_ROLE_TITLE.test(titleLine);

  for (const role of ROLES_LIST) {
    if (nonSoftwareTitle) break;
    let score = 0;
    for (const alias of role.titleAliases) {
      const aliasLower = alias.toLowerCase();
      if (new RegExp(`\\b${aliasLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(titleLine)) {
        // Longer title matches win ties ("Android Developer (SDE-1)" is Android, not generic SDE).
        score += 100 + aliasLower.length;
      } else if (lowerJd.includes(aliasLower)) {
        score += 10;
      }
    }
    for (const must of role.must) {
      const skill = ALL_TAXONOMY_SKILLS.find(s => s.id === must.skillId);
      if (skill && lowerJd.includes(skill.canonical.toLowerCase())) {
        score += 1;
      }
    }
    if (score > highestRoleScore) {
      highestRoleScore = score;
      detectedRole = role;
    }
  }

const GENERIC_JD_HEADINGS = new Set([
  'job description',
  'job posting',
  'about the role',
  'role description',
  'position description',
  'job summary',
  'overview',
  'company overview',
  'hiring',
  'opportunity',
  'vacancy',
  'opening',
  'position',
]);

const NON_TITLE_LINE_PREFIXES = [
  'company',
  'location',
  'about',
  'overview',
  'requirements',
  'responsibilities',
  'qualifications',
  'preferred',
  'mandatory',
  'experience',
  'level',
  'job level',
  'seniority',
  'salary',
  'compensation',
  'team',
  'department',
  'employment type',
];

const LABELED_TITLE_PREFIX_REGEX = /^(?:position|role|job\s*title|title)\s*[:\-]\s*(.+)$/i;

function mapLevelToken(raw: string): 'entry' | 'mid' | 'senior' | 'lead' | undefined {
  const lower = raw.toLowerCase();
  if (/\b(?:staff|principal|lead|architect|director|vp)\b/i.test(lower)) return 'lead';
  if (/\b(?:senior|sr\.?|sde[\s-]?3|l5|e5|iii)\b/i.test(lower)) return 'senior';
  if (/\b(?:mid[\s-]*level|mid|intermediate|sde[\s-]?2|l4|e4|ii)\b/i.test(lower)) return 'mid';
  if (/\b(?:entry[\s-]*level|entry|junior|jr\.?|fresher|graduate|new\s*grad|intern|trainee|associate|sde[\s-]?1|l3)\b/i.test(lower)) {
    return 'entry';
  }
  return undefined;
}

  // 2. Detect Required Years (and range) from JD, filtering non-requirement history/warranty/contract lines
  let detectedYears: number | undefined = undefined;
  let detectedYearsRange: { min: number; max?: number } | undefined = undefined;
  const jdTextForYears = jdText
    .split(/\r?\n/)
    .filter((l) => !isNonRequirementYearsLine(l))
    .join('\n');
  // "entry-level" inside a certification line ("an equivalent entry-level security credential") describes the
  // credential, not the candidate level, so those lines never mark the posting as a fresher role.
  const fresherSignalText = jdTextForYears
    .split('\n')
    .filter((l) => !/\b(?:certification|certificate|credential|licen[cs]e)s?\b/i.test(l))
    .join('\n');
  const isFresherJd = /\b(?:fresher|campus(?:\s*drive|\s*intake)?|university\s*graduate|entry[\s-]*level|new\s*grad|graduate\s*engineer\s*trainee|intern(?:ship)?)\b/i.test(fresherSignalText);
  if (isFresherJd) {
    detectedYears = 0;
    detectedYearsRange = { min: 0, max: 1 };
  } else {
    const upperBoundStrictMatch = jdTextForYears.match(/\b(?:up\s+to|less\s+than|under)\s+(\d+)\s*(?:years|yrs|year|yr)\s*(?:of\s*)?(?:experience|exp|professional\s+experience)\b/i);
    const upperBoundRangeMatch = jdTextForYears.match(/\b(?:up\s+to|less\s+than|under)\s+(\d+)\s*(?:years|yrs|year|yr)\b/i);
    if (upperBoundStrictMatch) {
      detectedYears = 0;
    } else {
      const strictYearsMatch = jdTextForYears.match(/\b(?:(\d+)(?:\s*(?:[-–—]|\bto\b)\s*(\d+))?|\b(\d+)\+?)\s*(?:years|yrs|year|yr)\s*(?:of\s*)?(?:experience|exp|professional\s+experience)\b/i);
      if (strictYearsMatch) {
        const minStr = strictYearsMatch[1] || strictYearsMatch[3];
        if (minStr) {
          detectedYears = parseInt(minStr, 10);
        }
      }
    }
    if (upperBoundRangeMatch) {
      const maxStr = upperBoundRangeMatch[1];
      if (maxStr) {
        detectedYearsRange = { min: 0, max: parseInt(maxStr, 10) };
      }
    } else {
      const rangeYearsMatch = jdTextForYears.match(/\b(?:(\d+)(?:\s*(?:[-–—]|\bto\b)\s*(\d+))?|\b(\d+)\+?)\s*(?:years|yrs|year|yr)\b/i);
      if (rangeYearsMatch) {
        const minStr = rangeYearsMatch[1] || rangeYearsMatch[3];
        const maxStr = rangeYearsMatch[2];
        if (minStr) {
          detectedYearsRange = {
            min: parseInt(minStr, 10),
            max: maxStr ? parseInt(maxStr, 10) : undefined,
          };
        }
      } else {
        const monthsMatch = jdTextForYears.match(/\b(\d+)\s*(?:months?|mos?)\s*(?:of\s+)?(?:experience|exp|professional\s+experience)\b/i);
        if (monthsMatch && monthsMatch[1]) {
          const mos = parseInt(monthsMatch[1], 10);
          detectedYearsRange = { min: 0, max: Math.max(1, Math.ceil(mos / 12)) };
        }
      }
    }
  }

  // 3. Detect Education & Certifications
  let requiredEducation: string | undefined = undefined;
  const eduMatch = jdText.match(EDUCATION_REQ_REGEX);
  if (eduMatch) {
    requiredEducation = eduMatch[0].trim();
  }

  const certMatches = jdText.match(CERTS_REGEX);
  const requiredCerts = certMatches ? Array.from(new Set(certMatches.map(c => c.trim()))) : undefined;

  // 4. Scan JD lines for explicit skill mentions with AST logical requirement & OR-group modelling
  const lines = jdText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let currentImportance: 'must' | 'nice' = 'must';
  const requirementsMap = new Map<string, JdRequirement>();
  const coveredSkillIds = new Set<string>();
  const unresolvedRequirements: NonNullable<JdAnalysis['unresolvedRequirements']> = [];

  const roleMustWeights = new Map(detectedRole.must.map(m => [m.skillId, m.weight]));
  const roleNiceWeights = new Map(detectedRole.nice.map(n => [n.skillId, n.weight]));

  let orGroupCounter = 0;

  const upsertSingleSkill = (
    skill: ResolvedLeafSkill,
    importance: 'must' | 'nice',
    sourceLine: string
  ) => {
    const normalizedSkill: ResolvedLeafSkill = skill;
    const roleWeight =
      importance === 'must'
        ? roleMustWeights.get(normalizedSkill.id) || 4
        : roleNiceWeights.get(normalizedSkill.id) || 3;

    coveredSkillIds.add(normalizedSkill.id);
    const existing = requirementsMap.get(normalizedSkill.id);

    if (existing) {
      if (importance === 'must' && existing.required === 'nice') {
        existing.required = 'must';
        existing.weight = Math.max(existing.weight, roleWeight);
        existing.sourceType = 'explicit';
        existing.sourceSentence = sourceLine;
      }
    } else {
      requirementsMap.set(normalizedSkill.id, {
        skillId: normalizedSkill.id,
        canonical: normalizedSkill.canonical,
        category: normalizedSkill.category,
        required: importance,
        weight: roleWeight,
        sourceType: 'explicit',
        sourceSentence: sourceLine,
        confidence: 1.0,
      });
    }
  };

  const excludedRequirements: NonNullable<JdAnalysis['excludedRequirements']> = [];
  const unmappedRequirements: NonNullable<JdAnalysis['unmappedRequirements']> = [];
  const specification: NonNullable<JdAnalysis['specification']> = [];
  const clearIds = new Set<string>();
  const unclearIds = new Set<string>();
  let currentSection: JdSectionKind = 'unknown';

  const upsertOrGroup = (
    rawLeafSkills: ResolvedLeafSkill[],
    importance: 'must' | 'nice',
    sourceLine: string,
    logicalExpression: LogicalExpression
  ) => {
    const seenLeafIds = new Set<string>();
    const leafSkills = rawLeafSkills
      .filter((s) => {
        if (seenLeafIds.has(s.id)) return false;
        seenLeafIds.add(s.id);
        return true;
      });
    if (leafSkills.length === 0) return;
    if (leafSkills.length === 1) {
      upsertSingleSkill(leafSkills[0], importance, sourceLine);
      return;
    }
    // Emit ONE logical OR-group requirement unit using primary.id as skillId
    const primary = leafSkills[0];
    const sortedIds = leafSkills.map(s => s.id).sort();
    const groupKey = `or_${sortedIds.join('_or_')}`;
    const altIds = leafSkills.filter(s => s.id !== primary.id).map(s => s.id);
    const maxWeight = Math.max(
      ...leafSkills.map(s =>
        importance === 'must' ? roleMustWeights.get(s.id) || 4 : roleNiceWeights.get(s.id) || 3
      )
    );
    for (const s of leafSkills) {
      coveredSkillIds.add(s.id);
    }
    const existingGroup = requirementsMap.get(groupKey);
    if (existingGroup) {
      if (importance === 'must' && existingGroup.required === 'nice') {
        existingGroup.required = 'must';
        existingGroup.weight = Math.max(existingGroup.weight, maxWeight);
        existingGroup.sourceSentence = sourceLine;
      }
    } else {
      orGroupCounter++;
      const orGroupId = `or_group_${orGroupCounter}`;
      requirementsMap.set(groupKey, {
        skillId: primary.id,
        canonical: primary.canonical,
        category: primary.category,
        required: importance,
        weight: maxWeight,
        sourceType: 'explicit',
        sourceSentence: sourceLine,
        confidence: 1.0,
        orGroupId,
        orAlternatives: altIds,
        logicalExpression,
      });
    }
  };

  const validateJdAlias = (alias: string, clause: string, skillId: string) =>
    GOVERNED_KB_FOR_JD.isAliasMatchValidInContext(alias, clause, skillId);

  const REQUIREMENT_CUE_REGEX =
    /\b(?:experience|proficien\w*|knowledge|skills?|familiar\w*|must|should|required|requirement|looking\s+for|you\s+(?:will|have|bring)|you['’]ll|ability|able\s+to|understanding|expertise|strong|solid|hands[\s-]*on|background|degree|graduate)\b/i;

  // "Responsibilities Manage the database ...", "What we need is someone who ...": the duties themselves, run into one line.
  const DUTIES_RUN_IN = /^(?:(?:key\s+|job\s+|main\s+)?(?:roles?\s*(?:&|and)\s*)?responsibilities\b|what\s+we\s+need\b|(?:design|develop|build|prepare|write|manage|maintain|test|create|implement)\s*,\s*(?:design|develop|build|prepare|write|manage|maintain|test|create|implement|execute)\b|the\s+(?:\w+\s+){0,3}(?:analyst|developer|engineer|administrator|architect|tester|consultant|candidate)\s+will\b)/i;
  /** "Compensation" and "Salary" are often a field of the ad with one value, and the job goes on right after it. */
  const PAY_LABEL = /^(?:compensation|salary|ctc|pay)\s*[:\-–]?\s*$/i;
  const JOB_GOES_ON = /\bjob\s+description\b|^\W*key\s?skills\b|\bresponsibilities\b|^\W*(?:strong|good|extensive|hands[\s-]*on)\b.{0,40}\b(?:experience|knowledge|skills?|coding|understanding)\b/i;
  let underPayLabel = false;

  // A recruiter's mail often has no headings: "Conducts data analysis ... using SAP BW, Informatica, Tableau" and a job
  // board's "Keyskills Java Spring Hibernate" are the whole ask. Prose about the company ("we", "our clients") is not.
  const listsTheTools = (line: string) =>
    /^key\s?skills\b/i.test(line) || (!/\b(?:we|our|us|company\s+profile|founded|established|headquarter\w*|clients?)\b/i.test(line) && scanSkillMentions(line).filter((m) => !m.uncertain).length >= 3);

  // What the post's own headings say about it decides how its other lines are read.
  const headerKinds = lines.map((l) => classifyJdHeader(l)?.kind ?? null);
  const hasRequirementHeading = headerKinds.includes('requirements');
  const firstContentHeading = headerKinds.findIndex((k) => k === 'requirements' || k === 'responsibilities' || k === 'nice');

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    let line = lines[lineIdx];
    let lowerLine = line.toLowerCase();

    // Skip JD header title / metadata lines so title qualifiers like "(Java)" don't inject duplicate standalone MUSTs
    // Job metadata ("Function: Cybersecurity / SOC", "Work model: Hybrid") and column-layout fact rows
    // at the top of a PDF ("1-3 years    Cybersecurity / SOC    Hybrid") describe the posting, not a
    // skill requirement: "Cybersecurity / SOC" there must not become an either/or requirement.
    const isMetadataField = /^(?:company|location|function|department|team|business\s+unit|work\s+(?:model|mode|location|type)|employment\s+type|job\s+(?:type|id|code|location|family|function)|requisition\s+id|shift|salary|ctc|travel|industry|category)\s*:/i.test(line);
    const isColumnFactRow = currentSection === 'unknown' && /\S\s{3,}\S.*\S\s{3,}\S/.test(lines[lineIdx]) && !/^[-*•▪●]/.test(line);
    // A label on its own line ("Function") followed by its short value ("Cybersecurity / SOC") at the top
    // of the post is a job fact, not a requirement.
    const prevLine = lineIdx > 0 ? lines[lineIdx - 1] : '';
    const isMetadataLabel =
      currentSection === 'unknown' && lineIdx < 15 && METADATA_LABEL_LINE.test(line) &&
      !!lines[lineIdx + 1] && lines[lineIdx + 1].length <= 60 && !/^[-*•▪●]/.test(lines[lineIdx + 1]);
    const isMetadataValue =
      currentSection === 'unknown' && lineIdx < 16 && METADATA_LABEL_LINE.test(prevLine) &&
      line.length <= 60 && !/^[-*•▪●]/.test(line);
    if (isMetadataField || isColumnFactRow || isMetadataLabel || isMetadataValue) {
      specification.push({ text: line, section: 'context', mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }
    if (
      lines.length > 1 &&
      lineIdx === 0 &&
      !/^[-*•▪●]/.test(line) &&
      !MUST_HEADER_REGEX.test(lowerLine) &&
      !NICE_HEADER_REGEX.test(lowerLine) &&
      line.length <= 120 &&
      !line.endsWith('.')
    ) {
      specification.push({ text: line, section: 'title', mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }

    // Legal notices ("Notice for New York City Applicants: ... automated decision tools") never ask
    // for a skill, even when they name one; everything up to the next heading is notice text.
    if (/^(?:important\s+)?(?:notice|disclaimer|privacy\s+notice)\s+(?:for|to|regarding|about)\b/i.test(line)) {
      currentSection = 'skip';
      specification.push({ text: line, section: 'skip', mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }

    // Section awareness: headers switch the active section; Benefits / About / EEO never produce requirements.
    const header = classifyJdHeader(line);
    if (header) {
      currentSection = header.kind;
      underPayLabel = PAY_LABEL.test(line);
      if (header.kind === 'nice') currentImportance = 'nice';
      else if (header.kind === 'requirements' || header.kind === 'responsibilities') currentImportance = 'must';
      if (!header.inline || header.kind === 'skip' || header.kind === 'context') {
        specification.push({ text: line, section: header.kind, mappedSkillIds: [], excludedSkillIds: [] });
        continue;
      }
      line = header.inline;
      lowerLine = line.toLowerCase();
    }
    if (underPayLabel && currentSection === 'skip' && JOB_GOES_ON.test(line)) {
      currentSection = 'requirements';
      currentImportance = 'must';
      underPayLabel = false;
    }
    if (currentSection === 'skip' || currentSection === 'context') {
      specification.push({ text: line, section: currentSection, mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }

    // Check for boilerplate sections to ignore
    if (BOILERPLATE_REGEX.test(lowerLine) && !MUST_HEADER_REGEX.test(lowerLine)) {
      specification.push({ text: line, section: 'skip', mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }

    // Unheaded company prose before any requirement section is context, not a requirement
    const isBulletLine = /^[-*•▪●]|^\d+[.)]\s/.test(line);
    if (
      currentSection === 'unknown' &&
      !isBulletLine &&
      line.split(/\s+/).length > 25 &&
      !REQUIREMENT_CUE_REGEX.test(line) &&
      !DUTIES_RUN_IN.test(line) &&
      !(!hasRequirementHeading && listsTheTools(line))
    ) {
      specification.push({ text: line, section: 'context', mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }

    // Before the first heading, a post introduces the company ("we elevate brands and customer
    // experience"). When its headings carry the requirements, such a line counts only if it asks for something.
    if (currentSection === 'unknown' && firstContentHeading > lineIdx && !isBulletLine && line.split(/\s+/).length > 8 && !INTRO_ASKS.test(line) && !DUTIES_RUN_IN.test(line)) {
      specification.push({ text: line, section: 'context', mappedSkillIds: [], excludedSkillIds: [] });
      continue;
    }

    const segments = splitInlineImportanceClauses(line, currentImportance);

    // Update section-level importance if line is a section header or starts with one.
    // Specific preferred/nice-to-have signals take precedence over generic qualification terms.
    if (segments.length === 1 && !header) {
      const hasNiceSignal = NICE_HEADER_REGEX.test(lowerLine);
      const hasMustSignal = MUST_HEADER_REGEX.test(lowerLine) || STANDALONE_REQUIREMENTS_HEADER_REGEX.test(lowerLine);
      // A bullet's own "is a plus" or "must" applies to that bullet only; only header-like lines
      // switch the importance of the lines that follow.
      const switchesSection = !isBulletLine && (line.trim().endsWith(':') || line.split(/\s+/).length <= 4);
      if (hasNiceSignal && !hasMustSignal) {
        if (switchesSection) currentImportance = 'nice';
        segments[0].importance = 'nice';
      } else if (hasMustSignal && !hasNiceSignal) {
        if (switchesSection) currentImportance = 'must';
        segments[0].importance = 'must';
      }
    }

    const lineMapped = new Set<string>();
    const lineExcluded = new Set<string>();

    for (const seg of segments) {
      for (const clause of splitRequirementClauses(seg.text)) {
        let clauseImportance = seg.importance;

        // Negation: "Java experience is NOT required" excludes; "Java is a plus, not mandatory" softens to nice.
        const negation = classifyClauseNegation(clause);
        if (negation === 'excluded') {
          const scopeStart = scopeNegationStart(clause);
          for (const m of scanSkillMentions(clause, validateJdAlias)) {
            if (scopeStart !== null && m.start >= scopeStart) continue;
            lineExcluded.add(m.skill.id);
            if (!excludedRequirements.some((e) => e.skillId === m.skill.id)) {
              excludedRequirements.push({ skillId: m.skill.id, canonical: m.skill.canonical, sourceSentence: line });
            }
          }
          continue;
        }
        if (negation === 'softened') clauseImportance = 'nice';

        // A parenthetical qualifier without boolean words ("microcontrollers (ARM Cortex / STM32)")
        // is detail, not logic: hide it from the logical parser so it cannot make the clause unresolved.
        const clauseForLogic = clause.replace(/\(([^()]*)\)/g, (m, inner: string) =>
          /\b(?:AND|OR)\b|&&|\|\|/.test(inner) ? m : ' '
        );
        // Only explicit logic ("Java AND (Spring OR Micronaut)", "&&", "||") goes to the boolean parser.
        // Prose "or" is read by the natural-language grouping below, which knows that in
        // "SQL and dashboards in Metabase or Looker" the alternatives are Metabase and Looker, not SQL.
        // "cloud platforms like AWS, Azure or Google Cloud", "a public cloud (AWS, Azure, GCP)": any one
        // of the listed tools answers the requirement.
        const listSpans = exampleListSpans(clause);
        const hasExplicitLogic =
          listSpans.length === 0 && (
          /\b(?:AND|OR)\b|&&|\|\|/.test(clauseForLogic) ||
          (!GOES_ON_AFTER_EXAMPLES.test(clauseForLogic) && /\b(?:such\s+as|at\s+least\s+one|one\s+of|any\s+of|either)\b/i.test(clauseForLogic)));
        const ast = hasExplicitLogic ? parseLogicalRequirement(clauseForLogic) : null;

        // Case 1: Malformed parentheses / unparseable expression -> preserve unresolved state, never fabricate
        if (ast && (ast.operator === 'UNRESOLVED' || ast.unresolved)) {
          unresolvedRequirements.push({
            rawText: clause,
            reason: ast.parseError || 'Malformed or ambiguous logical requirement expression.',
            required: clauseImportance,
            logicalExpression: ast,
          });
          continue;
        }

        // Case 2: Valid compound AST (AND / OR / nested)
        if (ast) {
          const conjuncts = extractAndConjuncts(ast);
          for (const conjunct of conjuncts) {
            if (conjunct.operator === 'LEAF') {
              const resolved = resolveLeafToSkill(conjunct);
              if (resolved) {
                upsertSingleSkill(resolved, clauseImportance, line);
                lineMapped.add(resolved.id);
              }
              continue;
            }
            if (conjunct.operator === 'OR') {
              // Each operand is one alternative. In "PyTorch or TensorFlow for deep learning" the
              // parser yields OR(PyTorch, AND(TensorFlow, Deep Learning)): the alternative is
              // TensorFlow, and Deep Learning is required either way, never an alternative.
              const altLeaves: ResolvedLeafSkill[] = [];
              const sharedLeaves: ResolvedLeafSkill[] = [];
              for (const operand of conjunct.operands || []) {
                const opLeaves = collectLeafSkills(operand);
                if (opLeaves.length === 0) continue;
                altLeaves.push(opLeaves[0]);
                if (operand.operator === 'AND') sharedLeaves.push(...opLeaves.slice(1));
                else if (opLeaves.length > 1) altLeaves.push(...opLeaves.slice(1));
              }
              [...altLeaves, ...sharedLeaves].forEach((l) => lineMapped.add(l.id));
              upsertOrGroup(altLeaves, clauseImportance, line, conjunct);
              for (const shared of sharedLeaves) {
                if (!altLeaves.some((a) => a.id === shared.id)) upsertSingleSkill(shared, clauseImportance, line);
              }
            }
          }
          continue;
        }

        // Case 3: Natural-language requirement -> containment-safe mention scan + "X or Y" grouping
        // "3+ years in an SRE, DevOps or production operations role" is a tenure requirement (the seniority
        // check carries it); the role names in it are not skills to evidence.
        if (ROLE_TENURE_CLAUSE.test(clause)) {
          continue;
        }
        // Examples are illustrations, not requirements: "(FastAPI, TorchServe or similar)",
        // "(e.g. STM32)". Blank them with spaces so every other mention keeps its offsets.
        const clauseForScan = listSpans.length > 0 ? clause : clause.replace(EXAMPLE_PARENTHETICAL, (m) => ' '.repeat(m.length));
        // A tool named as the thing attackers abuse ("suspicious PowerShell activity", "malicious
        // Python packages", "PowerShell-based attacks") is a threat to detect, not a skill to have.
        const mentions = scanSkillMentions(clauseForScan, validateJdAlias).filter(
          (m) =>
            !isThreatIndicatorMention(clauseForScan, m.start, m.end) &&
            !isColleagueMention(clauseForScan, m.start, m.end) &&
            !isDegreeSubject(clauseForScan, m) &&
            // "Automotive (ADAS) and aero engineering services.": what the company does, before the post asks for anything.
            !(lineIdx > 0 && currentSection === 'unknown' && firstContentHeading > lineIdx && !isBulletLine && ENGINEERING_SKILL_IDS.has(m.skill.id) && !INTRO_ASKS.test(line)) &&
            // A certificate is an eligibility line, shown as such, not a skill a bullet can prove.
            m.skill.id !== 'security_certifications'
        );
        for (const m of mentions) (m.uncertain ? unclearIds : clearIds).add(m.skill.id);
        if (mentions.length === 0) {
          const words = clause.replace(LIST_MARKER_REGEX, '').trim().split(/\s+/).filter(Boolean);
          // Years clauses are carried by the seniority requirement, not left unmapped.
          const isYearsOrEduOnly =
            /\b\d+(?:\.\d+)?\s*\+?\s*(?:(?:-|–|to)\s*\d+\s*)?(?:years?|yrs?)\b/i.test(clause) ||
            (EDUCATION_REQ_REGEX.test(clause) && words.length <= 10) ||
            // Degree / CGPA eligibility lines are handled by the eligibility check, not skill matching.
            (/\b(?:cgpa|gpa|percentage|marks)\b/i.test(clause) && /\b(?:b\.?\s?e|b\.?\s?tech|m\.?\s?tech|degree|graduat\w*|bachelor'?s?|master'?s?)\b/i.test(clause));
          if (
            words.length >= 3 &&
            !isYearsOrEduOnly &&
            lineExcluded.size === 0 &&
            (currentSection === 'requirements' || currentSection === 'nice' ||
              (currentSection === 'unknown' && REQUIREMENT_CUE_REGEX.test(clause)))
          ) {
            const text = clause.replace(LIST_MARKER_REGEX, '').trim();
            // Title-case fragments without a verb ("Experience  Function  Work model") are layout, not requirements.
            // Page furniture from PDF extraction ("SYNTHETIC SAMPLE | JOB DESCRIPTION 01 1", "Page 2 of 3")
            // is layout too: separators are ignored when checking for an all-caps label line.
            const layoutWords = text.split(/\s+/).filter((w) => !/^[|·•\-–—]+$/.test(w));
            const isLayoutFragment =
              /^page\s+\d+(?:\s+of\s+\d+)?$/i.test(text) ||
              (layoutWords.length <= 8 && !/[.!?;,]/.test(text) && layoutWords.every((w) => /^[A-Z0-9&(/]/.test(w)));
            if (!isLayoutFragment && !unmappedRequirements.some((u) => u.text === text)) {
              unmappedRequirements.push({ text, required: clauseImportance, kind: classifyUnmappedLine(text) });
            }
          }
          continue;
        }
        // The need itself, when it is named right before the bracket ("SQL databases (PostgreSQL or MySQL)",
        // "NoSQL implementation (Mongo or Cassandra)"), belongs to the same group.
        const inList = (m: (typeof mentions)[number]) =>
          listSpans.findIndex(
            (s) => (m.start >= s.start && m.end <= s.end) || (m.end < s.start && /^\s*(?:[a-z]+\s*)?\($/i.test(clauseForScan.slice(m.end, s.start)))
          );
        const listed = listSpans.map((_s, i) => mentions.filter((m) => inList(m) === i)).filter((g) => g.length > 1);
        const rest = mentions.filter((m) => !listed.some((g) => g.includes(m)));
        for (const group of [...(rest.length > 0 ? groupMentionsByDisjunction(clauseForScan, rest) : []), ...listed]) {
          const leaves = group.map((m) => ({ id: m.skill.id, canonical: m.skill.canonical, category: m.skill.category }));
          leaves.forEach((l) => lineMapped.add(l.id));
          if (leaves.length === 1) {
            upsertSingleSkill(leaves[0], clauseImportance, line);
          } else {
            upsertOrGroup(leaves, clauseImportance, line, {
              operator: 'OR',
              operands: leaves.map((l) => ({ operator: 'LEAF', skillId: l.id, canonical: l.canonical, rawText: l.canonical })),
              rawText: group.map((m) => clause.slice(m.start, m.end)).join(' OR '),
            } as LogicalExpression);
          }
        }
      }
    }

    specification.push({
      text: line,
      section:
        currentSection === 'unknown' || (currentSection === 'responsibilities' && !hasRequirementHeading && ASKS_FOR_SKILL.test(line))
          ? 'requirements'
          : currentSection,
      mappedSkillIds: Array.from(lineMapped),
      excludedSkillIds: Array.from(lineExcluded),
    });
  }

  // A skill the JD explicitly excludes is never an active requirement, even if mentioned elsewhere.
  for (const ex of excludedRequirements) {
    const req = requirementsMap.get(ex.skillId);
    // Keep it when another line asks for it positively (e.g. listed under Preferred)
    if (req && !req.orGroupId && req.sourceSentence === ex.sourceSentence) {
      requirementsMap.delete(ex.skillId);
    }
  }

  // 5. P0.2: Clean separation of explicit requirements vs. inferred role recommendations.
  // NEVER automatically inject role-archetype defaults as employer must-haves!
  const inferredRecommendations: InferredRecommendation[] = [];
  // A post that names its language is not missing two others, and one that names a database already asks for SQL.
  const askedKinds = new Set([...requirementsMap.values()].map((r) => ALL_TAXONOMY_SKILLS.find((s) => s.id === r.skillId)?.category));
  const alreadyAsked = (id: string) => (id === 'sql' ? askedKinds.has('databases') : askedKinds.has('languages') && ALL_TAXONOMY_SKILLS.find((s) => s.id === id)?.category === 'languages');
  // A security post that asks for Python is not a backend post missing Node.js: the post names the role, or most of
  // what it asks for belongs to it.
  const ofRole = new Set([...detectedRole.must, ...detectedRole.nice].map((m) => m.skillId));
  const askedIds = [...requirementsMap.values()].map((r) => r.skillId);
  const isThisRole = highestRoleScore >= ROLE_NAMED || askedIds.filter((id) => ofRole.has(id)).length * 2 > askedIds.length;
  for (const must of detectedRole.must) {
    if (!isThisRole || alreadyAsked(must.skillId)) continue;
    if (!requirementsMap.has(must.skillId) && !coveredSkillIds.has(must.skillId)) {
      const s = ALL_TAXONOMY_SKILLS.find(sk => sk.id === must.skillId);
      if (s) {
        inferredRecommendations.push({
          skillId: s.id,
          canonical: s.canonical,
          category: s.category,
          weight: must.weight,
          sourceRole: detectedRole.titleAliases[0] || detectedRole.id,
          reason: `Commonly expected for ${detectedRole.titleAliases[0] || detectedRole.id} roles, but not explicitly stated in this posting.`,
        });
      }
    }
  }

  // A standalone mention of a skill that the posting also accepts as one of several alternatives
  // ("tune PostgreSQL queries" + "PostgreSQL or MySQL") is the same requirement counted twice; the
  // either/or group is the authoritative form, so the standalone copy is dropped when it is no stronger.
  const orLeafImportance = new Map<string, 'must' | 'nice'>();
  for (const r of requirementsMap.values()) {
    if (!r.orGroupId) continue;
    for (const id of [r.skillId, ...(r.orAlternatives || [])]) {
      if (r.required === 'must' || !orLeafImportance.has(id)) orLeafImportance.set(id, r.required);
    }
  }
  for (const [key, r] of Array.from(requirementsMap.entries())) {
    if (r.orGroupId) continue;
    const groupImportance = orLeafImportance.get(r.skillId);
    if (groupImportance && (groupImportance === 'must' || r.required === 'nice')) {
      requirementsMap.delete(key);
    }
  }

  // A short name with several meanings ("Mentor", "Tooling") counts when the post names other skills of its branch.
  const unclearOnly = [...unclearIds].filter((id) => !clearIds.has(id));
  const settled = settleUncertain(unclearOnly, clearIds);
  // "Oracle DBA Expert": what a software job is named after is what its lines mean by it.
  const jobTitle = specification.find((l) => l.section === 'title')?.text ?? '';
  if (CS_TITLE.test(jobTitle)) for (const m of scanSkillMentions(jobTitle)) if (unclearIds.has(m.skill.id)) settled.add(m.skill.id);
  for (const id of unclearOnly) if (!settled.has(id) && !requirementsMap.get(id)?.orGroupId) requirementsMap.delete(id);

  const rawSkills = Array.from(requirementsMap.values());
  const standaloneSkillIds = new Set(
    rawSkills.filter(r => !r.orGroupId).map(r => r.skillId)
  );
  const usedSkillIds = new Set<string>(standaloneSkillIds);

  // Disambiguate colliding OR-group skillIds (e.g. Mandatory "Docker" + Preferred "Docker OR Kubernetes")
  // so both remain distinctly addressable in SkillResult[] without dropping or promoting Preferred.
  for (const req of rawSkills) {
    if (req.orGroupId && usedSkillIds.has(req.skillId)) {
      const allLeafIds = Array.from(
        new Set([req.skillId, ...(req.orAlternatives || [])])
      );
      const uniqueOrId = `or_${[...allLeafIds].sort().join('_or_')}`;
      req.skillId = usedSkillIds.has(uniqueOrId)
        ? `${uniqueOrId}_${req.orGroupId}`
        : uniqueOrId;
      req.canonical = req.logicalExpression
        ? formatLogicalExpression(req.logicalExpression)
        : allLeafIds.join(' OR ');
      req.orAlternatives = allLeafIds;
    }
    usedSkillIds.add(req.skillId);
  }

  // "Incident response" is both a SOC skill (SIEM & Incident Response) and an SRE practice (on-call,
  // postmortems). Without any security wording in the JD, it is the SRE practice: a DevOps JD's "Lead
  // incident response and write postmortems" must not be reported as a missing SIEM skill.
  const SECURITY_WORDING = /\b(?:security|soc|siem|threat|phishing|malware|cyber|vulnerab\w*|edr|xdr|forensic\w*|sentinel|splunk|qradar|intrusion|attack)\b/i;
  if (!SECURITY_WORDING.test(jdText)) {
    const forensic = rawSkills.findIndex((r) => r.skillId === 'digital_forensics' && /incident\s+response/i.test(r.sourceSentence || ''));
    if (forensic >= 0) {
      if (rawSkills.some((r) => r.skillId === 'site_reliability_engineering' || r.skillId === 'siem_soc')) rawSkills.splice(forensic, 1);
      else rawSkills[forensic] = { ...rawSkills[forensic], skillId: 'site_reliability_engineering', canonical: 'Site Reliability Engineering (SRE)', category: 'cloud_devops' };
    }
    const idx = rawSkills.findIndex((r) => r.skillId === 'siem_soc' && /incident\s+response/i.test(r.sourceSentence || ''));
    if (idx >= 0) {
      if (rawSkills.some((r) => r.skillId === 'site_reliability_engineering')) {
        rawSkills.splice(idx, 1); // the SRE requirement already covers it
      } else {
        rawSkills[idx].skillId = 'site_reliability_engineering';
        rawSkills[idx].canonical = 'Site Reliability Engineering (SRE)';
        rawSkills[idx].category = 'cloud_devops';
      }
    }
  } else if (rawSkills.some((r) => r.skillId === 'siem_soc')) {
    // The other way round: a SOC post's "Incident response" is not a request for SRE.
    const idx = rawSkills.findIndex(
      (r) => r.skillId === 'site_reliability_engineering' && /incident\s+(?:response|management)/i.test(r.sourceSentence || '') &&
        !/\b(?:sre|site\s+reliability|on-?call|slos?|postmortems?)\b/i.test(jdText)
    );
    if (idx >= 0) rawSkills.splice(idx, 1);
  }
  const requiredSkills = keepProfessionalSkills(rawSkills);
  // "Team leadership and mentoring" in a software post is not scored, but it is still shown as asked for.
  for (const r of rawSkills) {
    if (requiredSkills.includes(r) || !r.sourceSentence) continue;
    const text = r.sourceSentence.replace(LIST_MARKER_REGEX, '').trim();
    if (requiredSkills.some((k) => k.sourceSentence === r.sourceSentence) || unmappedRequirements.some((u) => u.text === text)) continue;
    unmappedRequirements.push({ text, required: r.required, kind: classifyUnmappedLine(text) });
  }

  if (confirmedRequirements && confirmedRequirements.length > 0) {
    const confirmedMap = new Map<string, 'must' | 'nice'>();
    for (const cr of confirmedRequirements) {
      confirmedMap.set(cr.text.toLowerCase(), cr.type);
    }
    for (const req of requiredSkills) {
      const confirmedType = confirmedMap.get(req.canonical.toLowerCase());
      if (confirmedType) {
        req.required = confirmedType;
      }
    }
    for (const cr of confirmedRequirements) {
      const alreadyPresent = requiredSkills.some((r) => r.canonical.toLowerCase() === cr.text.toLowerCase());
      if (!alreadyPresent) {
        const foundTax = ALL_TAXONOMY_SKILLS.find((s) => s.canonical.toLowerCase() === cr.text.toLowerCase());
        requiredSkills.push({
          skillId: foundTax ? foundTax.id : `custom_${cr.text.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
          canonical: foundTax ? foundTax.canonical : cr.text,
          category: foundTax ? foundTax.category : 'General',
          required: cr.type,
          weight: cr.type === 'must' ? 3 : 1,
        });
      }
    }
  }

  // Extract explicit employer title from JD lines, skipping generic heading lines (data-driven)
  const normalizedLines = jdText
    .split(/\r?\n/)
    .map((l) =>
      l
        .trim()
        .replace(/^#{1,6}\s+/, '')
        .replace(/^[*_]{1,2}|[*_]{1,2}$/g, '')
        .trim()
    )
    .filter((l) => l.length > 0);

  let employerProvidedTitle: string | undefined = undefined;
  for (const line of normalizedLines.slice(0, 12)) {
    const labeled = line.match(LABELED_TITLE_PREFIX_REGEX);
    if (labeled && labeled[1]) {
      const val = labeled[1].trim();
      if (val.length > 0 && val.length <= 120 && !GENERIC_JD_HEADINGS.has(val.toLowerCase())) {
        employerProvidedTitle = val;
        break;
      }
      continue;
    }

    const lowerLine = line.toLowerCase().replace(/[:\-–—]+$/, '').trim();
    if (GENERIC_JD_HEADINGS.has(lowerLine)) continue;
    if (NON_TITLE_LINE_PREFIXES.some((p) => lowerLine === p || lowerLine.startsWith(`${p}:`) || lowerLine.startsWith(`${p} /`))) {
      continue;
    }
    if (/^[-•*]\s+/.test(line)) break;
    if (line.length <= 120 && !line.endsWith('.')) {
      employerProvidedTitle = line;
      break;
    }
  }

  // Level precedence: 1) Explicit Level/Job Level/Seniority line, 2) Seniority in title, 3) Years range
  let detectedLevel: 'entry' | 'mid' | 'senior' | 'lead' | undefined = undefined;
  for (const line of normalizedLines.slice(0, 15)) {
    const lvlMatch = line.match(/^(?:job\s*level|seniority(?:\s*\/\s*level)?|level)\s*[:\-]\s*(.+)$/i);
    if (lvlMatch && lvlMatch[1]) {
      detectedLevel = mapLevelToken(lvlMatch[1]);
      if (detectedLevel) break;
    }
  }
  if (!detectedLevel && employerProvidedTitle) {
    detectedLevel = mapLevelToken(employerProvidedTitle);
  }
  if (!detectedLevel && detectedYearsRange) {
    const { min } = detectedYearsRange;
    if (min >= 7) {
      detectedLevel = 'lead';
    } else if (min >= 4) {
      detectedLevel = 'senior';
    } else if (min >= 1) {
      detectedLevel = 'mid';
    } else {
      detectedLevel = 'entry';
    }
  }

  if (employerProvidedTitle) {
    const cleanedTitle = cleanJdRoleTitle(employerProvidedTitle);
    if (cleanedTitle) employerProvidedTitle = cleanedTitle;
  }
  const roleTitle = employerProvidedTitle || detectedRole.titleAliases[0] || 'Software Engineer';
  const internalClassification = detectedRole.titleAliases[0] || 'Software Engineer';

  return {
    roleId: detectedRole.id,
    jdKind: detectJdKind(jdText),
    roleTitle,
    internalClassification,
    employerProvidedTitle,
    requiredSkills,
    inferredRecommendations,
    unresolvedRequirements: unresolvedRequirements.length > 0 ? unresolvedRequirements : undefined,
    detectedYears,
    detectedYearsRange,
    detectedLevel,
    rawText: jdText,
    requiredEducation,
    requiredCerts,
    excludedRequirements: excludedRequirements.length > 0 ? excludedRequirements : undefined,
    unmappedRequirements: unmappedRequirements.length > 0 ? unmappedRequirements : undefined,
    specification,
  };
}
