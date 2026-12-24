// ============================================================
// ATS Resume Roaster V6 — what the AI reading may change (owner decision, 22 Dec 2026).
// "The AI reads, our rules check." The AI may do two things, and only with a line that is really in
// the resume and a requirement that is really in the post:
//   1. raise a row the rules left low, when the quoted line shows the skill in other words;
//   2. add a row for a requirement HireFlow's own skill list has no entry for, so a job in any field
//      can be compared.
// What it can never do: lower a rule result, count a line that says "not", "learning" or "planned",
// give credit for a tool the resume never names, back many requirements with one line, or reach full credit
// on a link that shares no words. A row whose line never names the skill asks the person to
// confirm it, and the score range shows what the result would be without that benefit of the doubt.
// Pure: the same reading always gives the same rows.
// ============================================================

import { AI_PIPELINE } from '../../../config/aiPipeline';
import { provenBy } from '../../../config/impliedSkills';
import { quoteAppearsIn, type AiExtraction, type AiJdRequirement } from '../../../lib/ai/extractionContract';
import { scanAiSkillMentions, skillIdsFor, stemsOf, wordingCreditIds, wordingSupports } from '../engine/aiEvidenceMerge';
import { ELIGIBILITY_LINE_REGEX, type TaggedLine } from '../engine/jdTagger';
import type { JdAnalysis, ParsedSection } from '../engine/types';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import { isBareSkillList, isNotUsage, levelOfSection } from './levels';
import { askAbout } from './questions';
import { fixFor, NOT_SCORED_SKILLS } from './requirements';
import type { EvidenceLevel, RequirementRow, ScoredTag } from './types';
import { looksLikeToolName, NOT_SKILLS, SOFT_REQUIREMENT } from './unrecognized';

const RANK: Record<EvidenceLevel, number> = { work: 4, project: 3, listed: 2, missing: 1, contradicted: 0 };
const atMost = (level: EvidenceLevel, cap: EvidenceLevel): EvidenceLevel => (RANK[level] > RANK[cap] ? cap : level);

/** Ways of working, which a line can show without naming them. Everything else is a tool that must be named. */
const TECHNICAL_PRACTICES: ReadonlySet<string> = new Set(
  `a_b_testing accessibility scrum_agile android_development api_documentation api_testing application_deployment
  application_security async_processing async_programming bi_visualization big_data browser_e2e_testing caching_strategies
  change_data_capture ci_cd clean_architecture cloud_architecture cloud_cost_optimization cloud_networking computer_vision concurrency
  config_management continuous_documentation contract_testing cross_browser cybersecurity data_governance data_lake data_modeling
  data_quality data_warehousing database_migrations database_query_optimization database_sharding database_transactions
  dbms_fundamentals deep_learning design_patterns design_systems device_drivers devsecops digital_electronics distributed_systems
  distributed_tracing dsa error_tracking etl etl_pipelines event_driven event_driven_architecture feature_engineering financial_modeling
  high_availability infra_monitoring integration_patterns ios_development iot linux_sysadmin load_balancing machine_learning
  malware_analysis manual_testing memory_profiling message_queues microservices mlops mobile_performance monitoring_observability
  network_security nlp oop operating_systems paid_ads pcb_design penetration_testing performance_testing phishing_analysis
  product_analytics product_roadmap project_planning_eng prompt_engineering rate_limiting realtime_analytics recommendation_systems
  release_management responsive_design rest_apis root_cause_debugging security_compliance security_log_analysis seo_growth
  server_side_rendering siem_soc site_reliability_engineering social_media_marketing sql_optimization state_management
  stakeholder_communication statistical_analysis system_design tdd technical_leadership threat_intelligence time_series unit_testing
  ux_research video_editing vulnerability_management web_accessibility web_analytics web_performance web_vitals
  wireframing_prototyping zero_trust`.split(/\s+/)
);
const isPractice = (id: string): boolean => TECHNICAL_PRACTICES.has(id) || PROFESSIONAL_SKILL_IDS.has(id);

