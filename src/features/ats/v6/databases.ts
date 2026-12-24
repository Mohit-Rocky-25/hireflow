// ============================================================
// V6: a post that asks for "Databases" without naming one.
// The skill list has SQL, MySQL, MongoDB and so on but no plain "databases", so such a line used to
// disappear: it neither helped people who know databases nor counted against people who do not.
// It becomes one requirement that any database on the resume meets. When the post also names a
// database as strongly ("SQL", "PostgreSQL"), that row already covers it and nothing is added.
// ============================================================

import type { ParsedSection } from '../engine/types';
import type { TaggedLine } from '../engine/jdTagger';
import { isNotUsageOf, levelOfSection, type DirectMention } from './levels';
import type { EvidenceLevel, RequirementRow, ScoredTag } from './types';

/** What the row stands for; the suggestions and the learning plan read these ids. */
const ROW_IDS = ['sql', 'nosql'];
const DATABASE_IDS: readonly string[] = [
  'sql', 'nosql', 'dbms_fundamentals', 'postgresql', 'mysql', 'mongodb', 'couchdb', 'dynamodb', 'cassandra', 'sqlite',
  'oracle_db', 'sql_server', 'plsql', 'cockroachdb', 'neo4j', 'timescaledb',
];
/** Data warehouses are databases too, but naming one in a post is a different, narrower need. */
const WAREHOUSE_IDS: readonly string[] = ['clickhouse', 'snowflake', 'bigquery', 'redshift'];

/** One item of a list that says only "databases": "Knowledge of databases", "database design". */
const PLAIN_ASK = new RegExp(
  '^(?:(?:good|strong|basic|working|solid|sound|deep|hands-on|proven|practical)\\s+)*' +
    '(?:(?:knowledge|understanding|experience|proficiency|familiarity|expertise|exposure|skills?|proficient|experienced|familiar)\\s+(?:of|in|with|to)\\s+)?' +
    '(?:(?:modern|common|different|various)\\s+)?databases?' +
    '(?:\\s+(?:skills?|concepts?|fundamentals|basics|design|technolog(?:y|ies)|systems?|knowledge|experience))?$',
  'i'
);
const DATABASE_WORD = /\bdatabases?\b/i;
/** Technical work on a database, unlike "updated the donor database" in an office job. */
const TECHNICAL = /\b(?:schema|quer(?:y|ies)|index(?:es|ed|ing)?|normali[sz]\w*|tables?|migrat\w+|design\w*|built|build(?:ing)?|develop\w*|stor(?:e|es|ed|ing)|persist\w*|connect\w*|integrat\w*|administ\w*|optimi[sz]\w*|back-?ups?|replicat\w*|back-?end|apis?|server|transactions?)\b/i;
const NEGATED = /\b(?:no|not|never|without|haven'?t|hasn'?t|lack(?:s|ing)?)\b[^.;]{0,40}\bdatabases?\b/i;

const TAG_RANK: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
const LEVEL_RANK: Record<EvidenceLevel, number> = { work: 4, project: 3, listed: 2, missing: 1, contradicted: 0 };

const withoutBullet = (line: string) => line.replace(/^[\s\-*•▪●◦]+/, '').trim();

export function asksForDatabases(line: string): boolean {
  return withoutBullet(line)
    .split(/\s*(?:[,;/&]|\band\b)\s*/i)
    .some((part) => PLAIN_ASK.test(part.replace(/[.:]+$/, '').trim()));
}

/** The strongest place the post asks for databases without naming one. */
function askIn(lines: TaggedLine[]): { tag: ScoredTag; text: string } | null {
  let best: { tag: ScoredTag; text: string } | null = null;
  for (const l of lines) {
    if (l.tag !== 'required' && l.tag !== 'preferred' && l.tag !== 'duties') continue;
    if ((!best || TAG_RANK[l.tag] < TAG_RANK[best.tag]) && asksForDatabases(l.text)) best = { tag: l.tag, text: withoutBullet(l.text) };
  }
  return best;
}

/** Resume lines that say "database" in plain words: "designed the database schema". */
function plainMentions(sections: ParsedSection[]): DirectMention[] {
  const out: DirectMention[] = [];
  for (const sec of sections) {
    for (const raw of (sec.content || '').split(/\r?\n/)) {
      const line = withoutBullet(raw);
      if (!DATABASE_WORD.test(line) || NEGATED.test(line)) continue;
      if (levelOfSection(sec.type) === 'listed' || TECHNICAL.test(line)) out.push({ section: sec.type, line });
    }
  }
  return out;
}

export function databaseRow(
  rows: RequirementRow[],
  lines: TaggedLine[],
  sections: ParsedSection[],
  mentionIndex: Map<string, DirectMention[]>,
  fixFor: (level: EvidenceLevel, tag: ScoredTag, label: string) => string | null
): RequirementRow | null {
  const ask = askIn(lines);
  if (!ask) return null;
  if (rows.some((r) => TAG_RANK[r.tag] <= TAG_RANK[ask.tag] && r.skillIds.some((id) => DATABASE_IDS.includes(id)))) return null;

  const ids = [...DATABASE_IDS, ...WAREHOUSE_IDS];
  const named = ids.flatMap((id) => (mentionIndex.get(id) ?? []).filter((m) => !isNotUsageOf(new Set([id]), m.line)));
  const levelOf = (m: DirectMention): EvidenceLevel => (m.bareList ? 'listed' : levelOfSection(m.section));
  let level: EvidenceLevel = 'missing';
  let quote: string | null = null;
  let depth: number | undefined;
  for (const m of [...named, ...plainMentions(sections)]) {
    if (LEVEL_RANK[levelOf(m)] > LEVEL_RANK[level]) {
      level = levelOf(m);
      quote = m.line;
      depth = m.depth;
    } else if (level === 'project' && levelOf(m) === 'project' && (m.depth ?? 0) > (depth ?? 0)) {
      quote = m.line;
      depth = m.depth;
    }
  }
  const label = 'Databases';
  return {
    id: `${ask.tag}:databases`,
    tag: ask.tag,
    jdQuote: ask.text,
    skillIds: ROW_IDS,
    label,
    options: ['SQL', 'NoSQL'],
    level,
    ...(level === 'project' && depth !== undefined ? { projectDepth: depth } : {}),
    resumeQuote: quote,
    source: 'rules',
    unsure: false,
    advice: [],
    fix: fixFor(level, ask.tag, label),
  };
}
