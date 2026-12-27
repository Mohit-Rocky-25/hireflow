// ============================================================
// AI evidence → real engine.
// One AI call reads the whole resume and JD (src/lib/ai/extractionContract.ts). This module turns that
// reading into engine evidence, under rules the AI cannot bend:
//   • every quote is re-checked against the ORIGINAL resume / JD text here, whatever the client sent;
//   • a quote from a skills list is "listed", never "shown in your work";
//   • AI evidence can only ADD support. It never removes evidence the rule engine quoted, and never
//     overrides a rule verdict of "negated" or "not the same skill" — those are recorded as disagreements;
//   • a skill the AI shows only through wording (no keyword) is "inferred" (partial credit), never "verified";
//   • requirements the AI found in the JD are added only when they map to a known skill whose name is in
//     the quoted JD line, capped per JD; everything else is shown beside the score, not scored.
// Pure and deterministic for a given reading, so it is fully testable without a network.
// ============================================================

import { clip } from '../../../lib/clip';
import { AI_PIPELINE } from '../../../config/aiPipeline';
import { quoteAppearsIn, quoteIsInSkillsList, type AiExtraction, type MatchStatus } from '../../../lib/ai/extractionContract';
import { scanSkillMentions as scanAll } from './jdSpecification';
import { ALL_TAXONOMY_SKILLS } from '../knowledge/taxonomy';

/**
 * Skill mentions for AI text. Short all-caps aliases must match in the same case, so ordinary words
 * are not read as acronyms ("another analyst can continue" is not CAN bus, "rest of" is not REST).
 */
export function scanAiSkillMentions(text: string) {
  return scanAll(text).filter((m) => {
    const a = m.alias;
    if (a.length <= 4 && a === a.toUpperCase() && /[A-Z]/.test(a)) return text.slice(m.start, m.end) === a;
    return true;
  });
}
const scanSkillMentions = scanAiSkillMentions;
import { isNegatedUsageText } from './statementExtractor';
import type { JdAnalysis, JdRequirement, ParsedSection, SkillResult } from './types';

export interface AiEvidenceInput {
  /** Which free AI service answered (gemini, groq, ...). */
  provider?: string;
  model: string;
  extraction: AiExtraction;
}

export type EvidencePipelineMode = 'ai+rules' | 'rules';

export interface EvidencePipelineReport {
  mode: EvidencePipelineMode;
  provider?: string;
  model?: string;
  /** Why the AI reading was not used, when mode is "rules". */
  reason?: string;
  upgraded: Array<{ skillId: string; canonical: string; from: SkillResult['status']; to: SkillResult['status']; quote: string }>;
  addedRequirements: Array<{ skillId: string; canonical: string; required: 'must' | 'nice'; jdQuote: string }>;
  disagreements: Array<{ skillId: string; canonical: string; rules: string; ai: MatchStatus; note: string }>;
  /** JD requirements the AI read that are not in the skill taxonomy (often soft skills): shown, not scored. */
  otherRequirements: Array<{
    requirement: string;
    kind: 'hard' | 'soft';
    priority: 'must' | 'nice' | 'context';
    status: MatchStatus;
    jdQuote: string;
    resumeQuote: string | null;
  }>;
  /** Soft skills the JD asks for, read by the AI, and the small capped score line they produce. */
  softSkills: Array<{ requirement: string; required: 'must' | 'nice'; status: MatchStatus; jdQuote: string; resumeQuote: string | null }>;
  softSkillPoints: number;
  /** AI claims thrown out here because their quote is not in the original text. */
  rejectedClaims: number;
}

export function rulesOnlyReport(reason?: string): EvidencePipelineReport {
  return { mode: 'rules', reason, upgraded: [], addedRequirements: [], disagreements: [], otherRequirements: [], softSkills: [], softSkillPoints: 0, rejectedClaims: 0 };
}

/**
 * Taxonomy skills named in the AI's own short name for a requirement. The JD line is not used as a
 * fallback: live runs showed it maps soft requirements to unrelated skills ("shift handovers" →
 * hardware protocols), so a requirement with no skill in its name stays an unscored requirement.
 */
export type ReqSkill = { id: string; canonical: string; category: string; span: string; example: boolean };

