// ============================================================
// ATS Resume Roaster V6 — the confirm box before a scan ("Confirm what this job requires").
// It shows the very rows the report will score, so both count the same must-haves, and what the person moves, removes
// or adds there is what gets scored. The post itself is never changed.
// ============================================================

import type { TaggedLine } from '../engine/jdTagger';
import { scanSkillMentions } from '../engine/jdSpecification';
import type { RequirementRow, RoasterReportV6 } from './types';

export interface ConfirmedAsk {
  /** The row it stands for; an ask typed in by the person has none. */
  id?: string;
  text: string;
  type: 'must' | 'nice';
}

export interface AskShown extends ConfirmedAsk {
  /** The post's line, verbatim. */
  source: string;
}

const typeOf = (r: RequirementRow): ConfirmedAsk['type'] => (r.tag === 'required' ? 'must' : 'nice');
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#]+/g, '');
const shown = (r: RequirementRow) => !r.notScored;

/** The rows as the box lists them. An either/or ask is named by all its choices. */
export function asksShown(v6: Pick<RoasterReportV6, 'requirements'>, confirmed: readonly ConfirmedAsk[] = []): AskShown[] {
  const added = new Set(addedLines(confirmed).map((l) => l.text));
  return v6.requirements.filter(shown).map((r) => ({ ...(added.has(r.jdQuote) ? {} : { id: r.id }), text: r.options && r.options.length > 1 ? r.options.join(' or ') : r.label, type: typeOf(r), source: r.jdQuote }));
}

/** Asks typed in by the person, as lines of the post that only the engine sees. */
export function addedLines(confirmed: readonly ConfirmedAsk[]): TaggedLine[] {
  return confirmed
    .filter((c) => !c.id && c.text.trim())
    .map((c) => {
      const text = c.text.trim();
      return {
        text: `- ${text}`,
        tag: c.type === 'must' ? ('required' as const) : ('preferred' as const),
        skillIds: [...scanSkillMentions(`- ${text}`).filter((m) => !m.uncertain).map((m) => m.skill.id), `custom_${text.toLowerCase().replace(/[^a-z0-9]/g, '_')}`],
        fromHeading: true,
        section: 'requirements',
        added: true as const,
      };
    });
}

/** The rows the person kept, under the heading they chose. */
export function withConfirmed(rows: readonly RequirementRow[], confirmed: readonly ConfirmedAsk[]): RequirementRow[] {
  const kept = new Map(confirmed.filter((c) => c.id).map((c) => [c.id!, c]));
  const added = new Set(addedLines(confirmed).map((l) => l.text));
  return rows.flatMap((r) => {
    if (!shown(r) || added.has(r.jdQuote)) return [r];
    const c = kept.get(r.id);
    if (!c) return [];
    return c.type === typeOf(r) ? [r] : [{ ...r, tag: c.type === 'must' ? ('required' as const) : ('preferred' as const) }];
  });
}

/** AI reading may add an ask the rules missed, but not one the person has just removed. */
export function withoutRemoved(read: RequirementRow[], all: readonly RequirementRow[], kept: readonly RequirementRow[]): RequirementRow[] {
  const keptIds = new Set(kept.map((r) => r.id));
  const removed = new Set(all.filter((r) => !keptIds.has(r.id)).flatMap((r) => [r.label, ...(r.options ?? [])].map(plain)));
  return read.filter((r) => !r.aiRequirement || !removed.has(plain(r.label)));
}
