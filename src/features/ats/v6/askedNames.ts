// ============================================================
// ATS Resume Roaster V6 — the names a computer science post asks for, whatever the field (owner decision, 26 Dec 2026).
// The skill list can never hold every tool. So on a CS post:
//   1. a name of the wide list (knowledge/names/wideNames.ts) gets a row;
//   2. a product inside a group of the skill list ("Zabbix") is matched by its own name, not by its neighbours;
//   3. any other name written where a post names its tools ("Experience with Quillon") gets a row too.
// The resume is searched for exactly these names, in any common spelling, and the rules of named.ts decide the level.
// ============================================================

import { CS_TITLE, NOT_A_TITLE_SKILL, TITLE_SKILL_CATEGORIES } from '../../../config/computerScience';
import { MODULE_CODES, MODULE_LIST_MIN, type ModuleCodes } from '../../../config/businessPackages';
import { ORDINARY_WORDS } from '../../../config/ordinaryWords';
import { ALSO_NAMES, ALSO_WRITTEN, FOR_OUTPUT, GROUP_NAMES, OWN_NAMES, PRODUCT_GROUPS, SAME_JOB, SHORT_FORMS } from '../../../config/productGroups';
import type { SkillResult } from '../engine/types';
import type { TaggedLine } from '../engine/jdTagger';
import { classifyJdHeader, groupMentionsByDisjunction, scanSkillMentions, type SkillMention } from '../engine/jdSpecification';
import { namePieces, nameRegex } from '../engine/skillName';
import { WIDE_NAMES, type NameField, type WideName } from '../knowledge/names/wideNames';
import { resolveSkillCandidates, SKILL_BY_ID } from '../knowledge/taxonomy';
import { PROFESSIONAL_SKILL_IDS } from '../knowledge/taxonomy/professionalSkills';
import type { TaxonomySkill } from '../knowledge/taxonomy/types';
import { isCsSkill, isOtherTrade } from './csPost';
import { NOT_SKILLS, SOFT_REQUIREMENT } from './unrecognized';

interface Spelling {
  text: string;
  re: RegExp;
  probe: readonly string[];
  word: boolean;
  noun: boolean;
}

export interface AskedName {
  id: string;
  /** As the post writes it, in the list's capitals. */
  label: string;
  category: TaxonomySkill['category'];
  /** The part of IT it belongs to; a name on no list has none. */
  field?: NameField;
  spellings: readonly Spelling[];
  /** The group of the skill list this product is filed under. */
  group?: string;
  /** The entry of the skill list that is this very product (MySQL), so its skill card and plan are used. */
  entry?: string;
}

const CATEGORY: Record<NameField, TaxonomySkill['category']> = {
  languages: 'languages', web: 'frontend', backend: 'backend', data: 'databases', ai: 'data_ml', cloud: 'cloud_devops', networks: 'cloud_devops',
  systems: 'cloud_devops', security: 'security', testing: 'core_engineering', mobile: 'mobile', enterprise: 'business_ops', design: 'design_ux', practices: 'core_engineering', certificates: 'core_engineering',
};
/** Fields whose names also stand in posts outside computer science (Word, Project Management, Photoshop): they do not make a post a CS post. */
const SHARED_FIELDS: ReadonlySet<NameField> = new Set(['enterprise', 'design', 'practices', 'certificates']);

