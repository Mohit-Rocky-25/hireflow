// ============================================================
// ATS Resume Roaster — Deterministic bullet rewriter
// Restructures a candidate's own bullet into Action + What + How + Result.
// Hard rules: never add a number, tool, scope or claim the candidate did not write.
// Anything the candidate must supply is a [bracketed] prompt. No time words.
// ============================================================

import skillsData from '../knowledge/skills.json';
import type { SkillResult } from './types';
import { isStrongVerb } from './bulletAnalyzer';

export interface KeywordSwap {
  from: string;
  to: string;
}

export interface StructuredRewrite {
  /** Recommended rewrite: candidate's facts, restructured and cleaned. */
  structuredRewrite: string;
  /** Stronger opening verb that is only honest if the candidate did that part alone. */
  rewriteIfTrue?: string;
  /** Specific problems found in the original bullet. */
  issues: string[];
  /** Same-meaning swaps to the job description's wording. */
  keywordSwaps: KeywordSwap[];
  /** What kind of result to add, matched to what the bullet is about. */
  resultPrompt?: string;
  /** Job skills the candidate shows elsewhere that may belong in this bullet, only if used here. */
  toolHints: string[];
}

const GERUND_TO_PAST: Record<string, string> = {
  developing: 'Developed', building: 'Built', creating: 'Created', designing: 'Designed',
  implementing: 'Implemented', managing: 'Managed', maintaining: 'Maintained', writing: 'Wrote',
  testing: 'Tested', fixing: 'Fixed', debugging: 'Debugged', deploying: 'Deployed',
  integrating: 'Integrated', automating: 'Automated', analysing: 'Analysed', analyzing: 'Analyzed',
  migrating: 'Migrated', optimizing: 'Optimized', optimising: 'Optimised', improving: 'Improved',
  handling: 'Handled', leading: 'Led', running: 'Ran', setting: 'Set', making: 'Made',
  preparing: 'Prepared', documenting: 'Documented', configuring: 'Configured', training: 'Trained',
  coordinating: 'Coordinated', organizing: 'Organized', organising: 'Organised', reviewing: 'Reviewed',
  researching: 'Researched', supporting: 'Supported', using: 'Used', working: 'Worked',
  conducting: 'Conducted', teaching: 'Taught', mentoring: 'Mentored', monitoring: 'Monitored',
  refactoring: 'Refactored', scraping: 'Scraped', cleaning: 'Cleaned', modelling: 'Modelled',
  modeling: 'Modeled', planning: 'Planned', presenting: 'Presented', reducing: 'Reduced',
};

/** Bare verbs that follow "helped"/"assisted" ("helped migrate X"). */
const BARE_VERBS: Record<string, [string, string]> = {
  migrate: ['migrating', 'Migrated'], build: ['building', 'Built'], develop: ['developing', 'Developed'],
  design: ['designing', 'Designed'], test: ['testing', 'Tested'], fix: ['fixing', 'Fixed'],
  implement: ['implementing', 'Implemented'], create: ['creating', 'Created'], write: ['writing', 'Wrote'],
  deploy: ['deploying', 'Deployed'], integrate: ['integrating', 'Integrated'], automate: ['automating', 'Automated'],
  maintain: ['maintaining', 'Maintained'], debug: ['debugging', 'Debugged'], analyse: ['analysing', 'Analysed'],
  analyze: ['analyzing', 'Analyzed'], prepare: ['preparing', 'Prepared'], organize: ['organizing', 'Organized'],
  organise: ['organising', 'Organised'], improve: ['improving', 'Improved'], set: ['setting', 'Set'],
  run: ['running', 'Ran'], clean: ['cleaning', 'Cleaned'], document: ['documenting', 'Documented'],
};

/** Neutral verbs that describe the same activity as a weak opener; chosen from the bullet's object. */
const OBJECT_VERBS: Array<[RegExp, string]> = [
  [/\b(bugs?|issues?|defects?|errors?|crash(?:es)?)\b/i, 'Fixed'],
  [/\b(test(?:s|ing)?|test cases?|qa|unit tests?)\b/i, 'Tested'],
  [/\b(documentation|docs|readme|wiki|user guides?)\b/i, 'Documented'],
  [/\b(migrat\w*)\b/i, 'Migrated'],
  [/\b(deploy\w*|release\w*)\b/i, 'Deployed'],
  [/\b(dashboards?|reports?|analysis|insights?|metrics)\b/i, 'Prepared'],
  [/\b(events?|workshops?|sessions?|fests?|hackathons?)\b/i, 'Organized'],
  [/\b(ui|frontend|front-end|pages?|screens?|components?|landing page|website)\b/i, 'Built'],
  [/\b(apis?|endpoints?|backend|services?|features?|modules?|app|application|system|pipeline|tool|bot|model)\b/i, 'Developed'],
];

