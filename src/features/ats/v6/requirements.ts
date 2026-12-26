// ============================================================
// ATS Resume Roaster V6 — requirement rows.
// One row per requirement the job post states (a skill, or an OR group the post writes),
// tagged by where the post puts it and levelled by what the resume shows.
// ============================================================

import type { JdAnalysis, ParsedSection, SkillResult } from '../engine/types';
import { tagForSkills, type TaggedLine } from '../engine/jdTagger';
import { holdsEverydayTool, scanSkillMentions } from '../engine/jdSpecification';
import { settleUncertain } from '../engine/riskyMeaning';
import { isBareSkillList, isNotUsageOf, LEVEL_RANK, levelForSkill, levelOfSection, resumeLinesFor, type DirectMention } from './levels';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import { kindOfSection, projectTexts, readResumeLines, saysWhatWasDone, type LineKind } from './lineContext';
import { doneByOthers, readProject, tracesFault } from './substance';
import { isCodingPractice, onlyNearWork } from './bulletProof';
import { COURSE_AS_PROJECT_DEPTH, NEAR_WORK_CREDIT, PROOF_CREDIT } from '../../../config/experienceRules';
import { readExperience } from './experience';
import { databaseRow } from './databases';
import { misspelledMentions } from './spelling';
import { FOR_OUTPUT } from '../../../config/productGroups';
import { provenBy, USED_THROUGH } from '../../../config/impliedSkills';
import { usedThoughOnlyListed } from './corroborate';
import { bestClueLine, CLUES_WHEN_LISTED, CLUES_WHEN_UNNAMED } from './clues';
import { NEVER_A_GAP, NEVER_ON_CS_POST, NOT_AN_ASK } from '../../../config/computerScience';
import { SHOWN_BY } from '../knowledge/taxonomy/engineeringPack';
import { SKILL_BY_ID } from '../knowledge/taxonomy';
import { NAMES_INSIDE } from '../knowledge/taxonomy/csSkillNames';
import { askAbout } from './questions';
import { postName } from './postNames';
import { isBusinessWord, isCsSkill } from './csPost';
import { askedName, askedSpans, isAskedName, rowIdOf } from './askedNames';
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
const COURSE_TITLE_WORDS = 10;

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
    const courseTitle = (type === 'course' || type === 'industrial_training' || type === 'visit') && COURSE_TITLE.test(line) && (!saysWhatWasDone(line) || line.split(/\s+/).length <= COURSE_TITLE_WORDS);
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
          ...(bareList ? { bareList: true } : {}),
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
  const mentionIndex = indexResumeMentions(sections, csNames?.ids ?? []);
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
  for (const sr of skillResults) {
    const ids = [sr.skillId, ...(sr.orAlternatives ?? [])];
    if (cs && !ids.some((id) => isCsSkill(id) || (PROFESSIONAL_SKILL_IDS.has(id) && !NEVER_ON_CS_POST.has(id)))) continue;
    if (csNames?.packageJob && ids.every(isBusinessWord)) continue;
    const src = sourceById.get(sr.skillId);
    const isGroup = ids.length > 1;
    if (!isGroup && groupMembers.has(sr.skillId) && groupMembers.get(sr.skillId) === (src?.sourceSentence ?? '')) {
      continue;
    }
    // "Windows Server" was first read on the Active Directory line, which now asks for Active Directory by its own name.
    const movedOff = src && ids.every((id) => csNames?.covered.get(id)?.has(src.sourceSentence ?? ''));
    // "Resolve within the SLA" files the post under reliability work without asking for it.
    const naming = cs && !isGroup && !isAskedName(ids[0]) ? lines.filter((l) => l.skillIds.includes(ids[0])) : [];
    const onlyInPassing = (cs && !isGroup && NEVER_A_GAP.has(ids[0])) || naming.length > 0 && naming.every((l) => asksNothing(postName(ids[0], sr.canonical, l.text)));
    const { tag, jdQuote } = tagForSkills(ids, lines, movedOff ? undefined : src?.sourceSentence, [sr.canonical]);
    if (tag === 'eligibility' || tag === 'context') continue;

    const key = `${tag}:${[...ids].sort().join('|')}`;
    if (seen.has(key)) continue;
    seen.add(key);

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
    rows.push({
      id: key,
      tag,
      jdQuote,
      skillIds: ids.map(rowIdOf),
      label,
      ...(isGroup ? { options: ids.map((id) => SKILL_BY_ID.get(id)?.canonical ?? askedName(id)?.label ?? id) } : {}),
      level: lv.level,
      resumeQuote: lv.quote,
      source: lv.source,
      ...(lv.projectDepth !== undefined ? { projectDepth: lv.projectDepth } : {}),
      ...(ask ? { ask } : {}),
      unsure: lv.unsure || ids.every((id) => NOT_SCORED_SKILLS.has(id)),
      advice: lv.advice,
      fix: ids.every((id) => NOT_SCORED_SKILLS.has(id)) ? NOT_SCORED_FIX : fixFor(lv.level, tag, label),
      ...(ids.every((id) => NOT_SCORED_SKILLS.has(id)) ? { notScored: true } : {}),
    });
  }

  if (cs) dropEchoes(rows);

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
  for (const parent of merged.filter((r) => r.skillIds.length === 1 && (USED_THROUGH[r.skillIds[0]]?.length ?? 0) > 0 && TOOLS_AS_EXAMPLES.test(r.jdQuote))) {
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

  const tagOrder: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
  // "ETL" and "ETL pipelines", "Linux" and "Linux command line", or two either/or lines answered by the
  // same skill ask for one thing: the strongest place the post asks for it, at the best level shown.
  const kept: RequirementRow[] = [];
  for (const r of [...merged].sort((a, b) => tagOrder[a.tag] - tagOrder[b.tag])) {
    const twin = kept.find((k) => sameNeed(k, r));
    if (!twin) {
      kept.push(r);
    } else if (RANKS[r.level] > RANKS[twin.level]) {
      Object.assign(twin, { level: r.level, projectDepth: r.projectDepth, resumeQuote: r.resumeQuote, source: r.source, unsure: r.unsure, ask: r.ask, advice: r.advice, fix: fixFor(r.level, twin.tag, twin.label) });
    }
  }
  return kept.sort((a, b) => tagOrder[a.tag] - tagOrder[b.tag]);
}
