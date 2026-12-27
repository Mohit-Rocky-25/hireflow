// ============================================================
// ATS Resume Roaster — JD Specification helpers
// Section awareness, clause negation, natural-language OR groups,
// containment-safe skill mention scanning and role-title cleanup.
// Pure functions: no clock, no randomness, no I/O.
// ============================================================

import { namePieces, nameRegex } from './skillName';
import { ALL_TAXONOMY_SKILLS, SKILL_BY_ID, verifyAmbiguityGuard } from '../knowledge/taxonomy';
import { EVERYDAY_NAMES } from '../../../config/everydayNames';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import { VERSIONED_NAMES } from '../knowledge/taxonomy/csSkillNames';
import { PRACTICE_PHRASES } from '../../../config/practicePhrases';
import { usedTogether } from '../../../config/slashTogether';
import { SOFTWARE_ASKED, SOFTWARE_TOLD } from '../../../config/softwarePhrases';
import { ENGINEERING_PHRASES, TOLD_ON_RESUMES } from '../../../config/engineeringPhrases';

const ALL_PHRASES = [...VERSIONED_NAMES.map((p) => ({ ...p, wide: false })), ...PRACTICE_PHRASES.map((p) => ({ ...p, wide: false })), ...[...ENGINEERING_PHRASES, ...SOFTWARE_ASKED].map((p) => ({ ...p, wide: true }))];
const RESUME_PHRASES = [...ALL_PHRASES, ...[...TOLD_ON_RESUMES, ...SOFTWARE_TOLD].map((p) => ({ ...p, wide: true }))];
const PHRASE_STARTS = new Map(RESUME_PHRASES.map((p) => [p.re, patternStarts(p.re)]));
import { canStart, patternStarts, wordStarts } from '../../../config/wordStarts';
import { isEverydayUse } from './everydayWords';
import { namedAsTool } from './toolGrammar';
import { dropRiskyNames, dropSoftwareSense, hasRiskyRule } from './riskyMeaning';
import type { TaxonomySkill } from '../knowledge/taxonomy/types';

/** Where a JD line sits. `skip` sections never produce requirements. */
export type JdSectionKind = 'title' | 'context' | 'responsibilities' | 'requirements' | 'nice' | 'skip' | 'unknown';