const STRONG_IF_TRUE: Record<string, string> = {
  Developed: 'Built', Built: 'Built', Fixed: 'Diagnosed and fixed', Tested: 'Wrote tests for',
  Documented: 'Wrote', Migrated: 'Led the migration of', Deployed: 'Owned deployment of',
  Prepared: 'Built', Organized: 'Led', Delivered: 'Owned',
};

const WEAK_OPENERS = [
  'was responsible for', 'responsible for', 'responsibilities included', 'tasked with', 'in charge of',
  'worked on', 'worked with', 'worked in', 'involved in', 'was involved in', 'was part of', 'part of',
  'helped with', 'helped to', 'helped', 'assisted with', 'assisted in', 'assisted', 'participated in',
  'contributed to', 'duties included', 'handled',
];
const ASSISTED = /^(?:helped|assisted|participated|contributed|supported|was part of|part of)\b/i;

const FILLERS: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, 'to'],
  [/\butili[sz]ed\b/gi, 'used'],
  [/\butili[sz]ing\b/gi, 'using'],
  [/\b(?:successfully|effectively|efficiently|various|etc\.?)\s*/gi, ''],
];

const RESULT_PROMPTS: Array<[RegExp, string]> = [
  [/\b(accuracy|f1|precision|recall|model|classifier|prediction|ml|machine learning|nlp|llm)\b/i,
    '[result: e.g. reached [X%] accuracy on [N] test samples, only if measured]'],
  [/\b(tests?|testing|qa|coverage|bugs?|defects?)\b/i,
    '[result: e.g. raised coverage to [X%] or caught [N] bugs before release, only if measured]'],
  [/\b(api|apis|endpoints?|backend|server|microservices?|cache|caching|chatbot|bot)\b/i,
    '[result: e.g. cut response time by [X%] or served [N] requests, only if measured]'],
  [/\b(deploy\w*|ci\/cd|pipeline|docker|kubernetes|aws|gcp|azure|infra\w*|build)\b/i,
    '[result: e.g. cut build or deploy time by [X%] or ran [N] services, only if measured]'],
  [/\b(data|datasets?|etl|dashboard|report|analysis|excel|power bi|tableau|records|rows|sql|quer(?:y|ies))\b/i,
    '[result: e.g. processed [N] records or cut manual effort by [X%], only if measured]'],
  [/\b(ui|frontend|front-end|react|page|screens?|website|app|android|ios|components?|layouts?|compose|flutter|tracking)\b/i,
    '[result: e.g. reached [N] users or cut load time by [X%], only if measured]'],
  [/\b(led|team|members|mentor\w*|event|club|workshop|students|volunteers)\b/i,
    '[result: e.g. led [N] people or grew turnout by [X%], only if true]'],
  [/\b(sales|revenue|clients?|customers?|leads|campaign|marketing)\b/i,
    '[result: e.g. brought in [N] leads or grew conversions by [X%], only if measured]'],
];
/** Skill categories that plausibly belong in a bullet about this kind of work. */
const DOMAIN_CATEGORIES: Array<[RegExp, string[]]> = [
  [/\b(accuracy|model|classifier|prediction|ml|machine learning|nlp|llm|dataset|datasets|data|etl|analysis|dashboard)\b/i, ['data_ml', 'databases', 'languages']],
  [/\b(tests?|testing|qa|coverage|bugs?)\b/i, ['testing', 'languages']],
  [/\b(api|apis|endpoint|backend|server|service|database|query|sql|cache|chatbot|bot)\b/i, ['backend', 'databases', 'languages', 'architecture']],
  [/\b(deploy\w*|ci\/cd|pipeline|docker|kubernetes|infra\w*|cloud)\b/i, ['devops', 'cloud']],
  [/\b(ui|frontend|front-end|page|screen|website|web app|component)\b/i, ['frontend', 'languages']],
  [/\b(android|ios|mobile|app)\b/i, ['mobile', 'frontend', 'languages']],
];

const DEFAULT_RESULT_PROMPT = '[result you measured: e.g. [X%] faster, cheaper or fewer errors, or [N] users or items]';

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(text: string, term: string): boolean {
  if (!term || term.length < 2) return false;
  return new RegExp(`(?:^|[^A-Za-z0-9+#])${escapeRe(term)}(?:$|[^A-Za-z0-9+#])`, 'i').test(text);
}

