// ============================================================
// ATS Resume Roaster V6 — which names on one line of a post are one ask (owner request, 27 Dec 2026).
// Every name on the line starts as an ask of its own. Names become one ask only when the line says so:
//   "Jenkins, TeamCity or GoCD"            a choice, also with words between ("SQL Server 2012 or Oracle")
//   "any of: Java, Go, Python"             a choice
//   "frameworks such as React and Angular" examples of one kind, so any of them
//   "Jenkins or similar", "MySQL, etc."    an open list: another tool of the same kind meets it too
//   "CI/CD tools like Jenkins"             the kind only introduces its tools and is not asked for twice
// "HTML, CSS, JavaScript" stays three asks: a comma alone offers no choice.
// ============================================================

import { EITHER_WITH_SLASH, KIND_NAMES, LANGUAGE_LISTS, SAME_JOB_TOOLS } from '../../../config/sameJobTools';
import { usedTogether } from '../../../config/slashTogether';

/** One name on the line. `keys`: every way the name is known (its id, its label, the group it is filed under). */
export interface NameOnLine {
  key: string;
  label: string;
  keys: readonly string[];
  start: number;
  end: number;
}

export interface Ask {
  /** Keys of the names that are one ask, in the order of the line. */
  members: string[];
  /** The line also accepts tools it does not name. */
  open: boolean;
}

