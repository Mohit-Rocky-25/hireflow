// Two repairs for lines a PDF or a narrow column broke in the middle. Only a line break becomes a space,
// so the text keeps its length and every quote and position still points at the candidate's own words.

import { ALL_TAXONOMY_SKILLS } from '../knowledge/taxonomy';

/** "I have not used" + "Kubernetes." The second line alone would read as a claim. */
const DANGLING_NEGATION =
  /\b(?:(?:have|has|had|did|do)(?:\s+not|n['\u2019]t)\s+(?:yet\s+)?(?:used?|worked?\s+(?:with|on|in))|never\s+(?:used|worked\s+(?:with|on|in))|no\s+(?:\w+\s+)?(?:experience|knowledge)\s+(?:in|with|of)|not\s+(?:familiar|experienced)\s+(?:in|with))\s*$/i;

/** "...to Tally Prime and" + "SAP FICO": a line that ends in a joining word is not finished. */
const DANGLING_CONNECTOR = /\s(?:and|or|with|in|of|to|the|a|an|for|using|by|from|on)\s*$/i;

const NEW_ITEM = /^\s*(?:[-*\u2022\u25AA\u25CF\u25E6\u25BA]|\d+[.)])\s+/;
const MIN_WORDS_BEFORE_BREAK = 4;

/** First word -> the words that follow it in a skill name: "sap" -> [["fico"]], "power" -> [["bi"]]. */
const NAMES_BY_FIRST_WORD: Map<string, string[][]> = (() => {
  const out = new Map<string, string[][]>();
  for (const s of ALL_TAXONOMY_SKILLS) {
    for (const alias of [s.canonical, ...(s.aliases || [])]) {
      const words = alias.toLowerCase().split(/\s+/).filter(Boolean);
      if (words.length < 2 || words.length > 4) continue;
      out.set(words[0], [...(out.get(words[0]) ?? []), words.slice(1)]);
    }
  }
  return out;
})();

const unfinished = (prev: string) => DANGLING_CONNECTOR.test(prev) && prev.trim().split(/\s+/).length >= MIN_WORDS_BEFORE_BREAK;

const clean = (w: string) => w.toLowerCase().replace(/^[("'\u201c]+|[,.;:)"'\u201d]+$/g, '');

/** True when the last words of `prev` and the first words of `next` spell one skill name together. */
function splitsSkillName(prev: string, next: string): boolean {
  const before = prev.trim().split(/\s+/);
  const after = next.trim().split(/\s+/).slice(0, 3).map(clean);
  if (before.length < MIN_WORDS_BEFORE_BREAK || /[,.;:|]$/.test(before[before.length - 1])) return false;
  for (let take = 1; take <= 3 && take <= before.length; take++) {
    const tail = before.slice(-take).map(clean);
    for (const rest of NAMES_BY_FIRST_WORD.get(tail[0]) ?? []) {
      if (rest.length < take || rest.length - (take - 1) > after.length) continue;
      if (rest.every((w, i) => w === (i < take - 1 ? tail[i + 1] : after[i - (take - 1)]))) return true;
    }
  }
  return false;
}

export function repairBrokenLines(text: string): string {
  if (!text.includes('\n')) return text;
  const lines = text.split('\n');
  let out = lines[0];
  for (let i = 1; i < lines.length; i++) {
    const prev = lines[i - 1];
    const next = lines[i];
    const join =
      next.trim().length > 0 && prev.trim().length > 0 && !NEW_ITEM.test(next) &&
      (DANGLING_NEGATION.test(prev) || unfinished(prev) || splitsSkillName(prev, next));
    out += (join ? ' ' : '\n') + next;
  }
  return out;
}
