// ============================================================
// ATS Resume Roaster — JD Analyzer (Stage 6 / Phase 10.2)
// Extracts role requirements, must vs nice skills, AST compound & OR-groups,
// required experience, education, and certifications without phantom seeding.
// ============================================================

import { ALL_TAXONOMY_SKILLS, verifyAmbiguityGuard } from '../knowledge/taxonomy';
import { resolveCompetency } from '../knowledge/ontology';
import rolesData from '../knowledge/roles.json';
import { JdAnalysis, JdRequirement, InferredRecommendation } from './types';
import {
  LogicalExpression,
  formatLogicalExpression,
  parseLogicalRequirement,
} from './logicalExpression';
import { isNonRequirementYearsLine } from './seniorityMatcher';
import { KnowledgeGovernanceRegistry } from '../v51/knowledge/knowledgeGovernance';

const GOVERNED_KB_FOR_JD = new KnowledgeGovernanceRegistry();

const ROLES_LIST = rolesData.roles;

const EDUCATION_REQ_REGEX = /\b(?:bachelor'?s?|master'?s?|phd|doctorate|b\.?s\.?|m\.?s\.?|b\.?tech|m\.?tech|degree)\b(?:\s+(?:in|of)\s+([a-zA-Z\s&/]+))?/i;

const CERTS_REGEX = /\b(aws certified|cka|ckad|cissp|ceh|comptia|pmp|itil|azure certified|gcp professional)\b/gi;

const BOILERPLATE_REGEX = /\b(?:equal opportunity|affirmative action|benefits|perks|compensation|diversity|inclusive workplace|about us|who we are|health insurance|401k)\b/i;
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