const plain = (t: string) => t.toLowerCase().replace(/^name:/, '').replace(/[^a-z0-9+#]+/g, '');

const LISTS = new Map<string, number[]>();
SAME_JOB_TOOLS.forEach((list, i) => {
  for (const name of new Set(list.map(plain))) LISTS.set(name, [...(LISTS.get(name) ?? []), i]);
});
const listsOf = (keys: readonly string[]): number[] => keys.flatMap((k) => LISTS.get(plain(k)) ?? []);

/** React and Angular, Jenkins and GitHub Actions: people choose one of them. */
export function doSameJob(a: readonly string[], b: readonly string[]): boolean {
  const mine = listsOf(a);
  return mine.length > 0 && listsOf(b).some((i) => mine.includes(i));
}

/** Names of the tools that could stand in for all of these ("React, Vue or similar": Angular, Svelte). */
export function standIns(members: ReadonlyArray<readonly string[]>): string[] {
  const shared = members.map(listsOf).reduce((a, b) => a.filter((i) => b.includes(i)));
  const said = new Set(members.flat().map(plain));
  return [...new Set(shared.flatMap((i) => SAME_JOB_TOOLS[i]))].filter((n) => !said.has(plain(n)));
}

/** "Oracle, MongoDB or any other database": one kind for the post, two lists for us. */
const DATABASES = new Set(['MySQL', 'MongoDB'].flatMap((n) => LISTS.get(plain(n)) ?? []));
const ANY_DATABASE = /\b(?:databases?|dbms|rdbms|dbs?|data\s*stores?)\b/i;
const isDatabase = (n: NameOnLine) => listsOf(n.keys).some((i) => DATABASES.has(i));

type Sep = 'start' | 'comma' | 'or' | 'and' | 'slash' | 'open' | 'stop';
interface Item {
  start: number;
  end: number;
  sep: Sep;
  names: NameOnLine[];
}

// "one or more", "5 or above", "2008 or 2012": not a choice between tools.
const NOT_OR = /\b\d[\w.]*\s+or\s+\d|\bone\s+or\s+(?:more|two|many)\b|\bor\s+(?:more|above|higher|later|greater|so|better|newer)\b|\bmore\s+or\s+less\b/gi;
const SEPARATORS =
  /(?<or>\s*[,(]?\s*(?<![\w])(?:and\s*\/\s*or|or\s*\/\s*and|or|nor|and(?=\s+(?:similar|equivalent)\b))(?![\w])\s+)|(?<and>\s*,?\s*(?<![\w])(?:and|as\s+well\s+as|plus)(?![\w])\s+|\s*&\s*)|(?<comma>\s*,\s*)|(?<slash>\s*\/\s*)|(?<open>\s*\(\s*)|(?<stop>\s*[;)|•\n]\s*|[.:]+(?=\s|$)\s*|\s+[-–—]\s+)/gi;

const inside = (at: number, end: number, spans: ReadonlyArray<{ start: number; end: number }>) => spans.some((s) => at < s.end && end > s.start);

function itemsOf(text: string, names: readonly NameOnLine[]): Item[] {
  const quiet = [...text.matchAll(NOT_OR)].map((m) => ({ start: m.index!, end: m.index! + m[0].length }));
  const out: Item[] = [];
  let at = 0;
  let sep: Sep = 'start';
  const push = (end: number) => out.push({ start: at, end, sep, names: names.filter((n) => n.start >= at && n.end <= end) });
  for (const m of text.matchAll(SEPARATORS)) {
    const start = m.index!;
    const end = start + m[0].length;
    if (inside(start, end, names) || inside(start, end, quiet)) continue;
    // "2008/2012", "24/7"
    if (m.groups!.slash && /\d$/.test(text.slice(0, start)) && /^\d/.test(text.slice(end))) continue;
    push(start);
    at = end;
    sep = m.groups!.or ? 'or' : m.groups!.and ? 'and' : m.groups!.comma ? 'comma' : m.groups!.slash ? 'slash' : m.groups!.open ? 'open' : 'stop';
  }
  push(text.length);
  return out;
}

/** Versions and signs are not words: "SQL Server 2005 / 2008 / 2012 or Oracle". */
const words = (t: string) => t.trim().split(/\s+/).filter((w) => /[A-Za-z]/.test(w) && !/^[vV]?\d/.test(w)).length;
const MOST_BEFORE = 2;
const MOST_AFTER = 3;
/** A choice the lists do not know ("speech, audio or computer vision"): short words between two names. */
const MOST_PLAIN = 3;

const ANY_OF = /\b(?:one\s+(?:or\s+(?:more|two)\s+)?of|any\s+(?:one\s+|two\s+)?(?:or\s+more\s+)?of|either|at\s+least\s+one(?:\s+of)?|any\s+one)\b[^.;]{0,50}$/i;
const EXAMPLES = /(?:\bsuch\s+as|\blike|\be\.?\s?g\.?|\beg|\bfor\s+(?:example|instance)|\bfor\s+ex\.?)\s*[,:(]?\s*$/i;
const FIRST_EXAMPLE = /(?:\bsuch\s+as|\blike|\be\.?\s?g\.?|\bfor\s+(?:example|instance))\s*:?\s*[A-Z][\w.+#-]*(?:\s+[\w.+#-]+){0,2}\s*$/;
/** "Automation tools (Ansible, Chef)": the bracket gives examples of the kind before it. */
const KIND_BRACKET = /\b(?:tools?|frameworks?|platforms?|databases?|librar(?:y|ies)|technologies|languages?|systems|vendors?|providers?|products?|servers?)\s*\(\s*$/i;
/** "State management with Redux", "CI/CD using Jenkins". */
const DONE_WITH = /^\s*(?:[\w-]+\s+){0,2}(?:with|using|via|through)\s+$/i;
const PURPOSE = /\bfor\s+(?:[\w-]+\s+){0,2}$/i;
const OPEN_TAIL = /^(?:an?\s+|any\s+|some\s+)?(?:other\s+)?(?:similar|equivalent|comparable|related|relevant|another|other|others|alternatives?|likewise)\b(?!\s+versions?\b)|^any\b(?!\s+(?:\w+\s+)?versions?\b)/i;
const AND_SO_ON = /\b(?:etc|and\s+so\s+on)\b\.{0,3}\s*$/i;
/** "MySQL etc", also with no comma before it. */
const ETC_AFTER = /^\s*,?\s*\betc\b/i;
/** The line may accept a tool it does not name. */
export const OPEN_LIST = /\b(?:similar|equivalent|comparable|related|other|another|any|etc|and\s+so\s+on|such\s+as|like|eg|for\s+(?:example|instance|ex))\b|\be\.\s?g\b/i;
const SQL_KIND = /^\s*(?:databases?|dbs?|rdbms)\b/i;

/** Not tools of one job, and still written with a slash for "either": "REST/SOAP". "Oracle/TOAD" and "Java/OOP" are two asks. */
const writtenAsEither = (a: NameOnLine, b: NameOnLine) => EITHER_WITH_SLASH.some((pair) => [a, b].every((n) => n.keys.some((k) => pair.includes(plain(k)))) && plain(a.key) !== plain(b.key));

/** "Linux (Ubuntu, Red Hat)": its own versions meet it. */
const LINUX = /^(?:linux|unix|unix\/linux|linux\/unix)\b/i;
/** "Kubernetes (EKS or GKE)": the same thing from a cloud. */
const MANAGED: ReadonlyArray<readonly [RegExp, RegExp]> = [[/^kubernetes$/i, /^(?:amazon\s+|azure\s+|google\s+)?(?:EKS|AKS|GKE|Kubernetes\s+(?:Engine|Service)|Elastic\s+Kubernetes\s+Service|OpenShift)$/i]];
const managed = (kind: NameOnLine, list: readonly NameOnLine[]) => MANAGED.some(([k, v]) => k.test(kind.label) && list.every((n) => v.test(n.label)));
/** "(preferably Ubuntu", "(mainly AWS". */
const LEANING = /^\s*(?:preferably|ideally|mainly|mostly|especially|particularly|specially)\s*:?\s*$/i;
const MAKER = /^(?:sap|ibm|adobe|microsoft)$/i;
const isKind = (n: NameOnLine, text: string) => KIND_NAMES.has(n.label.toLowerCase().trim()) || KIND_NAMES.has(text.slice(n.start, n.end).toLowerCase().trim()) || (plain(n.label) === 'sql' && SQL_KIND.test(text.slice(n.end)));

/**
 * @param text the line of the post
 * @param names the names read on it
 * @param together names that are one ask for a reason of their own (modules of one package)
 */
export function asksOnLine(text: string, names: readonly NameOnLine[], together: (a: NameOnLine, b: NameOnLine, sameJob: boolean) => boolean = () => false): Ask[] {
  const all = [...names].sort((a, b) => a.start - b.start);
  const parent = new Map(all.map((n) => [n.key, n.key]));
  const open = new Set<string>();
  const dropped = new Set<string>();
  const root = (k: string): string => (parent.get(k) === k ? k : root(parent.get(k)!));
  const join = (a: NameOnLine, b: NameOnLine) => parent.set(root(b.key), root(a.key));
  const peers = (a: NameOnLine, b: NameOnLine) => doSameJob(a.keys, b.keys);
  const items = itemsOf(text, all);

  const before = (i: number) => words(text.slice(items[i].start, items[i].names[0].start));
  /** Words after the last name; two or more in capitals are names no list knows, not a remark on it ("Xcode Instruments iTools or Fiddler"). */
  const after = (i: number) => {
    const rest = text.slice(items[i].names[items[i].names.length - 1].end, items[i].end);
    return (rest.match(/(?<![\w-])[A-Z][\w.-]*/g) ?? []).length > 1 && !/\bfor\b/.test(rest) ? MOST_AFTER + 1 : words(rest);
  };
  const last = (i: number) => items[i].names[items[i].names.length - 1];
  const opened = (n: NameOnLine) => ANY_OF.test(text.slice(Math.max(0, n.start - 70), n.start));
  const linked = (s: Sep) => s === 'comma' || s === 'or' || s === 'and' || s === 'slash';
  /** The first item of the list this one stands in. */
  const startOf = (i: number) => {
    let k = i;
    while (k > 0 && linked(items[k].sep)) k--;
    return k;
  };
  const firstName = (i: number): NameOnLine | null => {
    for (let k = startOf(i); k <= i; k++) if (items[k].names.length) return k === startOf(i) ? last(k) : items[k].names[0];
    return null;
  };

  /** Names before item `i` that the choice at `i` also covers: "Jenkins, TeamCity or GoCD". */
  const reachBack = (i: number, group: NameOnLine[], literal: boolean, choice = false, kind?: (n: NameOnLine) => boolean) => {
    const head = firstName(i);
    // "like Oracle, MySQL, MongoDB or any other database": examples with an "or" at the end are one choice, whatever their kind.
    const any = head !== null && (opened(head) || (choice && EXAMPLES.test(text.slice(0, head.start))));
    for (let k = i; k > 0 && (items[k].sep === 'comma' || (any && linked(items[k].sep))); k--) {
      const prev = items[k - 1];
      if (prev.names.length === 0) {
        if (words(text.slice(prev.start, prev.end)) > MOST_PLAIN) return;
        continue;
      }
      const n = last(k - 1);
      const alike = group.some((g) => peers(g, n)) || (kind !== undefined && kind(n) && group.every(kind));
      if (after(k - 1) > MOST_AFTER || !(any || alike || (literal && after(k - 1) === 0))) return;
      join(n, group[0]);
      group.push(n);
      if (prev.names.length > 1 || (prev.sep !== 'start' && before(k - 1) > MOST_BEFORE)) return;
    }
  };

  /** "Java or another object oriented language (C#, C++)": the bracket goes on with the choice. */
  const joinBracket = (i: number, left: NameOnLine) => {
    if (items[i + 1]?.sep !== 'open') return;
    for (let k = i + 1; k < items.length && (k === i + 1 || linked(items[k].sep)); k++) for (const n of items[k].names) if (peers(left, n)) join(left, n);
  };

  items.forEach((item, i) => {
    if (item.sep === 'or' && i > 0) {
      // Skips a short choice no list knows: "Backbone, a home-grown framework or Angular".
      let p = i - 1;
      // "Kubernetes (EKS/AKS) or ECS": the choice is with the name before the bracket.
      if (items[p].names.length === 0 && !text.slice(items[p].start, items[p].end).trim() && /\)\s*$/.test(text.slice(0, items[p].start))) {
        while (p > 0 && items[p].sep !== 'open') p--;
        p = Math.max(0, p - 1);
      }
      while (p > 0 && items[p].names.length === 0 && linked(items[p].sep) && words(text.slice(items[p].start, items[p].end)) <= MOST_PLAIN) p--;
      const left = items[p].names.length > 0 && after(p) <= MOST_AFTER ? last(p) : null;
      if (item.names.length === 0) {
        if (left && OPEN_TAIL.test(text.slice(item.start, item.end))) {
          open.add(left.key);
          reachBack(p, [left], false, true, ANY_DATABASE.test(text.slice(item.start, item.end)) ? isDatabase : undefined);
          joinBracket(i, left);
        }
        return;
      }
      const right = item.names[0];
      const tail = OPEN_TAIL.test(text.slice(item.start, right.start));
      if (!left || before(i) > MOST_BEFORE + (tail ? 2 : 0)) return;
      // "AngularJS or similar JavaScript framework": the words after "similar" describe the choice, they are not one.
      if (tail && !isKind(right, text) && !peers(left, right)) {
        open.add(left.key);
        dropped.add(right.key);
        reachBack(p, [left], false, true, ANY_DATABASE.test(text.slice(item.start, item.end)) ? isDatabase : undefined);
        joinBracket(i, left);
        return;
      }
      join(left, right);
      if (tail) open.add(right.key);
      // "A, B or C" at the end of its list offers all three, unless the last two are a pair of their own kind ("HTML, CSS, React or Vue").
      const ends = !items[i + 1] || !linked(items[i + 1].sep);
      const plainList = (() => {
        for (let k = i; k > startOf(i); k--) if (items[k].sep === 'and' || items[k].sep === 'slash') return false;
        return true;
      })();
      reachBack(p, [left, right], ends && plainList && !peers(left, right), ends);
    }
    // A slash is "either" unless the two are used together ("HTML/CSS") or are a longer row of different things.
    if (item.sep === 'slash' && item.names.length > 0 && items[i - 1].names.length > 0 && before(i) === 0 && after(i - 1) === 0) {
      const [a, b] = [last(i - 1), item.names[0]];
      const longer = items[i - 1].sep === 'slash' || items[i + 1]?.sep === 'slash';
      if (((peers(a, b) || (isDatabase(a) && isDatabase(b))) && !usedTogether(a.key, b.key)) || (!longer && writtenAsEither(a, b))) join(a, b);
    }
    if (item.names.length > 0 && (AND_SO_ON.test(text.slice(item.start, item.end)) || ETC_AFTER.test(text.slice(item.end)) || (item.end < text.length && /^\s*,?\s*etc\b/i.test(text.slice(last(i).end))))) {
      if (!listsOf(last(i).keys).some((l) => l < LANGUAGE_LISTS)) open.add(last(i).key);
      reachBack(i, [last(i)], false);
      for (let k = i; k > 0 && linked(items[k].sep); k--) if (items[k - 1].names.length && peers(last(k - 1), last(i))) join(last(k - 1), last(i));
    }
    // "any of the following: Java, Go and Python"
    if (item.names.length > 0 && !(i > 0 && linked(item.sep) && items[i - 1].names.length > 0) && opened(last(i))) {
      for (let k = i + 1; k < items.length && linked(items[k].sep) && items[k].names.length > 0 && before(k) <= MOST_BEFORE; k++) join(last(i), items[k].names[0]);
    }
  });

  /** "for example AG Grid, Recharts": names no list knows may stand before the first one we read. */
  const asExamples = (n: NameOnLine, i: number) => {
    if (EXAMPLES.test(text.slice(0, n.start))) return true;
    if (n !== items[i].names[0] || before(i) > 0 || !linked(items[i].sep)) return false;
    let k = i;
    while (k > 0 && linked(items[k].sep) && items[k - 1].names.length === 0 && words(text.slice(items[k - 1].start, items[k - 1].end)) <= MOST_PLAIN + 2) {
      k--;
      if (FIRST_EXAMPLE.test(text.slice(items[k].start, items[k].end))) return true;
    }
    return false;
  };

  // Examples and the kind they are examples of.
  items.forEach((item, i) => {
    const first = item.names.find((n) => {
      const lead = text.slice(0, n.start);
      return asExamples(n, i) || KIND_BRACKET.test(lead) || (item.sep === 'open' && n === item.names[0] && (before(i) === 0 || LEANING.test(text.slice(item.start, n.start)))) || (/:\s*$/.test(lead) && item.names[0] === n) || all.some((k) => k.end < n.start && isKind(k, text) && DONE_WITH.test(text.slice(k.end, n.start)));
    });
    if (!first) return;
    const lead = text.slice(0, first.start);
    // "SIEM (Splunk, QRadar)": a bracket right after a kind gives examples of it.
    const kindBracket = item.sep === 'open' && all.some((n) => n.end <= item.start && /^[^(),;]{0,24}\(\s*(?:[a-z]+\s*:?\s*)?$/i.test(text.slice(n.end, first.start)) && (isKind(n, text) || LINUX.test(n.label)));
    const examples = asExamples(first, i) || KIND_BRACKET.test(lead) || kindBracket;
    const examplesSaid = asExamples(first, i);
    // "SAP Business Objects": the product, not its maker.
    const list = [item.names.find((n) => n.start >= first.end && !text.slice(first.end, n.start).trim() && /^(?:sap|oracle|ibm|microsoft|cisco|adobe)$/i.test(first.label)) ?? first];
    for (let k = i + 1; k < items.length && linked(items[k].sep); k++) {
      if (items[k].names.length === 0) {
        if (words(text.slice(items[k].start, items[k].end)) > MOST_PLAIN) break;
        continue;
      }
      if (before(k) > MOST_BEFORE) break;
      list.push(items[k].names[0]);
      if (after(k) > MOST_AFTER) break;
    }
    if (examples) {
      for (const [k, n] of list.entries()) for (const m of list.slice(k + 1)) if (peers(n, m)) join(n, m);
      // "Such as" leaves room for another tool; a bare bracket does not.
      if (asExamples(first, i) && !listsOf(first.keys).some((l) => l < LANGUAGE_LISTS)) for (const n of list) if (list.some((m) => m !== n && root(m.key) === root(n.key))) open.add(n.key);
    }
    const kind = [...all].reverse().find((n) => n.end <= first.start && !list.includes(n));
    if (!kind || !(isKind(kind, text) || managed(kind, list) || (LINUX.test(kind.label) && examples && list.every((n) => peers(kind, n))))) return;
    if (managed(kind, list)) {
      for (const n of list) dropped.add(n.key);
      return;
    }
    const gap = text.slice(kind.end, first.start);
    if ((words(gap.replace(EXAMPLES, '')) > MOST_AFTER && !DONE_WITH.test(gap)) || /[.;)]\s/.test(gap.replace(/e\.?\s?g\.?/i, ''))) return;
    const label = /:\s*$/.test(gap);
    // "MVC (ADF a plus)": one name we know nothing about is not an example of the kind before it.
    if (!label && !examplesSaid && list.length < 2 && listsOf(first.keys).length === 0) return;
    if (label && words(text.slice(Math.max(text.lastIndexOf('. ', kind.start), 0), kind.start).replace(/^[\s\-*•.]+/, '')) > MOST_AFTER) return;
    if (new Set(list.map((n) => root(n.key))).size === 1) {
      join(kind, list[0]);
      if (asExamples(first, i)) open.add(list[0].key);
    } else dropped.add(kind.key);
  });

  // "SAP Business Objects": the maker is part of the product's name.
  for (const n of all) if (MAKER.test(n.label) && all.some((t) => t !== n && t.start >= n.end && /^\s+$/.test(text.slice(n.end, t.start)) && !together(n, t, peers(n, t)))) dropped.add(n.key);

  // "JUnit (any Java unit testing framework)", "Jenkins (or another CI tool)": the bracket says what else will do.
  items.forEach((item, i) => {
    if (item.sep !== 'open' || i === 0 || items[i - 1].names.length === 0 || after(i - 1) > 0) return;
    if (!/^(?:or\s+)?(?:any|another|similar|equivalent)\b(?!.*\bversions?\b)/i.test(text.slice(item.start, item.end)) || item.names.some((n) => !isKind(n, text) && !/^java$/i.test(n.label))) return;
    open.add(last(i - 1).key);
    for (const n of item.names) dropped.add(n.key);
  });

  // "Linux/Unix operating system": the words after the name say what it is.
  for (const n of all) if (/^operating\s+systems?/i.test(text.slice(n.start)) && all.some((t) => t !== n && t.end <= n.start && /^\s*$/.test(text.slice(t.end, n.start)) && listsOf(t.keys).length > 0)) dropped.add(n.key);

  // "Power BI or Tableau for dashboards", "Jenkins for CI/CD": what the tools before it are for, not one more ask.
  for (const n of all) {
    if (!isKind(n, text) || !PURPOSE.test(text.slice(0, n.start))) continue;
    const clause = Math.max(...['. ', ';', ':'].map((x) => text.lastIndexOf(x, n.start)));
    if (all.some((t) => t !== n && t.end <= n.start && t.start > clause && !isKind(t, text) && !listsOf(t.keys).some((l) => l < LANGUAGE_LISTS))) dropped.add(n.key);
  }

  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) if (together(a, b, peers(a, b))) join(a, b);

  const groups = new Map<string, Ask>();
  for (const n of all) {
    if (dropped.has(n.key) && !all.some((m) => m !== n && !dropped.has(m.key) && root(m.key) === root(n.key))) continue;
    const g = groups.get(root(n.key)) ?? { members: [], open: false };
    g.members.push(n.key);
    g.open ||= open.has(n.key);
    groups.set(root(n.key), g);
  }
  return [...groups.values()];
}
