// Some skills in our list cover several names ("Automated Testing & QA", "Security Assessment Tools"). A person looks
// for the words of the job post, so on computer science posts the row is called what the post called it.
import { scanSkillMentions } from '../engine/jdSpecification';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import { isCsSkill } from './csPost';

/** A name that joins several things, or a family of tools. "CI/CD Pipelines" and "TCP/IP" are one thing each. */
const COVERS_SEVERAL = /&|\s\/\s|\(|\band\b|\b(?:tools|platforms?|suite)\b/i;
const MOST_NAMES = 3;

/** "Good communication" is the row Communication Skills. */
const SOFT: ReadonlySet<string> = new Set(['communication_skills', 'stakeholder_communication', 'technical_leadership', 'project_management']);
/** Our name says more than the post did: "Fine-tuning speech models" does not ask for LLMs. */
const ADDS_A_WORD: ReadonlySet<string> = new Set(['llm_finetuning', 'hadoop']);
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#]+/g, '');
/** "K8s" and "Kubernetes", "Postgres" and "PostgreSQL" are one name; "data pipelines" is not a way to write "ETL". */
const sameName = (a: string, b: string) => {
  const [x, y] = [plain(a), plain(b)];
  return x[0] === y[0] || x.includes(y) || y.includes(x);
};

/** "Strong Excel, including pivot tables" asks for Microsoft Excel, not for pivot tables. */
const withoutMaker = (t: string) => t.replace(/^(?:Microsoft|Google|Amazon|Apache|Adobe)\s+/, '');

export function postName(id: string, canonical: string, jdQuote: string): string {
  if (!COVERS_SEVERAL.test(canonical)) {
    if (PROFESSIONAL_SKILL_IDS.has(id) || SOFT.has(id) || !isCsSkill(id) || plain(jdQuote).includes(plain(canonical))) return canonical;
    const all = scanSkillMentions(jdQuote);
    const m = all.find((x) => x.skill.id === id);
    // "LAMP" is one word for four skills and the name of none of them.
    if (m && all.some((x) => x !== m && x.start === m.start && x.end === m.end)) return canonical;
    const said = m ? jdQuote.slice(m.start, m.end).replace(/\s+/g, ' ').trim() : '';
    const short = withoutMaker(canonical);
    if (short !== canonical && !plain(said).includes(plain(short)) && new RegExp(`\\b${short}\\b`).test(jdQuote)) return canonical;
    if (said.length < 2 || (sameName(said, canonical) && !ADDS_A_WORD.has(id))) return canonical;
    return /^[a-z]+(?:\s|$)/.test(said) ? said.charAt(0).toUpperCase() + said.slice(1) : said;
  }
  const names: string[] = [];
  // One name is found per scan, so each part of a list is read on its own.
  for (const piece of jdQuote.split(/[,;/|()]|\s(?:and|or)\s/i)) {
    const m = scanSkillMentions(piece).find((x) => x.skill.id === id);
    if (!m) continue;
    // To the end of the word: "Unit test" inside "Unit testing".
    const said = piece.slice(m.start, m.end + /^[a-z]*(?:\s+test(?:s|ing)\b)?/i.exec(piece.slice(m.end))![0].length).replace(/\s+/g, ' ').trim();
    if (said.length > 1 && !names.some((n) => n.toLowerCase() === said.toLowerCase())) names.push(said);
  }
  if (names.length === 0) {
    const m = scanSkillMentions(jdQuote).find((x) => x.skill.id === id);
    const said = m ? jdQuote.slice(m.start, m.end).trim() : '';
    return said.length > 2 && !/[/,&]/.test(said) && canonical.toLowerCase().includes(said.toLowerCase()) ? said.charAt(0).toUpperCase() + said.slice(1) : canonical;
  }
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
