// ============================================================
// Spelling slips on a resume. "Kuberenetes", "Recruitement" and "WORK EXPERINCE" are plain to any
// reader, so they count here too, marked unsure, with advice to fix the spelling: an employer's own
// keyword search will not be so kind.
// ============================================================

import { SKILL_BY_ID } from '../knowledge/taxonomy';
import type { ParsedSection } from '../engine/types';

/**
 * The only names checked for slips: long, distinctive, and often misspelled. Short or ordinary names
 * ("Shipping" / "shopping", "Clojure" / "closure") are left out on purpose.
 */
const CHECKED_NAMES: ReadonlySet<string> = new Set(
  `python javascript typescript kubernetes postgresql mongodb tensorflow pytorch matplotlib jenkins terraform ansible selenium
  hibernate hadoop angular django kotlin tableau photoshop illustrator autocad solidworks salesforce firebase elasticsearch rabbitmq
  cassandra bootstrap tailwind wordpress laravel recruitment procurement accounting negotiation reconciliation payroll logistics
  microservices informatica databricks snowflake powershell prometheus grafana microcontroller statistics`.split(/\s+/)
);

/** Real words close to one of those names, from a 150,000-word English list. */
const REAL_WORDS: ReadonlySet<string> = new Set(
  `jerkins hibernates hibernated annular dango kolin photoshoot illustrated illustration illustrate illustrates calandra wordless
  accountant amounting accosting accenting negotiating negotiator logistical logistic information informative informatics snowflakes
  promethean promethium statistical statistic stylistics`.split(/\s+/)
);

/** Edits between two words, counting a swap of neighbours as one; stops above the limit. */
export function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2] + 1);
      row.push(v);
    }
    if (Math.min(...row) > limit) return limit + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/** Two words a reader would take for the same one, misspelled. Short words are never compared. */
export function looksMisspelled(token: string, name: string): boolean {
  const t = token.toLowerCase();
  const n = name.toLowerCase();
  if (t === n || n.length < 6 || t.length < 5 || t[0] !== n[0] || REAL_WORDS.has(t)) return false;
  const limit = n.length >= 9 ? 2 : 1;
  if (n.length < 9 && t[t.length - 1] !== n[n.length - 1]) return false;
  return editDistance(t, n, limit) <= limit;
}

const HEADINGS: ReadonlyArray<[string, string]> = [
  ['experience', 'experience'], ['employment', 'experience'], ['internship', 'experience'], ['projects', 'projects'], ['education', 'education'], ['certifications', 'certifications'], ['responsibilities', 'experience'],
];
const OTHER_HEADING = /\b(?:hobb|interest|strength|personal|language|declaration|skill|summary|objective|reference|award|activit|extra|curricul|achiev|place|date|contact|profile|seminar|workshop|training|course)/i;

/**
 * Sections as a reader sees them: a misspelled heading is the heading it means, and a capitalised line
 * inside the work history ("DAMMAM KSA") does not end the work history.
 */
export function readableSections(sections: ParsedSection[]): ParsedSection[] {
  let last = '';
  return sections.map((s) => {
    const title = (s as { rawTitle?: string }).rawTitle ?? '';
    if (s.type !== ('unknown' as ParsedSection['type'])) {
      last = s.type;
      return s;
    }
    const words = title.split(/[^A-Za-z]+/).filter(Boolean);
    const meant = HEADINGS.find(([name]) => words.some((w) => w.toLowerCase() === name || looksMisspelled(w, name)))?.[1];
    const type = meant ?? ((last === 'experience' || last === 'projects') && !OTHER_HEADING.test(title) ? last : null);
    if (!type) {
      last = '';
      return s;
    }
    last = type;
    return { ...s, type: type as ParsedSection['type'] };
  });
}

export interface MisspelledMention {
  section: string;
  line: string;
  written: string;
  name: string;
}

/** Resume lines that name one of these skills with a spelling slip. */
export function misspelledMentions(skillIds: string[], sections: ParsedSection[]): MisspelledMention[] {
  const names = skillIds
    .flatMap((id) => [SKILL_BY_ID.get(id)?.canonical ?? '', ...(SKILL_BY_ID.get(id)?.aliases ?? [])])
    .filter((n) => CHECKED_NAMES.has(n.toLowerCase()));
  if (names.length === 0) return [];
  const out: MisspelledMention[] = [];
  for (const s of sections) {
    for (const raw of (s.content || '').split(/\r?\n/)) {
      const line = raw.replace(/^[\s\-*•▪●◦]+/, '').trim();
      for (const token of line.match(/[A-Za-z]{5,}/g) ?? []) {
        const name = names.find((n) => looksMisspelled(token, n));
        if (name) {
          out.push({ section: s.type, line, written: token, name });
          break;
        }
      }
    }
  }
  return out;
}