const SKILL_ALIASES: Map<string, string[]> = new Map(
  (skillsData as { skills: Array<{ id: string; aliases?: string[] }> }).skills.map((s) => [s.id, s.aliases || []]),
);

function capitalizeFirst(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function cleanBody(text: string): string {
  let out = text;
  for (const [re, rep] of FILLERS) out = out.replace(re, rep);
  return out.replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').trim();
}

export function pickResultPrompt(text: string): string {
  for (const [re, prompt] of RESULT_PROMPTS) if (re.test(text)) return prompt;
  return DEFAULT_RESULT_PROMPT;
}

export function buildStructuredRewrite(
  originalRaw: string,
  opts: { hasMetric: boolean; skillResults?: SkillResult[] },
): StructuredRewrite {
  const issues: string[] = [];
  let text = originalRaw.trim().replace(/^(?:[*\-•▪●]+\s*)/, '').replace(/[.;]+$/, '').trim();

  // First-person openers carry no information on a resume.
  if (/^(?:i|we|my team and i)\s+/i.test(text)) {
    issues.push('Starts with "I" or "we". Resume bullets drop the pronoun.');
    text = text.replace(/^(?:i|we|my team and i)\s+/i, '');
  }

  let verb = '';
  let rest = text;
  let assisted = false;
  let bareAssistedPast = '';
  const lower = text.toLowerCase();
  const weak = WEAK_OPENERS.find((w) => lower.startsWith(w + ' '));
  if (weak) {
    assisted = ASSISTED.test(weak);
    issues.push(`Opens with "${weak}", which hides what you did.`);
    rest = text.slice(weak.length).trim().replace(/^(?:to|with|in|on|for|the development of)\s+/i, '');
  }

  const firstWord = (rest.split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z]/g, '');
  const teamClause = weak ? rest.match(/^(?:a |the )?(?:[\w-]+\s)?team (?:that|which) ([a-z]+ed|built|led|ran|made|won)\s+(.*)$/i) : null;
  if (teamClause) {
    // "was part of the team that organized X" -> "Co-organized X": a team result, stated as one.
    verb = `Co-${teamClause[1].toLowerCase()}`;
    rest = teamClause[2];
    assisted = false;
  } else if (assisted && BARE_VERBS[firstWord]) {
    // "Helped migrate X" -> "Contributed to migrating X"; the stronger past tense is offered only if true.
    const [gerund, past] = BARE_VERBS[firstWord];
    rest = rest.split(/\s+/).slice(1).join(' ');
    verb = `Contributed to ${gerund}`;
    bareAssistedPast = past;
  } else if (GERUND_TO_PAST[firstWord]) {
    verb = GERUND_TO_PAST[firstWord];
    rest = rest.split(/\s+/).slice(1).join(' ').replace(/^of\s+/i, '');
  } else if (weak) {
    verb = OBJECT_VERBS.find(([re]) => re.test(rest))?.[1] || 'Delivered';
    if (assisted) verb = `Contributed to`;
  }

  if (/\b(?:was|were|been|being)\s+\w+ed\b/i.test(text)) {
    issues.push('Passive voice ("was built", "were tested"). Say who did it: you.');
  }

  // Keyword alignment: the bullet already names a job skill under a different name.
  const keywordSwaps: KeywordSwap[] = [];
  const jdSkills = (opts.skillResults || []).filter((s) => s.canonical);
  for (const s of jdSkills) {
    if (containsTerm(rest, s.canonical) || containsTerm(verb, s.canonical)) continue;
    const alias = (SKILL_ALIASES.get(s.skillId) || [])
      .filter((a) => a.toLowerCase() !== s.canonical.toLowerCase() && a.length >= 2)
      .sort((a, b) => b.length - a.length)
      .find((a) => containsTerm(rest, a));
    if (alias) {
      keywordSwaps.push({ from: alias, to: s.canonical });
      rest = rest.replace(new RegExp(`(^|[^A-Za-z0-9+#])${escapeRe(alias)}(?=$|[^A-Za-z0-9+#])`, 'i'), `$1${s.canonical}`);
    }
  }
  if (keywordSwaps.length > 0) {
    issues.push(`Uses different wording from the job description (${keywordSwaps.map((k) => `"${k.from}" → "${k.to}"`).join(', ')}). ATS keyword matching is literal.`);
  }

  const cleanedRest = cleanBody(rest);
  if (cleanedRest !== rest.trim()) issues.push('Contains filler words ("successfully", "utilized", "various") that add length, not meaning.');
  rest = cleanedRest;

  // The "How": job skills named in this bullet, or ones shown elsewhere that might belong here.
  const namedHere = jdSkills.filter((s) => containsTerm(rest, s.canonical));
  const domainCats = DOMAIN_CATEGORIES.find(([re]) => re.test(text))?.[1];
  const toolHints = namedHere.length > 0 || !domainCats
    ? []
    : jdSkills
      .filter((s) => s.status === 'verified' || s.status === 'weak' || s.status === 'inferred')
      .filter((s) => domainCats.includes(s.category))
      .map((s) => s.canonical)
      .filter((c, i, arr) => arr.indexOf(c) === i)
      .slice(0, 3);
  if (namedHere.length === 0 && domainCats) issues.push('Names no tool or method from the job description, so it adds no keyword match.');

  let body = verb ? `${verb} ${rest}` : capitalizeFirst(rest);
  const opener = (rest.split(/\s+/)[0] || '').replace(/[^A-Za-z-]/g, '');
  if (!verb && opener && !isStrongVerb(opener.toLowerCase()) && !/^[A-Za-z-]{2,}ed$/.test(opener)
    && !/^(?:built|led|ran|wrote|made|set|cut|grew|drove|won|took|kept|sent|taught|held|found|sold|shipped)$/i.test(opener)) {
    const words2 = rest.split(/\s+/);
    const keepCase = /^[A-Z]{2,}/.test(words2[0] || '') || /^[A-Z]/.test(words2[1] || '');
    const lowered = keepCase ? rest : `${rest.charAt(0).toLowerCase()}${rest.slice(1)}`;
    // "X dropped from A to B after fixing Y" -> "Fixed Y; X dropped from A to B" (same words, action first).
    const causal = rest.match(/^(.*?)\s+(?:after|by)\s+([a-z]+ing)\s+(.+)$/i);
    if (causal && GERUND_TO_PAST[causal[2].toLowerCase()]) {
      const outcome = keepCase ? causal[1] : `${causal[1].charAt(0).toLowerCase()}${causal[1].slice(1)}`;
      body = `${GERUND_TO_PAST[causal[2].toLowerCase()]} ${causal[3]}; ${outcome}`;
      issues.push('Opens with the outcome, and your action is hidden at the end. Lead with what you did.');
    } else if (/\b(?:dropped|fell|rose|went|grew|increased|decreased|improved|reduced|doubled|halved)\b/i.test(rest)) {
      issues.push('Opens with the outcome instead of your action. Lead with what you did, then the result.');
      body = `[What you did, e.g. Fixed or Built …], and as a result ${lowered}`;
    } else {
      issues.push('Has no action verb. Say what you did (built, designed, fixed …).');
      body = `[Built / Developed / Designed: pick what is true] ${lowered}`;
    }
  }
  if (toolHints.length > 0) body += ` [using which tool? e.g. ${toolHints.join(' / ')}, only if used here]`;

  let resultPrompt: string | undefined;
  if (!opts.hasMetric) {
    resultPrompt = pickResultPrompt(text);
    issues.push('No measured result. Recruiters skim for numbers.');
    body = `${body}, ${resultPrompt}`;
  }

  const words = text.split(/\s+/).length;
  if (words > 32) issues.push(`Long (${words} words). Keep bullets to one or two lines, or split this into two.`);

  let rewriteIfTrue: string | undefined;
  if (verb && STRONG_IF_TRUE[verb] && STRONG_IF_TRUE[verb] !== verb) {
    rewriteIfTrue = body.replace(verb, STRONG_IF_TRUE[verb]);
  } else if (verb.startsWith('Co-')) {
    rewriteIfTrue = body.replace(verb, `${capitalizeFirst(verb.slice(3))} [your own part, e.g. which area you ran] for`);
  } else if (bareAssistedPast) {
    rewriteIfTrue = body.replace(verb, `${bareAssistedPast} [the part you did yourself, e.g. how many of them] of`);
  } else if (assisted) {
    const neutral = OBJECT_VERBS.find(([re]) => re.test(rest))?.[1] || 'Delivered';
    rewriteIfTrue = body.replace('Contributed to', `${neutral} [the part you did yourself] of`);
  }

  return {
    structuredRewrite: body.replace(/\s{2,}/g, ' ').trim(),
    rewriteIfTrue,
    issues,
    keywordSwaps,
    resultPrompt,
    toolHints,
  };
}
