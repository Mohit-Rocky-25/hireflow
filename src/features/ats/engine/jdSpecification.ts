// ============================================================
// ATS Resume Roaster — JD Specification helpers
// Section awareness, clause negation, natural-language OR groups,
// containment-safe skill mention scanning and role-title cleanup.
// Pure functions: no clock, no randomness, no I/O.
// ============================================================

import { ALL_TAXONOMY_SKILLS, verifyAmbiguityGuard } from '../knowledge/taxonomy';
import type { TaxonomySkill } from '../knowledge/taxonomy/types';

/** Where a JD line sits. `skip` sections never produce requirements. */
export type JdSectionKind = 'title' | 'context' | 'responsibilities' | 'requirements' | 'nice' | 'skip' | 'unknown';

const HEADER_PATTERNS: Array<{ kind: JdSectionKind; re: RegExp }> = [
  {
    kind: 'skip',
    re: /^(?:benefits?|perks?(?:\s*(?:&|and)\s*benefits?)?|what\s+we\s+offer|why\s+(?:join|work\s+with)\s+(?:us|[a-z0-9 .&-]+)|compensation(?:\s*(?:&|and)\s*benefits?)?|salary|ctc|equal\s+opportunity|eeo(?:\s+statement)?|diversity(?:\s*(?:&|and)\s*inclusion)?|how\s+to\s+apply|(?:hiring|interview|selection)\s+process|application\s+process|life\s+at\s+[a-z0-9 .&-]+|our\s+(?:values|culture)|disclaimer)\b/i,
  },
  {
    // "About the role / this job" describes the work itself, so it is read like responsibilities
    kind: 'responsibilities',
    re: /^about\s+(?:the|this)\s+(?:role|job|position|opportunity)\b/i,
  },
  {
    kind: 'context',
    re: /^(?:about(?:\s+(?:us|the\s+(?:company|team|organi[sz]ation)|[a-z0-9 .&-]{1,40}))?|who\s+we\s+are|company\s+(?:overview|profile|description)|our\s+(?:story|mission|company|team)|the\s+team|team\s+overview|overview)\b/i,
  },
  {
    kind: 'nice',
    re: /^(?:nice[\s-]*to[\s-]*have(?:s)?|good[\s-]*to[\s-]*have(?:s)?|preferred(?:\s+(?:qualifications?|skills?|experience))?|bonus(?:\s+points?)?|desired(?:\s+skills?)?|desirable|plus(?:es)?|additional\s+(?:skills?|qualifications?)|it\s+would\s+be\s+great\s+if)\b/i,
  },
  {
    kind: 'requirements',
    re: /^(?:requirements?|qualifications?|(?:basic|minimum|required|key)\s+(?:qualifications?|requirements?|skills?)|skills?(?:\s+(?:required|needed|&\s*experience))?|must[\s-]*have(?:s)?|mandatory(?:\s+skills?)?|what\s+(?:we(?:'|’)?re|we\s+are)\s+looking\s+for|who\s+you\s+are|you\s+(?:have|bring|should\s+have)|what\s+you(?:'|’)?ll\s+(?:need|bring)|eligibility(?:\s+criteria)?|technical\s+(?:skills?|requirements?|qualifications?)|must[\s-]*have\s+skills?|skills?\s*(?:&|and)\s*qualifications?|desired\s+profile|candidate\s+profile)\b/i,
  },
  {
    kind: 'responsibilities',
    re: /^(?:(?:key\s+|job\s+|your\s+|role\s*(?:&|and)\s*)?responsibilities|what\s+you(?:'|’)?ll\s+do|what\s+you\s+will\s+do|the\s+role|role\s+(?:overview|description|summary)|job\s+description|day[\s-]+to[\s-]+day|in\s+this\s+role)\b/i,
  },
];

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
  /\b(?:(?:is|are|was)\s+not\s+(?:required|needed|necessary|mandatory|essential|expected|a\s+requirement|a\s+must)|not\s+(?:required|needed|necessary|mandatory|a\s+requirement|essential|expected)|(?:is|are)n['’]?t\s+(?:required|needed|necessary|mandatory|essential)|no\s+need\s+(?:for|of|to)|(?:do|does)\s+not\s+(?:need|require)|(?:don|doesn)['’]?t\s+(?:need|require)|not\s+looking\s+for|(?:migrating|moving|moved|migrated)\s+away\s+from|being\s+(?:phased\s+out|retired|replaced|deprecated)|we\s+(?:don['’]?t|do\s+not)\s+use|no\s+(?:prior\s+)?(?:experience|knowledge)\s+(?:of|in|with)\s+[^,.;]+?\s+(?:is\s+)?(?:required|needed))\b/i;
const SOFTENER_REGEX = /\b(?:plus|nice[\s-]*to[\s-]*have|bonus|preferred|good[\s-]*to[\s-]*have|advantage|added\s+advantage)\b/i;

export type ClauseNegation = 'none' | 'excluded' | 'softened';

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
    .split(/(?<=[.;!?])\s+(?=[A-Z(])|;\s*|,?\s+\bbut\b\s+|,?\s+\bwhereas\b\s+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

export interface SkillMention {
  skill: TaxonomySkill;
  alias: string;
  start: number;
  end: number;
  ambiguousAccepted: boolean;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ALIAS_INDEX: Array<{ skill: TaxonomySkill; alias: string; re: RegExp }> = (() => {
  const out: Array<{ skill: TaxonomySkill; alias: string; re: RegExp }> = [];
  for (const skill of ALL_TAXONOMY_SKILLS) {
    const aliases = Array.from(new Set([skill.canonical, ...(skill.aliases || [])])).filter(Boolean);
    for (const alias of aliases) {
      out.push({
        skill,
        alias,
        re: new RegExp(`(?<![A-Za-z0-9+#.])${escapeRegex(alias)}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'gi'),
      });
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
export function scanSkillMentions(
  clause: string,
  validate?: (alias: string, clause: string, skillId: string) => boolean
): SkillMention[] {
  const raw: SkillMention[] = [];
  for (const { skill, alias, re } of ALIAS_INDEX) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(clause)) !== null) {
      raw.push({ skill, alias, start: m.index, end: m.index + m[0].length, ambiguousAccepted: false });
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  // Longest-span containment pruning. A brand followed by a generic noun keeps the brand
  // ("Redis caching" -> Redis, "AWS Lambda" -> AWS); a distinct product does not ("React Native", "PL/SQL").
  const GENERIC_TAIL = /^\s+(?:caching|cache|database|db|cluster|clusters|queue|queues|streams?|streaming|apis?|server|servers|services?|deployment|deployments|development|programming|scripting|lambda|functions?|storage|pipelines?|ecosystem|stack|platform|sdk)\b/i;
  const pruned = raw.filter(
    (a) =>
      !raw.some(
        (b) =>
          b !== a &&
          b.skill.id !== a.skill.id &&
          b.start <= a.start &&
          b.end >= a.end &&
          b.end - b.start > a.end - a.start &&
          !(b.start === a.start && GENERIC_TAIL.test(clause.slice(a.end, b.end)))
      )
  );
  // "Redis caching": the brand is the requirement; the generic "<noun> X" skill is the same requirement
  // spelled longer, so it is dropped rather than counted twice. ("AWS Lambda" keeps both: Lambda is a product.)
  const BRAND_ONLY_TAIL = /^\s+(?:caching|cache|database|db|clusters?|queues?|server|servers|services?|deployments?|development|programming|scripting|storage|pipelines?|ecosystem|stack|platform|sdk)\b/i;
  const isBrandTail = (brand: SkillMention, tail: SkillMention) => {
    // A longer mention that is itself a canonical skill name ("ETL Pipelines") is a real requirement.
    const tailText = clause.slice(tail.start, tail.end).toLowerCase().replace(/[^a-z0-9+#]/g, '');
    if (tail.skill.canonical.toLowerCase().replace(/[^a-z0-9+#]/g, '') === tailText) return false;
    const between = clause.slice(brand.end, tail.end);
    const m = between.match(BRAND_ONLY_TAIL);
    return Boolean(m && m[0].length === between.length);
  };
  const prunedBrand = pruned.filter(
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
    if (!bySkill.has(m.skill.id)) bySkill.set(m.skill.id, m);
  }
  const candidates = Array.from(bySkill.values()).sort((x, y) => x.start - y.start);

  const passesGuards = (m: SkillMention) =>
    verifyAmbiguityGuard(m.skill, clause) && (!validate || validate(m.alias, clause, m.skill.id));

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
    if (coordinatedWithKnown || prepositional || verbOrNoun || bareListItem) {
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
    const host = allMentions.find(
      (h) => h !== q && !hostOf.has(h) && h.end <= open && /^\s*$/.test(clause.slice(h.end, open))
    );
    if (host) hostOf.set(q, host);
  }
  const mentions = allMentions.filter((m) => !hostOf.has(m));
  const anyOfIntro = /\b(?:one\s+of|any\s+(?:one\s+)?of|either)\b/i;
  const groups: SkillMention[][] = [];
  const hostsInOrGroups = new Set<SkillMention>();
  let run: SkillMention[] = [mentions[0]];
  let runHasOr = false;
  let runHasAnd = false;
  const flush = () => {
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
    const isOr = /^(?:,\s*)?(?:or|\/|nor)$/.test(gapNorm) || gapNorm === '/' || /^,?\s*or$/.test(gapNorm);
    const isAnd = /^(?:,\s*)?(?:and|&|as\s+well\s+as|plus)$/.test(gapNorm);
    const isComma = gapNorm === ',' || gapNorm === '';
    if (isOr || isAnd || isComma) {
      run.push(cur);
      if (isOr) runHasOr = true;
      if (isAnd) runHasAnd = true;
    } else {
      flush();
      run = [cur];
      runHasOr = false;
      runHasAnd = false;
    }
  }
  flush();
  for (const [q, host] of hostOf) {
    if (!hostsInOrGroups.has(host)) groups.push([q]);
  }
  return groups;
}

/** Removes trailing experience/location qualifiers from a JD title: "Backend Engineer (2-4 years)" -> "Backend Engineer". */
export function cleanJdRoleTitle(title: string): string {
  return title
    .replace(/\s*[([]\s*\d+(?:\.\d+)?\s*(?:\+|(?:-|–|—|to)\s*\d+(?:\.\d+)?)?\s*\+?\s*(?:years?|yrs?)[^)\]]*[)\]]\s*$/i, '')
    .replace(/\s*[-–—|,]\s*\d+(?:\.\d+)?\s*(?:\+|(?:-|–|—|to)\s*\d+)?\s*\+?\s*(?:years?|yrs?)(?:\s+(?:of\s+)?(?:exp(?:erience)?)?)?\s*$/i, '')
    .trim();
}
