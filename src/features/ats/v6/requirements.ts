// ============================================================
// ATS Resume Roaster V6 — requirement rows.
// One row per requirement the job post states (a skill, or an OR group the post writes),
// tagged by where the post puts it and levelled by what the resume shows.
// ============================================================

import type { JdAnalysis, ParsedSection, SkillResult } from '../engine/types';
import { holdCertificates } from './certificates';
import { tagForSkills, type TaggedLine } from '../engine/jdTagger';
import { holdsEverydayTool, scanSkillMentions } from '../engine/jdSpecification';
import { settleUncertain } from '../engine/riskyMeaning';
import { isBareSkillList, isNotUsageOf, LEVEL_RANK, levelForSkill, levelOfMention, levelOfSection, resumeLinesFor, type DirectMention } from './levels';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import { kindOfSection, projectTexts, readResumeLines, saysWhatWasDone, type LineKind } from './lineContext';
import { doneByOthers, readProject, tracesFault } from './substance';
import { isCodingPractice, onlyNearWork } from './bulletProof';
import { COURSE_AS_PROJECT_DEPTH, NEAR_WORK_CREDIT, PROOF_CREDIT } from '../../../config/experienceRules';
import { readExperience } from './experience';
import { databaseRow } from './databases';
import { misspelledMentions } from './spelling';
import { FOR_OUTPUT, SAME_JOB } from '../../../config/productGroups';
import { SAME_JOB_TOOLS } from '../../../config/sameJobTools';
import { LISTED_THROUGH, provenBy, USED_THROUGH } from '../../../config/impliedSkills';
import { usedThoughOnlyListed } from './corroborate';
import { bestClueLine, CLUES_WHEN_LISTED, CLUES_WHEN_UNNAMED } from './clues';
import { NEVER_A_GAP, NEVER_ON_CS_POST, NOT_AN_ASK } from '../../../config/computerScience';
import { SHOWN_BY } from '../knowledge/taxonomy/engineeringPack';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { NAMES_INSIDE } from '../knowledge/taxonomy/csSkillNames';
import { askAbout } from './questions';
import { postName } from './postNames';
import { isBusinessWord, isCsSkill } from './csPost';
import { allSpans, areModules, askedName, askedSpans, isAskedName, listedAsOneKind, rowIdOf, wideId } from './askedNames';
import { asksOnLine, OPEN_LIST, standIns, type NameOnLine } from './choices';
import { LEARNING_LABEL, namedLevel } from './named';
import type { EvidenceLevel, RequirementRow, ScoredTag, UseQuestion } from './types';

/** CS fundamentals a mass campus post screens on; a CS or IT degree is listed evidence for them. */
export const CAMPUS_FUNDAMENTALS: ReadonlySet<string> = new Set(['dbms_fundamentals', 'oop', 'operating_systems', 'tcp_ip', 'dsa']);
const CS_DEGREE_LINE = /\b(?:computer\s+science|computer\s+engineering|\bCSE\b|information\s+technology|\bB\.?\s?Tech\b.*\bIT\b|\bMCA\b|\bBCA\b|software\s+engineering)\b/i;

function campusDegreeLine(sections: ParsedSection[]): string | null {
  for (const sec of sections) {
    if (!/education|coursework|academic/i.test(sec.type)) continue;
    for (const raw of (sec.content || '').split(/\r?\n/)) {
      const line = raw.replace(/^[\s\-*•▪●◦]+/, '').trim();
      if (CS_DEGREE_LINE.test(line)) return line;
    }
  }
  return null;
}

/** Said once for JSON and HTTP together in "Fix first" (buildReport.ts). */
export const THROUGH_REST = 'Your REST API line shows it, so it counts as listed. For full credit, name it in that line:';

/** Soft skills a resume line cannot show in a fair way: shown, never scored. */
export const NOT_SCORED_SKILLS: ReadonlySet<string> = new Set(['communication_skills']);
const NOT_SCORED_FIX = 'Interviews judge this, not resume lines, so it is not counted in Fit. Be ready to show it.';

export function fixFor(level: EvidenceLevel, tag: ScoredTag, label: string): string | null {
  switch (level) {
    case 'missing':
      return tag === 'duties'
        ? `Not found in your resume. If you have used ${label}, mention it; it helps but is not required.`
        : `Not found in your resume. If you have used ${label}, add a bullet that shows where; if not, plan a small project that uses it.`;
    case 'contradicted':
      return `Your resume says you have not used ${label} yet. Build a small project that uses it before claiming it.`;
    case 'learning':
      return `Your resume says you are learning ${label}, so it earns a small part of the points. Finish one small project with it and add that line.`;
    case 'listed':
      return `Only listed. Add one work or project bullet that shows where you used ${label}.`;
    default:
      return null;
  }
}

export const PLACE_OF: Record<LineKind, string> = { work: 'experience', project: 'projects', listed: 'skills' };

/** Every work and project line, whether or not it names a skill; kept beside the index made from the same resume. */
const DONE_LINES = new WeakMap<ReadonlyMap<string, DirectMention[]>, DirectMention[]>();

