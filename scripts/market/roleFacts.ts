// ============================================================
// Copyright-safe role facts.
// A job posting's wording belongs to the employer. HireFlow keeps only facts read from it
// (title, level, location, team, skills, years, degree) plus a link to the original,
// and writes its own one-paragraph summary from those facts. No posting text is stored.
// ============================================================
import { readYearsAsk } from '../../src/features/ats/v6/yearsAsk';
import * as crypto from 'node:crypto';
import { extractSkills, getDeduplicatedSkills } from '../../src/lib/ats/extractSkills';

import type { RoleFacts } from '../../src/data/market/roleFactsText';
import { isReallyNamed, namedSkills } from './namedSkills';
export type { RoleFacts };
export { yearsLabel, writeSummary, factLines } from '../../src/data/market/roleFactsText';

export interface ExtractedRole {
  requiredSkills: string[];
  preferredSkills: string[];
  competencies: string[];
  facts: RoleFacts;
  /** Skills the posting names in so many words (namedSkills.ts). */
  named: string[];
  contentHash: string;
}

const PREFERRED_HEADING = /^(?:[-*•\s]*)(?:nice[\s-]to[\s-]have|preferred|bonus|good to have|pluses?|it'?s a plus|desired|additional(?:ly)?|extra credit)\b/i;
const REQUIRED_HEADING = /^(?:[-*•\s]*)(?:requirements?|qualifications?|minimum|basic qualifications|what you(?:'ll)? (?:need|bring)|you (?:have|bring|should have)|must[\s-]have|skills|who you are|about you)\b/i;

export function htmlToText(html: string): string {
  return (html || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|h\d|div)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

const SOFT_OR_PROCESS = /collaboration|communication|root cause|fundamentals|agile|jira|leadership|mentor|stakeholder|problem solving|ownership/i;

function skillIds(text: string): string[] {
  const deduped = getDeduplicatedSkills(extractSkills(text));
  const ids = Array.from(deduped.values())
    .map((m) => m.canonicalId)
    // "next steps", "next generation" are not Next.js: keep it only when written as the framework.
    .filter((id) => !/^next\.?js$/i.test(id) || /next\.?js/i.test(text));
  // Technical skills first, soft and process skills after, so summaries lead with the stack.
  return [...ids.filter((s) => !SOFT_OR_PROCESS.test(s)), ...ids.filter((s) => SOFT_OR_PROCESS.test(s))];
}

/** Years of experience the posting asks for, e.g. "4-7 years", "5+ years", "minimum 3 years". */
export function readYears(text: string): Pick<RoleFacts, 'yearsMin' | 'yearsMax'> {
  const re = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2}))?\s*\+?\s*(?:years?|yrs?)(?:'|’)?\s*(?:of\s+)?(?:\w+\s+){0,4}?(?:experience|exp\b)/i;
  const m = text.match(re);
  if (!m) return {};
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : undefined;
  if (!(a >= 0 && a <= 30) || (b !== undefined && (b < a || b > 35))) return {};
  return { yearsMin: a, yearsMax: b };
}

/** No tech post asks for more than this; "building on more than 30 years of experience" is the company about itself. */
const MOST_YEARS_ASKED = 20;

/**
 * The years a post asks for overall. The pattern above misses "8+ years of hands-on experience" and the resume checker's
 * reader leaves out asks of 15 years and more, so both read the post and the larger ask counts: "3+ years with Go"
 * inside a post that asks for 8 is not the ask.
 */
export function yearsAskedIn(required: string, plain: string): Pick<RoleFacts, 'yearsMin' | 'yearsMax'> {
  const possible = (y: Pick<RoleFacts, 'yearsMin' | 'yearsMax'>) => (y.yearsMin !== undefined && y.yearsMin <= MOST_YEARS_ASKED ? y : null);
  const first = possible(readYears(required)) ?? possible(readYears(plain));
  const ask = readYearsAsk(plain).ask;
  const second = ask && ask.min >= 1 ? { yearsMin: Math.floor(ask.min), yearsMax: ask.max === null ? undefined : Math.floor(ask.max) } : null;
  if (!first) return second ?? {};
  return second && second.yearsMin > first.yearsMin! ? second : first;
}

export function readDegree(text: string): RoleFacts['degree'] {
  const t = text.toLowerCase();
  const phd = /\bph\.?\s?d\b|doctorate/.test(t);
  const masters = /\bmaster'?s\b|\bm\.?\s?tech\b|\bm\.?\s?s\.?\b(?= in)|\bmca\b/.test(t);
  const bachelors = /\bbachelor'?s\b|\bb\.?\s?tech\b|\bb\.?\s?e\.?\b(?= in)|\bundergraduate degree\b|\bbs\b(?= in)|\bbsc\b/.test(t);
  if (bachelors && masters) return 'Bachelor’s or Master’s degree';
  if (bachelors) return 'Bachelor’s degree';
  if (masters) return 'Master’s degree';
  if (phd) return 'PhD';
  return undefined;
}

/** Map skills to the TalentLens competency ids used for scoring (keys of COMPETENCY_SIGNALS). */
export function mapSkillsToCompetencies(skills: string[]): string[] {
  const out = new Set<string>();
  const has = (re: RegExp) => skills.some((s) => re.test(s.toLowerCase()));
  if (has(/\bjava\b|spring/)) out.add('java');
  if (has(/python|django|fastapi|flask/)) out.add('python');
  if (has(/\bgo\b|golang/)) out.add('golang');
  if (has(/node|express|nest/)) out.add('nodejs');
  if (has(/react|next\.?js|vue|angular/)) out.add('react');
  if (has(/typescript|javascript/)) out.add('typescript');
  if (has(/\baws\b|gcp|azure|google cloud|cloud/)) out.add('aws');
  if (has(/kubernetes|k8s|docker|container/)) out.add('kubernetes');
  if (has(/machine learning|pytorch|tensorflow|llm|deep learning|nlp|computer vision|generative ai/)) out.add('ml');
  if (has(/sql|postgres|mysql|mongo|redis|cassandra|dynamo|elasticsearch|database/)) out.add('databases');
  if (has(/ci\/cd|terraform|ansible|jenkins|devops|sre|prometheus|grafana/)) out.add('devops');
  if (has(/security|oauth|owasp|siem|iam|soc\b|penetration/)) out.add('security');
  if (has(/swift|\bios\b/)) out.add('swift');
  if (has(/kotlin|android/)) out.add('kotlin');
  if (has(/spark|kafka|airflow|hadoop|flink|dbt|snowflake|bigquery|databricks/)) out.add('databases');
  if (has(/kafka|concurren|multithread|distributed/)) out.add('concurrency');
  out.add('systemdesign');
  if (out.size === 1) out.add('dsa');
  return Array.from(out);
}

/**
 * Read facts out of a posting's plain text. Skills listed under a "nice to have / preferred"
 * heading are kept apart from required ones. The text itself is discarded by the caller.
 */
export function extractRoleFacts(title: string, plain: string, extra: { employment?: string } = {}): ExtractedRole {
  const lines = plain.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  let zone: 'main' | 'required' | 'preferred' = 'main';
  const required: string[] = [];
  const preferred: string[] = [];
  const main: string[] = [];
  for (const line of lines) {
    if (line.length < 60 && PREFERRED_HEADING.test(line)) zone = 'preferred';
    else if (line.length < 60 && REQUIRED_HEADING.test(line)) zone = 'required';
    (zone === 'preferred' ? preferred : zone === 'required' ? required : main).push(line);
  }
  const said = (s: string) => isReallyNamed(s, `${title}\n${plain}`);
  const reqSkills = skillIds([title, ...main, ...required].join('\n')).filter(said);
  const prefSkills = skillIds(preferred.join('\n')).filter((s) => said(s) && !reqSkills.includes(s));
  const facts: RoleFacts = {
    ...yearsAskedIn(required.join('\n'), plain),
    degree: readDegree(plain),
    employment: extra.employment || undefined,
  };
  return {
    requiredSkills: reqSkills.slice(0, 15),
    preferredSkills: prefSkills.slice(0, 10),
    competencies: mapSkillsToCompetencies([...reqSkills, ...prefSkills]),
    facts,
    named: namedSkills(title, plain),
    contentHash: crypto.createHash('sha256').update(`${title}|${plain}`, 'utf8').digest('hex'),
  };
}

