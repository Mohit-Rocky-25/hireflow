// ============================================================
// ATS Resume Roaster V6 — what the AI may do on a computer science post (owner decision, 26 Dec 2026).
// 1. The post: a line our rules could not place may become a row, when it names a skill of our own list or a tool.
// 2. The resume: it may point at a line that sounds like a skill. That becomes advice, "if you used X here, name it".
// It never sets or raises a level: every level here comes from named.ts, the same rule as any other row.
// ============================================================

import { quoteAppearsIn } from '../../../lib/ai/extractionContract';
import { skillIdsFor } from '../engine/aiEvidenceMerge';
import { ELIGIBILITY_LINE_REGEX } from '../engine/jdTagger';
import { norm, placeInPost, toolWords, type AiReadingInput } from './aiRows';
import { askedSpans, isAskedName } from './askedNames';
import { isCsSkill } from './csPost';
import { levelOfMention, isNotUsage, LEVEL_RANK, type DirectMention } from './levels';
import { MAY_SHOW } from './labels';
import { namedLevel } from './named';
import { fixFor, NOT_SCORED_SKILLS } from './requirements';
import { clip } from '../../../lib/clip';
import { cluesIn } from './clues';
import { SKILL_CLUES } from '../../../config/skillClues';
import { scanSkillMentions } from '../engine/jdSpecification';
import { AI_PIPELINE } from '../../../config/aiPipeline';
import type { EvidenceLevel, RequirementRow, ScoredTag } from './types';

export interface CsAiInput extends AiReadingInput {
  /** Resume lines by the skill they name, and every line with its place. */
  index: ReadonlyMap<string, DirectMention[]>;
  resumeLines: ReadonlyArray<Pick<DirectMention, 'section' | 'line' | 'bareList'>>;
  doneLines: DirectMention[];
}

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where a tool outside our list ("Podman Desktop", "KrakenD") is named in the resume. */
function toolLevel(tools: string[], lines: CsAiInput['resumeLines']): { level: EvidenceLevel; quote: string | null } {
  let best: { level: EvidenceLevel; quote: string | null } = { level: 'missing', quote: null };
  for (const l of lines) {
    if (!tools.some((t) => new RegExp(`(?<![A-Za-z0-9])${escape(t)}(?![A-Za-z0-9])`, 'i').test(l.line)) || isNotUsage(l.line)) continue;
    const level = levelOfMention(l);
    if (LEVEL_RANK[level] > LEVEL_RANK[best.level]) best = { level, quote: l.line };
  }
  return best;
}