/** "React and Node course (Udemy), finished Nov 2025" names a course, not work done with React. */
const COURSE_TITLE = /\b(?:course|training|certificat\w*|boot\s?camp|specialization|nptel|udemy|coursera)\b/i;
/** "TryHackMe SOC Level 1 path completed". */
const COURSE_DONE = /\b(?:completed|finished|passed|cleared|certified)\b/i;
const COURSE_TITLE_WORDS = 10;
const STUDIED_AFTER = /^\s*(?:&\s*\w+\s+)?(?:graduate|postgraduate|undergraduate|student|major|degree|hono(?:u)?rs|branch|stream)\b/i;
/** The short degrees need their capitals and a joining word: "project me React use kiya" is Hindi, not an M.E. */
const STUDIED_BEFORE = /(?:\b(?:B\.?\s?Sc|M\.?\s?Sc|B\.?\s?Tech|M\.?\s?Tech|B\.?E|M\.?E|BCA|MCA)\b\.?\s*(?:(?:in|of|with)\s+|[,(-]\s*)|\b(?:[Bb]achelor'?s?|[Mm]aster'?s?|[Dd]egree|[Gg]raduated?|[Dd]iploma|[Mm]ajor(?:ing|ed)?)\s+(?:degree\s+)?(?:in|of|with)\s+)$/;

/** "Served clients such as Microsoft, Cisco, Oracle": companies, not tools. */
const CLIENT_LIST = /\b(?:clients?|customers?|companies|brands)\s+(?:such\s+as\b|like\b|including\b|include\b|are\b|were\b|:)/i;

const FAULT_TRACING = 'root_cause_analysis';

export const doneLinesOf = (index: ReadonlyMap<string, DirectMention[]>): DirectMention[] => DONE_LINES.get(index) ?? [];

/** Every resume line that names a skill directly, keyed by skill id. `asked`: names the post asks for that the skill list does not hold. */
export function indexResumeMentions(sections: ParsedSection[], asked: readonly string[] = []): Map<string, DirectMention[]> {
  const out = new Map<string, DirectMention[]>();
  const unclear = new Map<string, DirectMention[]>();
  const unread: Array<{ line: string; place: string; project?: { level: number } }> = [];
  const lines = readResumeLines(sections);
  const { typeOfLine } = readExperience(lines, new Date());
  const done: DirectMention[] = [];
  DONE_LINES.set(out, done);
  const projects = new Map([...projectTexts(lines)].map(([block, text]) => [block, readProject(text)]));
  // "LEARNING" on a line of its own speaks for the lines under it, up to the next part of the resume.
  let learningIn: number | null = null;
  for (const { line, section, kind, block, heading, sec, stack, employer } of lines) {
    if (employer || CLIENT_LIST.test(line)) continue;
    const alone = LEARNING_LABEL.test(line) && !/:\s*\S/.test(line);
    if (alone) learningIn = sec ?? -1;
    else if (learningIn !== null && (learningIn !== (sec ?? -1) || kind !== 'listed')) learningIn = null;
    const learning = learningIn !== null || LEARNING_LABEL.test(line) || LEARNING_LABEL.test((heading ?? '').trim());
    const found = scanSkillMentions(line, undefined, { keepBrandTails: true });
    const askedHere = asked.map((id) => ({ id, spans: askedSpans(line, id) })).filter((x) => x.spans.length > 0);
    const bareList = !stack && isBareSkillList(line, [...found, ...askedHere.flatMap((x) => x.spans)]);
    // The line's own reading wins over the heading above it.
    const place = kind === kindOfSection(section) ? section : PLACE_OF[kind];
    const project = block === undefined ? undefined : projects.get(block);
    const type = typeOfLine.get(line);
    const ownWork = type === 'course' && block !== undefined && (projects.get(block)?.level ?? 0) >= COURSE_AS_PROJECT_DEPTH;
    const proof = type && type !== 'job' && !ownWork ? { proof: PROOF_CREDIT[type].otherRole } : {};
    const near = kind !== 'listed' && onlyNearWork(line) ? { proof: Math.min(proof.proof ?? 1, NEAR_WORK_CREDIT) } : {};
    const practice = isCodingPractice(line);
    const courseTitle = (type === 'course' || type === 'industrial_training' || type === 'visit') && (COURSE_TITLE.test(line) || (type === 'course' && COURSE_DONE.test(line))) && (!saysWhatWasDone(line) || line.split(/\s+/).length <= COURSE_TITLE_WORDS);
    const claimOnly = Boolean(project?.claimOnly(line)) && !bareList;
    if (kind !== 'listed' && !bareList && !claimOnly && !learning && !courseTitle && !proof.proof) unread.push({ line, place, project });
    if (kind !== 'listed' && !bareList && !claimOnly && !doneByOthers(line, 0, line.length)) done.push({ section: place, line, ...(project ? { depth: project.level } : {}) });
    // "AWS Lambda" is read as serverless, "Apex triggers" as Salesforce development: each names the other skill too.
    for (const m of [...found]) {
      for (const [inside, id] of NAMES_INSIDE) {
        if (m.skill.id !== id && inside.test(line.slice(m.start, m.end)) && !found.some((x) => x.skill.id === id)) found.push({ ...m, skill: SKILL_BY_ID.get(id)! });
      }
    }
    const names = [
      ...found.map((m) => ({ id: m.skill.id, start: m.start, end: m.end, uncertain: m.uncertain })),
      ...askedHere.map((x) => ({ id: x.id, ...x.spans[0], uncertain: false })),
    ];
    for (const m of names) {
      // "Statistics graduate", "B.Sc. in Statistics": what was studied, not work done with it.
      const studied = kind !== 'listed' && (STUDIED_AFTER.test(line.slice(m.end)) || STUDIED_BEFORE.test(line.slice(0, m.start)));
      const into = m.uncertain ? unclear : out;
      const list = into.get(m.id) ?? [];
      if (!list.some((x) => x.line === line)) {
        list.push({
          section: place,
          line,
          ...proof,
          ...near,
          ...(practice ? { practice: true } : {}),
          ...(learning ? { learning: true } : {}),
          ...(courseTitle ? { courseTitle: true } : {}),
          ...(bareList || studied ? { bareList: true } : {}),
          ...(project ? { depth: project.level } : {}),
          ...(claimOnly ? { claimOnly: true } : {}),
          ...(kind !== 'listed' && doneByOthers(line, m.start, m.end) ? { byOthers: true } : {}),
        });
      }
      into.set(m.id, list);
    }
    // Finding out why something fails is root cause analysis, whether or not the line calls it that.
    if (kind !== 'listed' && !claimOnly && !found.some((m) => m.skill.id === FAULT_TRACING) && tracesFault(line)) {
      out.set(FAULT_TRACING, [...(out.get(FAULT_TRACING) ?? []), { section: place, line, ...(project ? { depth: project.level } : {}) }]);
    }
  }
  // A tool the resume names plainly once is the same tool on its other lines: "Cypress runs for login" with Cypress under
  // Skills, "(Java, Oracle)" beside a project with Oracle under Skills.
  const known = new Set(out.keys());
  for (const { line, place, project } of unread) {
    if (!holdsEverydayTool(line)) continue;
    for (const m of scanSkillMentions(line, undefined, { keepBrandTails: true, known })) {
      const list = out.get(m.skill.id);
      if (list && !m.uncertain && !list.some((x) => x.line === line)) list.push({ section: place, line, ...(project ? { depth: project.level } : {}), ...(doneByOthers(line, m.start, m.end) ? { byOthers: true } : {}) });
    }
  }
  for (const id of unclear.keys()) if (known.has(id)) out.get(id)!.push(...unclear.get(id)!);
  // "SCR" alone could be two things: it counts when the resume names other skills of that branch.
  for (const id of settleUncertain(unclear.keys(), out.keys())) out.set(id, [...(out.get(id) ?? []), ...unclear.get(id)!]);
  return out;
}

/**
 * How the whole resume backs up the skills it names, whatever the post asks for.
 * evidenced: skills used in a work or project line; listedOnly: skills only named in lists.
 */
export interface ResumeSkillProfile {
  evidenced: number;
  listedOnly: number;
  bareLines: Set<string>;
}

export function resumeSkillProfile(mentionIndex: Map<string, DirectMention[]>, countProfessional = true): ResumeSkillProfile {
  let evidenced = 0;
  let listedOnly = 0;
  const bareLines = new Set<string>();
  for (const [skillId, mentions] of mentionIndex) {
    if (!countProfessional && PROFESSIONAL_SKILL_IDS.has(skillId)) continue;
    for (const m of mentions) if (m.bareList) bareLines.add(m.line);
    const used = mentions.filter((m) => !m.learning && !isNotUsageOf(new Set([skillId]), m.line));
    if (used.length === 0) continue;
    if (used.some((m) => !m.bareList && !m.claimOnly && levelOfSection(m.section) !== 'listed')) evidenced++;
    else listedOnly++;
  }
  return { evidenced, listedOnly, bareLines };
}

const RANKS = LEVEL_RANK;

const isOwnName = (r: RequirementRow) => r.label === SKILL_BY_ID.get(r.skillIds[0])?.canonical;

/** Skill ids that name the same thing in the two halves of the taxonomy. */
const SAME_SKILL: ReadonlyArray<ReadonlySet<string>> = [
  new Set(['etl', 'etl_pipelines']),
  new Set(['linux', 'linux_cli', 'linux_sysadmin']),
  new Set(['application_security', 'owasp_appsec']),
  // "Web performance: Core Web Vitals, bundle size" is one ask; the two skills share their aliases.
  new Set(['web_performance', 'web_vitals']),
  // Two entries of the skill list for one subject, under one name or sharing their spellings.
  new Set(['ios_development', 'ios_dev']),
  new Set(['android_development', 'android_sdk']),
  new Set(['event_driven', 'event_driven_architecture']),
  new Set(['grpc', 'grpc_protobuf']),
  new Set(['apache_airflow', 'airflow']),
  new Set(['websockets', 'websockets_backend']),
  new Set(['serverless', 'serverless_arch']),
  new Set(['web_accessibility', 'accessibility']),
  new Set(['database_query_optimization', 'sql_optimization']),
  new Set(['transformers_hf', 'hugging_face']),
  new Set(['sass', 'sass_scss']),
];

function sameNeed(a: RequirementRow, b: RequirementRow): boolean {
  if (a.skillIds.length === 1 && b.skillIds.length === 1) {
    return plainName(a.label) === plainName(b.label) || SAME_SKILL.some((s) => s.has(a.skillIds[0]) && s.has(b.skillIds[0]));
  }
  if (a.tag !== b.tag || a.skillIds.length < 2 || b.skillIds.length < 2) return false;
  // One either/or list inside the other, written on neighbouring lines.
  const small = a.skillIds.length <= b.skillIds.length ? a : b;
  const big = small === a ? b : a;
  return small.jdQuote === big.jdQuote && small.skillIds.every((id) => big.skillIds.includes(id));
}

const plainName = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#]+/g, '').replace(/s$/, '');

/** "SLA", "On-call, SLAs": words of the shift, not a skill. */
const asksNothing = (label: string) => label.split(',').every((t) => NOT_AN_ASK.has(t.trim().toLowerCase().replace(/[\s-]+/g, ' ').replace(/s$/, '')));

/**
 * One word of the post is one ask. "Celery" also names message queues and "SwiftUI" also names iOS development in the
 * skill list, but the post asked for Celery and SwiftUI: the wider row would count the same word twice.
 */
function dropEchoes(rows: RequirementRow[]): void {
  // "JWT authentication" names two entries of our list and one skill of the post: the better reading stays.
  for (const r of [...rows]) {
    if (r.skillIds.length !== 1) continue;
    const same = rows.find((o) => o !== r && o.skillIds.length === 1 && o.jdQuote === r.jdQuote && o.label.toLowerCase() === r.label.toLowerCase());
    if (same && LEVEL_RANK[same.level] >= LEVEL_RANK[r.level]) rows.splice(rows.indexOf(r), 1);
  }
  const spans = new Map<string, Array<{ start: number; end: number; own: boolean }>>();
  const spansOf = (r: RequirementRow, id: string) => {
    const key = `${id}|${r.jdQuote}`;
    if (!spans.has(key)) {
      const own = plainName(SKILL_BY_ID.get(id)?.canonical ?? '');
      spans.set(key, scanSkillMentions(r.jdQuote).filter((m) => m.skill.id === id).map((m) => ({ start: m.start, end: m.end, own: plainName(r.jdQuote.slice(m.start, m.end)) === own })));
    }
    return spans.get(key)!;
  };
  for (const r of [...rows]) {
    if (r.skillIds.length !== 1) continue;
    const mine = spansOf(r, r.skillIds[0]);
    if (mine.length === 0 || mine.some((s) => s.own)) continue;
    const others = rows.filter((o) => o !== r && o.jdQuote === r.jdQuote).flatMap((o) => o.skillIds.flatMap((id) => spansOf(o, id)));
    if (mine.every((s) => others.some((o) => o.own && o.start <= s.start && o.end >= s.end))) rows.splice(rows.indexOf(r), 1);
  }
  // "Azure ML" does not ask for Azure as well, nor "SQL Server" for SQL, unless the line also says it apart.
  const nameSpans = (r: RequirementRow) => {
    const id = r.id.slice(r.tag.length + 1);
    return isAskedName(id) ? askedSpans(r.jdQuote, id) : spansOf(r, id);
  };
  for (const r of [...rows]) {
    if (r.skillIds.length !== 1) continue;
    const mine = nameSpans(r);
    if (mine.length === 0) continue;
    const longer = rows.filter((o) => o !== r && o.jdQuote === r.jdQuote && o.skillIds.length === 1).flatMap((o) => nameSpans(o));
    const within = (s: { start: number; end: number }) => longer.some((o) => o.start <= s.start && o.end >= s.end && o.end - o.start > s.end - s.start);
    if (!mine.every(within)) continue;
    const rest = longer.reduce((t, o) => t.slice(0, o.start) + ' '.repeat(o.end - o.start) + t.slice(o.end), r.jdQuote);
    const id = r.id.slice(r.tag.length + 1);
    if (KEPT_INSIDE.has(id) || (isAskedName(id) ? askedSpans(rest, id).length > 0 : scanSkillMentions(rest).some((m) => m.skill.id === id))) continue;
    rows.splice(rows.indexOf(r), 1);
  }
  // Spring Boot is Spring: a post that asks for both asks once, and whoever shows Spring Boot has shown both.
  for (const [wide, exact] of ONE_INSIDE_THE_OTHER) {
    const e = rows.find((r) => r.skillIds.length === 1 && r.skillIds[0] === exact);
    for (const w of rows.filter((r) => r.skillIds.length === 1 && wide.includes(r.skillIds[0]))) {
      if (e && LEVEL_RANK[e.level] >= LEVEL_RANK[w.level] && (TAG_ORDER[e.tag] <= TAG_ORDER[w.tag] || e.jdQuote === w.jdQuote)) rows.splice(rows.indexOf(w), 1);
    }
  }
  // "SIEM monitoring" is a spelling of two entries and the name of neither: one ask, answered by the entry the resume shows best.
  const said = (r: RequirementRow) => (r.jdQuote.toLowerCase().includes(r.label.toLowerCase()) ? 1 : 0);
  for (const r of [...rows].sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || said(a) - said(b))) {
    if (r.skillIds.length !== 1) continue;
    const mine = spansOf(r, r.skillIds[0]);
    if (mine.length === 0 || mine.some((s) => s.own)) continue;
    const others = rows.filter((o) => o !== r && o.jdQuote === r.jdQuote && o.skillIds.length === 1);
    // "LAMP stack" is one word for four asks: it is a spelling of none of them.
    const isSpelling = (o: RequirementRow, s: { start: number; end: number }) => (SKILL_BY_ID.get(o.skillIds[0])?.aliases ?? []).some((a) => plainName(a) === plainName(r.jdQuote.slice(s.start, s.end)));
    const echoed = (s: { start: number; end: number }) => others.some((o) => (isSpelling(o, s) || isSpelling(r, s)) && spansOf(o, o.skillIds[0]).some((x) => x.start === s.start && x.end === s.end));
    if (mine.every(echoed)) rows.splice(rows.indexOf(r), 1);
  }
  // "Map the needs to SAP processes" in a post for SAP SD asks for nothing new, so not naming SAP is one gap, not two.
  const wider = rows.findIndex((r) => r.skillIds.length === 1 && r.level === 'missing' && WIDER_NAME.test(r.skillIds[0]) && !/\bSAP\s*(?:$|[,.;:)/&]|(?:and|or|is)\b)/.test(r.jdQuote));
  if (wider >= 0 && rows.some((r, i) => i !== wider && r.skillIds.some((id) => /^name:sap_/.test(id)))) rows.splice(wider, 1);
}
/** "SIEM, Microsoft Sentinel, QRadar" beside rows for Microsoft Sentinel and QRadar is the row for SIEM. */
function ownWordsOnly(rows: RequirementRow[]): void {
  for (const r of rows) {
    const parts = r.label.split(', ');
    if (parts.length < 2) continue;
    const others = new Set(rows.filter((o) => o !== r && o.jdQuote === r.jdQuote).map((o) => squeeze(o.label)));
    const own = parts.filter((p) => !others.has(squeeze(p)));
    if (own.length === 0 || own.length === parts.length) continue;
    const label = own.join(', ');
    if (r.fix) r.fix = r.fix.split(r.label).join(label);
    r.label = label;
  }
}