export function skillIdsFor(requirement: string, _jdQuote: string): ReqSkill[] {
  // "Concise technical documentation" is a soft skill, not the report writing of a test or site engineer.
  const pick = scanSkillMentions(requirement).filter((m) => m.skill.id !== 'technical_reporting');
  // Tools given as examples of a practice: inside ( ) or [ ] brackets, or after "such as / e.g. / like / including".
  const exampleFrom = (() => {
    const idx = [requirement.indexOf('('), requirement.indexOf('['), requirement.search(/\b(?:such as|e\.g\.|eg|like|including|for example)\b/i)].filter((i) => i >= 0);
    return idx.length ? Math.min(...idx) : Infinity;
  })();
  const seen = new Set<string>();
  const out: ReqSkill[] = [];
  for (const m of pick) {
    if (seen.has(m.skill.id)) continue;
    seen.add(m.skill.id);
    out.push({
      id: m.skill.id,
      canonical: m.skill.canonical,
      category: (m.skill as { category?: string }).category || 'general',
      span: `${m.start}:${m.end}`,
      example: m.start >= exampleFrom,
    });
  }
  return out;
}

/**
 * Skills a quote that names none of the requirement's skills can back up by wording alone:
 * - a requirement about one skill (several ids from the SAME words count as one skill);
 * - "Practice (Tool A, Tool B)": the practice only, never the example tools.
 * A requirement listing several different tools gets no wording credit.
 */
export function wordingCreditIds(ids: ReqSkill[]): Set<string> {
  const spans = new Set(ids.map((s) => s.span));
  if (spans.size === 1) return new Set(ids.map((s) => s.id));
  const heads = ids.filter((s) => !s.example);
  const headSpans = new Set(heads.map((s) => s.span));
  if (headSpans.size === 1 && heads.length < ids.length) return new Set(heads.map((s) => s.id));
  return new Set();
}

const RANK: Record<MatchStatus, number> = { demonstrated: 2, mentioned: 1, missing: 0 };

interface Verdict {
  status: MatchStatus;
  quote: string | null;
}

/** Re-checks one AI verdict against the original resume. Unverifiable support becomes "missing". */
/** Sections whose lines can show the candidate doing the work. Summary, skills, certifications and
 *  education lines are claims or lists: at most "listed". (Live run: "AWS Certified Cloud Practitioner"
 *  and a summary's "Known for tracing latency" were sent as work evidence.) */
const WORK_SECTIONS = new Set(['experience', 'projects', 'achievements', 'leadership', 'volunteer', 'research', 'internships', 'activities']);

function verifyVerdict(status: MatchStatus, quote: string | null, resumeText: string, sections: ParsedSection[]): Verdict & { rejected: boolean } {
  if (status === 'missing') return { status, quote: null, rejected: false };
  if (!quote || !quoteAppearsIn(quote, resumeText)) return { status: 'missing', quote: null, rejected: true };
  if (status === 'demonstrated' && (quoteIsInSkillsList(quote, resumeText) || isNegatedUsageText(quote))) {
    return { status: quoteIsInSkillsList(quote, resumeText) ? 'mentioned' : 'missing', quote, rejected: false };
  }
  if (status === 'demonstrated' && sections.length > 0) {
    const sec = locate(quote, resumeText, sections).section;
    if (!WORK_SECTIONS.has(sec)) return { status: 'mentioned', quote, rejected: false };
  }
  return { status, quote, rejected: false };
}

