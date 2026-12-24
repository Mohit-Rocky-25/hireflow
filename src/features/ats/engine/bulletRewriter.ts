// ============================================================
// ATS Resume Roaster — Deterministic bullet rewriter
// Restructures a candidate's own bullet into Action + What + How + Result.
// Hard rules: never add a number, tool, scope or claim the candidate did not write.
// Anything the candidate must supply is a [bracketed] prompt. No time words.
// ============================================================

import skillsData from '../knowledge/skills.json';
import type { SkillResult } from './types';
import { isStrongVerb } from './bulletAnalyzer';
import { scanSkillMentions } from './jdSpecification';
import { showsResult } from '../v6/substance';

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
  Prepared: 'Built', Organized: 'Led',
};

const IRREGULAR_PAST: Record<string, string> = {
  build: 'built', write: 'wrote', run: 'ran', lead: 'led', make: 'made', set: 'set', cut: 'cut', drive: 'drove',
  take: 'took', keep: 'kept', send: 'sent', teach: 'taught', hold: 'held', find: 'found', sell: 'sold',
  give: 'gave', get: 'got', speak: 'spoke', choose: 'chose', grow: 'grew', win: 'won', bring: 'brought',
  begin: 'began', do: 'did', see: 'saw', meet: 'met', spend: 'spent', think: 'thought', put: 'put',
};

/** Past tense of a base verb: "tune" -> "tuned", "deploy" -> "deployed", "build" -> "built". */
export function pastTense(base: string): string {
  const w = base.toLowerCase();
  if (IRREGULAR_PAST[w]) return IRREGULAR_PAST[w];
  if (/e$/.test(w)) return `${w}d`;
  if (/[^aeiou]y$/.test(w)) return `${w.slice(0, -1)}ied`;
  if (/^[^aeiou]*[aeiou][bdgmnprt]$/.test(w) && w.length <= 4) return `${w}${w.slice(-1)}ed`;
  return `${w}ed`;
}

/** True for an action verb in any common form: "Investigate", "Reviews", "Investigated", "Built". */
export function isActionVerbToken(word: string): boolean {
  const w = word.toLowerCase().replace(/[^a-z-]/g, '');
  if (w.length < 2) return false;
  if (isStrongVerb(w)) return true;
  if (/^[a-z-]{2,}ed$/.test(w) || Object.values(IRREGULAR_PAST).includes(w)) return true;
  const base = w.replace(/(?<=[^s])s$/, '');
  return isStrongVerb(pastTense(base)) || Boolean(IRREGULAR_PAST[base]) ||
    /^(?:use|review|monitor|investigate|perform|maintain|analy[sz]e|triage|escalate|document|tune|coordinate|support|collect|correlate|prepare|handle|manage|own|ship|test|deploy|automate|configure|implement|design|develop|create|lead|mentor|research|track|report|audit|assess|validate|verify|respond|isolate|contain|detect|hunt|write|run|build|fix|debug|migrate|integrate|optimi[sz]e|reduce|improve|train|teach|present|plan|organi[sz]e|negotiate|sell|close|recruit|onboard|support)$/.test(base);
}

/** Verb implied by an action noun: "investigations" -> "Investigated", "migration" -> "Migrated". */
const NOMINAL_TO_VERB: Array<[RegExp, string]> = [
  [/^investigations?$/i, 'Investigated'], [/^migrations?$/i, 'Migrated'], [/^development$/i, 'Developed'],
  [/^implementations?$/i, 'Implemented'], [/^analys[ie]s$/i, 'Analysed'], [/^testing$/i, 'Tested'],
  [/^deployments?$/i, 'Deployed'], [/^reviews?$/i, 'Reviewed'], [/^audits?$/i, 'Audited'],
  [/^triage$/i, 'Triaged'], [/^integrations?$/i, 'Integrated'], [/^automation$/i, 'Automated'],
  [/^documentation$/i, 'Documented'], [/^monitoring$/i, 'Monitored'], [/^design$/i, 'Designed'],
  [/^maintenance$/i, 'Maintained'], [/^onboarding$/i, 'Onboarded'], [/^research$/i, 'Researched'],
];

