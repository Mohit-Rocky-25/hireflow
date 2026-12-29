// ============================================================
// How a skill name may be written. One rule for every place that looks a name up, so "React-Native",
// "Operating System", "CI-CD" and "JUnit5" are read the same way everywhere.
//   separators   "Machine Learning", "Machine-Learning", "MachineLearning"; "CI/CD", "CI-CD", "CI CD"
//   one or many  "Data Structures" and "Data Structure", "LLMs" and "LLM"
//   capitals     "FastAPI", "Fast API"; "BigQuery", "Big Query"
//   versions     "JUnit5", "Angular17", "Python3.11"
// Only the writing is loose. A different word is never the same skill: that needs its own name in the taxonomy.
// ============================================================

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Two words may be written as one only when the result is long enough to mean nothing else ("reactnative"). */
const JOINED_MIN = 8;
/** The shortest last word whose plural is accepted ("unit test", "unit tests"). */
const PLURAL_MIN = 4;
/** The shortest name that may carry a version without a space ("Java17", not "A4"). */
const VERSION_MIN = 4;

/** The shortest name read next to a joining plus. */
const JOINED_BY_PLUS_MIN = 3;

const VERSION = '(?:\\d{1,2}(?:\\.\\d+)*)?';

/** Written as two words these are ordinary English ("in design", "test flight"). */
const NEVER_APART = new Set(['InDesign', 'InVision', 'OneLake', 'TestFlight', 'LabWare', 'DataHub', 'DataStage', 'StateFlow', 'SharedFlow', 'AppScan', 'JavaScript']);
const APART_MIN = 6;
/** "FastAPI" -> Fast, API: a name whose capitals show where it may be split. */
function humps(name: string): string[] | null {
  if (name.length < APART_MIN || NEVER_APART.has(name) || !/^(?:[A-Z][a-z]+)(?:[A-Z][a-z]+|[A-Z]{2,})+$/.test(name)) return null;
  const parts = name.match(/[A-Z][a-z]+|[A-Z]{2,}/g)!;
  return parts.length > 1 && parts.every((x) => x.length > 1) && parts.join('') === name ? parts : null;
}

function lastWord(word: string, manyWords: boolean): string {
  // LLMs, ANNs, APIs: a short form with a small s.
  if (/^[A-Z]{2,}s$/.test(word)) return `${escapeRegex(word.slice(0, -1))}s?`;
  if (manyWords && /^[A-Za-z]+$/.test(word) && word.length >= PLURAL_MIN) {
    if (/(?:ss|us|is|ics|ous)$/i.test(word)) return escapeRegex(word);
    // "Clinical Trial Protocol" is not the skill Clinical Trials.
    if (/^trials$/i.test(word)) return escapeRegex(word);
    if (/s$/.test(word)) return `${escapeRegex(word.slice(0, -1))}s?`;
    if (/[a-z]$/.test(word) && !/y$/.test(word)) return `${escapeRegex(word)}s?`;
  }
  return escapeRegex(word);
}

/** The pattern of one name, without its edges. */
export function nameSource(name: string): string {
  const slash = /^([A-Za-z]{1,4})\/([A-Za-z]{2,5})$/.exec(name);
  if (slash && name.length > 3) return `${escapeRegex(slash[1])}(?:\\s?[/&-]\\s?|\\s)${escapeRegex(slash[2])}`;
  const words = name.trim().split(/[\s-]+/);
  if (words.length > 1 && words.every((w) => /^[A-Za-z0-9.+#&/()]+$/.test(w))) {
    const joined = words.join('').length >= JOINED_MIN && words.every((w) => /^[A-Za-z]{2,}$/.test(w));
    const gap = joined ? '[\\s-]{0,2}' : '(?:\\s?-\\s?|\\s{1,2})';
    return [...words.slice(0, -1).map(escapeRegex), lastWord(words[words.length - 1], true)].join(gap);
  }
  const parts = humps(name);
  if (parts) return `${parts.slice(0, -1).map(escapeRegex).join('[\\s-]?')}[\\s-]?${lastWord(parts[parts.length - 1], false)}${VERSION}`;
  if (/^[A-Za-z]+$/.test(name) && name.length >= VERSION_MIN) return `${lastWord(name, false)}${VERSION}`;
  return lastWord(name, false);
}

/** Edges that keep "Node" out of "Node.js" and "Java" out of "JavaScript", and allow "Kotlin." at the end of a sentence. */
export const nameRegex = (name: string, flags: string): RegExp =>
  // "iOS+Java", "Java+Spring": a plus that joins two names. Short names keep the strict edge, so "C" never reads "C++".
  name.length >= JOINED_BY_PLUS_MIN && /^[A-Za-z]/.test(name)
    ? new RegExp(`(?<![A-Za-z0-9#.]|\\+\\+|(?<![A-Za-z]\\d?)\\+)${nameSource(name)}(?![A-Za-z0-9#]|\\+(?![A-Za-z]{3})|\\.[A-Za-z0-9])`, flags)
    : new RegExp(`(?<![A-Za-z0-9+#.])${nameSource(name)}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, flags);

/** Lower-case pieces that must all be in a line for the name to be there: a cheap first check. */
export function namePieces(name: string): string[] {
  const apart = humps(name);
  if (apart) return apart.map((p) => p.toLowerCase());
  const parts = name.toLowerCase().trim().split(/[\s/-]+/).filter(Boolean);
  return parts.length ? parts.map((p) => (p.length > 3 ? p.replace(/s$/, '') : p)) : [name.toLowerCase()];
}