/** "Hands-on experience with Quillon": a name in capitals after the ordinary words is the thing asked for. */
const properNames = (label: string): string[] => (label.match(/(?<=\s)[A-Z][A-Za-z0-9.+#-]{2,}/g) ?? []).filter((w) => !COMMON.test(w));
const COMMON = /^(?:Experience|Knowledge|Skills?|Tools?|Systems?|Design|Development|Management|Engineering|Services?|Applications?|Concepts?|Basics|Good|Strong|Understanding|English|Hindi)$/;

/** Capitals that name no tool: what everyone builds, and the languages people speak. */
const NO_TOOL = /^(?:APIs?|UIs?|UX|DBs?|ML|AI|LLMs?|Hindi|English|Tamil|Telugu|Bengali|Bangla|Marathi|Gujarati|Kannada|Malayalam|Punjabi|Odia|Assamese|Urdu|Sanskrit|Konkani|French|German|Spanish|Japanese|Chinese|Arabic|Indian|Indic)$/i;
const wordsIn = (t: string) => new Set(t.toLowerCase().match(/[a-z0-9+#]+/g) ?? []);

/** The post names it, so its name can be looked for. "SQL performance optimization" for "Break slow SQL into something that finishes" is the AI's name. */
function namedByPost(label: string, ids: readonly string[], line: string): boolean {
  if (scanSkillMentions(line).some((m) => ids.includes(m.skill.id))) return true;
  const said = wordsIn(line);
  return [...wordsIn(label)].filter((w) => w.length > 2 && !/^(?:and|for|the|with)$/.test(w)).every((w) => said.has(w) || said.has(`${w}s`) || said.has(w.replace(/s$/, '')));
}

/** "Hugging Face" and "Hugging Face Transformers" on one line, "Istio" and "Istio, service mesh": one ask. */
function sameAskAs(r: RequirementRow, jdQuote: string, label: string): boolean {
  if (r.jdQuote !== jdQuote) return false;
  const mine = wordsIn([r.label, ...(r.options ?? []), ...Object.values(r.optionNames ?? {})].join(' '));
  const its = wordsIn(label);
  return [...wordsIn(r.label)].every((w) => its.has(w)) || [...its].every((w) => mine.has(w));
}

export function applyCsAiReading(input: CsAiInput): RequirementRow[] {
  const rows = input.rows.map((r) => ({ ...r }));
  const matchOf = new Map(input.reading.matches.map((m) => [m.requirement.toLowerCase(), m]));
  const excluded = new Set((input.jd.specification ?? []).flatMap((l) => l.excludedSkillIds ?? []));
  const added: RequirementRow[] = [];

  for (const req of input.reading.jdRequirements) {
    if (req.priority === 'context' || req.kind === 'soft' || !quoteAppearsIn(req.jdQuote, input.jdText)) continue;
    const ids = skillIdsFor(req.requirement, req.jdQuote).map((s) => s.id).filter((id) => isCsSkill(id) && !NOT_SCORED_SKILLS.has(id));
    const known = [...rows, ...added].filter((r) => r.skillIds.some((id) => ids.includes(id) || (isAskedName(id) && askedSpans(req.requirement, id).length > 0)));
    if (known.length > 0) {
      // Advice only: the level of a known row is already decided by the resume's own words.
      const quote = matchOf.get(req.requirement.toLowerCase())?.resumeQuote;
      const line = quote ? input.doneLines.find((l) => norm(l.line).includes(norm(quote)))?.line : undefined;
      for (const r of known) {
        // A line that names other skills and holds no sign of this one is about them: the AI once offered a speech-model line for OCR.
          const elsewhere = line && r.skillIds.every((id) => SKILL_CLUES[id] !== undefined && cluesIn(id, line) === 0) && scanSkillMentions(line).length > 0;
          if (line && !elsewhere && r.advice.length === 0 && (r.level === 'missing' || r.level === 'listed') && line !== r.resumeQuote) {
          r.advice = [{ kind: 'implied', text: `${MAY_SHOW} ${r.label}, but it does not name it, so it was not counted. If you used ${r.label} here, name it in the line: "${clip(line, 110)}"` }];
        }
      }
      continue;
    }
    if (ids.some((id) => excluded.has(id))) continue;
    const label = req.requirement.replace(/[.;:,]+$/, '').trim();
    const tools = [...new Set([...toolWords(label), ...properNames(label)])].filter((t) => !NO_TOOL.test(t));
    if ((ids.length === 0 && tools.length === 0) || label.length < 2 || label.length > 90 || ELIGIBILITY_LINE_REGEX.test(label)) continue;
    const place = placeInPost(req, input.lines);
    if (!place || [...rows, ...added].some((r) => sameAskAs(r, place.jdQuote, label))) continue;
    if (!namedByPost(label, ids, place.jdQuote)) continue;
    const shown = ids.length > 0 ? namedLevel(ids, label, input.index, input.doneLines) : { ...toolLevel(tools, input.resumeLines), advice: [] };
    added.push({
      id: `${place.tag}:ai:${norm(label).replace(/[^a-z0-9]+/g, '_')}`,
      tag: place.tag,
      jdQuote: place.jdQuote,
      skillIds: ids.length > 0 ? ids : [`ai:${norm(label).replace(/[^a-z0-9]+/g, '_')}`],
      label,
      level: shown.level,
      resumeQuote: shown.quote,
      source: 'rules',
      aiRequirement: true,
      unsure: false,
      advice: shown.advice,
      fix: fixFor(shown.level, place.tag, label),
    });
  }
  const order: Record<ScoredTag, number> = { required: 0, preferred: 1, duties: 2 };
  return [...rows, ...added.sort((a, b) => order[a.tag] - order[b.tag]).slice(0, AI_PIPELINE.maxAiRows)].sort((a, b) => order[a.tag] - order[b.tag]);
}