const WEAK_OPENERS = [
  'was responsible for', 'responsible for', 'responsibilities included', 'tasked with', 'in charge of',
  'worked on', 'worked with', 'worked in', 'involved in', 'was involved in', 'was part of', 'part of',
  'helped with', 'helped to', 'helped', 'assisted with', 'assisted in', 'assisted', 'participated in',
  'contributed to', 'duties included', 'handled', 'supported', 'was tasked with', 'tasked with',
];
const ASSISTED = /^(?:helped|assisted|participated|contributed|supported|was part of|part of)\b/i;
const WORKED_WITH_TO = /^(?:worked|collaborated|partnered)\s+(?:closely\s+)?with\s+(.{2,60}?)\s+to\s+([a-z]+)\s+(.+)$/i;
/** "Used Excel for reports" -> the candidate picks the true verb: "[Built / Prepared ...] reports using Excel". */
const USED_FOR = /^used\s+(.{2,60}?)\s+(?:for|in|on)\s+(.+)$/i;
/** "Used Python to automate the weekly report" -> "Automated the weekly report using Python". */
const USED_TO_ACTION = /^used\s+(.{2,90}?)\s+to\s+([a-z]+)\s+(.+)$/i;
const PASSIVE_ACTION = /^(.{3,80}?)\s+(?:is|are|was|were)\s+(performed|conducted|executed|completed|handled|managed|carried\s+out|prepared|reviewed|tested|implemented|maintained)\s+(.*)$/i;

const FILLERS: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, 'to'],
  [/\butili[sz]ed\b/gi, 'used'],
  [/\butili[sz]ing\b/gi, 'using'],
  [/\b(?:successfully|effectively|efficiently|various|etc\.?)\s*/gi, ''],
];

const RESULT_PROMPTS: Array<[RegExp, string]> = [
  [/\b(alerts?|incidents?|(?:support|it|jira|helpdesk|service|security)\s+tickets?|tickets?\s+(?:resolved|closed|triaged)|investigat\w*|triage\w*|phishing|malware|vulnerabilit\w*|detections?|soc|siem|threats?|escalat\w*|analytic\s+rules?)\b/i,
    '[result: e.g. handled [N] alerts or cases, or cut triage or response time from [before] to [after], only if measured]'],
  [/\b(accuracy|f1|precision|recall|model|classifier|prediction|ml|machine learning|nlp|llm)\b/i,
    '[result: e.g. reached [X%] accuracy on [N] test samples, only if measured]'],
  [/\b(tests?|testing|qa|coverage|bugs?|defects?)\b/i,
    '[result: e.g. raised coverage to [X%] or caught [N] bugs before release, only if measured]'],
  [/\b(api|apis|endpoints?|backend|server|microservices?|cache|caching|chatbot|bot)\b/i,
    '[result: e.g. cut response time from [before] to [after] or served [N] requests, only if measured]'],
  [/\b(deploy\w*|ci\/cd|pipeline|docker|kubernetes|aws|gcp|azure|infra\w*|build)\b/i,
    '[result: e.g. cut build or deploy time from [before] to [after] or ran [N] services, only if measured]'],
  [/\b(data|datasets?|etl|dashboard|report|analysis|excel|power bi|tableau|records|rows|sql|quer(?:y|ies))\b/i,
    '[result: e.g. processed [N] records or cut manual effort from [before] to [after], only if measured]'],
  [/\b(ui|frontend|front-end|react|page|screens?|website|app|android|ios|components?|layouts?|compose|flutter|tracking)\b/i,
    '[result: e.g. reached [N] users or cut load time from [before] to [after], only if measured]'],
  [/\b(led|managed|mentor\w*|coached|members|event|club|workshop|students|volunteers)\b/i,
    '[result: e.g. led [N] people or grew turnout from [before] to [after], only if true]'],
  [/\b(sales|revenue|clients?|customers?|leads|campaign|marketing)\b/i,
    '[result: e.g. brought in [N] leads or grew conversions from [before] to [after], only if measured]'],
];
/** Skill categories that plausibly belong in a bullet about this kind of work. */
const DOMAIN_CATEGORIES: Array<[RegExp, string[]]> = [
  [/\b(alerts?|incidents?|phishing|malware|siem|soc|threats?|detections?|vulnerabilit\w*|firewall|kql|sentinel|splunk|defender|edr|security)\b/i, ['security']],
  [/\b(accuracy|model|classifier|prediction|ml|machine learning|nlp|llm|dataset|datasets|data|etl|analysis|dashboard)\b/i, ['data_ml', 'databases', 'languages']],
  [/\b(tests?|testing|qa|coverage|bugs?)\b/i, ['testing', 'languages']],
  [/\b(api|apis|endpoint|backend|server|service|database|query|sql|cache|chatbot|bot)\b/i, ['backend', 'databases', 'languages', 'architecture']],
  [/\b(deploy\w*|ci\/cd|pipeline|docker|kubernetes|infra\w*|cloud)\b/i, ['devops', 'cloud']],
  [/\b(ui|frontend|front-end|page|screen|website|web app|component)\b/i, ['frontend', 'languages']],
  [/\b(android|ios|mobile|app)\b/i, ['mobile', 'frontend', 'languages']],
];