export function analyzeJobDescription(
  jdText: string,
  confirmedRequirements?: Array<{ text: string; type: 'must' | 'nice' }>
): JdAnalysis {
  const lowerJd = jdText.toLowerCase();

  // 1. Detect target role from title or keywords
  let detectedRole = ROLES_LIST.find(r => r.id === 'software_engineer_generic') || ROLES_LIST[0];
  let highestRoleScore = 0;

  for (const role of ROLES_LIST) {
    let score = 0;
    for (const alias of role.titleAliases) {
      if (lowerJd.includes(alias.toLowerCase())) {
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
  const isFresherJd = /\b(?:fresher|campus(?:\s*drive|\s*intake)?|university\s*graduate|entry[\s-]*level|new\s*grad|graduate\s*engineer\s*trainee|intern(?:ship)?)\b/i.test(jdTextForYears);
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
    const normalizedSkill: ResolvedLeafSkill =
      skill.id === 'caching'
        ? { id: 'caching_strategies', canonical: 'Caching Strategies', category: 'backend' }
        : skill;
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

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const lowerLine = line.toLowerCase();

    // Skip JD header title / metadata lines so title qualifiers like "(Java)" don't inject duplicate standalone MUSTs
    if (/^(?:company|location)\s*:/i.test(line)) {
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
      continue;
    }

    // Check for boilerplate sections to ignore
    if (BOILERPLATE_REGEX.test(lowerLine) && !MUST_HEADER_REGEX.test(lowerLine)) {
      continue;
    }

    const segments = splitInlineImportanceClauses(line, currentImportance);

    // Update section-level importance if line is a section header or starts with one.
    // Specific preferred/nice-to-have signals take precedence over generic qualification terms.
    if (segments.length === 1) {
      const hasNiceSignal = NICE_HEADER_REGEX.test(lowerLine);
      const hasMustSignal = MUST_HEADER_REGEX.test(lowerLine) || STANDALONE_REQUIREMENTS_HEADER_REGEX.test(lowerLine);
      if (hasNiceSignal && !hasMustSignal) {
        currentImportance = 'nice';
        segments[0].importance = 'nice';
      } else if (hasMustSignal && !hasNiceSignal) {
        currentImportance = 'must';
        segments[0].importance = 'must';
      }
    }

    for (const seg of segments) {
      const clause = seg.text;
      const clauseImportance = seg.importance;

      const ast = parseLogicalRequirement(clause);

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
            }
            continue;
          }

          if (conjunct.operator === 'OR') {
            const rawLeafSkills = collectLeafSkills(conjunct);
            const seenLeafIds = new Set<string>();
            const leafSkills = rawLeafSkills
              .map((s) =>
                s.id === 'caching'
                  ? { id: 'caching_strategies', canonical: 'Caching Strategies', category: 'backend' }
                  : s
              )
              .filter((s) => {
                if (seenLeafIds.has(s.id)) return false;
                seenLeafIds.add(s.id);
                return true;
              });
            if (leafSkills.length === 0) continue;

            if (leafSkills.length === 1) {
              upsertSingleSkill(leafSkills[0], clauseImportance, line);
              continue;
            }

            // Emit ONE logical OR-group requirement unit using primary.id as skillId
            // (never explode into N sibling requirements; keep canonical as primary.canonical for C1/skillMatcher compatibility)
            const primary = leafSkills[0];
            const sortedIds = leafSkills.map(s => s.id).sort();
            const groupKey = `or_${sortedIds.join('_or_')}`;
            const altIds = leafSkills.filter(s => s.id !== primary.id).map(s => s.id);

            const maxWeight = Math.max(
              ...leafSkills.map(s =>
                clauseImportance === 'must'
                  ? roleMustWeights.get(s.id) || 4
                  : roleNiceWeights.get(s.id) || 3
              )
            );

            for (const s of leafSkills) {
              coveredSkillIds.add(s.id);
            }

            const existingGroup = requirementsMap.get(groupKey);
            if (existingGroup) {
              if (clauseImportance === 'must' && existingGroup.required === 'nice') {
                existingGroup.required = 'must';
                existingGroup.weight = Math.max(existingGroup.weight, maxWeight);
                existingGroup.sourceSentence = line;
              }
            } else {
              orGroupCounter++;
              const orGroupId = `or_group_${orGroupCounter}`;
              requirementsMap.set(groupKey, {
                skillId: primary.id,
                canonical: primary.canonical,
                category: primary.category,
                required: clauseImportance,
                weight: maxWeight,
                sourceType: 'explicit',
                sourceSentence: line,
                confidence: 1.0,
                orGroupId,
                orAlternatives: altIds,
                logicalExpression: conjunct,
              });
            }
          }
        }
        continue;
      }

      // Case 3: Simple non-compound requirement line -> match explicit taxonomy skills individually
      for (const skill of ALL_TAXONOMY_SKILLS) {
        const aliases = skill.aliases.length > 0 ? skill.aliases : [skill.canonical];
        for (const alias of aliases) {
          const pattern = new RegExp(`(?<![A-Za-z0-9+#.])${escapeRegex(alias)}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'i');
          if (pattern.test(clause)) {
            if (!verifyAmbiguityGuard(skill, clause) || !GOVERNED_KB_FOR_JD.isAliasMatchValidInContext(alias, clause, skill.id)) {
              continue;
            }
            upsertSingleSkill(
              { id: skill.id, canonical: skill.canonical, category: skill.category },
              clauseImportance,
              line
            );
            break;
          }
        }
      }
    }
  }

  // 5. P0.2: Clean separation of explicit requirements vs. inferred role recommendations.
  // NEVER automatically inject role-archetype defaults as employer must-haves!
  const inferredRecommendations: InferredRecommendation[] = [];
  for (const must of detectedRole.must) {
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

  const requiredSkills = rawSkills;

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

  const roleTitle = employerProvidedTitle || detectedRole.titleAliases[0] || 'Software Engineer';
  const internalClassification = detectedRole.titleAliases[0] || 'Software Engineer';

  return {
    roleId: detectedRole.id,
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
  };
}