const HEADER_PATTERNS: Array<{ kind: JdSectionKind; re: RegExp }> = [
  {
    kind: 'skip',
    re: /^(?:benefits?|perks?(?:\s*(?:&|and)\s*benefits?)?|(?:what\s+)?we\s+offer(?:\s+you)?|our\s+offer|(?:the\s+)?company\s+offers|recruit(?:ing|ment)\s+(?:process|stages|steps)|why\s+(?:join|work\s+with)\s+(?:us|[a-z0-9 .&-]+)|compensation(?:\s*(?:&|and)\s*benefits?)?|salary|ctc|equal\s+opportunity|eeo(?:\s+statement)?|diversity(?:\s*(?:&|and)\s*inclusion)?|how\s+to\s+apply|(?:hiring|interview|selection)\s+process|application\s+process|life\s+at\s+[a-z0-9 .&-]+|our\s+(?:values|culture)|disclaimer)\b/i,
  },
  {
    // "About the role / this job" describes the work itself, so it is read like responsibilities
    kind: 'responsibilities',
    re: /^about\s+(?:the|this)\s+(?:role|job|position|opportunity)\b/i,
  },
  {
    kind: 'context',
    re: /^(?:project\s+description|(?:about\s+)?the\s+project|about(?:\s+(?:us|the\s+(?:company|team|organi[sz]ation)|[a-z0-9 .&-]{1,40}))?|who\s+we\s+are|company\s+(?:overview|profile|description)|our\s+(?:story|mission|company|team)|the\s+team|team\s+overview|overview)\b/i,
  },
  {
    kind: 'nice',
    re: /^(?:nice[\s-]*to[\s-]*have(?:s)?(?:\s+skills?)?|(?:will|would|it\s+will|it\s+would)\s+be\s+(?:a\s+)?(?:plus|advantage|an\s+advantage|great|beneficial)|(?:is\s+)?a\s+plus|(?:an?\s+)?added\s+(?:advantages?|plus|skills?)|advantages?|brownie\s+points?|good[\s-]*to[\s-]*(?:have(?:s)?|know)|preferred(?:\s+(?:qualifications?|skills?|experience))?|bonus(?:\s+points?)?|desired(?:\s+skills?)?|desirable|plus(?:es)?|additional\s+(?:skills?|qualifications?)|it\s+would\s+be\s+great\s+if)\b/i,
  },
  {
    kind: 'requirements',
    re: /^(?:requirements?|qualifications?|your\s+(?:profile|background|skills)|(?:basic|minimum|required|key)\s+(?:qualifications?|requirements?|skills?)|skills?(?:\s+(?:required|needed|&\s*experience))?|must[\s-]*have(?:s)?|mandatory(?:\s+skills?)?|what\s+(?:we(?:'|’)?re|we\s+are)\s+looking\s+for|who\s+you\s+are|you\s+(?:have|bring|should\s+have)|what\s+you(?:'|’)?ll\s+(?:need|bring)|eligibility(?:\s+criteria)?|technical\s+(?:skills?|requirements?|qualifications?)|must[\s-]*have\s+skills?|skills?\s*(?:&|and)\s*qualifications?|desired\s+profile|candidate\s+profile)\b/i,
  },
  {
    kind: 'responsibilities',
    re: /^(?:(?:key\s+|job\s+|your\s+|main\s+|role\s*(?:&|and)\s*)?responsibilities|what\s+you(?:'|’)?ll\s+do|what\s+you\s+will\s+do|the\s+role|role\s+(?:overview|description|summary)|job\s+description|day[\s-]+to[\s-]+day|in\s+this\s+role)\b/i,
  },
  // Russian headings in posts from Ukrainian job boards. JavaScript's \b does not see Cyrillic
  // letters as word characters, so these end on a look-ahead instead.
  { kind: 'skip', re: /^(?:что\s+)?(?:мы\s+)?предлагаем(?![а-яё])/i },
  { kind: 'nice', re: /^(?:будет\s+плюсом|желательно|плюсом\s+будет)(?![а-яё])/i },
  { kind: 'requirements', re: /^(?:требования|необходимые\s+навыки|что\s+мы\s+ждем)(?![а-яё])/i },
  { kind: 'responsibilities', re: /^(?:обязанности|задачи)(?![а-яё])/i },
  { kind: 'context', re: /^(?:о\s+проекте|описание\s+проекта|о\s+компании)(?![а-яё])/i },
];

/**
 * Headings recognised only when they make up the whole line (after removing a trailing
 * "(...)", "?" or ":"). Real postings use these short phrases ("Role", "What you bring",
 * "About MongoDB", "Pay transparency") and they must win over the shape guards below, but as
 * prefixes they would misfire ("Role-based access control", "About 5 years of experience").
 */
const FULL_LINE_HEADERS: Array<{ kind: JdSectionKind; re: RegExp }> = [
  {
    kind: 'skip',
    re: /^(?:pay\s+transparency|physical\s+(?:requirements|demands|abilities)(?:\s+.{2,40})?|work(?:ing)?\s+(?:conditions|environment)|(?:the\s+)?benefits(?:\s+.{2,30})?|what\s+(?:we\s+offer|you(?:['’]ll|\s+will)\s+get)|eeo.*|equal\s+(?:employment\s+)?opportunity.*|additional\s+information|disclaimers?|schedule|pay|supplemental\s+pay(?:\s+types)?|(?:our\s+)?commitment\s+to\s+.{3,60}|compliance|what\s+you\s+can\s+expect\s+from\s+us|(?:reasonable\s+)?accommodations?(?:\s+(?:and|&)\s+accessibility)?|how\s+.{2,30}\s+supports\s+.{2,40}|(?:culture\s+(?:and|&)\s+)?total\s+rewards(?:\s+philosophy)?|our\s+total\s+rewards\s+philosophy|inclusion\s+(?:@|at)\s+.{2,30}|notification\s+of\s+employee\s+rights.*|follow\s+us\s+on\s+.{2,40}|see\s+yourself\s+at\s+.{2,30}|how\s+.{2,30}\s+uses\s+ai\b.*|our\s+approach\s+to\s+.{2,40}|(?:annual\s+)?(?:base\s+)?salary\s+range.*|our\s+(?:core\s+)?values|privacy(?:\s+.{2,40})?|the\s+community\s+you\s+will\s+join|get\s+to\s+know\s+.{2,30}|learn\s+more\s+about\s+.{2,30}|more\s+about\s+us|find\s+out\s+more.*|requisition\s+id|(?:a\s+)?note\s+on\s+(?:scope|the\s+role)|out\s+of\s+scope|not\s+in\s+scope|what\s+this\s+role\s+is\s+not|what\s+you\s+won['’]?t\s+(?:be\s+)?do(?:ing)?)$/i,
  },
  {
    kind: 'nice',
    re: /^(?:ways\s+to\s+stand\s+out(?:\s+from\s+the\s+crowd)?|these\s+would\s+(?:also\s+)?be\s+nice|preferred\s+qualifications?,?\s+capabilities,?\s+(?:and|&)\s+skills|(?:preferred|desired|desirable|optional)\s+(?:qualifications?|skills?|experience|requirements?|attributes)(?:\s+(?:and|&)\s+(?:experience|skills))?|what\s+will\s+make\s+you\s+stand\s+out|you['’]?ll\s+stand\s+out\s+if.*|stand\s+out\s+with.*|bonus\s+points?(?:\s+(?:if|for).*)?|nice\s+to\s+haves?|it['’]?d\s+be\s+great\s+if.*|extra\s+credit)$/i,
  },
  {
    kind: 'requirements',
    re: /^(?:required|requirements?|experience|what\s+we\s+need\s+to\s+see|(?:job|position|role|essential|general|other|candidate|minimum|basic|core)\s+(?:requirements?|qualifications?|skills?)|(?:required\s+|desired\s+)?(?:knowledge,?\s+)?skills,?\s+(?:(?:and|&)\s+)?(?:abilities|experiences?|qualifications?|knowledge|education|competencies)(?:\s+(?:our|we)\s+.{2,30})?|knowledge\s+skills\s+(?:and|&)\s+(?:abilities|experience)|(?:education|experience)\s*(?:and|&|\/)?\s*(?:or\s+)?(?:experience|skills|education|qualifications?)|(?:skills|experience|education)\s+(?:required|requirements?|needed)|(?:professional\s+)?(?:competencies|characteristics|attributes)|the\s+(?:skills|experience)\s+you\s+(?:need|bring|have)|who(?:['’]s|s|\s+is)\s+a\s+(?:good\s+)?fit|we\s+are\s+looking\s+for|you\s+have|required\s+qualifications?,?\s+capabilities,?\s+(?:and|&)\s+skills|education(?:\s+(?:and|&)\s+training)?|experience\s+(?:and|&)\s+(?:qualifications|education)|experience\s+you['’]?ll\s+need|your\s+(?:expertise|profile|background|skills)|about\s+you|technical\s+background|required\s+skills\s+(?:and|&)\s+experience|required\s+knowledge,?\s+skills,?\s+(?:and|&)\s+abilities|what\s+we\s+look\s+for|what\s+(?:we(?:['’]re|\s+are))\s+looking\s+for|what\s+you\s+(?:bring|need)(?:\s+to\s+.{2,30})?|you(?:['’]ll|\s+will)\s+bring(?:\s+to\s+.{2,30})?|what\s+you(?:['’]ll|\s+will)\s+(?:bring|need)(?:\s+to\s+(?:the\s+(?:role|team)|succeed))?|how\s+you\s+work|expectations\s*\/\s*requirements|minimum\s+requirements|you\s+might\s+be\s+a\s+(?:good|great)\s+fit\s+if.*|who\s+you\s+are|what\s+is\s+expected\s+of\s+you|what\s+(?:do\s+)?(?:we|you)\s+(?:expect|need)(?:\s+from\s+you)?|we['’]?d\s+love\s+to\s+hear\s+from\s+you\s+if.*|you['’]?ll\s+(?:thrive|succeed|be\s+successful)\s+(?:here\s+)?if.*|(?:the\s+)?ideal\s+candidate(?:\s+(?:will|should)\s+(?:have|be))?|what\s+(?:skills|experience)\s+do\s+you\s+need|what\s+you\s+should\s+have|you\s+(?:must|should|need\s+to|will\s+need\s+to)\s+(?:bring|have|know)|(?:the\s+)?must[\s-]*haves?|we\s+(?:need|expect)(?:\s+you\s+to\s+(?:have|know|bring))?|non[\s-]*negotiables?|essentials?|skills\s+we\s+need)$/i,
  },
  {
    kind: 'responsibilities',
    re: /^(?:role|the\s+role|your\s+role|your\s+(?:day(?:[\s-]+to[\s-]+day)?|work|job|tasks?|duties|mission|impact|typical\s+(?:day|week))|(?:a\s+)?day\s+in\s+(?:the|your)\s+life|(?:a\s+|your\s+)?typical\s+(?:day|week)|the\s+(?:work|job)|what\s+you(?:['’]ll|\s+will)\s+(?:be\s+)?(?:work(?:ing)?\s+on|build(?:ing)?|handle|be\s+responsible\s+for|deliver)|you(?:['’]ll|\s+will)(?:\s+be)?|you(?:['’]ll|\s+will)\s+be\s+responsible\s+for|how\s+you(?:['’]ll|\s+will)\s+spend\s+your\s+(?:day|time|week)|(?:key|job|common|core|main|primary|general|major|principal|essential|daily|specific|typical|additional)\s+(?:job\s+)?(?:responsibilities|duties|functions|accountabilities|tasks)(?:\s+(?:and|&)\s+(?:responsibilities|duties))?|duties|essential\s+(?:job\s+)?functions|essential\s+duties\s+(?:and|&)\s+responsibilities|position\s+(?:summary|overview|purpose)|job\s+(?:purpose|overview|duties|functions)|summary\s+of\s+(?:role|position|duties)|about\s+(?:the|this)\s+(?:role|job|position|opportunity)|what\s+you(?:['’]ll|\s+will)\s+(?:be\s+doing|do|own)|what\s+will\s+you\s+(?:be\s+)?do(?:ing)?|what\s+(?:does|will)\s+(?:the|this)\s+role\s+(?:involve|look\s+like)|a\s+snapshot\s+of\s+(?:projects|what)\s+you\s+(?:may|will)\s+work\s+on|the\s+impact\s+you(?:['’]ll|\s+will)\s+have|position\s+(?:expectations|description)|the\s+opportunity|roles?\s+(?:and|&)\s+responsibilities|what\s+is\s+the\s+role|the\s+difference\s+you(?:['’]ll|\s+will)\s+make|(?:job\s+)?duties\s+(?:and|&)\s+responsibilities|job\s+summary|a\s+typical\s+day|what\s+success\s+looks\s+like|success\s+measures|key\s+result\s+areas|kras)$/i,
  },
  {
    // "About MongoDB" / "About NorthBridge": company blurb, even when the name is also a skill.
    kind: 'context',
    re: /^(?:about\s+(?!\d)(?!(?:the|this|your)\s+(?:role|job|position|opportunity)\b)[^\d]{2,40}|company\s+(?:summary|overview|profile|description)|who\s+(?:we\s+are|are\s+we)(?:\s+and\s+what\s+(?:we|do\s+we)\s+do)?|what\s+does\s+the\s+team\s+do|our\s+(?:story|mission|company))$/i,
  },
];

function matchFullLineHeader(cleaned: string): JdSectionKind | null {
  const head = cleaned
    .replace(/[’]/g, "'")
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/[\s:?]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!head || head.split(' ').length > 8) return null;
  for (const { kind, re } of FULL_LINE_HEADERS) {
    if (re.test(head)) {
      // "about X" is a company heading only when X is short ("About MongoDB", not a sentence).
      if (kind === 'context' && /^about\s/i.test(head) && head.split(' ').length > 5) continue;
      return kind;
    }
  }
  return null;
}

/**
 * Detects a section header. Returns the kind and any inline content after the header
 * ("Benefits: free lunch" -> { kind: 'skip', inline: 'free lunch' }).
 */
export function classifyJdHeader(line: string): { kind: JdSectionKind; inline: string } | null {
  const cleaned = line
    .trim()
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[*_]{1,2}|[*_]{1,2}$/g, '')
    .replace(/^[-*•▪●]\s+/, '')
    .trim();
  if (!cleaned) return null;
  // A bullet item is never a heading, even when its words match one.
  if (!/^[-*•▪●]\s/.test(line.trim())) {
    const noColon = !/[:\-–—]\s/.test(cleaned) || /^[^:]+:\s*$/.test(cleaned);
    if (noColon) {
      const fullKind = matchFullLineHeader(cleaned);
      if (fullKind) return { kind: fullKind, inline: '' };
    }
  }
  const colonIdx = cleaned.search(/[:\-–—]\s|:$/);
  const head = (colonIdx >= 0 ? cleaned.slice(0, colonIdx) : cleaned).trim();
  const inline = colonIdx >= 0 ? cleaned.slice(colonIdx + 1).replace(/^[\s:\-–—]+/, '').trim() : '';
  // A header is short; a bullet sentence is not a header even if it starts with "Experience".
  const isHeaderShaped = head.split(/\s+/).length <= 7 && (colonIdx >= 0 || cleaned === head) && !/[.!?]$/.test(head);
  if (!isHeaderShaped) return null;
  // Bare one-line sentences without a colon only count when they are short and title-like.
  // Without a colon, only a short heading-like line counts ("Nice to have", "About us"), never a
  // requirement sentence ("Must have experience with AWS").
  if (colonIdx < 0 && (head.split(/\s+/).length > 4 || /\b(?:with|in|of|for|on|using|experience|knowledge)\b/i.test(head))) return null;
  // "- Must have TypeScript" / "Must have Docker": a colon-less line that names a skill is a
  // requirement, not a heading.
  if (colonIdx < 0 && scanSkillMentions(head).length > 0) return null;
  for (const { kind, re } of HEADER_PATTERNS) {
    if (re.test(head)) {
      return { kind, inline };
    }
  }
  return null;
}

const NEGATION_REGEX =
  /\b(?:(?:is|are|was)\s+not\s+(?:required|needed|necessary|mandatory|essential|expected|a\s+requirement|a\s+must)|not\s+(?:required|needed|necessary|mandatory|a\s+requirement|essential|expected)|(?:is|are)n['’]?t\s+(?:required|needed|necessary|mandatory|essential)|no\s+need\s+(?:for|of|to)|(?:do|does)\s+not\s+(?:need|require)|(?:don|doesn)['’]?t\s+(?:need|require)|not\s+looking\s+for|(?:migrating|moving|moved|migrated)\s+away\s+from|being\s+(?:phased\s+out|retired|replaced|deprecated)|we\s+(?:don['’]?t|do\s+not)\s+use|no\s+(?:prior\s+)?(?:experience|knowledge)\s+(?:of|in|with)\s+[^,.;]+?\s+(?:is\s+)?(?:required|needed)|(?:is|are)\s+(?:handled|owned|managed|done|covered)\s+by\s+(?:other|another|separate|a\s+separate|different|dedicated|the\s+[a-z\-]+)\s+teams?|(?:is|are)\s+not\s+(?:part\s+of|within|in)\s+(?:the|this|your)\s+(?:day[\s-]+to[\s-]+day|role|scope|responsibilities|position|job)|(?:is|are)\s+(?:outside|beyond)\s+(?:the|this)\s+(?:scope|role)|(?:is|are)\s+out\s+of\s+scope|(?:is\s+)?not\s+a\s+(?:condition|prerequisite)\s+for\s+(?:applying|this\s+role)|you\s+(?:will\s+not|won['’]?t)\s+(?:be\s+)?(?:expected\s+to|required\s+to|working\s+on|work\s+on|responsible\s+for))\b/i;
const SOFTENER_REGEX = /\b(?:(?:highly|well)\s+regarded|but\s+not\s+(?:essential|required|mandatory|necessary)|plus|nice[\s-]*to[\s-]*have|bonus|preferred|good[\s-]*to[\s-]*have|advantage|added\s+advantage)\b/i;

export type ClauseNegation = 'none' | 'excluded' | 'softened';

/**
 * Out-of-scope wording negates what comes BEFORE it: in "Kubernetes and Terraform are handled by
 * other teams" the subject is excluded, but in "They are not part of the day-to-day work for this
 * SOC position" the role named after the phrase is not. Returns where that phrase starts, or null
 * when the clause's negation is of another kind (then every mention in the clause is excluded).
 */
const SUBJECT_BEFORE_SCOPE =
  /\b(?:(?:is|are)\s+(?:handled|owned|managed|done|covered)\s+by\s+(?:other|another|separate|a\s+separate|different|dedicated|the\s+[a-z\-]+)\s+teams?|(?:is|are)\s+not\s+(?:part\s+of|within|in)\s+(?:the|this|your)\s+(?:day[\s-]+to[\s-]+day|role|scope|responsibilities|position|job)|(?:is|are)\s+(?:outside|beyond)\s+(?:the|this)\s+(?:scope|role)|(?:is|are)\s+out\s+of\s+scope|(?:is\s+)?not\s+a\s+(?:condition|prerequisite)\s+for\s+(?:applying|this\s+role))\b/i;

export function scopeNegationStart(clause: string): number | null {
  const m = SUBJECT_BEFORE_SCOPE.exec(clause);
  return m ? m.index : null;
}

/** Classifies a clause: explicit exclusion ("NOT required"), softened ("a plus, not mandatory"), or none. */

export function classifyClauseNegation(clause: string): ClauseNegation {
  if (!NEGATION_REGEX.test(clause)) return 'none';
  // "Java is a plus, not mandatory" softens to a nice-to-have. A bare "An MBA is not mandatory" asks
  // for nothing: it is excluded (shown as not required), never listed as a preferred requirement.
  if (SOFTENER_REGEX.test(clause)) return 'softened';
  return 'excluded';
}

/** Splits a requirement line into clauses on sentence ends, semicolons and contrastive "but". */
export function splitRequirementClauses(line: string): string[] {
  return line
    .split(/(?<=[.;!?])\s+(?=[A-Z(])|;\s*|,?\s+\bbut\b\s+(?!not\s+(?:essential|required|mandatory|necessary|compulsory|a\s+must)\b)|,?\s+\bwhereas\b\s+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

export interface SkillMention {
  skill: TaxonomySkill;
  alias: string;
  start: number;
  end: number;
  ambiguousAccepted: boolean;
  /** The line does not say which meaning of a short name is meant (riskyMeaning.ts). */
  uncertain?: boolean;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** "MongoDB" also as "Mongo DB", "TypeScript" as "Type Script". Not "my SQL", which is English. */
function spacedPattern(alias: string): string | null {
  const parts = alias.split(/(?<=[a-z])(?=[A-Z])/);
  if (parts.length !== 2 || /\s/.test(alias) || parts[0].length < 3 || !/^[A-Z][a-z]+$/.test(parts[0])) return null;
  return `${escapeRegex(parts[0])}[ -]${escapeRegex(parts[1])}`;
}

/** One word that names several tools: "MERN stack" is MongoDB, Express, React and Node.js. */
const STACKS: Record<string, readonly string[]> = {
  MERN: ['mongodb', 'express', 'react', 'node_js'],
  MEAN: ['mongodb', 'express', 'angular', 'node_js'],
  MEVN: ['mongodb', 'express', 'vue', 'node_js'],
  PERN: ['postgresql', 'express', 'react', 'node_js'],
  LAMP: ['linux', 'mysql', 'php'],
};
const STACK_NAME = /\b(MERN|MEVN|PERN)\b|\b(MEAN|LAMP)(?=[\s-]*stack\b)/gi;

interface AliasEntry {
  skill: TaxonomySkill;
  alias: string;
  re: RegExp;
  /** Lower-case text that must be in the line for the pattern to match: a cheap first check. */
  probe: string;
  /** The other words of the name, when it has more than one. */
  pieces?: readonly string[];
}

const ALIAS_INDEX: AliasEntry[] = (() => {
  const out: AliasEntry[] = [];
  for (const skill of ALL_TAXONOMY_SKILLS) {
    const aliases = Array.from(new Set([skill.canonical, ...(skill.aliases || [])])).filter(Boolean);
    for (const alias of aliases) {
      out.push({
        skill,
        alias,
        probe: namePieces(alias)[0],
        pieces: namePieces(alias),
        re: nameRegex(alias, 'gi'),
      });
      const spaced = spacedPattern(alias);
      // Capitals on both words are required, so "deployed the service now" is not ServiceNow.
      if (spaced) out.push({ skill, alias, probe: alias.split(/(?<=[a-z])(?=[A-Z])/)[0].toLowerCase(), re: new RegExp(`(?<![A-Za-z0-9+#.])${spaced}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'g') });
    }
  }
  return out;
})();

const TECH_CONTEXT_REGEX =
  /\b(?:experience|knowledge|proficien\w*|expertise|skills?|programming|languages?|frameworks?|develop\w*|engineer\w*|backend|back-end|services?|systems?|stack|code|coding|built|build|wrote|written|using|apis?|libraries|tooling|tools?|microservices?|applications?|apps?)\b/i;
const TECH_PREPOSITION_BEFORE = /(?:\b(?:in|with|using|on|via|of|and|or|like|e\.g\.|including|such\s+as)\s+|[,/(]\s*)$/i;
/** Action verb directly before the mention: "Built Go ...", "Wrote Rust ...", "Migrated to Go". */
const TECH_VERB_BEFORE =
  /\b(?:built|build|wrote|write|written|developed|develop|implemented|implement|coded|programmed|rewrote|rewritten|migrated\s+to|ported\s+to|learned|learning|studying|exploring|introduce|introducing|adopting|adopt|evaluating|evaluated|trialed|used|using|adopted|shipped|maintained|designed|created|engineered|optimi[sz]ed|refactored)\s+$/i;
/** Technical noun directly after the mention: "Go microservices", "Rust CLI", "Swift app". */
const TECH_NOUN_AFTER =
  /^\s+(?:micro-?services?|services?|apis?|backends?|code(?:base)?|programs?|scripts?|cli|tools?|tooling|librar(?:y|ies)|modules?|packages?|crates?|applications?|apps?|servers?|workers?|binar(?:y|ies)|sdks?|services|daemons?|runtime|compiler|projects?|pipelines?|bots?|plugins?|extensions?|developer|engineer|programming|language)\b/i;

/**
 * Scans a clause for taxonomy skill mentions with character spans.
 * - Longest-match wins: a mention fully inside a longer mention is dropped (PL/SQL never yields SQL,
 *   React Native never yields React, Spring Boot never yields Spring).
 * - Ambiguous everyday words (Go, Rust, Swift, Spring...) need a context hint, OR an exact-case mention
 *   coordinated with another skill / introduced by a tech preposition in a technical clause.
 */
export interface ScanOptions {
  /**
   * Keep "<brand> <generic noun>" mentions as their own skill ("Redis caching" -> Redis and Caching
   * Strategies). Job posts drop the tail so one requirement is not counted twice; a resume line
   * that says "Redis caching" shows both.
   */
  keepBrandTails?: boolean;
  /** Tools this resume names plainly elsewhere: "Cypress runs for login" is the tool when Cypress is under Skills. */
  known?: ReadonlySet<string>;
}

/** A list entry of its own ("Python, Spark, Hive"; a bullet that says only "Spark"). */
function isWholeItem(clause: string, start: number, end: number): boolean {
  const before = clause.slice(0, start);
  const after = clause.slice(end);
  return /(?:^|[,;|/•(:])\s*(?:[-*]\s*)?$/.test(before) && /^\s*(?:\d+(?:\.\w+)*\s*)?(?:$|[,;|/•)]|(?:and|or|&)\s)/i.test(after);
}

/** Whether a line holds a tool name that is also an ordinary word ("Cypress", "Flask"). */
const EVERYDAY_TOOLS: ReadonlySet<string> = new Set(Object.entries(EVERYDAY_NAMES).filter(([, r]) => r.tool).map(([name]) => name.split(' ')[0]));
export const holdsEverydayTool = (line: string): boolean => (line.match(/\b[A-Z][a-z]+\b/g) ?? []).some((w) => EVERYDAY_TOOLS.has(w.toLowerCase()));

/** Drops names that are only ordinary words in this line ("Fluent in English", "shipping containers"). */
function dropEverydayNames(raw: SkillMention[], clause: string, known?: ReadonlySet<string>): SkillMention[] {
  const plain = (m: SkillMention) =>
    hasRiskyRule(m.skill.id, clause.slice(m.start, m.end)) ? undefined : EVERYDAY_NAMES[clause.slice(m.start, m.end).toLowerCase()];
  if (!raw.some(plain)) return raw;
  const toolItems = new Set(raw.filter((m) => plain(m)?.tool && isWholeItem(clause, m.start, m.end)).map((m) => m.skill.id));
  /** Proved by its own wording, whatever else the line names. */
  const proven = (m: SkillMention): boolean => {
    const rule = plain(m)!;
    const name = clause.slice(m.start, m.end);
    if (rule.exact && name === rule.exact) return true;
    if (rule.hint.test(clause)) return true;
    if (rule.tool && known?.has(m.skill.id) && /^[A-Z]/.test(name)) return true;
    if (rule.tool && namedAsTool(clause, m.start, m.end, { person: rule.person })) return true;
    // "moved the service to Flask": a capital inside a sentence.
    if (rule.cased && /^[A-Z]/.test(name) && /[a-z0-9,/&(]\s*$/.test(clause.slice(0, m.start))) return true;
    // "Flutter 3", "Prometheus (CNCF)", "Jest and Detox": the entry starts with the product.
    return rule.cased === true && /^[A-Z]/.test(name) && /^[\s\-*\u2022]*$/.test(clause.slice(0, m.start)) && /^\s*(?:v?\d[\w.]*\s*(?:$|[,(/])|\(|\/|(?:and|or|&)\s+[A-Z])/.test(clause.slice(m.end));
  };
  const reading = raw.map((m) => ({ m, rule: plain(m), ok: !plain(m) || (!plain(m)!.never?.test(clause) && proven(m)) }));
  // Another real tool in the line, or a list that is all such names ("Flask, Postman, Jest").
  const neighbour =
    toolItems.size >= 2 ||
    reading.some(({ m, ok }) => ok && !PROFESSIONAL_SKILL_IDS.has(m.skill.id) && !m.skill.ambiguous && m.skill.id !== 'communication_skills');
  return reading
    .filter(({ m, rule, ok }) => {
      if (ok) return true;
      if (rule!.never?.test(clause)) return false;
      const item = isWholeItem(clause, m.start, m.end);
      // A bullet or list entry that is just the name is a skill entry; so is a line with real tools in it.
      const alone = clause.replace(/^[\s\-*•▪●◦]+/, '').trim().length === m.end - m.start;
      return alone || (neighbour && (item || rule!.neighbour === true));
    })
    .map(({ m }) => m);
}

/**
 * Short names of guarded skills that are also ordinary words, letters or people's names. Every other name of
 * those skills ("CorelDRAW", "Unreal Engine", "HLOOKUP") can only mean the tool and needs no other proof.
 */
const COMMON_SHORT_NAMES: ReadonlySet<string> = new Set([
  'c', 'c11', 'go', 'r', 'rust', 'swift', 'excel', 'room', 'chef', 'puppet', 'cucumber', 'bdd', 'confluence', 'sentry', 'unity',
  'hive', 'impala', 'maven', 'illustrator', 'spl', 'smart forms', 'search processing language', 'ant build', 'pivot table', 'pivot tables',
]);
/** "Linux" and its variants belong to the plain Linux skill; administration needs its own words. */
const ALWAYS_GUARDED: ReadonlySet<string> = new Set(['linux_sysadmin']);
const isDistinctiveName = (m: SkillMention) =>
  !ALWAYS_GUARDED.has(m.skill.id) && !COMMON_SHORT_NAMES.has(m.alias.toLowerCase());

/** "Salesforce.com, Confluence, Sublime Text": as an entry of a list, with its capital, the name is the product. */
const LISTED_PRODUCTS: ReadonlySet<string> = new Set(['confluence', 'hive', 'impala', 'maven']);
const isListedProduct = (m: SkillMention, clause: string) =>
  LISTED_PRODUCTS.has(m.alias.toLowerCase()) && /^[A-Z]/.test(clause.slice(m.start, m.end)) && /[,;|]/.test(clause) && isWholeItem(clause, m.start, m.end);

/** Alias positions by the first letters of the name, so a line is checked against the few names it could hold. */
const START_LETTERS = 3;
const ALIASES_BY_START: ReadonlyMap<string, readonly number[]> = (() => {
  const out = new Map<string, number[]>();
  ALIAS_INDEX.forEach(({ probe }, i) => {
    const key = probe.slice(0, START_LETTERS);
    out.set(key, [...(out.get(key) ?? []), i]);
  });
  return out;
})();
const SHORT_STARTS = [...ALIASES_BY_START.keys()].filter((k) => k.length < START_LETTERS);

function aliasesStartingIn(lower: string): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  for (let i = 0; i + START_LETTERS <= lower.length; i++) seen.add(lower.slice(i, i + START_LETTERS));
  for (const key of seen) out.push(...(ALIASES_BY_START.get(key) ?? []));
  for (const key of SHORT_STARTS) if (lower.includes(key)) out.push(...ALIASES_BY_START.get(key)!);
  // The original order decides ties, so it is kept.
  return out.sort((a, b) => a - b);
}

const SCAN_CACHE = new Map<string, SkillMention[]>();
const SCAN_CACHE_MAX = 4000;

/** One scan reads the same line several times (evidence, rows, AI checks): the answer is kept. */
export function scanSkillMentions(
  clause: string,
  validate?: (alias: string, clause: string, skillId: string) => boolean,
  opts: ScanOptions = {}
): SkillMention[] {
  if (validate || opts.known) return scanClause(clause, validate, opts);
  const key = `${opts.keepBrandTails ? 1 : 0}${clause}`;
  let hit = SCAN_CACHE.get(key);
  if (!hit) {
    hit = scanClause(clause, undefined, opts);
    if (SCAN_CACHE.size >= SCAN_CACHE_MAX) SCAN_CACHE.clear();
    SCAN_CACHE.set(key, hit);
  }
  return hit.map((m) => ({ ...m }));
}

function scanClause(
  clause: string,
  validate: ((alias: string, clause: string, skillId: string) => boolean) | undefined,
  opts: ScanOptions
): SkillMention[] {
  let raw: SkillMention[] = [];
  const lower = clause.toLowerCase();
  for (const at of aliasesStartingIn(lower)) {
    const { skill, alias, re, probe, pieces } = ALIAS_INDEX[at];
    if (!lower.includes(probe) || (pieces && !pieces.every((x) => lower.includes(x)))) continue;
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(clause)) !== null) {
      if (!isEverydayUse(skill.id, clause, m.index, m.index + m[0].length)) {
        raw.push({ skill, alias, start: m.index, end: m.index + m[0].length, ambiguousAccepted: false });
      }
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  raw = dropRiskyNames(dropEverydayNames(raw, clause, opts.known), clause);
  for (const m of clause.matchAll(STACK_NAME)) {
    for (const id of STACKS[(m[1] ?? m[2]).toUpperCase()] ?? []) {
      const skill = SKILL_BY_ID.get(id);
      if (skill) raw.push({ skill, alias: m[0], start: m.index!, end: m.index! + m[0].length, ambiguousAccepted: true });
    }
  }
  const wideMentions = new Set<SkillMention>();
  // keepBrandTails marks a resume line.
  const starts = wordStarts(clause);
  for (const { id, re, wide } of opts.keepBrandTails ? RESUME_PHRASES : ALL_PHRASES) {
    if (!canStart(PHRASE_STARTS.get(re) ?? null, starts)) continue;
    const skill = SKILL_BY_ID.get(id);
    if (!skill) continue;
    for (const m of clause.matchAll(re)) {
      const same = raw.find((x) => x.skill.id === id && x.start === m.index && x.end === m.index! + m[0].length);
      if (same) same.ambiguousAccepted = true;
      else {
        const mention: SkillMention = { skill, alias: m[0], start: m.index!, end: m.index! + m[0].length, ambiguousAccepted: true };
        raw.push(mention);
        if (wide) wideMentions.add(mention);
      }
    }
  }
  // "No-SQL" is NoSQL, "SQL Lite" is SQLite.
  raw = raw.filter((m) => m.skill.id !== 'sql' || !(/\bno[\s-]$/i.test(clause.slice(0, m.start)) || /^\s?Lite\b/i.test(clause.slice(m.end))));
  raw = dropSoftwareSense(raw, clause);
  // Longest-span containment pruning. A brand followed by a generic noun keeps the brand
  // ("Redis caching" -> Redis, "AWS Lambda" -> AWS); a distinct product does not ("React Native", "PL/SQL").
  const GENERIC_TAIL = /^\s+(?:caching|cache|database|db|cluster|clusters|queue|queues|streams?|streaming|apis?|server|servers|services?|deployment|deployments|development|programming|scripting|lambda|functions?|storage|pipelines?|ecosystem|stack|platform|sdk)\b/i;
  const pruned = raw.filter(
    (a) =>
      !raw.some(
        (b) =>
          b !== a &&
          b.skill.id !== a.skill.id &&
          // "Modelled the bracket in SolidWorks" shows CAD modelling and still names SolidWorks.
          !wideMentions.has(b) &&
          b.start <= a.start &&
          b.end >= a.end &&
          b.end - b.start > a.end - a.start &&
          // On a resume, "Embedded C" also names C itself.
          !(opts.keepBrandTails && a.skill.id === 'c' && /embedded c$/i.test(clause.slice(b.start, b.end))) &&
          // "SQL Server" is one product, not SQL plus a server.
          !(b.start === a.start && b.skill.id !== 'sql_server' && GENERIC_TAIL.test(clause.slice(a.end, b.end)))
      )
  );
  // "Redis caching": the brand is the requirement; the generic "<noun> X" skill is the same requirement
  // spelled longer, so it is dropped rather than counted twice. ("AWS Lambda" keeps both: Lambda is a product.)
  const BRAND_ONLY_TAIL = /^\s+(?:caching|cache|database|db|clusters?|queues?|server|servers|services?|deployments?|development|programming|scripting|storage|pipelines?|ecosystem|stack|platform|sdk)\b/i;
  const isBrandTail = (brand: SkillMention, tail: SkillMention) => {
    // A longer mention that is itself a canonical skill name ("ETL Pipelines") is a real requirement.
    const tailText = clause.slice(tail.start, tail.end).toLowerCase().replace(/[^a-z0-9+#]/g, '');
    if (tail.skill.id === 'sql_server') return false;
    if (tail.skill.canonical.toLowerCase().replace(/[^a-z0-9+#]/g, '') === tailText) return false;
    const between = clause.slice(brand.end, tail.end);
    const m = between.match(BRAND_ONLY_TAIL);
    return Boolean(m && m[0].length === between.length);
  };
  const prunedBrand = opts.keepBrandTails ? pruned : pruned.filter(
    (b) =>
      !pruned.some(
        (a) =>
          a !== b &&
          a.skill.id !== b.skill.id &&
          a.start <= b.start &&
          a.end <= b.end &&
          a.end - a.start < b.end - a.start &&
          (a.start === b.start || b.start >= a.end) &&
          isBrandTail(a, b)
      )
  );
  // Identical span claimed by several taxonomy entries ("pandas" -> Pandas and Pandas & NumPy;
  // "A/B testing" -> A/B Testing and Statistical Analysis & A/B Testing): one mention, one requirement.
  // Keep the entry whose canonical name is the matched text, else the shortest canonical name.
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#]/g, '');
  const spanWinner = new Map<string, SkillMention>();
  const spanKeep = new Set<SkillMention>();
  for (const m of prunedBrand) {
    const key = `${m.start}:${m.end}`;
    const cur = spanWinner.get(key);
    if (!cur) {
      spanWinner.set(key, m);
      continue;
    }
    // Only collapse near-duplicate entries (one canonical name contains the other: "Pandas" /
    // "Pandas & NumPy"). Distinct concepts sharing an alias (BigQuery -> GCP, transformers -> LLMs)
    // stay separate requirements.
    const words = (t: string) => t.toLowerCase().split(/[^a-z0-9+#]+/).filter((w) => w.length > 1);
    const mw = words(m.skill.canonical);
    const cw = words(cur.skill.canonical);
    const nearDuplicate = mw.every((w) => cw.includes(w)) || cw.every((w) => mw.includes(w));
    if (!nearDuplicate) {
      spanKeep.add(m);
      continue;
    }
    // The word after the span can name the intended entry ("ETL Pipelines" -> "ETL / ELT Pipelines").
    // Look a few words ahead ("Linux server administration" -> "Linux Administration").
    const nextWords = (clause.slice(m.end).match(/^(?:\s+[A-Za-z-]+){1,3}/)?.[0] || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .map((w) => w.replace(/s$/, ''));
    const namesNext = (canonical: string) => nextWords.some((w) => canonical.toLowerCase().includes(w));
    const mNext = namesNext(m.skill.canonical);
    const curNext = namesNext(cur.skill.canonical);
    if (mNext !== curNext) {
      if (mNext) spanWinner.set(key, m);
      continue;
    }
    const text = norm(clause.slice(m.start, m.end));
    const mExact = norm(m.skill.canonical) === text;
    const curExact = norm(cur.skill.canonical) === text;
    if ((mExact && !curExact) || (mExact === curExact && m.skill.canonical.length < cur.skill.canonical.length)) {
      spanWinner.set(key, m);
    }
  }
  const spanDeduped = prunedBrand.filter((m) => spanWinner.get(`${m.start}:${m.end}`) === m || spanKeep.has(m));
  // Deduplicate per skill (keep earliest)
  const bySkill = new Map<string, SkillMention>();
  for (const m of spanDeduped.sort((x, y) => x.start - y.start)) {
    const first = bySkill.get(m.skill.id);
    // "Room Database" says more than the "Room" inside it.
    const fullerName = first !== undefined && first.start === m.start && m.end > first.end && isDistinctiveName(m) && !isDistinctiveName(first);
    if (!first || (m.ambiguousAccepted && !first.ambiguousAccepted) || (fullerName && !first.ambiguousAccepted)) bySkill.set(m.skill.id, m);
  }
  const candidates = Array.from(bySkill.values()).sort((x, y) => x.start - y.start);

  // A stack name or a practice phrase carries its own proof; only a bare name needs the guard.
  const passesGuards = (m: SkillMention) =>
    (m.ambiguousAccepted || isDistinctiveName(m) || isListedProduct(m, clause) || verifyAmbiguityGuard(m.skill, clause)) && (!validate || validate(m.alias, clause, m.skill.id));

  const accepted: SkillMention[] = [];
  const deferred: SkillMention[] = [];
  for (const m of candidates) {
    if (passesGuards(m)) accepted.push(m);
    else if (m.skill.ambiguous) deferred.push(m);
  }
  for (const m of deferred) {
    // Never add an ambiguous reading of a span another skill already owns ("Linux" -> linux, not linux_sysadmin too)
    if (accepted.some((a) => a.start < m.end && m.start < a.end)) continue;
    const surface = clause.slice(m.start, m.end);
    const exactCase = surface === m.alias || surface === m.skill.canonical;
    if (!exactCase) continue;
    const before = clause.slice(Math.max(0, m.start - 24), m.start);
    // "payroll in Zoho People and Excel": a capital inside a sentence is the product, unless it is the
    // verb in a Title Case heading ("Ability To Excel In Sales").
    if (m.skill.id === 'ms_excel' && surface === 'Excel' && (/[a-z0-9,/&(]\s*$/.test(before) || (/^[\s\-*•]*$/.test(before) && /^\s*(?:[,;|/&(]|$|(?:and|or)\s+[A-Z])/.test(clause.slice(m.end)))) && !/\bto\s+$/i.test(before) && !/^\s+(?:in|at)\b/i.test(clause.slice(m.end))) {
      accepted.push({ ...m, ambiguousAccepted: true });
      continue;
    }
    const coordinatedWithKnown = [...accepted, ...deferred.filter((d) => d !== m)].some((a) => {
      const gap = a.start >= m.end ? clause.slice(m.end, a.start) : a.end <= m.start ? clause.slice(a.end, m.start) : null;
      if (gap === null) return false;
      return gap.length <= 12 && /^[\s,/&]*(?:\b(?:and|or|nor)\b)?[\s,/&]*$/i.test(gap) && (gap.trim().length > 0);
    }) && TECH_CONTEXT_REGEX.test(clause) || (accepted.length > 0 && [...accepted].some((a) => {
      const gap = a.start >= m.end ? clause.slice(m.end, a.start) : a.end <= m.start ? clause.slice(a.end, m.start) : null;
      return gap !== null && gap.length <= 12 && /^[\s,/&]*(?:\b(?:and|or|nor)\b)?[\s,/&]*$/i.test(gap) && gap.trim().length > 0;
    }));
    const prepositional = TECH_PREPOSITION_BEFORE.test(before) && TECH_CONTEXT_REGEX.test(clause);
    const after = clause.slice(m.end, m.end + 24);
    const verbOrNoun = TECH_VERB_BEFORE.test(before) || TECH_NOUN_AFTER.test(after);
    // A list item that is only the skill name ("- Rust", "Go.") is the skill.
    const bareListItem =
      /^[\s\-*•▪●\d.)]*$/.test(clause.slice(0, m.start)) && /^[\s.,;:]*$/.test(clause.slice(m.end));
    if (coordinatedWithKnown || prepositional || verbOrNoun || bareListItem || namedAsTool(clause, m.start, m.end)) {
      accepted.push({ ...m, ambiguousAccepted: true });
    }
  }
  return accepted.sort((x, y) => x.start - y.start);
}

/** Pairs written with "/" that mean "both", not "either". */
const CONJUNCTIVE_SLASH_PAIRS = new Set(['html|css', 'css|html', 'tcp|ip', 'ip|tcp']);

/**
 * Groups mentions joined by "or", "/", "either...or", "one of" into either/or runs.
 * Returns groups in order; a group of 1 is a standalone requirement.
 */
const HOST_GAP = /^\s*(?:(?:databases?|db|dbs|stores?|datastores?|frameworks?|languages?|tools?|platforms?|services?)\s*)?$/i;
// "or", "/", "nor", and "or another / or any other / or other / or a similar / or equivalent / or comparable".
const OR_GAP = /^(?:,\s*)?(?:\/|nor|or(?:\s+(?:another|any\s+other|other|a\s+similar|similar|an?\s+equivalent|equivalent|a\s+comparable|comparable))?)$/;

export function groupMentionsByDisjunction(clause: string, allMentions: SkillMention[]): SkillMention[][] {
  if (allMentions.length === 0) return [];
  // Parenthetical qualifiers attach to the skill they follow: in "Python (pandas) or R" the
  // alternatives are Python and R, and pandas qualifies Python. A qualifier is dropped when its
  // host lands in an either/or group (it is part of that alternative) and kept as its own
  // requirement otherwise ("AWS (EC2, S3, AWS Lambda)" still asks for Lambda).
  const hostOf = new Map<SkillMention, SkillMention>();
  for (const q of allMentions) {
    const open = clause.lastIndexOf('(', q.start);
    if (open < 0 || clause.slice(open, q.start).includes(')')) continue;
    const close = clause.indexOf(')', q.end);
    if (close < 0) continue;
    // One generic head noun may sit between host and "(": "SQL databases (PostgreSQL or MySQL)".
    const host = allMentions.find(
      (h) => h !== q && !hostOf.has(h) && h.end <= open && HOST_GAP.test(clause.slice(h.end, open))
    );
    if (host) hostOf.set(q, host);
  }
  // A host whose qualifiers are alternatives ("SQL databases (PostgreSQL or MySQL)") is one
  // requirement: the host or any of them. Comma or "and" lists keep the qualifiers as their own
  // requirements ("AWS (EC2, S3, Lambda)").
  const qualifiersOf = new Map<SkillMention, SkillMention[]>();
  for (const [q, h] of hostOf) qualifiersOf.set(h, [...(qualifiersOf.get(h) ?? []), q]);
  const hostOrGroups: SkillMention[][] = [];
  for (const [h, qs] of qualifiersOf) {
    if (qs.length < 1) continue;
    const sorted = [...qs].sort((x, y) => x.start - y.start);
    const inner = clause.slice(sorted[0].start, sorted[sorted.length - 1].end);
    const isAlt = sorted.length === 1
      ? false
      : sorted.slice(1).every((m, i) => OR_GAP.test(clause.slice(sorted[i].end, m.start).replace(/\s+/g, ' ').trim().toLowerCase())) && !/\band\b|&/i.test(inner);
    if (isAlt) {
      hostOrGroups.push([h, ...sorted]);
      for (const q of sorted) hostOf.delete(q);
    }
  }
  const inHostGroup = new Set(hostOrGroups.flat());
  const mentions = allMentions.filter((m) => !hostOf.has(m) && !inHostGroup.has(m));
  if (mentions.length === 0) return hostOrGroups;
  const anyOfIntro = /\b(?:one\s+of|any\s+(?:one\s+)?of|either)\b/i;
  const groups: SkillMention[][] = [];
  const hostsInOrGroups = new Set<SkillMention>();
  let run: SkillMention[] = [mentions[0]];
  let runHasOr = false;
  let runHasAnd = false;
  // "SSIS, SQL, RESTful/SOAP APIs": a tight slash joins its two neighbours, not the whole comma list.
  let slashAfter = new Set<SkillMention>();
  let commaAfter = new Set<SkillMention>();
  let orAfter = new Set<SkillMention>();
  /**
   * "Python, PyTorch or TensorFlow, computer vision, Git": the list goes on after "or", so only the tools
   * around the "or" are a choice. Earlier names join them when "one of" opens the list or they are the
   * same kind of thing ("C++, Java or Go, Git").
   */
  const flushMixed = (): boolean => {
    // One name can stand for two entries (RabbitMQ is also a message queue): they stay together.
    const either = (k: number) => orAfter.has(run[k]) || slashAfter.has(run[k]) || run[k + 1].start < run[k].end;
    const firstOr = run.findIndex((m) => orAfter.has(m));
    if (firstOr < 0 || run.slice(firstOr, -1).every((_, i) => either(firstOr + i))) return false;
    const opened = anyOfIntro.test(clause.slice(Math.max(0, run[0].start - 30), run[0].start));
    let k = 0;
    const parts: SkillMention[][] = [];
    while (k < run.length) {
      let end = k;
      while (end < run.length - 1 && either(end)) end++;
      parts.push(run.slice(k, end + 1));
      k = end + 1;
    }
    for (let i = 1; i < parts.length; i++) {
      if (parts[i].length < 2 || !parts[i].some((m) => orAfter.has(m))) continue;
      const kind = parts[i][0].skill.category;
      const sameKind = parts[i].every((m) => m.skill.category === kind);
      while (i > 0 && parts[i - 1].length === 1 && commaAfter.has(parts[i - 1][0]) && (opened || (sameKind && parts[i - 1][0].skill.category === kind))) {
        parts.splice(i - 1, 2, [...parts[i - 1], ...parts[i]]);
        i--;
      }
    }
    for (const part of parts) {
      const both = part.length === 2 && CONJUNCTIVE_SLASH_PAIRS.has(part.map((m) => m.skill.id).sort().join('|'));
      if (part.length === 1 || both) part.forEach((m) => groups.push([m]));
      else {
        groups.push(part);
        part.forEach((m) => hostsInOrGroups.add(m));
      }
    }
    return true;
  };
  const flush = () => {
    if (flushMixed()) return;
    if (run.length > 2 && slashAfter.size > 0 && commaAfter.size > 0 && slashAfter.size + commaAfter.size === run.length - 1) {
      const parts: SkillMention[][] = [[run[0]]];
      for (let k = 1; k < run.length; k++) {
        if (slashAfter.has(run[k - 1])) parts[parts.length - 1].push(run[k]);
        else parts.push([run[k]]);
      }
      const intro = clause.slice(Math.max(0, run[0].start - 30), run[0].start);
      if (!anyOfIntro.test(intro)) {
        for (const part of parts) {
          const both = part.length === 2 && CONJUNCTIVE_SLASH_PAIRS.has(part.map((m) => m.skill.id).sort().join('|'));
          if (both) part.forEach((m) => groups.push([m]));
          else {
            groups.push(part);
            if (part.length > 1) part.forEach((m) => hostsInOrGroups.add(m));
          }
        }
        return;
      }
    }
    const introText = clause.slice(Math.max(0, run[0].start - 30), run[0].start);
    const isOrRun = run.length > 1 && (runHasOr || anyOfIntro.test(introText)) && !runHasAnd;
    if (isOrRun) {
      const key = run.map((m) => m.skill.id).sort().join('|');
      const slashOnly = run.length === 2 && CONJUNCTIVE_SLASH_PAIRS.has(key);
      if (!slashOnly) {
        groups.push(run);
        run.forEach((m) => hostsInOrGroups.add(m));
      } else {
        run.forEach((m) => groups.push([m]));
      }
    } else {
      run.forEach((m) => groups.push([m]));
    }
  };
  for (let i = 1; i < mentions.length; i++) {
    const prev = mentions[i - 1];
    const cur = mentions[i];
    const gap = clause.slice(prev.end, cur.start).replace(/\([^()]*\)/g, ' ');
    const gapNorm = gap.replace(/\s+/g, ' ').trim().toLowerCase();
    const isOr = OR_GAP.test(gapNorm);
    const isAnd = /^(?:,\s*)?(?:and|&|as\s+well\s+as|plus)$/.test(gapNorm);
    const isComma = gapNorm === ',' || gapNorm === '';
    // "HTML/CSS/JavaScript": three things used together, so three asks, unless the post says "any of".
    const beside = gapNorm === '/' && usedTogether(prev.skill.id, cur.skill.id) && !anyOfIntro.test(clause.slice(Math.max(0, run[0].start - 30), run[0].start));
    if (!beside && (isOr || isAnd || isComma)) {
      run.push(cur);
      if (gapNorm === '/') slashAfter.add(prev);
      // A forgotten comma ("jQuery JSP/Servlets") must not turn the whole list into one either/or.
      if (gapNorm === ',' || (gapNorm === '' && cur.start > prev.end)) commaAfter.add(prev);
      if (isOr && gapNorm !== '/') orAfter.add(prev);
      if (isOr) runHasOr = true;
      if (isAnd) runHasAnd = true;
    } else {
      flush();
      run = [cur];
      slashAfter = new Set();
      commaAfter = new Set();
      orAfter = new Set();
      runHasOr = false;
      runHasAnd = false;
    }
  }
  flush();
  for (const [q, host] of hostOf) {
    if (!hostsInOrGroups.has(host)) groups.push([q]);
  }
  return [...groups, ...hostOrGroups];
}

/** Removes trailing experience/location qualifiers from a JD title: "Backend Engineer (2-4 years)" -> "Backend Engineer". */
export function cleanJdRoleTitle(title: string): string {
  return title
    .replace(/\s*[([]\s*\d+(?:\.\d+)?\s*(?:\+|(?:-|–|—|to)\s*\d+(?:\.\d+)?)?\s*\+?\s*(?:years?|yrs?)[^)\]]*[)\]]\s*$/i, '')
    .replace(/\s*[-–—|,]\s*\d+(?:\.\d+)?\s*(?:\+|(?:-|–|—|to)\s*\d+)?\s*\+?\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:exp(?:erience)?)?)?\s*$/i, '')
    .trim();
}