const DEFAULT_RESULT_PROMPT = '[result you measured: from [before] to [after], or [N] users or items, and how you checked it]';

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
  let nominalIfTrue = '';
  let passiveIfTrue = '';
  let pickVerb = false;
  const lower = text.toLowerCase();

  // "Worked with a senior analyst to tune 8 rules; alerts fell 18%" -> "Tuned 8 rules with a senior
  // analyst; alerts fell 18%": the candidate's own action first, the shared credit kept.
  const workedWith = text.match(WORKED_WITH_TO);
  const workedWithHandled = Boolean(workedWith && isActionVerbToken(workedWith[2]));
  if (workedWith && workedWithHandled) {
    const tail = workedWith[3];
    const cut = tail.search(/;|,\s+(?:which|resulting|reducing|cutting|improving|and\s+(?:reduced|cut|improved))\b/i);
    const action = cut >= 0 ? tail.slice(0, cut) : tail;
    const after = cut >= 0 ? tail.slice(cut) : '';
    verb = capitalizeFirst(pastTense(workedWith[2]));
    rest = `${action} with ${workedWith[1]}${after}`;
    issues.push(`Opens with who you worked with. Lead with what you did; the shared credit stays at the end.`);
  }

  // "Used X; designed Y" / "Used X to automate Y": "used" only says a tool was touched. The verb that
  // follows is the candidate's real action, so it leads and the tools move to "using X".
  let usedHandled = false;
  if (!workedWithHandled && /^used\s/i.test(text)) {
    const usedTo = text.match(USED_TO_ACTION);
    let m: RegExpMatchArray | null = usedTo && isActionVerbToken(usedTo[2]) ? usedTo : null;
    if (!m) {
      // Try every separator after the tool list ("A, B and C; designed ..."), not just the first comma.
      const afterUsed = text.slice(5);
      const sep = /(?:;|,|\s-\s|\sand\s)\s*([A-Za-z]+)\s+/g;
      let hit: RegExpExecArray | null;
      while ((hit = sep.exec(afterUsed)) !== null) {
        if (isActionVerbToken(hit[1]) && /(?:ed|built|wrote|ran|led|made|set|cut)$/i.test(hit[1])) {
          m = ['', afterUsed.slice(0, hit.index), hit[1], afterUsed.slice(hit.index + hit[0].length)] as unknown as RegExpMatchArray;
          break;
        }
      }
    }
    const usedFor = m ? null : text.match(USED_FOR);
    if (usedFor) {
      verb = '[Built / Prepared / Automated: pick what is true]';
      rest = `${usedFor[2]} using ${usedFor[1]}`;
      usedHandled = true;
      issues.push('Opens with "Used", which says a tool was touched, not what you did. Say what you made or changed with it.');
    }
    if (m && isActionVerbToken(m[2])) {
      const tools = m[1].trim();
      const action = m[3];
      const cut = action.search(/\.\s+[A-Z]|;\s/);
      const head = cut >= 0 ? action.slice(0, cut) : action;
      const tail = cut >= 0 ? action.slice(cut) : '';
      verb = capitalizeFirst(/ed$|^(?:built|wrote|ran|led|made|set|cut|drove|kept|sent|held|found)$/i.test(m[2]) ? m[2].toLowerCase() : pastTense(m[2]));
      rest = `${head} using ${tools}${tail}`;
      usedHandled = true;
      issues.push(`Opens with "Used", which says a tool was touched, not what you did. Lead with "${verb}".`);
    }
  }

  // "Device isolation is performed with approval from the incident lead": no actor. The active
  // version is offered only as "if you did this yourself".
  const passive = workedWithHandled || usedHandled ? null : text.match(PASSIVE_ACTION);
  if (passive) {
    const participle = passive[2].replace(/\s+/g, ' ');
    passiveIfTrue = `${capitalizeFirst(participle)} ${passive[1].charAt(0).toLowerCase()}${passive[1].slice(1)} ${passive[3]}`.trim();
    issues.push('Passive voice: it does not say who did it. If you did it, say so with an action verb.');
  }

  const weak = workedWithHandled || usedHandled ? undefined : WEAK_OPENERS.find((w) => lower.startsWith(w + ' '));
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
    const objectVerb = OBJECT_VERBS.find(([re]) => re.test(rest))?.[1];
    if (assisted) {
      verb = 'Contributed to';
      // "Supported phishing investigations by ..." -> if true: "Investigated phishing by ...".
      const words = rest.split(/\s+/);
      const idx = words.slice(0, 4).findIndex((w) => NOMINAL_TO_VERB.some(([re]) => re.test(w.replace(/[^A-Za-z]/g, ''))));
      if (idx >= 0) {
        const nv = NOMINAL_TO_VERB.find(([re]) => re.test(words[idx].replace(/[^A-Za-z]/g, '')))![1];
        nominalIfTrue = [nv, ...words.slice(0, idx), ...words.slice(idx + 1)].join(' ');
      }
    } else if (objectVerb) {
      verb = objectVerb;
    } else {
      // Never invent a verb ("Delivered"): the candidate picks the one that is true.
      pickVerb = true;
    }
  }

  if (!passive && /\b(?:was|were|been|being)\s+\w+ed\b/i.test(text)) {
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

  // The "How": job skills named in this bullet (by any alias), or ones shown elsewhere that might belong here.
  const mentionedIds = new Set(scanSkillMentions(rest).map((m) => m.skill.id));
  const namedHere = jdSkills.filter((s) =>
    containsTerm(rest, s.canonical) || mentionedIds.has(s.skillId) || (s.orAlternatives || []).some((a) => mentionedIds.has(a)));
  const domainCats = DOMAIN_CATEGORIES.find(([re]) => re.test(text))?.[1];
  const toolHints = namedHere.length > 0 || !domainCats
    ? []
    : jdSkills
      .filter((s) => s.status === 'verified' || s.status === 'weak' || s.status === 'inferred')
      .filter((s) => domainCats.includes(s.category))
      // Hint tools, not concepts: "KQL" or "Docker", never "Phishing & Email Threat Analysis".
      .filter((s) => s.canonical.length <= 28 && !/&|\band\b|analysis|management|response|fundamentals|principles|engineering|security$/i.test(s.canonical))
      .map((s) => s.canonical)
      .filter((c, i, arr) => arr.indexOf(c) === i)
      .slice(0, 3);
  if (namedHere.length === 0 && domainCats) issues.push('Names no tool or method from the job description, so it adds no keyword match.');

  let body = verb ? `${verb} ${rest}` : pickVerb ? `[Built / Fixed / Analysed: pick what is true] ${rest}` : capitalizeFirst(rest);
  const opener = (rest.split(/\s+/)[0] || '').replace(/[^A-Za-z-]/g, '');
  if (!verb && !pickVerb && !passive && opener && !isActionVerbToken(opener)) {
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
  // "Compared 5 brackets with the simulation; the largest gap was 11%" is a result already.
  if (!opts.hasMetric && !showsResult(text)) {
    resultPrompt = pickResultPrompt(text);
    issues.push('Does not show a result. Say what changed and how you know; a percentage with nothing behind it does not help.');
    body = `${body}, ${resultPrompt}`;
  }

  const words = text.split(/\s+/).length;
  if (words > 32) issues.push(`Long (${words} words). Keep bullets to one or two lines, or split this into two.`);

  let rewriteIfTrue: string | undefined;
  if (passiveIfTrue) {
    rewriteIfTrue = resultPrompt ? `${passiveIfTrue}, ${resultPrompt}` : passiveIfTrue;
  } else if (nominalIfTrue) {
    rewriteIfTrue = resultPrompt ? `${nominalIfTrue}, ${resultPrompt}` : nominalIfTrue;
  } else if (verb && STRONG_IF_TRUE[verb] && STRONG_IF_TRUE[verb] !== verb) {
    rewriteIfTrue = body.replace(verb, STRONG_IF_TRUE[verb]);
  } else if (verb.startsWith('Co-')) {
    rewriteIfTrue = body.replace(verb, `${capitalizeFirst(verb.slice(3))} [your own part, e.g. which area you ran] for`);
  } else if (bareAssistedPast) {
    rewriteIfTrue = body.replace(verb, `${bareAssistedPast} [the part you did yourself, e.g. how many of them] of`);
  } else if (assisted) {
    const neutral = OBJECT_VERBS.find(([re]) => re.test(rest))?.[1];
    rewriteIfTrue = neutral
      ? body.replace('Contributed to', `${neutral} [the part you did yourself] of`)
      : body.replace('Contributed to', '[What you did yourself, e.g. Built or Tested] [which part] of');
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

/** Openers that say you touched something, not what you did. */
const GENERIC_OPENER_WORDS = new Set(['used', 'worked', 'did', 'handled', 'helped', 'assisted', 'supported', 'participated', 'involved', 'responsible', 'was', 'were', 'got', 'took', 'utilized', 'utilised']);

/**
 * True when a bullet's wording hides the candidate's action: it opens with a weak phrase ("Responsible
 * for", "Worked on"), a generic verb ("Used", "Handled"), or no action verb at all. A specific past-tense
 * verb ("Reworked", "Added", "Containerized") is not weak. Shared by the report's weak-bullet count and
 * the rewrite selection, so both always agree.
 */
/** Bullets scoring at or above this are not called underperforming and never get a rewrite. */
export const UNDERPERFORMING_BULLET_SCORE = 60;

/**
 * The single rule for "this bullet is underperforming and gets a rewrite". The weak-bullet count,
 * the report's bullet flags and the rewrite list all use it, so they can never disagree.
 */
export function bulletNeedsRewrite(b: { rawText: string; score: number; hasWeakPhrase?: boolean; hasMetric?: boolean }): boolean {
  if (!b.rawText || b.rawText.trim().length <= 15) return false;
  if (!(b.score < UNDERPERFORMING_BULLET_SCORE)) return false;
  return Boolean(b.hasWeakPhrase) || bulletHidesAction(b.rawText) || (!b.hasMetric && !showsResult(b.rawText));
}

export function bulletHidesAction(rawText: string): boolean {
  const text = (rawText || '').trim().replace(/^(?:[*\-•▪●]+\s*)/, '');
  const lower = text.toLowerCase();
  if (WEAK_OPENERS.some((w) => lower.startsWith(w + ' '))) return true;
  const first = (text.split(/\s+/)[0] || '').replace(/[^A-Za-z-]/g, '');
  if (!first) return false;
  if (GENERIC_OPENER_WORDS.has(first.toLowerCase())) return true;
  if (/^(?:i|we|my)$/i.test(first)) return true;
  return !(isActionVerbToken(first) || /^[A-Za-z-]{3,}ed$/i.test(first));
}
