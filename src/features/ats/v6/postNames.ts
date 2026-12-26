// Some skills in our list cover several names ("Automated Testing & QA", "Security Assessment Tools"). A person looks
// for the words of the job post, so on computer science posts the row is called what the post called it.
import { scanSkillMentions } from '../engine/jdSpecification';

/** A name that joins several things, or a family of tools. "CI/CD Pipelines" and "TCP/IP" are one thing each. */
const COVERS_SEVERAL = /&|\s\/\s|\(|\band\b|\b(?:tools|platforms?|suite)\b/i;
const MOST_NAMES = 3;

export function postName(id: string, canonical: string, jdQuote: string): string {
  if (!COVERS_SEVERAL.test(canonical)) return canonical;
  const names: string[] = [];
  // One name is found per scan, so each part of a list is read on its own.
  for (const piece of jdQuote.split(/[,;/|()]|\s(?:and|or)\s/i)) {
    const m = scanSkillMentions(piece).find((x) => x.skill.id === id);
    if (!m) continue;
    // To the end of the word: "Unit test" inside "Unit testing".
    const said = piece.slice(m.start, m.end + /^[a-z]*(?:\s+test(?:s|ing)\b)?/i.exec(piece.slice(m.end))![0].length).replace(/\s+/g, ' ').trim();
    if (said.length > 1 && !names.some((n) => n.toLowerCase() === said.toLowerCase())) names.push(said);
  }
  if (names.length === 0) return canonical;
  const shown = names.slice(0, MOST_NAMES).join(', ');
  return /^[a-z]/.test(canonical) ? shown : shown.charAt(0).toUpperCase() + shown.slice(1);
}

/** The learning plan speaks of the same skill, so it uses the same name. */
export function renamed<T>(value: T, from: string, to: string): T {
  if (from === to) return value;
  if (typeof value === 'string') return (/^https?:/.test(value) ? value : value.split(from).join(to)) as T;
  if (Array.isArray(value)) return value.map((v) => renamed(v, from, to)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renamed(v, from, to)])) as T;
  return value;
}
