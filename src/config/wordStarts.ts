// Hundreds of patterns are asked of every line, and most cannot match it. Each says how its words can begin, so a
// pattern is only run when some word of the line begins that way. This never changes what is found
// (tests/ats/v6/fieldRubrics and tests/ats/wordStarts).

const KEY = 3;
/** The first one, two and three letters of every word. */
export function wordStarts(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/(?<![a-z0-9])[a-z0-9]+/g)) for (let n = 1; n <= KEY; n++) out.add(m[0].slice(0, n));
  return out;
}

export function splitTop(source: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let inClass = false;
  let from = 0;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') i++;
    else if (inClass) inClass = c !== ']';
    else if (c === '[') inClass = true;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === '|' && depth === 0) {
      out.push(source.slice(from, i));
      from = i + 1;
    }
  }
  return [...out, source.slice(from)];
}

/** How an entry can begin: up to three letters, or '' when it can begin with anything. */
export function beginnings(entry: string): string[] {
  if (entry.startsWith('(?:')) {
    let depth = 0;
    let end = 0;
    for (let i = 0; i < entry.length; i++) {
      if (entry[i] === '\\') i++;
      else if (entry[i] === '(') depth++;
      else if (entry[i] === ')' && --depth === 0) {
        end = i;
        break;
      }
    }
    const optional = /^[?*]/.test(entry.slice(end + 1));
    return [...splitTop(entry.slice(3, end)).flatMap(beginnings), ...(optional ? beginnings(entry.slice(end + 2)) : [])];
  }
  let key = '';
  for (let i = 0; i < entry.length && key.length < KEY && /[a-z0-9]/i.test(entry[i]); i++) {
    if (/[?*{]/.test(entry[i + 1] ?? '')) break;
    key += entry[i].toLowerCase();
  }
  return [key];
}

/** For a pattern whose every branch starts at a word: how those words can begin. Null when it can start anywhere. */
export function patternStarts(re: RegExp): readonly string[] | null {
  const keys = new Set<string>();
  for (const branch of splitTop(re.source)) {
    if (!branch.startsWith('\\b')) return null;
    for (const k of beginnings(branch.slice(2))) {
      if (!k) return null;
      keys.add(k);
    }
  }
  return [...keys];
}

export const canStart = (keys: readonly string[] | null, starts: ReadonlySet<string>): boolean => !keys || keys.some((k) => starts.has(k));