/** Every name of the post's skill results by itself; `from` is the either/or it was read in. */
function eachName(results: SkillResult[]): Array<{ sr: SkillResult; from: string[] | null }> {
  return results.flatMap((r): Array<{ sr: SkillResult; from: string[] | null }> => {
    if (!r.orAlternatives?.length) return [{ sr: r, from: null }];
    const { orAlternatives, satisfiedByCanonical: _by, ...one } = r;
    // An either/or read earlier has an id of its own ("or_aws_or_azure") beside its choices.
    const from = [r.skillId, ...orAlternatives].filter((id) => SKILL_BY_ID.has(id) || isAskedName(id));
    return from.map((id) => ({ sr: { ...one, skillId: id, canonical: SKILL_BY_ID.get(id)?.canonical ?? askedName(id)?.label ?? id }, from }));
  });
}

const namesFor = (id: string): string[] => {
  const asked = askedName(id);
  return [id, asked?.label, asked?.entry, asked?.group && SAME_JOB.has(asked.group) ? asked.group : undefined, SKILL_BY_ID.get(asked?.entry ?? id)?.canonical].filter((x): x is string => Boolean(x));
};

/** The entries of the skill list by every plain way they are written in sameJobTools.ts. */
const ENTRY_BY_NAME = new Map<string, string>();
for (const [id, s] of SKILL_BY_ID) for (const n of [id, s.canonical]) if (!ENTRY_BY_NAME.has(squeeze(n))) ENTRY_BY_NAME.set(squeeze(n), id);
function squeeze(t: string): string {
  return t.toLowerCase().replace(/[^a-z0-9+#]+/g, '');
}

/** "React, Vue or similar": the resume is also searched for the tools that could stand in. They are kept apart, so they count nowhere else. */
function indexWithStandIns(sections: ParsedSection[], asked: readonly string[], lines: readonly TaggedLine[]) {
  const wide = lines.some((l) => OPEN_LIST.test(l.text)) ? STAND_IN_NAMES().filter((id) => !asked.includes(id)) : [];
  const index = indexResumeMentions(sections, [...asked, ...wide]);
  const others = new Map<string, DirectMention[]>();
  for (const id of wide) {
    const found = index.get(id);
    if (found) others.set(id, found);
    index.delete(id);
  }
  return { index, others };
}
let standInNames: string[] | null = null;
const STAND_IN_NAMES = () => (standInNames ??= [...new Set(SAME_JOB_TOOLS.flat())].filter((n) => !ENTRY_BY_NAME.has(squeeze(n))).flatMap((n) => wideId(n) ?? []));

/** Where each name stands on the line. "Virtualization (VMware, Hyper-V)": the kind is the word itself, not a product our list files under it. */
function namesOnLine(text: string, asked: ReadonlyArray<{ id: string; label: string }>): NameOnLine[] {
  const own = asked.filter((a) => isAskedName(a.id)).flatMap((a) => askedSpans(text, a.id));
  const spans = asked.map(({ id }) => allSpans(text, id, own).concat(isAskedName(id) ? [] : allSpans(text, id)));
  return asked.flatMap(({ id, label }, i) => {
    const longer = spans.filter((_, k) => k !== i).flat();
    const free = spans[i].filter((s) => !longer.some((o) => o.start <= s.start && o.end >= s.end && o.end - o.start > s.end - s.start));
    // "CSS preprocessors like SASS/LESS": where the name itself stands, not the kind before it.
    const at = free.find((s) => squeeze(text.slice(s.start, s.end)) === squeeze(label)) ?? free[0] ?? spans[i][0];
    return at ? [{ key: id, label, keys: namesFor(id), start: at.start, end: at.end }] : [];
  });
}

/** "Jira or a similar defect tracking tool" and "Manual test case design" ask for one entry of our list by two names: the row is called what its own line says. */
function calledHere(row: RequirementRow, id: string, text: string): RequirementRow {
  const entry = SKILL_BY_ID.get(id);
  if (row.jdQuote === text || !entry || isAskedName(id)) return row;
  const label = postName(id, entry.canonical, text);
  return label === row.label ? row : { ...row, label, ...(row.fix ? { fix: row.fix.split(row.label).join(label) } : {}) };
}

/** Makes one row of the names a line of the post offers as one ask, at the best level the resume shows for any of them. */
function joinChoices(rows: RequirementRow[], postLines: readonly TaggedLine[], written: ReadonlyMap<RequirementRow, { ids: string[]; id: string }>, index: ReadonlyMap<string, DirectMention[]>, others: ReadonlyMap<string, DirectMention[]>): void {
  const byLine = new Map<string, RequirementRow[]>();
  for (const r of rows) byLine.set(`${r.tag}|${r.jdQuote}`, [...(byLine.get(`${r.tag}|${r.jdQuote}`) ?? []), r]);
  // "Java is a must" on one line and "Java or Python" on another: Java has its row, and the second line still offers a choice.
  const anywhere = new Map(rows.map((r) => [written.get(r)!.id, r]));
  const read = (text: string, ids: Iterable<string>) => namesOnLine(text, [...ids].filter((id) => anywhere.has(id)).map((id) => ({ id, label: anywhere.get(id)!.label })));
  for (const line of byLine.values()) {
    const text = line[0].jdQuote;
    const here = new Set(line.map((r) => written.get(r)!.id));
    const elsewhere = [...new Set(postLines.filter((l) => l.text === text).flatMap((l) => l.skillIds))].filter((id) => !here.has(id) && anywhere.has(id) && anywhere.get(id)!.jdQuote !== text);
    // "Developer - Node.js / Python / Angular": the slashes of a title list what the job uses, they offer no choice.
    if (postLines.some((l) => l.text === text && l.section === 'title')) continue;
    if (line.length + elsewhere.length < 2 && !OPEN_LIST.test(text)) continue;
    const rowOf = new Map([...line.map((r) => [written.get(r)!.id, r] as const), ...elsewhere.map((id) => [id, anywhere.get(id)!] as const)]);
    const names = read(text, rowOf.keys());
    const placed = new Set(names.map((n) => n.key));
    const readTogether = (a: string, b: string) => written.get(rowOf.get(a)!)!.ids.includes(b);
    const asks = asksOnLine(text, names, (a, b, sameJob) => (areModules(a.key, b.key) && readTogether(a.key, b.key)) || listedAsOneKind(a.key, b.key, sameJob));
    // Named in other words than the scan finds again: the either/or it was first read in stands.
    for (const id of here) {
      if (placed.has(id)) continue;
      const mates = asks.find((a) => a.members.some((m) => readTogether(id, m)));
      if (mates) mates.members.push(id);
      else asks.push({ members: [id], open: false });
    }
    for (const r of line) rows.splice(rows.indexOf(r), 1);
    for (const ask of asks) {
      if (!ask.members.some((id) => here.has(id))) continue;
      const members = ask.members.map((id) => calledHere(rowOf.get(id)!, id, text));
      const best = members.reduce((a, b) => (RANKS[b.level] > RANKS[a.level] ? b : a));
      const other = ask.open && RANKS[best.level] < RANKS.project ? bestStandIn(ask.members, index, others) : null;
      const better = other && RANKS[other.level] > RANKS[best.level] ? other : null;
      if (members.length === 1 && !better) {
        rows.push(members[0]);
        continue;
      }
      const ids = [...new Set([...members.flatMap((m) => m.skillIds), ...(better ? [better.id] : [])])];
      const options = [...new Set([...members.map((m) => m.label), ...(better ? [better.label] : [])])];
      const level = better?.level ?? best.level;
      const label = better?.label ?? best.label;
      rows.push({
        ...best,
        id: `${line[0].tag}:${[...ids].sort().join('|')}`,
        tag: line[0].tag,
        jdQuote: text,
        skillIds: ids,
        label,
        options,
        shownId: better?.id ?? best.skillIds[0],
        optionNames: { ...Object.fromEntries(members.flatMap((m) => m.skillIds.map((id) => [id, m.label]))), ...(better ? { [better.id]: better.label } : {}) },
        ...(better ? { level, resumeQuote: better.quote, through: undefined, source: 'rules' as const, unsure: false, advice: [], projectDepth: better.projectDepth } : {}),
        fix: best.notScored ? best.fix : fixFor(level, line[0].tag, label),
      });
    }
  }
  askedAlone(rows, postLines, anywhere, read);
}

const ONE_OF_THESE = /\b(?:(?:at\s+least\s+)?one\s+(?:or\s+more\s+)?of|any\s+(?:one\s+)?of|at\s+least\s+(?:one|1)|any\s+one|either)\b/i;
/** A tag, not a sentence: "- Java". */
const onlyNames = (t: string) => t.replace(/^[\s\-*•]+/, '').trim().split(/\s+/).length <= 3;

/** "Java is a must" and, further down, "Java or Python for scripts": the first line asks for Java alone, whatever else answers the second. */
function askedAlone(rows: RequirementRow[], postLines: readonly TaggedLine[], anywhere: ReadonlyMap<string, RequirementRow>, read: (text: string, ids: Iterable<string>) => NameOnLine[]): void {
  const order: Record<string, number> = TAG_ORDER;
  const single = new Set(rows.filter((r) => r.skillIds.length === 1).map((r) => r.skillIds[0]));
  for (const g of rows.filter((r) => r.skillIds.length > 1)) {
    // "At least one of Java, C++, Python or Go" is the rule of the post; a skill tag that repeats Java does not undo it.
    const oneWillDo = ONE_OF_THESE.test(g.jdQuote);
    for (const [id, own] of anywhere) {
      if (single.has(own.skillIds[0]) || !g.skillIds.includes(own.skillIds[0])) continue;
      const line = postLines.find((l) => l.text !== g.jdQuote && !(oneWillDo && onlyNames(l.text)) && l.section !== 'title' && l.tag in order && order[l.tag] <= order[g.tag] && l.skillIds.includes(id)
        && asksOnLine(l.text, read(l.text, l.skillIds)).some((a) => a.members.length === 1 && a.members[0] === id && !a.open));
      if (!line) continue;
      const tag = line.tag as ScoredTag;
      single.add(own.skillIds[0]);
      const called = calledHere(own, id, line.text);
      rows.push({ ...called, id: `${tag}:${id}`, tag, jdQuote: line.text, fix: own.notScored ? own.fix : fixFor(own.level, tag, called.label) });
    }
  }
}

/** The tool of the same kind that the resume shows best. */
function bestStandIn(members: readonly string[], index: ReadonlyMap<string, DirectMention[]>, others: ReadonlyMap<string, DirectMention[]>) {
  let best: { id: string; label: string; level: EvidenceLevel; quote: string | null; projectDepth?: number } | null = null;
  for (const name of standIns(members.map(namesFor))) {
    const entry = ENTRY_BY_NAME.get(squeeze(name));
    const id = entry ?? wideId(name);
    if (!id) continue;
    const found = entry ? index : others;
    if (!found.has(id)) continue;
    const lv = namedLevel([id], name, found, []);
    if (lv.level === 'missing' || lv.level === 'contradicted' || lv.level === 'learning' || (best && RANKS[lv.level] <= RANKS[best.level])) continue;
    best = { id: rowIdOf(id), label: entry ? (SKILL_BY_ID.get(entry)?.canonical ?? name) : name, level: lv.level, quote: lv.quote, ...(lv.projectDepth !== undefined ? { projectDepth: lv.projectDepth } : {}) };
  }
  return best;
}

/** "Salesforce Apex" and "ABAP on SAP" ask for both names (26 Dec 2026). */
const KEPT_INSIDE: ReadonlySet<string> = new Set(['apex', 'abap', 'salesforce', 'name:salesforce', 'django', 'name:sap']);
const ONE_INSIDE_THE_OTHER: ReadonlyArray<readonly [readonly string[], string]> = [[['spring_framework', 'name:spring'], 'spring_boot']];
const TAG_ORDER: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
const WIDER_NAME = /^(?:name:sap|sap_erp)$/;

export function buildRequirementRows(
  skillResults: SkillResult[],
  jd: JdAnalysis,
  lines: TaggedLine[],
  sections: ParsedSection[] = [],
  /** On a CS post, the names it asks for that the skill list does not hold (askedNames.ts). */
  csNames: { ids: readonly string[]; covered: ReadonlyMap<string, ReadonlySet<string>>; packageJob?: boolean } | null = null
): RequirementRow[] {
  const cs = csNames !== null;
  const { index: mentionIndex, others } = indexWithStandIns(sections, csNames?.ids ?? [], cs ? lines : []);
  const { bareLines } = resumeSkillProfile(mentionIndex);
  // A line that was read as a list, a bare claim or someone else's work is no better when the V5 matcher quotes it.
  for (const list of mentionIndex.values()) for (const m of list) if (m.claimOnly || m.byOthers || levelOfSection(m.section) === 'listed') bareLines.add(m.line);
  const resumeLines = sections.length > 0 ? resumeLinesFor(sections.map((x) => x.content || '')) : null;
  const sourceById = new Map<string, JdAnalysis['requiredSkills'][number]>();
  for (const r of jd.requiredSkills) {
    if (!sourceById.has(r.skillId)) sourceById.set(r.skillId, r);
  }

  // OR groups the post writes ("Kafka or RabbitMQ"): their members never also appear as single rows
  // from the same line.
  const groupMembers = new Map<string, string>(); // skillId -> group's jd line
  for (const sr of skillResults) {
    if (sr.orAlternatives && sr.orAlternatives.length > 0) {
      const line = sourceById.get(sr.skillId)?.sourceSentence ?? '';
      for (const id of [sr.skillId, ...sr.orAlternatives]) groupMembers.set(id, line);
    }
  }

  const rows: RequirementRow[] = [];
  const seen = new Set<string>();
  // On a CS post every name starts as an ask of its own; choices.ts then reads which of them the line offers as a choice.
  const written = new Map<RequirementRow, { ids: string[]; id: string }>();
  for (const { sr, from } of cs ? eachName(skillResults) : skillResults.map((sr) => ({ sr, from: null }))) {
    const ids = [sr.skillId, ...(sr.orAlternatives ?? [])];
    const place = from ?? ids;
    if (cs && !ids.some((id) => isCsSkill(id) || (PROFESSIONAL_SKILL_IDS.has(id) && !NEVER_ON_CS_POST.has(id)))) continue;
    if (csNames?.packageJob && ids.every(isBusinessWord)) continue;
    const src = sourceById.get(sr.skillId);
    const isGroup = ids.length > 1;
    if (!cs && !isGroup && groupMembers.has(sr.skillId) && groupMembers.get(sr.skillId) === (src?.sourceSentence ?? '')) {
      continue;
    }
    // "Windows Server" was first read on the Active Directory line, which now asks for Active Directory by its own name.
    const movedOff = src && ids.every((id) => csNames?.covered.get(id)?.has(src.sourceSentence ?? ''));
    // "Resolve within the SLA" files the post under reliability work without asking for it.
    const naming = cs && !isGroup && !isAskedName(ids[0]) ? lines.filter((l) => l.skillIds.includes(ids[0])) : [];
    const onlyInPassing = (cs && !isGroup && NEVER_A_GAP.has(ids[0])) || naming.length > 0 && naming.every((l) => asksNothing(postName(ids[0], sr.canonical, l.text)));
    // An either/or is read where the post writes it, not on the first line that names one of its choices.
    const whole = from ? lines.filter((l) => from.every((id) => l.skillIds.includes(id))) : [];
    const { tag, jdQuote } = tagForSkills(place, whole.length > 0 ? whole : lines, movedOff ? undefined : (from ? sourceById.get(from[0]) ?? src : src)?.sourceSentence, [sr.canonical]);
    if (tag === 'eligibility' || tag === 'context') continue;

    const key = `${tag}:${[...ids].sort().join('|')}`;
    const once = cs ? `${key}@${jdQuote}` : key;
    if (seen.has(once)) continue;
    seen.add(once);

    // A resume names SQL or DBMS through a named child ("MySQL"): D1, the only implied match that counts.
    const namedIds = ids.flatMap((id) => [id, ...provenBy(id)]);
    const mentions = namedIds.flatMap((id) => mentionIndex.get(id) ?? []);
    // Work done in a specific tool or method shows the wider skill (a plate analysed in Abaqus is FEA).
    // Only use counts here: a tool that is merely listed says nothing about the wider skill.
    for (const id of ids) {
      for (const child of [...(SHOWN_BY.get(id) ?? []), ...(USED_THROUGH[id] ?? [])]) {
        for (const m of mentionIndex.get(child) ?? []) {
          if (!m.bareList && !m.claimOnly && !m.byOthers && levelOfSection(m.section) !== 'listed' && !isNotUsageOf(new Set([child]), m.line)) mentions.push(m);
        }
      }
    }
    const name = cs && !isGroup ? postName(sr.skillId, sr.canonical, jdQuote) : sr.canonical;
    const lv = cs
      ? namedLevel(ids, name, mentionIndex, DONE_LINES.get(mentionIndex) ?? [], misspelledMentions(ids, sections).filter((m) => !isNotUsageOf(new Set(ids), m.line)))
      : levelForSkill(sr, mentions, bareLines, resumeLines);
    // REST APIs shown in work or a project: JSON and HTTP came with them, so they are listed, not missing.
    const through = cs && lv.level === 'missing' ? ids.flatMap((id) => LISTED_THROUGH[id] ?? []).flatMap((id) => mentionIndex.get(id) ?? []).find((m) => !m.learning && !m.claimOnly && !m.byOthers && LEVEL_RANK[levelOfMention(m)] > LEVEL_RANK.listed && !isNotUsageOf(new Set(['rest_apis']), m.line)) : undefined;
    if (through) Object.assign(lv, { level: 'listed' as const, quote: through.line, advice: [] });
    let ask: UseQuestion | undefined;
    // Python under Skills and a project that trained a model: the line that shows it is quoted, and the person is asked.
    if (!cs && lv.level === 'listed') {
      const shown = usedThoughOnlyListed(ids, mentionIndex);
      if (shown) {
        ask = askAbout(key, SKILL_BY_ID.get(shown.id)?.canonical ?? sr.canonical, shown.mention.line, { level: 'listed', quote: lv.quote });
        const name = SKILL_BY_ID.get(shown.id)?.canonical ?? sr.canonical;
        Object.assign(lv, {
          level: levelOfSection(shown.mention.section),
          quote: shown.mention.line,
          unsure: true,
          advice: [{ kind: 'implied' as const, text: `You list ${name}, and this line looks like work done with it. Name ${name} in the line so a recruiter does not have to guess.` }],
          ...(shown.mention.depth !== undefined && levelOfSection(shown.mention.section) === 'project' ? { projectDepth: shown.mention.depth } : {}),
        });
      }
    }
    // "The disk died and I restored last night's copy": backup work, told without the word.
    if (!cs && (lv.level === 'missing' || (lv.level === 'listed' && !lv.unsure))) {
      const told = bestClueLine(ids, DONE_LINES.get(mentionIndex) ?? [], lv.level === 'listed' ? CLUES_WHEN_LISTED : CLUES_WHEN_UNNAMED);
      if (told && !isNotUsageOf(new Set(ids), told.line)) {
        ask = askAbout(key, sr.canonical, told.line, { level: lv.level, quote: lv.quote });
        Object.assign(lv, {
          level: levelOfSection(told.section),
          quote: told.line,
          unsure: true,
          advice: [{ kind: 'implied' as const, text: `This line looks like ${sr.canonical}, but it never says so. Name ${sr.canonical} in it, so a recruiter or a search finds it.` }],
          ...(told.depth !== undefined && levelOfSection(told.section) === 'project' ? { projectDepth: told.depth } : {}),
        });
      }
    }
    // "Kuberenetes", "Recruitement": named, with a slip any reader sees through.
    if (!cs && lv.level === 'missing') {
      const slips = misspelledMentions(ids, sections).filter((m) => !isNotUsageOf(new Set(ids), m.line));
      const best = slips.sort((a, b) => RANKS[levelOfSection(b.section)] - RANKS[levelOfSection(a.section)])[0];
      if (best) {
        Object.assign(lv, {
          level: levelOfSection(best.section),
          quote: best.line,
          unsure: true,
          advice: [{ kind: 'implied' as const, text: `Your resume says "${best.written}". Correct it to ${best.name}, or an employer's search for ${best.name} will miss you.` }],
        });
      }
    }
    // Mass campus post: the CS degree in Education is listed evidence for CS fundamentals.
    if (jd.jdKind === 'mass_campus' && lv.level === 'missing' && ids.some((id) => CAMPUS_FUNDAMENTALS.has(id))) {
      const degree = campusDegreeLine(sections);
      if (degree) Object.assign(lv, { level: 'listed' as const, quote: degree, unsure: true });
    }
    if (onlyInPassing && lv.level === 'missing') continue;
    const label = sr.satisfiedByCanonical && sr.satisfiedByCanonical !== sr.canonical && lv.level !== 'missing' ? sr.satisfiedByCanonical : name;
    const row: RequirementRow = {
      id: key,
      tag,
      jdQuote,
      skillIds: ids.map(rowIdOf),
      label,
      ...(isGroup ? { options: ids.map((id) => SKILL_BY_ID.get(id)?.canonical ?? askedName(id)?.label ?? id) } : {}),
      level: lv.level,
      resumeQuote: lv.quote,
      source: lv.source,
      ...(lv.through ? { through: lv.through } : {}),
      ...(lv.projectDepth !== undefined ? { projectDepth: lv.projectDepth } : {}),
      ...(ask ? { ask } : {}),
      unsure: lv.unsure || ids.every((id) => NOT_SCORED_SKILLS.has(id)),
      advice: lv.advice,
      fix: ids.every((id) => NOT_SCORED_SKILLS.has(id)) ? NOT_SCORED_FIX : through ? `${THROUGH_REST} ${label}` : fixFor(lv.level, tag, label),
      ...(ids.every((id) => NOT_SCORED_SKILLS.has(id)) ? { notScored: true } : {}),
    };
    rows.push(row);
    written.set(row, { ids: place, id: sr.skillId });
  }

  if (cs) {
    ownWordsOnly(rows);
    dropEchoes(rows);
    joinChoices(rows, lines, written, mentionIndex, others);
    holdCertificates(rows, mentionIndex);
  }

  const databases = databaseRow(rows, lines, sections, mentionIndex, fixFor);
  if (databases) {
    // Mass campus post: as for DBMS, the CS degree in Education is listed evidence.
    const degree = jd.jdKind === 'mass_campus' && databases.level === 'missing' ? campusDegreeLine(sections) : null;
    rows.push(degree ? { ...databases, level: 'listed', resumeQuote: degree, unsure: true, fix: fixFor('listed', databases.tag, databases.label) } : databases);
  }

  // A single skill written inside an OR group on the same line is part of that group, not a second row.
  const groups = rows.filter((r) => r.skillIds.length > 1);
  const merged = rows.filter((r) => {
    if (r.skillIds.length > 1) return true;
    const g = groups.find((g) => g.tag === r.tag && g.jdQuote === r.jdQuote && g.skillIds.includes(r.skillIds[0]));
    if (!g) return true;
    if (RANKS[r.level] > RANKS[g.level]) {
      Object.assign(g, { level: r.level, projectDepth: r.projectDepth, resumeQuote: r.resumeQuote, source: r.source, unsure: r.unsure, ask: r.ask, label: r.label, fix: fixFor(r.level, g.tag, r.label) });
    }
    return false;
  });

  // "State management with Redux, Zustand or similar": the wider skill and the tools that show it, on one
  // line, are one ask that any of them meets (live re-test of 25 Dec 2026: three must-have rows before).
  // Only when the line gives the tools as examples or choices: "Feature Engineering, AWS and Machine
  // Learning" lists separate asks and keeps its rows.
  const TOOLS_AS_EXAMPLES = /\b(?:or|such\s+as|e\.?\s?g\.?|like|including)\b|[(/]/i;
  for (const parent of merged.filter((r) => !cs && r.skillIds.length === 1 && (USED_THROUGH[r.skillIds[0]]?.length ?? 0) > 0 && TOOLS_AS_EXAMPLES.test(r.jdQuote))) {
    const tools = USED_THROUGH[parent.skillIds[0]];
    // A kid is one tool row ("Redux") or an either/or row of tools ("Redux or Zustand").
    const kids = merged.filter((r) => r !== parent && r.tag === parent.tag && r.jdQuote === parent.jdQuote && r.skillIds.every((id) => tools.includes(id)));
    if (kids.length === 0) continue;
    // "Power BI or Tableau for dashboards": the tools are asked for, so a line about "dashboards" does not meet it.
    if (FOR_OUTPUT.test(parent.jdQuote) && !kids.some((k) => k.skillIds.includes(parent.skillIds[0]))) {
      merged.splice(merged.indexOf(parent), 1);
      continue;
    }
    const best = [parent, ...kids].reduce((a, b) => (RANKS[b.level] > RANKS[a.level] ? b : a));
    const kidLabels = kids.flatMap((k) => (k.options?.length === k.skillIds.length ? k.options : [k.label]));
    Object.assign(parent, {
      skillIds: [parent.skillIds[0], ...kids.flatMap((k) => k.skillIds)],
      options: [parent.label, ...kidLabels],
      ...(best === parent ? {} : { level: best.level, projectDepth: best.projectDepth, resumeQuote: best.resumeQuote, source: best.source, unsure: best.unsure, ask: best.ask, advice: best.advice, fix: fixFor(best.level, parent.tag, parent.label) }),
    });
    for (const k of kids) merged.splice(merged.indexOf(k), 1);
  }

  const tagOrder = TAG_ORDER;
  // "ETL" and "ETL pipelines", "Linux" and "Linux command line", or two either/or lines answered by the
  // same skill ask for one thing: the strongest place the post asks for it, at the best level shown.
  const kept: RequirementRow[] = [];
  for (const r of [...merged].sort((a, b) => tagOrder[a.tag] - tagOrder[b.tag])) {
    const twin = kept.find((k) => sameNeed(k, r));
    if (!twin) {
      kept.push(r);
      continue;
    }
    // "iOS" and "Xcode" are one entry: the row keeps the name of the skill, not of its tool.
    if (cs && twin.skillIds.length === 1 && !isOwnName(twin) && isOwnName(r)) twin.label = r.label;
    if (RANKS[r.level] > RANKS[twin.level]) {
      Object.assign(twin, { level: r.level, projectDepth: r.projectDepth, resumeQuote: r.resumeQuote, source: r.source, unsure: r.unsure, ask: r.ask, advice: r.advice, fix: fixFor(r.level, twin.tag, twin.label) });
    }
  }
  return kept.sort((a, b) => tagOrder[a.tag] - tagOrder[b.tag]);
}