// ---- Wording proof --------------------------------------------------------------------------
// A quote that does not name the skill must still share real wording with it: words from the skill's
// names and aliases, the AI's own name for the requirement, or the cue words below. (Live run:
// "Fixed keyboard navigation and screen-reader labeling" was sent as React Testing Library, and
// "Coordinated UAT for six quarterly releases" as REST APIs; neither shares a word with the skill.)
const WORDING_CUES: Record<string, string[]> = {
  sql: ['query', 'queries', 'database', 'join', 'select', 'tables'],
  machine_learning: ['model', 'predict', 'prediction', 'classifier', 'classification', 'regression', 'forecast', 'training'],
  monitoring_observability: ['dashboard', 'alerts', 'alerting', 'latency', 'metrics', 'tracing', 'logging', 'uptime'],
  ci_cd: ['pipeline', 'deploy', 'deployment', 'release', 'merge', 'build'],
  a_b_testing: ['split', 'experiment', 'variant', 'control', 'uplift'],
  stakeholder_communication: ['presented', 'presentation', 'stakeholder', 'leadership', 'review', 'briefed', 'reported', 'team'],
  threat_intelligence: ['indicator', 'enrich', 'enrichment', 'threat', 'ioc'],
  data_quality: ['checks', 'validation', 'duplicate', 'null', 'reconcil'],
  web_vitals: ['lighthouse', 'lcp', 'cls', 'inp', 'paint'],
  web_performance: ['lighthouse', 'splitting', 'lazy', 'bundle', 'load time', 'memoiz'],
  incident_response: ['incident', 'on-call', 'postmortem', 'outage', 'pager'],
  site_reliability_engineering: ['incident', 'on-call', 'postmortem', 'outage', 'reliability', 'slo'],
  siem_soc: ['alert', 'triage', 'incident', 'escalat', 'detection'],
  infrastructure_as_code: ['as code', 'templates', 'provision'],
  forecasting: ['forecast', 'estimate', 'predict', 'demand'],
  vendor_management: ['supplier', 'vendor', 'negotiat'],
};
export const STOP_STEMS = new Set(['experi', 'skills', 'strong', 'basic', 'with', 'from', 'work', 'projec', 'that', 'this', 'have', 'using', 'used', 'year', 'years', 'good', 'abilit', 'knowle', 'unders', 'manage', 'develo', 'solid', 'profic', 'famili', 'hands', 'applic', 'system', 'tools', 'techni', 'more', 'role', 'platfo', 'engine', 'design', 'servic']);
const stem = (w: string) => w.toLowerCase().replace(/[^a-z0-9/+#-]/g, '').slice(0, 6);
export const stemsOf = (text: string) =>
  new Set(text.toLowerCase().split(/[^a-z0-9/+#-]+/).filter((w) => w.length >= 4).map(stem).filter((x) => !STOP_STEMS.has(x)));

export function wordingSupports(skillId: string, _requirement: string, quote: string): boolean {
  // Only the skill's own names and the cue words count. The AI's requirement text is not used: it can
  // bundle two things ("Coordinate UAT and validate REST API behavior") so a UAT line would "prove" REST.
  const skill = ALL_TAXONOMY_SKILLS.find((x) => x.id === skillId);
  const cues = [skill?.canonical || '', ...(skill?.aliases || [])].join(' ');
  const q = quote.toLowerCase();
  if ((WORDING_CUES[skillId] || []).some((c) => q.includes(c))) return true;
  const qs = stemsOf(quote);
  for (const st of stemsOf(cues)) if (qs.has(st)) return true;
  return false;
}

/**
 * Step 1 (before matching): add must/nice requirements the AI read in the JD that the rule parser missed.
 * Returns a new JdAnalysis; the input is not changed.
 */
export function augmentJdWithAi(jd: JdAnalysis, jdText: string, ai: AiEvidenceInput, report: EvidencePipelineReport): JdAnalysis {
  const present = new Set<string>();
  for (const r of jd.requiredSkills) {
    present.add(r.skillId);
    for (const alt of r.orAlternatives || []) present.add(alt);
  }
  const excluded = new Set<string>((jd.specification || []).flatMap((l) => l.excludedSkillIds || []));
  const added: JdRequirement[] = [];
  for (const req of ai.extraction.jdRequirements) {
    if (added.length >= AI_PIPELINE.maxAddedRequirements) break;
    if (req.priority === 'context') continue;
    if (!quoteAppearsIn(req.jdQuote, jdText)) {
      report.rejectedClaims += 1;
      continue;
    }
    const ids = skillIdsFor(req.requirement, req.jdQuote);
    // Alternatives ("JWT or OAuth 2.0") are only added as a group by the rule parser; skip them here.
    if (ids.length !== 1) continue;
    const s = ids[0];
    if (present.has(s.id) || excluded.has(s.id)) continue;
    // The skill's own name must be in the quoted JD line: the AI found a line the parser missed, it did not invent one.
    if (!scanSkillMentions(req.jdQuote).some((m) => m.skill.id === s.id)) continue;
    const required = req.priority === 'must' ? 'must' : 'nice';
    added.push({
      skillId: s.id,
      canonical: s.canonical,
      category: s.category,
      required,
      weight: required === 'must' ? AI_PIPELINE.addedMustWeight : AI_PIPELINE.addedNiceWeight,
      sourceType: 'explicit',
      sourceSentence: req.jdQuote,
      confidence: 0.8,
    });
    present.add(s.id);
    report.addedRequirements.push({ skillId: s.id, canonical: s.canonical, required, jdQuote: req.jdQuote });
  }
  return added.length ? { ...jd, requiredSkills: [...jd.requiredSkills, ...added] } : jd;
}

function locate(quote: string, resumeText: string, sections: ParsedSection[]): { section: string; start: number; end: number } {
  const lower = resumeText.toLowerCase();
  const probe = quote.toLowerCase().replace(/\s+/g, ' ').trim();
  let start = lower.indexOf(probe);
  if (start < 0) start = lower.replace(/\s+/g, ' ').indexOf(probe);
  const sec = sections.find((s) => start >= s.charStart && start < s.charEnd);
  return { section: sec?.type || 'experience', start: Math.max(0, start), end: Math.max(0, start) + quote.length };
}

/** Rule verdicts the AI may never overturn: the rules read a negation or a different skill. */
const GUARDED = new Set(['CONTRADICTED', 'RELATED_BUT_NOT_EQUIVALENT']);

/**
 * Step 2 (after matching): add AI evidence to the rule results. Mutates and returns skillResults.
 */
export function mergeAiEvidence(
  skillResults: SkillResult[],
  resumeText: string,
  sections: ParsedSection[],
  ai: AiEvidenceInput,
  report: EvidencePipelineReport
): SkillResult[] {
  // Best verified AI verdict per skill id, from requirement matches and from the resume-skill list.
  const best = new Map<string, Verdict>();
  const consider = (id: string, v: Verdict) => {
    // "Listed" means the skill's name is on the resume: the quote must name it.
    if (v.status === 'mentioned' && !(v.quote && scanSkillMentions(v.quote).some((m) => m.skill.id === id))) return;
    const cur = best.get(id);
    if (!cur || RANK[v.status] > RANK[cur.status]) best.set(id, v);
  };
  const reqByName = new Map(ai.extraction.jdRequirements.map((r) => [r.requirement.toLowerCase(), r]));
  const mapped = new Set<string>();

  for (const m of ai.extraction.matches) {
    const req = reqByName.get(m.requirement.toLowerCase());
    if (!req) continue;
    const v = verifyVerdict(m.status, m.resumeQuote, resumeText, sections);
    if (v.rejected) report.rejectedClaims += 1;
    const ids = skillIdsFor(req.requirement, req.jdQuote);
    if (ids.length === 0) {
      report.otherRequirements.push({
        requirement: req.requirement,
        kind: req.kind,
        priority: req.priority,
        status: v.status,
        jdQuote: req.jdQuote,
        resumeQuote: v.quote,
      });
      continue;
    }
    mapped.add(req.requirement.toLowerCase());
    // A requirement that names several skills ("Python (pandas)") only backs up the skills its quote
    // actually names; otherwise one Python bullet would also count as pandas work.
    // A quote that names some of the requirement's skills backs up exactly those. A quote that names none
    // is judged on wording, and only for the practice itself (see wordingCreditIds): a generic "set up
    // pipelines" line proves CI/CD, never the GitHub Actions / Jenkins / GitLab CI given as examples.
    const inQuote = v.quote ? new Set(scanSkillMentions(v.quote).map((m) => m.skill.id)) : new Set<string>();
    const namesSome = ids.some((x) => inQuote.has(x.id));
    const allowed = ids.length === 1 ? new Set([ids[0].id]) : namesSome ? inQuote : wordingCreditIds(ids);
    for (const s of ids) {
      if (!allowed.has(s.id)) continue;
      // Wording-only support (quote does not name the skill) must share real wording with it.
      if (v.status === 'demonstrated' && v.quote && !inQuote.has(s.id) && !wordingSupports(s.id, req.requirement, v.quote)) {
        if (skillResults.some((x) => x.skillId === s.id)) report.disagreements.push({
          skillId: s.id,
          canonical: s.canonical,
          rules: 'no shared wording between the quote and this skill',
          ai: 'demonstrated',
          note: `The quoted line does not mention ${s.canonical} or anything it involves, so it was not counted.`,
        });
        continue;
      }
      consider(s.id, v);
    }
  }
  for (const rs of ai.extraction.resumeSkills) {
    const v = verifyVerdict('demonstrated', rs.resumeQuote, resumeText, sections);
    if (v.rejected) {
      report.rejectedClaims += 1;
      continue;
    }
    // The resume-skill list is only used where the quote names the skill itself; credit for wording
    // without the name comes only through a JD requirement the AI matched.
    const inQuote = new Set(scanSkillMentions(rs.resumeQuote).map((m) => m.skill.id));
    for (const m of scanSkillMentions(rs.skill)) if (inQuote.has(m.skill.id)) consider(m.skill.id, v);
  }

  for (const sr of skillResults) {
    const ids = [sr.skillId, sr.satisfiedBySkillId, ...(sr.orAlternatives || [])].filter(Boolean) as string[];
    let v: Verdict | undefined;
    for (const id of ids) {
      const cand = best.get(id);
      if (cand && (!v || RANK[cand.status] > RANK[v.status])) v = cand;
    }
    if (!v) continue;
    const ruleStatus = sr.matchResult?.status;

    if (v.status === 'missing') {
      if (sr.status === 'verified') {
        report.disagreements.push({ skillId: sr.skillId, canonical: sr.canonical, rules: 'shown in your work', ai: 'missing', note: 'The rules found a quote for this; the AI did not. The quoted evidence is kept.' });
      }
      continue;
    }
    if (ruleStatus && GUARDED.has(ruleStatus)) {
      report.disagreements.push({
        skillId: sr.skillId,
        canonical: sr.canonical,
        rules: ruleStatus === 'CONTRADICTED' ? 'negated in your resume' : 'a related but different skill',
        ai: v.status,
        note: 'The rule check wins here: it read a negation or a different skill in that line.',
      });
      continue;
    }

    const quote = v.quote as string;
    const loc = locate(quote, resumeText, sections);
    const from = sr.status;
    if (v.status === 'demonstrated' && (sr.status === 'missing' || sr.status === 'weak')) {
      sr.status = 'inferred';
      sr.found = true;
      sr.satisfiedBySkillId = undefined;
      sr.satisfiedByCanonical = undefined;
      sr.proficiency = Math.max(sr.proficiency || 0, 3);
      sr.evidenceScore = Math.max(sr.evidenceScore || 0, 3);
      sr.evidence = [
        { quote, section: loc.section, charStart: loc.start, charEnd: loc.end, hasMetric: /\d/.test(quote), sourceType: 'AI_READ' },
        ...(sr.evidence || []),
      ];
      sr.matchResult = {
        requirementId: sr.skillId,
        canonical: sr.canonical,
        status: 'PARTIALLY_SATISFIED',
        matchMethod: 'SEMANTIC',
        evidenceIds: sr.matchResult?.evidenceIds || [],
        citationIds: sr.matchResult?.citationIds || [],
        competencyIds: Array.from(new Set([sr.skillId, ...(sr.matchResult?.competencyIds || [])])),
        evidenceContexts: [],
        limitations: [`Read by AI from your wording; "${sr.canonical}" is not named in that line. Checked: the quote is in your resume.`],
        explanation: `AI-read: shown in your work through "${clip(quote, 120)}"`,
        confidence: 0.7,
      };
      report.upgraded.push({ skillId: sr.skillId, canonical: sr.canonical, from, to: 'inferred', quote });
    } else if (v.status === 'mentioned' && sr.status === 'missing') {
      sr.status = 'weak';
      sr.found = true;
      sr.proficiency = Math.max(sr.proficiency || 0, 1);
      sr.evidence = [{ quote, section: 'skills', charStart: loc.start, charEnd: loc.end, hasMetric: false, sourceType: 'AI_READ' }];
      sr.matchResult = {
        requirementId: sr.skillId,
        canonical: sr.canonical,
        status: 'PARTIALLY_SATISFIED',
        matchMethod: 'SEMANTIC',
        evidenceIds: [],
        citationIds: [],
        competencyIds: [sr.skillId],
        evidenceContexts: ['SKILLS_SECTION::UNKNOWN'],
        limitations: ['Read by AI: listed in your skills, not shown in a work or project line.'],
        explanation: 'AI-read: listed in your skills only.',
        confidence: 0.6,
      };
      report.upgraded.push({ skillId: sr.skillId, canonical: sr.canonical, from, to: 'weak', quote });
    }
  }
  return skillResults;
}

/**
 * Step 3: soft skills the JD asks for. They come from the unscored "other requirements" of kind soft,
 * and add a small capped bonus on top of the V5 pillars (see AI_PIPELINE). Never a deduction.
 */
export function scoreSoftSkills(report: EvidencePipelineReport): number {
  const soft = report.otherRequirements
    .filter((o) => o.kind === 'soft' && o.priority !== 'context')
    .sort((a, b) => (a.priority === 'must' ? 0 : 1) - (b.priority === 'must' ? 0 : 1))
    .slice(0, AI_PIPELINE.maxSoftRequirements);
  let pts = 0;
  for (const o of soft) {
    const required = o.priority === 'must' ? 'must' : 'nice';
    report.softSkills.push({ requirement: o.requirement, required, status: o.status, jdQuote: o.jdQuote, resumeQuote: o.resumeQuote });
    if (o.status === 'demonstrated') pts += required === 'must' ? AI_PIPELINE.softMustPoints : AI_PIPELINE.softNicePoints;
  }
  pts = Math.min(AI_PIPELINE.softMaxBonus, pts);
  report.softSkillPoints = Math.round(pts);
  return report.softSkillPoints;
}