const ID = 'name:';
const keyOf = (name: string) => ID + name.toLowerCase().replace(/[^a-z0-9+#]+/g, '_').replace(/^_|_$/g, '');
const spelling = (text: string, word: boolean, noun = false): Spelling => ({ text, word, noun, probe: namePieces(text), re: nameRegex(text, 'gi') });

interface WideEntry extends WideName {
  id: string;
  forms: readonly Spelling[];
}
const WIDE: readonly WideEntry[] = WIDE_NAMES.map((w) => ({ ...w, id: keyOf(w.name), forms: w.spellings.map((s) => spelling(s.text, s.word === true, s.noun === true)) }));
const WIDE_BY_NAME = new Map(WIDE.map((w) => [w.name, w]));
const WIDE_BY_ID = new Map(WIDE.map((w) => [w.id, w]));

/** Every name a post has asked for so far: ids are made from the name, so a second scan finds the same entry. */
const ASKED = new Map<string, AskedName>();
export const isAskedName = (id: string) => id.startsWith(ID);
export const askedName = (id: string) => ASKED.get(id);

/** Starts and ends where list entries do: "Word, Excel", a bullet that says only "Remedy". */
function isItem(text: string, start: number, end: number): boolean {
  return /(?:^|[,;|/•(:&]|\b(?:and|or|with|in|of|on|using|to|as|like))\s*(?:[-*•]\s*)?$/i.test(text.slice(0, start)) && /^\s*(?:$|[.,;:|/•)&(]|(?:and|or)\b|\d)/i.test(text.slice(end));
}
const VENDOR_BEFORE = /\b(?:ms|microsoft|adobe|apache|oracle|ibm|hp|bmc|google|jetbrains|atlassian|rational|salesforce)\s+$/i;
const USE_BEFORE = /\b(?:in|with|using|via|on|like|including|as|of|know(?:s|n)?|used|learn(?:ing|ed)?)\s+$/i;

/** "word, excel, outlook" is a list of names; "harden identity, access and secrets management" is a sentence. */
const listOfNames = (text: string) => text.replace(/^[^:]{0,40}:/, '').split(/[,;|/]/).every((x) => x.trim().split(/\s+/).length <= 3);

/** Short forms whose small letters spell a word or a name. "xml", "jdbc" and "dhcp" can only be the skill. */
const SHORT_WORDS = new Set('san com rip sap ant aim sage dos ram pic mac fox pos spa bee cad cam gem map ace arc ada bit bun age sat des via man less basis radius wins toad dom orc rapids soar maui rad pam gan ann ros nat mitre alm hana ado add'.split(' '));

/** Whether the letters found are the name and not an ordinary word or another short form. */
function isTheName(s: Spelling, text: string, start: number, end: number): boolean {
  const said = text.slice(start, end);
  if (!s.word) {
    // "SAN", "COM", "RIP": a short form keeps its capitals, or stands in a list.
    if (/^[A-Z]{2,}$/.test(s.text) && said !== s.text) return isItem(text, start, end) || (said.length > 2 && !SHORT_WORDS.has(said.toLowerCase()) && !ORDINARY_WORDS.has(said.toLowerCase()));
    return true;
  }
  // "Experience with hive", "word, excel": small letters are fine where only a name can stand.
  if (isItem(text, start, end) && (/^[A-Z]/.test(said) || (/[,;|/]/.test(text) && listOfNames(text)) || /^[\s.]*$/.test(text.slice(end)))) return true;
  if (!/^[A-Z]/.test(said)) return false;
  const before = text.slice(0, start);
  if (VENDOR_BEFORE.test(before)) return true;
  // "Data Access Layer", "Identity & Access Management": one word of a longer title, not the product.
  if (/\b[A-Z][A-Za-z]*\s+(?:&\s+)?$/.test(before) || /^\s+(?:&\s+)?[A-Z][a-z]/.test(text.slice(end))) return false;
  return USE_BEFORE.test(before) || /[a-z0-9,)]\s+$/.test(before);
}

interface Span {
  start: number;
  end: number;
}

function spansOf(forms: readonly Spelling[], text: string, lower: string, asked = false): Array<Span & { said: string }> {
  const out: Array<Span & { said: string }> = [];
  for (const s of forms) {
    if (!s.probe.every((p) => lower.includes(p))) continue;
    s.re.lastIndex = 0;
    for (const m of text.matchAll(s.re)) {
      if ((asked && s.noun) || isTheName(s, text, m.index!, m.index! + m[0].length)) out.push({ start: m.index!, end: m.index! + m[0].length, said: s.text });
    }
  }
  return out;
}

/** A longer product that only starts with the name: "Visual Studio Code" is not Visual Studio. */
const OTHER_PRODUCT: Readonly<Record<string, RegExp>> = {
  'visual studio': /^\s*code\b/i,
  slack: /^\s+time\b/i,
  // A shape of tables, not the product.
  snowflake: /^\s+(?:schemas?|model(?:l?ing)?|design)\b/i,
  // Pages of the web are not a claim to know HTTP, and "Oracle University" is a school.
  word: /^\s+(?:format|document|doc|file|count|limit)\b/i,
  http: /^s?:\/\//i,
  https: /^:\/\//i,
  oracle: /^\s+(?:university|eloqua|campus|india|academy|house)\b/i,
  json: /^\s*web\s+token/i,
  c: /^\s*[#+]/,
};

// ---- Modules written as bare codes: "SD, MM & FI" -----------------------------------------------

const CODES = MODULE_CODES.map((m) => ({
  m,
  re: new RegExp(`(?<![A-Za-z0-9&])(?:${Object.keys(m.codes).sort((a, b) => b.length - a.length).map((c) => c.replace(/[/-]/g, '\\$&')).join('|')})(?![A-Za-z0-9&])`, 'g'),
}));
const MODULE_IDS: ReadonlySet<string> = new Set(MODULE_CODES.flatMap((m) => Object.values(m.codes).map(keyOf)));

/** The packages these lines are about: only there does "SD" stand for sales and distribution. */
const packagesIn = (lines: readonly TaggedLine[]) => MODULE_CODES.filter((m) => lines.some((l) => m.package.test(l.text)));

/** One code by itself can be anything ("10 PM", "raise a PO"), so it needs a second one or the word "module". */
function codesOn(text: string, packages: readonly ModuleCodes[]): Array<Span & { said: string; name: string }> {
  return CODES.flatMap(({ m, re }) => {
    if (!packages.includes(m) && !m.package.test(text)) return [];
    if (m.sure?.test(text)) return [];
    const all = [...text.matchAll(re)].map((x) => ({ start: x.index!, end: x.index! + x[0].length, said: m.codes[x[0]], name: m.codes[x[0]] }));
    return m.sure || new Set(all.map((x) => x.name)).size > 1 ? all : all.filter((x) => /^\s*modules?\b/i.test(text.slice(x.end)) || /\bmodules?\s*(?:[:-]|like|such\s+as)?\s*$/i.test(text.slice(0, x.start)));
  });
}

const SHORT = new Map(Object.entries(SHORT_FORMS).map(([name, f]) => [keyOf(name), f]));
/** "Lambda" on a line that names AWS. */
function shortOn(id: string, text: string): Array<Span & { said: string }> {
  const f = SHORT.get(id);
  if (!f || !f.beside.test(text)) return [];
  return [...text.matchAll(f.form)].map((m) => ({ start: m.index!, end: m.index! + m[0].length, said: WIDE_BY_ID.get(id)!.name }));
}

/** Where `text` names one of the asked names. */
export function askedSpans(text: string, id: string): Span[] {
  const n = ASKED.get(id);
  if (!n) return [];
  const spans: Span[] = spansOf(n.spellings, text, text.toLowerCase(), true).filter((x) => !OTHER_PRODUCT[text.slice(x.start, x.end).toLowerCase()]?.test(text.slice(x.end)));
  spans.push(...shortOn(id, text).filter((c) => !spans.some((x) => overlaps(x, c))));
  // "Modules: MM, SD" on a resume.
  if (MODULE_IDS.has(id)) spans.push(...codesOn(text, /\bmodules?\b/i.test(text) ? MODULE_CODES : []).filter((c) => keyOf(c.name) === id && !spans.some((x) => overlaps(x, c))));
  return spans;
}

/** Every place where the line names an asked name or an entry of the skill list; the scan itself reports an entry once per line. */
export function allSpans(text: string, id: string, blocked: readonly Span[] = []): Span[] {
  if (isAskedName(id)) return askedSpans(text, id);
  let rest = blocked.reduce((t, b) => t.slice(0, b.start) + ' '.repeat(b.end - b.start) + t.slice(b.end), text);
  const out: Span[] = [];
  for (let i = 0; i < MOST_TIMES; i++) {
    const m = scanSkillMentions(rest).find((x) => x.skill.id === id);
    if (!m) break;
    out.push({ start: m.start, end: m.end });
    rest = rest.slice(0, m.start) + ' '.repeat(m.end - m.start) + rest.slice(m.end);
  }
  return out;
}
const MOST_TIMES = 3;

/** What was read on a line of the post, bare module codes included, so that no part of it is reported as unknown. */
export function readOnPost(lines: readonly TaggedLine[]): (line: TaggedLine) => Span[] {
  const packages = packagesIn(lines);
  return (l) => [...l.skillIds.filter(isAskedName).flatMap((id) => askedSpans(l.text, id)), ...codesOn(l.text, packages)];
}

/** Names on a line of text, from the skill list and from the asked names. One question for both kinds of id. */
export function namesOf(text: string, ids: ReadonlySet<string>): Span[] {
  const out: Span[] = scanSkillMentions(text, undefined, { keepBrandTails: true }).filter((m) => ids.has(m.skill.id));
  for (const id of ids) if (isAskedName(id)) out.push(...askedSpans(text, id));
  return out;
}

/** "XGBoost / LightGBM" is the entry for XGBoost, "MySQL" for MySQL. */
function entryFor(w: WideEntry, ids: readonly string[]): string | undefined {
  const mine = new Set(w.spellings.map((s) => plain(s.text)));
  return ids.find((id) => mine.has(plain(id)) || mine.has(plain((SKILL_BY_ID.get(id)?.canonical ?? '').split(/\s[/&(]/)[0])));
}
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#]+/g, '');
/** The id a report row carries: the skill list's own entry where the name has one. */
export const rowIdOf = (id: string) => ASKED.get(id)?.entry ?? id;

function register(id: string, label: string, category: AskedName['category'], spellings: readonly Spelling[], group?: string, entry?: string, field?: NameField): AskedName {
  const n: AskedName = { id, label, category, ...(field ? { field } : {}), spellings, ...(group ? { group } : {}), ...(entry ? { entry } : {}) };
  ASKED.set(id, n);
  return n;
}

/** Bare module codes of one package are one ask when they were read as one list. */
export const areModules = (a: string, b: string) => MODULE_IDS.has(a) && MODULE_IDS.has(b);
/** "Nagios, Zabbix, PRTG" lists products of one kind: any of them meets it, whatever stands between them. */
export function listedAsOneKind(a: string, b: string, sameJob: boolean): boolean {
  const [x, y] = [ASKED.get(a)?.group, ASKED.get(b)?.group].map((g) => (g && SAME_JOB.has(g) ? g : undefined));
  return x !== undefined && y !== undefined ? x === y : (x ?? y) !== undefined && sameJob;
}

/** A name of the wide list as an asked name, so the resume can be searched for it ("or similar"). */
export function wideId(name: string): string | null {
  const w = WIDE_BY_NAME.get(name);
  if (!w) return null;
  if (!ASKED.has(w.id)) named(w, w.name, undefined, entryFor(w, knownAs(w.name)));
  return w.id;
}

const formsWithParts = (w: WideEntry): readonly Spelling[] => [...w.forms, ...(ALSO_NAMES[w.name] ?? []).flatMap((n) => WIDE_BY_NAME.get(n)?.forms ?? []), ...(ALSO_WRITTEN[w.name] ?? []).map((n) => spelling(n.replace(/!$/, ''), n.endsWith('!')))];

// ---- Names on no list -------------------------------------------------------------------------

const LEAD_IN =
  /^(?:(?:must|should)\s+(?:have|know)\s+)?(?:(?:very|strong|good|solid|basic|sound|deep|prior|some|any|proven|working|practical|excellent|extensive|in[\s-]?depth|hands[\s-]?on|professional|relevant|technical|advanced|minimum|at\s+least|\d+\+?\s*(?:-\s*\d+\s*)?(?:years?|yrs?)(?:\s+of)?)\s+)*(?:experience|knowledge|understanding|familiarity|familiar|proficiency|proficient|expertise|expert|exposure|skills?|skilled|background|experienced|worked|working|certified|certification|command)\s+(?:(?:working|developing|building|programming|coding)\s+)?(?:with|in|of|on|to|using|over)\s+(?:the\s+)?(?:following\s*:?\s*)?/i;
/** "Strong Excel", "Good Quillon": how well, not part of the name. */
const PRAISE = /^(?:(?:very|strong|good|great|solid|sound|excellent|advanced|basic|deep|proven|expert|proficient|hands[\s-]?on|working|fluent|decent|thorough)\s+)+(?=[A-Z])/i;
const LABEL_IN = /^[A-Za-z][A-Za-z /&-]{1,40}:\s+/;
const TAIL = /\s*(?:\((?:[^()]*\b(?:preferred|plus|optional|mandatory|must|required|years?|yrs?)\b[^()]*)\)|\b(?:is|are|will\s+be|would\s+be)\s+(?:a\s+|an\s+)?(?:\w+\s+)?(?:plus|must|advantage|required|mandatory|preferred|desirable)|\b(?:preferred|required|mandatory|etc|experience|knowledge|skills?|tools?|or\s+(?:similar|equivalent)))[\s.]*$/i;
/** Words that say the kind of thing, not its name. An entry made only of these is not a product. */
const PLAIN = new Set(
  `ability able academic additional advanced agile analysis analytical analytics any application applications approach architecture area areas attention
background bachelor basic basics best build building business candidate candidates career certification certifications client clients cloud code coding college communication
company computer concept concepts configuration core corporate current customer data database databases degree delivery deployment design designs desktop detail developer developers development
devices diploma documentation domain drive e.g easy education end engineer engineering engineers english enterprise environment environments etc excellent experience expert expertise external familiarity
fast features field financial first flexibility framework frameworks freshers front full functional fundamentals general global good graduate graduates growth hands hardware high hindi hr implementation industry
infrastructure initiative innovation installation integration interface internal internet interpersonal it job join knowledge language languages lead leadership learning level libraries life live logic
logical maintenance management manager managing master mathematics maths methodologies methodology mindset mobile model modern modules monitoring must network networking networks new online open operations opportunity optimization
oral organization other own passion performance planning platform platforms policies practice practices presentation principles problem procedures process processes product products professional programming project projects proven python-based
quality quick real relevant remote reporting reports required requirement requirements research resolution resource responsibilities responsible reviews role roles scalable science scripting scripts security self senior server servers service services setup skill skills
smart social software solid solution solutions solving source staff standards stack storage strategic strategy strong structures student students support system systems team teams teamwork tech technical technologies technology test testing tests time tool tools track training
troubleshooting ui understanding university upgrades usage user users ux various vendor verbal version web website websites willingness work working workshop write writing written year years your backend frontend fullstack full-stack front-end back-end
navi whitefield thane mohali chandigarh coimbatore trivandrum mysore nagpur lucknow bhubaneswar vizag visakhapatnam vadodara surat
bangalore bengaluru hyderabad chennai mumbai pune delhi noida gurgaon gurugram kolkata india indian ahmedabad kochi indore jaipur monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december
mba mca bca btech b.tech b.e m.tech bsc b.sc msc m.sc be me it cse ece graduation postgraduate engineering bachelor's master's notice period salary ctc location shift shifts immediate joiner joiners walk interview`.split(/\s+/)
);
const MAX_ITEM_WORDS = 3;
const MAX_ITEM_CHARS = 28;
const MAX_NEW_NAMES = 8;
/** Pay, places, contacts and schooling: a post's small print, where every other word has a capital. */
const SMALL_PRINT = /@|\bwww\.|https?:|\d{5,}|\b(?:INR|CTC|LPA|P\.?A\.?|salary|industry|role\s+category|functional\s+area|location|venue|interview|walk[\s-]?in|contact|regards|dear|mobile\s+no|mail|any\s+(?:graduate|postgraduate|specialization)|UG|PG|B\.?Tech|degree|graduat\w*|bachelor\w*|master'?s|pvt|ltd|street|road|floor|building|shift|passport|visa)\b/i;
const PLACES = new Set('america europe asia africa london york jersey texas california singapore dubai germany france poland ukraine kyiv kiev kharkiv lviv odesa odessa israel canada australia japan china malaysia tokyo berlin paris seattle boston chicago austin francisco'.split(' '));
/** "Executing", "Clarification", "Responsive": made from an ordinary word, whatever the capital says. */
const MADE_WORD = /(?:ing|tion|tions|sion|sions|ment|ments|ness|ity|ities|ance|ence|ive|ible|able|ful|ally|edly|ies|ist|ists|ism|ology|ologies)$/i;

const JOB_WORD = /\b(?:developers?|admins?|administrators?|architects?|consultants?|engineers?|analysts?|managers?|leads?|sr|jr|exp|yrs|years?|profiles?|resources?|openings?|perspective)\b/i;

/** "Quillon", "Actimize", "Apache Kudu": reads as the name of a tool. */
function readsAsName(item: string): boolean {
  const words = item.split(/\s+/);
  if (words.length > MAX_ITEM_WORDS || item.length > MAX_ITEM_CHARS || item.length < 3) return false;
  if (SOFT_REQUIREMENT.test(item) || JOB_WORD.test(item) || !/^[A-Za-z]/.test(item) || /[?!"'*_\\:–—]|\.\s|\.(?:com|in|org|net)$/i.test(item)) return false;
  if (!words.every((w) => /^[A-Z]/.test(w) || /^v?\d+(?:\.\w+)*$/.test(w))) return false;
  const own = words.filter((w) => {
    const l = w.toLowerCase().replace(/[^a-z0-9.+#-]/g, '');
    return /[a-z]/.test(l) && l.length > 2 && !PLAIN.has(l) && !ORDINARY_WORDS.has(l) && !ORDINARY_WORDS.has(l.replace(/s$/, '')) && !NOT_SKILLS.has(l) && !PLACES.has(l) && !MADE_WORD.test(w);
  });
  return own.length > 0;
}

interface Found extends Span {
  name: AskedName;
}

const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const pick = (x: Span | undefined): Partial<Span> => (x ? { start: x.start, end: x.end } : {});

const inBracket = (text: string, at: number) => {
  const open = text.lastIndexOf('(', at);
  return open > 0 && !text.slice(open, at).includes(')') && /[A-Za-z0-9+#]\s*$/.test(text.slice(0, open));
};

/**
 * Names on no list. They need company: a list that also holds a name HireFlow knows ("Jenkins, Codeship, Selenoid"), or
 * the words that open a requirement ("Experience with Quillon"). A sentence with capitals in it is not enough.
 */
function newNames(text: string, known: Span[]): Found[] {
  if (SMALL_PRINT.test(text)) return [];
  const bullet = /^[\s\-*•▪●◦]+/.exec(text)?.[0].length ?? 0;
  const lead = LEAD_IN.exec(text.slice(bullet));
  const label = lead ? null : LABEL_IN.exec(text.slice(bullet));
  const from = bullet + ((lead ?? label)?.[0].length ?? 0);
  const out: Found[] = [];
  const pieces: Array<Span & { gap: string }> = [];
  let at = from;
  let gap = '';
  for (const piece of text.slice(from).split(/([,;|•/()]|\s(?:and|or|&)\s)/i)) {
    if (/^(?:[,;|•/()]|\s(?:and|or|&)\s)$/i.test(piece)) gap = piece.trim();
    else if (piece.trim()) pieces.push({ start: at, end: at + piece.length, gap });
    at += piece.length;
  }
  const holdsKnown = pieces.map((p) => known.some((k) => overlaps(k, p) && p.end - p.start <= k.end - k.start + 14));
  pieces.forEach((p, i) => {
    const raw = text.slice(p.start, p.end);
    const item = raw.replace(/^[\s\-*•]+/, '');
    const start = p.start + (raw.length - item.length) + (PRAISE.exec(item)?.[0].length ?? 0);
    const praise = PRAISE.exec(item)?.[0].length ?? 0;
    const said = item.slice(praise).replace(TAIL, '').replace(/[\s.,;:)]+$/, '');
    if (!said || known.some((k) => overlaps(k, { start, end: start + said.length })) || !readsAsName(said)) return;
    // The skill list reads it, so it has its row already (a second "GIT" on the line).
    // "WCAG 2.1", "Angular7+": the same, with a version.
    if (knownAs(said).length > 0 || knownAs(said.replace(/\s*v?\d[\w.]*\+?$/i, '')).length > 0) return;
    // "JavaScript (ES6+)", "Competitive programming (Codeforces, ICPC)": a bracket gives examples of what stands before it.
    if (inBracket(text, start)) return;
    const company = holdsKnown[i - 1] || holdsKnown[i + 1];
    // A short form ("MME", "GSR") says little by itself, so the lead-in is not enough for it.
    // A bullet that is only a name. One word on a bare line is as likely to be cut-off text.
    const alone = pieces.length === 1 && !label && bullet > 0 && said.length > 3 && !/-[a-z]/.test(said) && !/-(?:Depth|Driven|Side|End)\b/i.test(said);
    const opened = (Boolean(lead) || alone) && i === 0 && !/^[A-Z]{2,5}$/.test(said) && !/^[A-Za-z]/.test(text.slice(start + said.length).trim());
    if (!company && !opened) return;
    out.push({ start, end: start + said.length, name: register(keyOf(said), said, 'core_engineering', [spelling(said, /^[A-Z][a-z]+$/.test(said))]) });
  });
  return out;
}

// ---- The post ---------------------------------------------------------------------------------

export interface AskedOnLine {
  line: TaggedLine;
  /** What the line asks for: skills of the list that stay as they are, and asked names. */
  groups: Array<Array<{ id: string; label: string; category: string }>>;
}

const WIDE_SPELLINGS = new Set(WIDE.flatMap((w) => w.forms.map((s) => plain(s.text))));
/** The skill list's own spellings of the same product ("My SQL"), without its neighbours in the group ("MariaDB"). */
const listForms = (w: WideEntry, entry?: string): Spelling[] =>
  !entry ? [] : (SKILL_BY_ID.get(entry)?.aliases ?? []).filter((a) => w.forms.some((s) => plain(a).includes(plain(s.text)))).map((a) => spelling(a, w.forms[0].word));

const named = (w: WideEntry, said: string, group?: string, entry?: string) => register(w.id, said, CATEGORY[w.field], [...formsWithParts(w), ...listForms(w, entry)], group, entry, w.field);

/** Wide names on a line, the longest where two overlap. */
function wideOn(text: string, packages: readonly ModuleCodes[] = []): Array<Span & { w: WideEntry; said: string }> {
  const lower = text.toLowerCase();
  const all = [...WIDE.flatMap((w) => spansOf(w.forms, text, lower).map((s) => ({ ...s, w }))), ...[...SHORT.keys()].flatMap((id) => shortOn(id, text).map((s) => ({ ...s, w: WIDE_BY_ID.get(id)! }))), ...codesOn(text, packages).map(({ name, ...s }) => ({ ...s, w: WIDE_BY_NAME.get(name)! }))];
  all.sort((a, b) => b.end - b.start - (a.end - a.start));
  const kept: typeof all = [];
  for (const x of all) {
    if (OTHER_PRODUCT[text.slice(x.start, x.end).toLowerCase()]?.test(text.slice(x.end))) continue;
    // "behind Stripe's core products", "SDE-2 at Razorpay": the employer, not a tool.
    if (/^(?:\s*\([^()]*\))?['\u2019]s\b/.test(text.slice(x.end)) || /\bat\s+$/i.test(text.slice(0, x.start))) continue;
    if (!kept.some((k) => overlaps(k, x))) kept.push(x);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** The CS entries of the skill list that read this whole name, asked once per name. */
const KNOWN_AS = new Map<string, string[]>();
function knownAs(said: string): string[] {
  let ids = KNOWN_AS.get(said);
  if (!ids) {
    const line = `- Experience with ${said}`;
    const whole = scanSkillMentions(line).filter((m) => m.start <= line.length - said.length && m.end >= line.length - 3).map((m) => m.skill.id);
    ids = [...new Set([...whole, ...resolveSkillCandidates(said).map((s) => s.id)])].filter(isCsSkill);
    KNOWN_AS.set(said, ids);
  }
  return ids;
}

/**
 * "Routing protocols (OSPF, BGP)" and "Network monitoring with Zabbix": the wider name only introduces the exact ones,
 * and counting both would ask for the same thing twice.
 */
/** "MS Office (Word, Excel)": naming the suite does not take away the programs the post names in it. */
const WHOLE_SUITES: ReadonlySet<string> = new Set(['Microsoft Office', 'Adobe Creative Suite']);
function spokenFor(x: Span & { w: WideEntry }, all: ReadonlyArray<Span & { w: WideEntry }>, text: string): boolean {
  const parts = ALSO_NAMES[x.w.name] ?? [];
  // "SVN or any other version control tool": here the wider name is a choice of its own.
  if (all.some((o) => o.end <= x.start && OR_ANY_OTHER.test(text.slice(o.end, x.start)))) return false;
  return all.some((o) => o !== x && !WHOLE_SUITES.has(o.w.name) && parts.includes(o.w.name) && !(ALSO_NAMES[o.w.name] ?? []).includes(x.w.name) && /^[^.;]*$/.test(text.slice(Math.min(x.end, o.end), Math.max(x.start, o.start))));
}

/** An entry with fewer spellings says more exactly what was asked: OAuth, not all of authentication. */
const width = (id: string) => SKILL_BY_ID.get(id)?.aliases.length ?? 0;

const OR_ANY_OTHER = /^\s*(?:,\s*)?(?:or|\/)\s+(?:any\s+)?(?:an?\s+)?(?:other|another|similar|equivalent|any)\b/i;
const scored = (l: TaggedLine) => (l.tag === 'required' || l.tag === 'preferred' || l.tag === 'duties') && !classifyJdHeader(l.text);

/** The job title as a line of its own that asks for what it names, when no other line of the post does. */
export function titleAsk(jdText: string, lines: readonly TaggedLine[]): { line: TaggedLine; ids: string[] } | null {
  const text = (jdText.split(/\r?\n/).find((l) => l.trim()) ?? '').trim();
  if (text.length > MAX_TITLE_CHARS || !(CS_TITLE.test(text) || JOB_WORD.test(text)) || isOtherTrade(text)) return null;
  // "Engineer at Oracle", "SDE @ SAP Labs": where the job is, not what it asks for.
  const own = text.replace(/\s(?:at|@)\s.*$/i, '').replace(LEVEL_CODES, ' ').replace(/\([^()]*(?:pvt|ltd|limited|technologies|solutions|services|labs)[^()]*\)/gi, '');
  const elsewhere = lines.filter((l) => l.tag !== 'context' && l.text !== text);
  // "Solutions Engineer, Okta" where the post says "at Okta India": the company again.
  const isEmployer = (name: string) => new RegExp(`\\b(?:at|join|joining|about)\\s+${escapeName(name)}\\b|\\b${escapeName(name)}(?:'s)?\\s+(?:india|is|was|offers|employees|careers)\\b`, 'i').test(jdText);
  const said = new Set(elsewhere.flatMap((l) => scanSkillMentions(l.text).map((m) => m.skill.id)));
  const wideSaid = new Set(elsewhere.flatMap((l) => wideOn(l.text).map((x) => x.w.id)));
  const names = [
    ...scanSkillMentions(own).filter((m) => !m.uncertain && TITLE_SKILL_CATEGORIES.has(m.skill.category) && !NOT_A_TITLE_SKILL.has(m.skill.id) && !said.has(m.skill.id) && !isEmployer(own.slice(m.start, m.end))).map((m) => m.skill.id),
    ...wideOn(own).filter((x) => titleProduct(x.w) && !isEmployer(x.said) && !GROUP_NAMES.has(x.w.name.toLowerCase()) && !wideSaid.has(x.w.id) && !knownAs(x.said).some((id) => said.has(id))).map((x) => x.w.id),
  ];
  return names.length > 0 ? { line: { text: own, tag: 'required', skillIds: [], fromHeading: false, section: 'title' }, ids: names } : null;
}
const MAX_TITLE_CHARS = 120;
const escapeName = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "IT Support Engineer", "System Administrator", "Scrum Master": the job itself, which is not a skill to look for. */
const KIND_OF_WORK = /\b(?:support|administrat\w*|admin|testing|networking|management|master|design|development|engineering|security|architecture|analysis|analytics|operations|programming|scripting|dba|monitoring|detection|learning|vision|processing|modell?ing|quality|integration|automation|delivery|intelligence|recognition|mining|visuali[sz]ation)\b/i;
const titleProduct = (w: WideEntry) => w.field !== 'practices' && w.field !== 'certificates' && !KIND_OF_WORK.test(w.name);
/** Indian titles write the grade in short: "SE/SSE/TL" is Software Engineer, Senior Software Engineer, Team Lead. */
const LEVEL_CODES = /\b(?:SSE|SE|TL|PL|PM|ASE|TA)\b(?=\s*(?:[/,|&-]|$))/g;

/** How many CS names the skill list does not hold the post uses: they also show what kind of job it is. */
export function wideCsNames(lines: readonly TaggedLine[], packageJob = false): number {
  const out = new Set<string>();
  const packages = packageJob ? packagesIn(lines) : [];
  for (const l of lines) {
    if (!scored(l)) continue;
    const known = scanSkillMentions(l.text);
    for (const x of wideOn(l.text, packages)) if ((packageJob ? x.w.field !== 'practices' : !SHARED_FIELDS.has(x.w.field)) && !known.some((k) => overlaps(k, x) && isCsSkill(k.skill.id))) out.add(x.w.id);
  }
  return out.size;
}

/** The lines of a CS post that name something the skill list does not hold, or holds only as part of a group. */
export function askedOn(lines: readonly TaggedLine[], employer: ReadonlySet<string>, hasResult: ReadonlySet<string>): { asked: AskedOnLine[]; covered: Map<string, Set<string>> } {
  const asked: AskedOnLine[] = [];
  /** Skill id -> lines on which only one product of its group is named, not the skill itself. */
  const covered = new Map<string, Set<string>>();
  let fresh = 0;
  const packages = packagesIn(lines);
  const inTitle = new Set(lines.filter((l) => l.tag === 'title' || l.section === 'title').flatMap((l) => wideOn(l.text, packages).map((x) => x.w.id)));
  for (const line of lines) {
    if (!scored(line)) continue;
    const text = line.text;
    const listed = scanSkillMentions(text);
    const found: Found[] = [];
    /** "OAuth2" is an entry of its own and also a spelling of a group: the group is not asked for a second time. */
    const owned: Array<Span & { entry: string; exact: boolean }> = [];
    // "Take part in code reviews" is a duty of the job, not a skill to show.
    const all = wideOn(text, packages);
    const spoken = all.filter((x) => spokenFor(x, all, text));
    const words = new Map<string, Set<string>>();
    for (const x of all) words.set(x.w.id, (words.get(x.w.id) ?? new Set()).add(plain(x.said)));
    const wide = all.filter((x) => !spoken.includes(x) && (line.section !== 'title' || titleProduct(x.w)) && (line.tag !== 'duties' || x.w.field !== 'practices')).map((x) => ({ ...x, known: knownAs(x.said), said: words.get(x.w.id)!.size > 1 ? x.w.name : x.said }));
    // The line without its products: what is still read there is named as a kind ("Performance testing (JMeter, k6)").
    const kinds = [...wide.filter((x) => !GROUP_NAMES.has(x.w.name.toLowerCase())), ...spoken];
    const bare = kinds.reduce((t, x) => t.slice(0, x.start) + ' '.repeat(x.end - x.start) + t.slice(x.end), text);
    // "Power BI or Tableau for dashboards": what the tools are for, not an ask of its own.
    const purpose = (m: SkillMention) => kinds.length > 0 && PRODUCT_GROUPS.has(m.skill.id) && kinds.some((x) => x.end < m.start && FOR_OUTPUT.test(text.slice(x.end, m.end)));
    const groupsNamed = new Set(kinds.length === 0 ? [] : scanSkillMentions(bare).filter((m) => PRODUCT_GROUPS.has(m.skill.id) && !purpose(m)).map((m) => m.skill.id));
    for (const x of wide) {
      // Read on this line, and carried into the results: an earlier step can drop a name it finds too ordinary.
      const here = x.known.filter((id) => hasResult.has(id) && listed.some((m) => m.skill.id === id && !m.uncertain));
      const isKind = GROUP_NAMES.has(x.w.name.toLowerCase());
      if (isKind && here.length > 0) continue;
      const ownEntry = OWN_NAMES.has(x.w.name) ? undefined : x.known.find((id) => !PRODUCT_GROUPS.has(id));
      // "Tableau" has its own entry and is also filed under Business Intelligence: its own entry answers.
      if (ownEntry) {
        owned.push({ start: x.start, end: x.end, entry: ownEntry, exact: entryFor(x.w, [ownEntry]) !== undefined });
        if (!here.includes(ownEntry)) found.push({ start: x.start, end: x.end, name: named(x.w, x.said, undefined, ownEntry) });
        continue;
      }
      if (x.known.length > 0) {
        found.push({ start: x.start, end: x.end, name: named(x.w, x.said, x.known[0], entryFor(x.w, x.known)) });
        continue;
      }
      // Part of a longer name the skill list reads ("Visual Studio" in "Visual Studio Code").
      if (listed.some((m) => m.start <= x.start && m.end >= x.end && m.end - m.start > x.end - x.start && isCsSkill(m.skill.id))) continue;
      found.push({ start: x.start, end: x.end, name: named(x.w, x.said) });
    }
    // Typed into the confirm box: a name on no list is still what the person wants checked.
    if (line.added && found.length === 0 && !listed.some((m) => hasResult.has(m.skill.id) && isCsSkill(m.skill.id))) {
      const start = text.search(/[A-Za-z0-9]/);
      const own = text.slice(start).trim();
      if (start >= 0 && own) found.push({ start, end: start + own.length, name: register(keyOf(own), own, 'core_engineering', [spelling(own, false)]) });
    }
    // Said by a more exact name on the same line, so it asks for nothing of its own.
    const said = [...found, ...spoken];
    // "Oracle" or "CN" with nothing else on the line: on a CS post it is the CS meaning.
    const unclear = listed.filter((m) => m.uncertain && isCsSkill(m.skill.id) && !said.some((f) => overlaps(f, m)));
    if (line.tag !== 'duties' && line.section !== 'title' && fresh < MAX_NEW_NAMES) {
      const extra = newNames(text, [...listed.filter((m) => isCsSkill(m.skill.id)), ...said]).filter((f) => !employer.has(f.name.label.toLowerCase().split(' ')[0]));
      fresh += extra.length;
      found.push(...extra);
      said.push(...extra);
    }
    // "NoSQL stores (Redis, DynamoDB)": an earlier step reads a bracket as a remark on the word before it. Its names are asked for too.
    const inRemark = (m: SkillMention) => line.tag !== 'duties' && !m.uncertain && !hasResult.has(m.skill.id) && isCsSkill(m.skill.id) && TITLE_SKILL_CATEGORIES.has(m.skill.category) && inBracket(text, m.start);
    const echo = (m: SkillMention) => PRODUCT_GROUPS.has(m.skill.id) && !groupsNamed.has(m.skill.id) && owned.some((o) => o.start === m.start && o.end === m.end && o.entry !== m.skill.id && (o.exact || width(o.entry) < width(m.skill.id)));
    if (found.length === 0 && unclear.length === 0 && line.section !== 'title' && !listed.some((m) => echo(m) || inRemark(m))) continue;
    // "Salesforce Apex" is written as one name of Apex and holds two: Salesforce does not take Apex away.
    const ownPart = (m: SkillMention) => owned.find((o) => o.entry === m.skill.id && o.start >= m.start && o.end <= m.end && !said.some((f) => overlaps(f, o)));
    const clear = listed.map((m) => (said.some((f) => overlaps(f, m)) ? { ...m, ...pick(ownPart(m)) } : m));
    const kept = clear.filter((m) => !echo(m) && !(purpose(m) && !groupsNamed.has(m.skill.id)) && !said.some((f) => overlaps(f, m)));
    for (const m of clear) {
      if (kept.includes(m)) continue;
      // The scan reports a skill once per line: look again without the products, in case the line also names the group.
      const rest = [...said, ...owned].reduce((t, f) => t.slice(0, f.start) + ' '.repeat(f.end - f.start) + t.slice(f.end), text);
      const again = scanSkillMentions(rest).find((r) => r.skill.id === m.skill.id);
      if (again && !purpose(again)) kept.push(again);
      else covered.set(m.skill.id, (covered.get(m.skill.id) ?? new Set()).add(text));
    }
    const pseudo = (f: Found): SkillMention => ({ skill: { id: f.name.id, canonical: f.name.label, category: f.name.category, aliases: [], weight: 4 } as TaxonomySkill, alias: f.name.label, start: f.start, end: f.end, ambiguousAccepted: true });
    const mentions = [...kept.filter((m) => !m.uncertain || unclear.includes(m)), ...found.map(pseudo)].sort((a, b) => a.start - b.start);
    // "Developer - Node.js / Python / Ruby": the slashes of a title list what the job uses, they offer no choice.
    const groups = line.section === 'title' ? mentions.map((m) => [m]) : sameKindTogether(groupMentionsByDisjunction(text, mentions), inTitle);
    // Nothing else of the post was read into a row for a skill only its title names ("Java Developer").
    const onlyInTitle = (m: SkillMention) => line.section === 'title' && !hasResult.has(m.skill.id) && TITLE_SKILL_CATEGORIES.has(m.skill.category) && !NOT_A_TITLE_SKILL.has(m.skill.id);
    const mine = groups.filter((g) => g.some((m) => isAskedName(m.skill.id) || unclear.includes(m) || onlyInTitle(m) || inRemark(m)));
    if (mine.length > 0) asked.push({ line, groups: mine.map((g) => g.map((m) => ({ id: m.skill.id, label: ASKED.get(m.skill.id)?.label ?? m.skill.canonical, category: m.skill.category }))) });
  }
  return { asked, covered };
}

/** "Monitoring tools: Nagios, Zabbix, PRTG" asks for one kind of tool and gives examples: any of them meets it. */
function sameKindTogether(groups: SkillMention[][], inTitle: ReadonlySet<string>): SkillMention[][] {
  const out: SkillMention[][] = [];
  const byGroup = new Map<string, SkillMention[]>();
  const isModule = (g: SkillMention[]) => g.every((m) => MODULE_IDS.has(m.skill.id) && !inTitle.has(m.skill.id));
  const moduleList = new Set(groups.filter(isModule).flatMap((g) => g.map((m) => m.skill.id))).size >= MODULE_LIST_MIN;
  for (const g of groups) {
    const filed = g.length === 1 ? ASKED.get(g[0].skill.id)?.group : undefined;
    // "ABAP with the modules SD, MM, HCM, FI, PS": nobody has them all. The one the title names stays an ask of its own.
    const group = moduleList && isModule(g) ? 'modules' : filed && SAME_JOB.has(filed) ? filed : undefined;
    const first = group ? byGroup.get(group) : undefined;
    if (first) first.push(...g);
    else {
      out.push(g);
      if (group) byGroup.set(group, g);
    }
  }
  return out;
}

/** The post's skill results with its asked names added, and the group entries they replace taken out. */
export function withAskedNames(results: SkillResult[], lines: TaggedLine[], employer: ReadonlySet<string>): { results: SkillResult[]; lines: TaggedLine[]; ids: string[]; covered: ReadonlyMap<string, ReadonlySet<string>> } {
  const { asked, covered } = askedOn(lines, employer, new Set(results.flatMap((r) => [r.skillId, ...(r.orAlternatives ?? [])])));
  if (asked.length === 0 && covered.size === 0) return { results, lines, ids: [], covered };
  const idsOf = new Map<TaggedLine, string[]>();
  const rank = { required: 0, preferred: 1, duties: 2 } as const;
  const added = new Map<string, SkillResult & { at: number }>();
  for (const { line, groups } of asked) {
    for (const g of groups) {
      const ids = [...new Set(g.map((x) => x.id))];
      idsOf.set(line, [...(idsOf.get(line) ?? []), ...ids]);
      const key = [...ids].sort().join('|');
      const at = rank[line.tag as keyof typeof rank];
      const before = added.get(key);
      if (before && before.at <= at) continue;
      added.set(key, {
        skillId: ids[0], canonical: g[0].label, category: g[0].category, required: line.tag === 'required' ? 'must' : 'nice', weight: 4, found: false,
        evidence: [], proficiency: 0, status: 'missing', at, ...(ids.length > 1 ? { orAlternatives: ids.slice(1) } : {}),
      });
    }
  }
  // A single name that is also one choice of a group on the same or a stronger line is that group.
  const singles = new Set([...added.values()].filter((r) => !r.orAlternatives).map((r) => r.skillId));
  for (const [key, r] of added) {
    if (r.orAlternatives || !singles.has(r.skillId)) continue;
    if ([...added.values()].some((o) => o.orAlternatives && [o.skillId, ...o.orAlternatives].includes(r.skillId) && o.at <= r.at)) added.delete(key);
  }
  const newLines = lines.map((l) => {
    const gone = [...covered].filter(([, on]) => on.has(l.text)).map(([id]) => id);
    const more = idsOf.get(l) ?? [];
    return gone.length || more.length ? { ...l, skillIds: [...l.skillIds.filter((id) => !gone.includes(id)), ...more] } : l;
  });
  const still = new Set(newLines.filter((l) => l.tag !== 'eligibility' && l.tag !== 'context').flatMap((l) => l.skillIds));
  const kept = results.flatMap((r) => {
    const ids = [r.skillId, ...(r.orAlternatives ?? [])];
    if (!ids.some((id) => covered.has(id))) return [r];
    const left = ids.filter((id) => !covered.has(id) || still.has(id));
    if (left.length === 0) return [];
    if (left.length === ids.length) return [r];
    // The choices of the line are read again from its words (choices.ts), so only the names that moved are taken out.
    const canonical = SKILL_BY_ID.get(left[0])?.canonical ?? r.canonical;
    return [{ ...r, skillId: left[0], canonical, orAlternatives: left.slice(1) }];
  });
  const known = new Set(kept.map((r) => [r.skillId, ...(r.orAlternatives ?? [])].sort().join('|')));
  const fresh = [...added].filter(([key]) => !known.has(key)).map(([, { at: _at, ...r }]) => r);
  return { results: [...kept, ...fresh], lines: newLines, ids: [...new Set([...idsOf.values()].flat().filter(isAskedName))], covered };
}
