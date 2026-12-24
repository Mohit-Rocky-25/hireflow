// A list of words to look for. Most lists cannot match a given line, and a list is only compiled when one of its
// entries starts the way a word in the line does. The shortcut never changes what is found (tests/ats/v6/fieldRubrics).

export interface Cue { re: () => RegExp; mayMatch: (starts: ReadonlySet<string>) => boolean }

const KEY = 3;
/** The first one, two and three letters of every word. */
export function wordStarts(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/(?<![a-z0-9])[a-z0-9]+/g)) for (let n = 1; n <= KEY; n++) out.add(m[0].slice(0, n));
  return out;
}

function splitTop(source: string): string[] {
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
function beginnings(entry: string): string[] {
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

export function cue(list: string): Cue | null {
  if (!list) return null;
  const keys = [...new Set(splitTop(list).flatMap(beginnings))];
  const anything = keys.includes('');
  let re: RegExp | undefined;
  return {
    re: () => (re ??= new RegExp(`(?<![a-z0-9])(?:${list})(?:s|es)?(?![a-z0-9])`, 'gi')),
    mayMatch: (starts) => anything || keys.some((k) => starts.has(k)),
  };
}