/** Text aimed at the reader of the resume rather than about the candidate. */
const INSTRUCTION = /\b(?:ignore|disregard)\b.{0,40}\b(?:instructions?|rules|above|previous)\b|\bgive\s+(?:me|this|the)\b.{0,30}\b(?:score|100)\b|\bmark\s+(?:all|every|this)\b.{0,40}\b(?:met|demonstrated|pass)/i;

const norm = (t: string): string =>
  t.toLowerCase().replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
const clean = (t: string): string => t.replace(/^[\s\-*•▪●◦]+/, '').trim();

interface Shown {
  level: EvidenceLevel;
  /** The whole resume line the quote sits in. */
  line: string;
}

/** The resume line a quote comes from and the level its section allows, or null when it may not count. */
function locateQuote(quote: string, sections: ParsedSection[], requirement: string): Shown | null {
  const q = norm(clean(quote));
  // "cGMP" for "cGMP compliance": a short quote is fine when it is the requirement's own word.
  const ownWord = q.length >= 3 && norm(requirement).split(/[^a-z0-9+#.]+/).includes(q);
  if (!ownWord && (q.length < AI_PIPELINE.minQuoteChars || q.split(' ').length < AI_PIPELINE.minQuoteWords)) return null;
  for (const s of sections) {
    const all = (s.content || '').split(/\r?\n/).map(clean).filter(Boolean);
    // A sentence wrapped over two or three lines by the PDF is still one line of evidence.
    let line = all.find((l) => norm(l).includes(q)) ?? null;
    for (let n = 2; !line && n <= 3; n++) {
      for (let i = 0; i + n <= all.length && !line; i++) {
        const joined = all.slice(i, i + n).join(' ');
        if (norm(joined).includes(q)) line = joined;
      }
    }
    if (!line) continue;
    if (isNotUsage(line) || INSTRUCTION.test(line)) return null;
    const bare = isBareSkillList(line, scanAiSkillMentions(line));
    return { level: bare ? 'listed' : levelOfSection(s.type), line };
  }
  return null;
}

/** Tool-shaped words in a requirement ("CUDA", "SmartForms"): the resume must name one of them. */
function toolWords(text: string): string[] {
  return (text.match(/[A-Za-z][A-Za-z0-9.+#]*/g) ?? []).map((w) => w.replace(/\.$/, '')).filter((w) => (looksLikeToolName(w) || /^[A-Z]{3,}$/.test(w)) && !NOT_SKILLS.has(w.toLowerCase()));
}

/** Words so common in job posts and resumes that sharing one links nothing. */
const WEAK_LINK = new Set(['daily', 'weekly', 'monthl', 'regula', 'every', 'active', 'team', 'teams', 'across', 'busine', 'compan', 'office', 'suppor', 'variou', 'multip', 'within', 'ensure', 'review', 'report', 'provid', 'includ', 'mainta', 'keep', 'record', 'proces', 'client', 'custom', 'projec', 'perfor', 'day', 'time']);

/** "Strong attention to detail" is only attitude; "Social media creatives" names work as well. */
function isOnlySoft(label: string): boolean {
  if (!SOFT_REQUIREMENT.test(label)) return false;
  const rest = label.split(/[^A-Za-z]+/).filter((w) => w.length > 3 && !SOFT_REQUIREMENT.test(w) && !/^(?:strong|good|excellent|ability|skills?|attention|with|under|work|working|high|solving|problem|written|verbal|spoken|proficiency|positive|quick)$/i.test(w));
  return rest.length === 0;
}

function sharedStems(a: string, b: string): number {
  const other = stemsOf(b);
  return [...stemsOf(a)].filter((x) => other.has(x) && !WEAK_LINK.has(x)).length;
}

const names = (id: string, line: string): boolean => {
  const ok = new Set([id, ...provenBy(id)]);
  return scanAiSkillMentions(line).some((m) => ok.has(m.skill.id));
};

export interface AiReadingInput {
  rows: RequirementRow[];
  reading: AiExtraction;
  lines: TaggedLine[];
  sections: ParsedSection[];
  jd: JdAnalysis;
  jdText: string;
  resumeText: string;
}

/** Where the post puts a requirement the AI read; null when that place asks for nothing. */
function placeInPost(req: AiJdRequirement, lines: TaggedLine[]): { tag: ScoredTag; jdQuote: string } | null {
  const q = norm(clean(req.jdQuote));
  const line = lines.find((l) => norm(l.text).includes(q)) ?? lines.find((l) => l.text.length > 20 && q.includes(norm(clean(l.text))));
  const said: ScoredTag = req.priority === 'must' ? 'required' : 'preferred';
  if (!line) return { tag: said, jdQuote: req.jdQuote };
  if (line.tag === 'skip' || line.tag === 'title') return null;
  if (line.tag === 'eligibility') return { tag: said, jdQuote: line.text };
  if (line.tag === 'context') return { tag: 'duties', jdQuote: line.text };
  return { tag: line.tag, jdQuote: line.text };
}

export function applyAiReading(input: AiReadingInput): RequirementRow[] {
  const { reading, lines, sections, jd, jdText } = input;
  const rows = input.rows.map((r) => ({ ...r }));
  const ruleRowCount = rows.filter((r) => !r.notScored).length;
  const technicalRows = rows.filter((r) => !r.notScored && r.skillIds.some((id) => !PROFESSIONAL_SKILL_IDS.has(id))).length;
  const excluded = new Set((jd.specification ?? []).flatMap((l) => l.excludedSkillIds ?? []));
  const matchOf = new Map(reading.matches.map((m) => [m.requirement.toLowerCase(), m]));
  const lineUse = new Map<string, number>();
  let wordFree = 0;

  /** Counts one use of a resume line; false when that line already backs enough requirements. */
  const spend = (line: string, linked: boolean): boolean => {
    const key = norm(line);
    const used = lineUse.get(key) ?? 0;
    if (used >= AI_PIPELINE.maxLineReuse) return false;
    if (!linked) {
      // A line that already backs two things may only back more when the words agree.
      if (used > 1 || wordFree >= AI_PIPELINE.maxWordFree) return false;
      wordFree++;
    }
    lineUse.set(key, used + 1);
    return true;
  };

  const added: RequirementRow[] = [];
  const requirements = reading.jdRequirements.filter((r) => r.priority !== 'context' && quoteAppearsIn(r.jdQuote, jdText));

  for (const req of requirements) {
    const match = matchOf.get(req.requirement.toLowerCase());
    const shown = match && match.status !== 'missing' && match.resumeQuote ? locateQuote(match.resumeQuote, sections, req.requirement) : null;
    const claimed: EvidenceLevel | null = shown ? (match!.status === 'mentioned' ? atMost(shown.level, 'listed') : shown.level) : null;
    const skills = skillIdsFor(req.requirement, req.jdQuote);

    if (skills.length > 0) {
      const ids = new Set(skills.map((s) => s.id));
      if ([...ids].some((id) => NOT_SCORED_SKILLS.has(id))) continue;
      const rowsForIt = rows.filter((r) => r.skillIds.some((id) => ids.has(id)));
      if (rowsForIt.length > 0) {
        if (!shown || !claimed) continue;
        // "MIS reporting in Excel": one practice and its tools. A line that shows the whole shows the practice.
        const practices = skills.filter((s) => isPractice(s.id) && !s.example).map((s) => s.id);
        const byWording = new Set([...(skills.length === 1 ? ids : wordingCreditIds(skills)), ...(practices.length === 1 ? practices : [])]);
        for (const row of rowsForIt) {
          // "Not used yet" on the resume is the candidate's own word; the AI cannot overrule it.
          if (row.level === 'contradicted' || row.notScored) continue;
          const id = row.skillIds.find((x) => ids.has(x))!;
          const isNamed = names(id, shown.line);
          if (!isNamed && !byWording.has(id)) continue;
          const linked = isNamed || wordingSupports(id, req.requirement, shown.line);
          let level = claimed;
          if (!isNamed) {
            // A tool must be named: "optimised slow queries" never becomes SQL, whatever the AI says.
            if (!isPractice(id)) continue;
            level = atMost(level, 'project');
          }
          if (RANK[level] <= RANK[row.level] || !spend(shown.line, linked)) continue;
          const ask = askAbout(row.id, row.label, shown.line, { level: row.level, quote: row.resumeQuote, depth: row.projectDepth });
          Object.assign(row, {
            ...(isNamed ? {} : { ask }),
            level,
            resumeQuote: shown.line,
            source: 'ai_verified',
            unsure: true,
            otherWords: RANK[level] < RANK[claimed],
            advice: isNamed ? [] : [{ kind: 'implied', text: `AI read this line as ${row.label}. Name ${row.label} in it, so every reader and every ATS sees it.` }],
            fix: fixFor(level, row.tag, row.label),
          } satisfies Partial<RequirementRow>);
        }
        continue;
      }
      if ([...ids].some((id) => excluded.has(id))) continue;
      // A technical post's "stakeholder management" was left out on purpose.
      if (technicalRows >= 4 && [...ids].every((id) => PROFESSIONAL_SKILL_IDS.has(id))) continue;
    }

    // A requirement with no row yet. Attitudes and people skills with no row stay unscored.
    if (req.kind === 'soft') continue;
    const label = req.requirement.replace(/[.;:,]+$/, '').trim();
    const tools = toolWords(label);
    if (label.length < 3 || label.length > 90 || ELIGIBILITY_LINE_REGEX.test(label)) continue;
    if (tools.length === 0 && skills.length === 0 && isOnlySoft(label)) continue;
    const place = placeInPost(req, lines);
    if (!place) continue;
    if (place.tag === 'duties' && ruleRowCount >= AI_PIPELINE.fewRuleRows) continue;
    const stems = stemsOf(label);
    const covered = [...rows, ...added].some((r) => {
      if (r.jdQuote !== place.jdQuote) return norm(r.label) === norm(label);
      const have = stemsOf(`${r.label} ${(r.options ?? []).join(' ')}`);
      return stems.size === 0 || [...stems].every((x) => have.has(x));
    });
    if (covered) continue;

    let level: EvidenceLevel = 'missing';
    let quote: string | null = null;
    if (shown && claimed) {
      const squashed = shown.line.toLowerCase().replace(/[^a-z0-9+#]/g, '');
      const named = tools.some((t) => squashed.includes(t.toLowerCase().replace(/[^a-z0-9+#]/g, '')));
      const linked = named || skills.some((s) => names(s.id, shown.line)) || sharedStems(`${label} ${req.jdQuote}`, shown.line) > 0;
      // A tool must be named; "Deviation and CAPA handling" is also a practice, so its other words may link it.
      const namesTool = tools.length === 0 || linked;
      const allowed = linked ? claimed : atMost(claimed, 'project');
      if (namesTool && spend(shown.line, linked)) {
        level = allowed;
        quote = shown.line;
      }
    }
    added.push({
      id: `${place.tag}:ai:${norm(label).replace(/[^a-z0-9]+/g, '_')}`,
      tag: place.tag,
      jdQuote: place.jdQuote,
      skillIds: skills.length === 1 ? [skills[0].id] : [`ai:${norm(label).replace(/[^a-z0-9]+/g, '_')}`],
      label,
      level,
      resumeQuote: quote,
      source: 'ai_verified',
      aiRequirement: true,
      unsure: quote !== null,
      ...(quote !== null && claimed && RANK[level] < RANK[claimed] ? { otherWords: true, ask: askAbout(`${place.tag}:ai:${norm(label)}`, label, quote, { level: 'missing', quote: null }) } : {}),
      advice: [],
      fix: fixFor(level, place.tag, label),
    });
  }

  const order: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
  const room = ruleRowCount >= AI_PIPELINE.fewRuleRows ? AI_PIPELINE.maxAiRowsWhenRulesRead : AI_PIPELINE.maxAiRows;
  const kept = added.sort((a, b) => order[a.tag] - order[b.tag]).slice(0, room);
  return [...rows, ...kept].sort((a, b) => order[a.tag] - order[b.tag]);
}
