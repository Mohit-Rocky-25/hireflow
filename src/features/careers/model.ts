// ============================================================
// Everything the Career pages show, worked out from open jobs on the companies' own boards (data/market/live-companies,
// read every day). Nothing here is an estimate: a number is a count of open jobs, and every job links to its own post.
// ============================================================
import type { StoredCompanyData, StoredRole } from '../../data/market/liveRoleStore';
import { getVerifiedCompanyUrl } from '../../data/market/verifiedCompanyUrls';

export type StepId = 'fresher' | 'mid' | 'senior' | 'lead' | 'manager' | 'unsaid';
export const STEPS: ReadonlyArray<{ id: StepId; label: string; short: string }> = [
  { id: 'fresher', label: 'Fresher and intern', short: 'Fresher' },
  { id: 'mid', label: 'Mid-level', short: 'Mid' },
  { id: 'senior', label: 'Senior', short: 'Senior' },
  { id: 'lead', label: 'Lead, staff and principal', short: 'Lead' },
  { id: 'manager', label: 'Manager and director', short: 'Manager' },
  { id: 'unsaid', label: 'Level not stated', short: 'Not stated' },
];
/** The steps of an individual career, in order. */
export const LADDER: readonly StepId[] = ['fresher', 'mid', 'senior', 'lead'];
export const stepLabel = (id: StepId) => STEPS.find((s) => s.id === id)!.label;

export interface RoleKind { id: string; name: string; plural: string; about: string; title: RegExp }
/** Read from the job title, the first match wins. */
export const ROLE_KINDS: readonly RoleKind[] = [
  { id: 'data-science', name: 'Data science and ML', plural: 'data science and ML jobs', about: 'Builds models and AI features and measures how well they work.', title: /machine learning|\bml\b|\bai\b|\bllm|gen ?ai|data scien|deep learning|\bnlp\b|computer vision|applied scien|research (?:engineer|scientist)|quant(?:itative)? research/i },
  { id: 'data', name: 'Data engineer and analyst', plural: 'data jobs', about: 'Moves, stores and explains data so a team can decide with it.', title: /data (?:engineer|analy|platform|warehouse|architect|ops)|dataops|analytics|\bbi\b|business intel|\betl\b|database|\bdba\b/i },
  { id: 'security', name: 'Security', plural: 'security jobs', about: 'Finds weak points, watches for attacks and fixes both.', title: /security|cyber|\bsoc\b|appsec|vulnerab|penetration|threat|\biam\b/i },
  { id: 'qa', name: 'Testing and QA', plural: 'testing jobs', about: 'Checks that software works, by hand and with automated tests.', title: /\bqa\b|quality (?:assurance|engineer)|\bsdet\b|\btest(?:er|ing)?\b|in test|validation|verification engineer(?!.*(?:design|soc|asic|rtl))/i },
  { id: 'cloud', name: 'Cloud, DevOps and SRE', plural: 'cloud and DevOps jobs', about: 'Keeps systems deployed, fast and up, and automates how that happens.', title: /devops|\bsre\b|site reliab|cloud|infrastructure|platform engineer|kubernetes|release engineer|system(?:s)? (?:development )?engineer|linux|network|observab/i },
  { id: 'chips', name: 'Chips, embedded and hardware', plural: 'chip and embedded jobs', about: 'Designs chips and writes the software that runs inside devices.', title: /embedded|firmware|\brtl\b|\basic\b|\bsoc\b|silicon|\bvlsi\b|\bfpga\b|hardware|physical design|analog|verification|\bdft\b|semiconductor|autosar|controls? /i },
  { id: 'mobile', name: 'Mobile apps', plural: 'mobile jobs', about: 'Builds Android and iPhone apps.', title: /android|\bios\b|mobile|flutter|react native/i },
  { id: 'frontend', name: 'Frontend', plural: 'frontend jobs', about: 'Builds what people see and use in the browser.', title: /front[- ]?end|\bui\b|react|angular|web developer/i },
  { id: 'support', name: 'Support and solutions', plural: 'support and solutions jobs', about: 'Helps customers set up, use and fix technical products.', title: /support|solutions? (?:engineer|architect|consultant)|customer|sales engineer|implementation|consultant|help ?desk|\bit\b.*engineer|field engineer|technical account/i },
  { id: 'software', name: 'Software engineer', plural: 'software jobs', about: 'Builds and runs the services and features behind a product.', title: /software|backend|back-end|full[- ]?stack|\bsde\b|developer|programmer|java|python|\.net|node|engineer|architect|technical staff|\bmts\b|tech(?:nical)? lead/i },
];
export const OTHER_KIND = 'other';
export const roleKind = (id: string) => ROLE_KINDS.find((k) => k.id === id);

export const FIELDS = [
  { id: 'software', name: 'Software and cloud' },
  { id: 'finance', name: 'Banking and fintech' },
  { id: 'trading', name: 'Trading and investing' },
  { id: 'ai', name: 'AI and data' },
  { id: 'security', name: 'Cybersecurity' },
  { id: 'chips', name: 'Chips and hardware' },
  { id: 'consumer', name: 'Shopping, travel and apps' },
  { id: 'services', name: 'IT services and consulting' },
  { id: 'engineering', name: 'Cars, machines and energy' },
  { id: 'health', name: 'Health' },
  { id: 'media', name: 'Games and media' },
] as const;
export type FieldId = (typeof FIELDS)[number]['id'];
export const fieldName = (id: FieldId) => FIELDS.find((f) => f.id === id)!.name;
const FIELD_OF: ReadonlyArray<[FieldId, RegExp]> = [
  ['trading', /trading|quant|alpha|hedge|investment management|asset management|market making/i],
  ['security', /secur|zero trust|cyber|identity/i],
  ['health', /health|medic|pharma|life scien|diagnos/i],
  ['media', /gam(?:e|ing)|stream|media|virtual world|music|entertain/i],
  ['chips', /chip|semicon|silicon|circuit|nand|flash memory|consumer electronics|hardware|microcontroll|graphics/i],
  ['finance', /bank|fin ?tech|financ|payment|credit|wealth|insur|crypto|web3|digital assets|billing|broking|custod/i],
  ['engineering', /automot|vehicle|mobility|aerospace|industrial|rail|energy|manufactur|automation, measurement|process automation|inspection|materials|engineering/i],
  ['services', /it services|consulting|outsourc|advisory|testing &/i],
  ['consumer', /e-?commerce|retail|food|travel|ride|delivery|marketplace|social|visual search|restaurant|consumer|logistic|education|edtech|real estate|professional network/i],
  ['ai', /\bai\b|artificial|data|analytics|machine learning/i],
];
const FIELD_BY_ID: Record<string, FieldId> = { safe_security: 'security', sigmoid: 'ai', scaler_tech: 'consumer', cummins: 'engineering', nokia: 'chips', hpe: 'chips', snap: 'media' };
export const fieldOf = (sector: string, id = ''): FieldId => FIELD_BY_ID[id] ?? FIELD_OF.find(([, re]) => re.test(sector))?.[0] ?? 'software';

const CITIES: ReadonlyArray<[string, RegExp]> = [
  ['Bengaluru', /bengaluru|bangalore/i], ['Hyderabad', /hyderabad|hyderbad/i], ['Pune', /\bpune\b/i], ['Chennai', /chennai/i], ['Mumbai', /mumbai/i], ['Gurugram', /gurugram|gurgaon/i], ['Noida', /noida/i],
  ['Delhi', /\b(?:new )?delhi\b/i], ['Kolkata', /kolkata/i], ['Ahmedabad', /ahmedabad/i], ['Kochi', /kochi|cochin/i], ['Coimbatore', /coimbatore/i], ['Thiruvananthapuram', /thiruvananthapuram|trivandrum/i],
  ['Jaipur', /jaipur/i], ['Indore', /indore/i], ['Vadodara', /vadodara/i], ['Chandigarh', /chandigarh|mohali/i], ['Visakhapatnam', /visakhapatnam|vizag/i], ['Bhubaneswar', /bhubaneswar/i], ['Nagpur', /nagpur/i], ['Mysuru', /mysuru|mysore/i],
];
export const REMOTE = 'Remote';

export interface Opening {
  id: string;
  title: string;
  companyId: string;
  company: string;
  kind: string;
  step: StepId;
  intern: boolean;
  places: string[];
  yearsMin: number | null;
  yearsMax: number | null;
  degree: string | null;
  /** Named in the post itself. Empty when this post has not been read that way yet. */
  skills: string[];
  url: string;
  /** Day HireFlow first saw it, and the last day it was still open. */
  added: string;
  /** Day the employer posted it; null when its board does not say. */
  posted: string | null;
  seen: string;
}

export interface CareerCompany {
  id: string;
  name: string;
  sector: string;
  field: FieldId;
  site: string | null;
  jobsUrl: string;
  /** Jobs on the board, which can be more than the ones listed here. */
  onBoard: number;
  openings: Opening[];
  places: string[];
  freshers: number;
  /** Null until its job page has been read for the first time. */
  readOn: string | null;
  /** Its page was never read, or not for so long that its jobs were taken down: nothing can be said about its openings. */
  unknown: boolean;
}

/** The daily sync takes a company's jobs down once its page could not be read for this long (STALE_AFTER_DAYS there). */
const TAKEN_DOWN_DAYS = 14;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export interface Careers {
  companies: CareerCompany[];
  openings: Opening[];
  readOn: string;
  byId: Map<string, CareerCompany>;
}

const NAMES: ReadonlyArray<[RegExp, string]> = [
  [/^BNY\b/i, 'BNY'], [/^Everpure/i, 'Pure Storage (Everpure)'], [/^Analog Devices/i, 'Analog Devices'], [/^SanDisk/i, 'SanDisk'], [/^KLA\b/i, 'KLA'], [/^State Street/i, 'State Street'], [/^FIL India/i, 'Fidelity International'], [/^Micron/i, 'Micron'],
  [/^Honeywell/i, 'Honeywell'], [/^WorldQuant/i, 'WorldQuant'], [/^Continental/i, 'Continental'], [/^Emerson/i, 'Emerson'], [/^InterviewBit/i, 'Scaler (InterviewBit)'], [/^Bosch Global/i, 'Bosch Global Software (BGSW)'],
];
/** "Emerson Process Management (India) Private Limited" is how the law knows it, not how a student does. */
export function shortName(name: string): string {
  const known = NAMES.find(([re]) => re.test(name));
  if (known) return known[1];
  const out = name.replace(/\s*\((?:India|IDC|Merkle)[^)]*\)/gi, '').replace(/,?\s+(?:Private|Pvt\.?)\s+(?:Limited|Ltd\.?)\b.*$/i, '').replace(/,?\s+(?:Limited|Ltd\.?|LLP|LLC|Inc\.?)$/i, '')
    .replace(/\s+(?:Operating Services|Global Business Services|Global Services|Information Systems|Software Solutions|Services|Technologies|Solutions|Components|Products)?\s*India$/i, '').replace(/\s+India(?:\s+(?:Operating Services|Services|Technologies))?$/i, '').trim();
  return out || name;
}

const BOARD: Record<string, (slug: string) => string> = {
  greenhouse: (s) => `https://job-boards.greenhouse.io/${s}`,
  lever: (s) => `https://jobs.lever.co/${s}`,
  ashby: (s) => `https://jobs.ashbyhq.com/${s}`,
  smartrecruiters: (s) => `https://careers.smartrecruiters.com/${s}`,
  workday: (s) => { const [tenant, wd, site] = s.split('/'); return `https://${tenant}.${wd}.myworkdayjobs.com/${site}`; },
  oracle: (s) => { const [host, site] = s.split('/'); return `https://${host}/hcmUI/CandidateExperience/en/sites/${site}/requisitions`; },
  eightfold: (s) => `https://${s.split('/')[0]}/careers`,
  amazon: () => 'https://www.amazon.jobs/en/search?country=IND',
};

function placesOf(r: StoredRole): string[] {
  const out = CITIES.filter(([, re]) => re.test(r.location)).map(([name]) => name);
  if (r.workplaceType === 'remote' || /remote/i.test(r.location)) out.push(REMOTE);
  return out;
}

/** Titles that say it is a first job. "Associate" does not: banks and consultancies use it for people with years behind them. */
const FIRST_JOB = /\b(?:intern(?:ship)?|apprentice|trainee|graduate|fresher|junior|jr|entry[- ]level|new grad|campus|university|sde[- ]?(?:1|i)|(?:engineer|developer|analyst|scientist|tester)\s*(?:1|i))\b/i;
function stepOf(level: string, title: string, yearsMin: number | undefined): StepId {
  if (level === 'Intern') return 'fresher';
  if (level === 'Entry / Fresher') return yearsMin === undefined ? (FIRST_JOB.test(title) ? 'fresher' : 'unsaid') : yearsMin <= 1 ? 'fresher' : 'mid';
  if (level === 'Mid-Level') return 'mid';
  if (level === 'Senior') return 'senior';
  if (level === 'Lead' || level === 'Staff' || level === 'Principal') return 'lead';
  if (level === 'Engineering Manager' || level === 'Director / Leadership') return 'manager';
  return 'unsaid';
}

export const kindOf = (title: string): string => ROLE_KINDS.find((k) => k.title.test(title))?.id ?? OTHER_KIND;

/** A word in nearly every post of a company is its own introduction, not something the job asks for. */
const INTRO_SHARE = 0.9;
const INTRO_MIN_JOBS = 8;
function withoutIntro(company: string, openings: Opening[]): Opening[] {
  const counts = new Map<string, number>();
  for (const o of openings) for (const s of o.skills) counts.set(s, (counts.get(s) ?? 0) + 1);
  const read = openings.filter((o) => o.skills.length > 0).length;
  const flat = company.toLowerCase().replace(/[^a-z0-9]/g, '');
  const intro = new Set([...counts].filter(([s, n]) => (read >= INTRO_MIN_JOBS && n / read >= INTRO_SHARE) || (s.length > 3 && flat.includes(s.toLowerCase().replace(/[^a-z0-9]/g, '')))).map(([s]) => s));
  return intro.size === 0 ? openings : openings.map((o) => ({ ...o, skills: o.skills.filter((s) => !intro.has(s)) }));
}

const count = <T,>(xs: Iterable<T>): Map<T, number> => { const m = new Map<T, number>(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return m; };
export const topOf = <T,>(xs: Iterable<T>): Array<[T, number]> => [...count(xs)].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));

/** By the day the employer posted it. Jobs with no posting day follow, by the day we found them. */
const newestFirst = (a: Opening, b: Opening) => (b.posted ?? '').localeCompare(a.posted ?? '') || b.added.localeCompare(a.added);

export function buildCareers(files: Record<string, StoredCompanyData>): Careers {
  const companies: CareerCompany[] = [];
  for (const [id, c] of Object.entries(files)) {
    const name = shortName(c.companyName);
    const raw = (c.roles as StoredRole[]).map((r): Opening => ({
      id: r.id, title: r.title.replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim(), companyId: id, company: name, kind: kindOf(r.title), step: stepOf(r.level, r.title, r.facts?.yearsMin), intern: r.level === 'Intern',
      places: placesOf(r), yearsMin: r.facts?.yearsMin ?? null, yearsMax: r.facts?.yearsMax ?? null, degree: r.facts?.degree ?? null, skills: r.named ?? [],
      url: r.sourceUrl, added: (r.firstSeen ?? c.lastSyncedAt).slice(0, 10), posted: r.posted ?? null, seen: (r.lastVerified ?? c.lastSyncedAt).slice(0, 10),
    }));
    // The same job posted twice under two numbers is one job to a reader.
    const once = new Set<string>();
    const single = raw.filter((o) => { const k = `${o.title}|${o.places.join()}|${o.yearsMin}`; return !once.has(k) && !!once.add(k); });
    const openings = withoutIntro(name, single).sort((a, b) => newestFirst(a, b) || a.title.localeCompare(b.title));
    companies.push({
      id, name, sector: c.sector, field: fieldOf(c.sector, id), site: getVerifiedCompanyUrl(id) ?? (c.website || null), jobsUrl: BOARD[c.ats]?.(c.slug) ?? c.website,
      onBoard: c.boardRoleCount ?? openings.length, openings, places: topOf(openings.flatMap((o) => o.places)).map(([p]) => p), freshers: openings.filter((o) => o.step === 'fresher').length, readOn: c.lastSyncedAt.startsWith('1970') ? null : c.lastSyncedAt.slice(0, 10),
      unknown: false,
    });
  }
  const readOn = companies.reduce((d, c) => (c.readOn && c.readOn > d ? c.readOn : d), '');
  for (const c of companies) c.unknown = c.openings.length === 0 && (!c.readOn || daysBetween(c.readOn, readOn) >= TAKEN_DOWN_DAYS);
  companies.sort((a, b) => b.onBoard - a.onBoard || a.name.localeCompare(b.name));
  const openings = companies.flatMap((c) => c.openings).sort((a, b) => newestFirst(a, b) || a.id.localeCompare(b.id));
  return { companies, openings, readOn, byId: new Map(companies.map((c) => [c.id, c])) };
}

export interface SkillCount { skill: string; jobs: number; share: number }
/** Share is of the jobs whose skills were read, so an unread job never looks like one that asks for nothing. */
export function skillsAsked(openings: readonly Opening[], max = 10): { read: number; skills: SkillCount[] } {
  const read = openings.filter((o) => o.skills.length > 0);
  return { read: read.length, skills: topOf(read.flatMap((o) => o.skills)).slice(0, max).map(([skill, jobs]) => ({ skill, jobs, share: jobs / read.length })) };
}

export interface YearsAsked { jobs: number; low: number; middle: number; high: number }
/** The years these jobs ask for: the middle job, and the range that holds the middle half. */
export function yearsAsked(openings: readonly Opening[]): YearsAsked | null {
  const ys = openings.map((o) => o.yearsMin).filter((y): y is number => y !== null).sort((a, b) => a - b);
  if (ys.length < 3) return null;
  const at = (q: number) => ys[Math.round((ys.length - 1) * q)];
  return { jobs: ys.length, low: at(0.25), middle: at(0.5), high: at(0.75) };
}

export interface LadderStep { id: StepId; openings: Opening[]; companies: number; years: YearsAsked | null; read: number; skills: SkillCount[]; grows: string[] }
/** Few jobs say little: a company's skills are ranked from this many read posts. */
export const MIN_READ = 5;
/** A share taken from fewer posts than this swings too much to compare one step with the next. */
const MIN_READ_STEP = 15;
const GROWS_BY = 0.08;
export function roleLadder(openings: readonly Opening[]): LadderStep[] {
  let before = new Map<string, number>();
  return LADDER.map((id) => {
    const own = openings.filter((o) => o.step === id);
    const all = skillsAsked(own, Infinity);
    const enough = all.read >= MIN_READ_STEP;
    const now = new Map(all.skills.map((s) => [s.skill, s.share]));
    const grows = enough && before.size > 0 ? all.skills.filter((s) => s.jobs >= 3 && s.share - (before.get(s.skill) ?? 0) >= GROWS_BY).sort((a, b) => b.share - (before.get(b.skill) ?? 0) - (a.share - (before.get(a.skill) ?? 0))).slice(0, 4).map((s) => s.skill) : [];
    if (enough) before = now;
    return { id, openings: own, companies: new Set(own.map((o) => o.companyId)).size, years: yearsAsked(own), read: all.read, skills: enough ? all.skills.slice(0, 6) : [], grows };
  });
}

/** What carries over between two kinds of work: the skills both ask for, and the ones only the new one does. */
export function compareKinds(from: readonly Opening[], to: readonly Opening[], depth = 15): { shared: SkillCount[]; add: SkillCount[] } {
  const have = new Set(skillsAsked(from, depth).skills.map((s) => s.skill));
  const want = skillsAsked(to, depth).skills;
  return { shared: want.filter((s) => have.has(s.skill)), add: want.filter((s) => !have.has(s.skill)) };
}

export interface JobFilter { q?: string; kind?: string; step?: string; place?: string; field?: string }
const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9+#. ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function findJobs(careers: Careers, f: JobFilter): Opening[] {
  const words = plain(f.q ?? '').split(' ').filter(Boolean);
  return careers.openings.filter((o) => {
    if (f.kind && o.kind !== f.kind) return false;
    if (f.step && o.step !== f.step) return false;
    if (f.place && !o.places.includes(f.place)) return false;
    if (f.field && careers.byId.get(o.companyId)!.field !== f.field) return false;
    if (words.length === 0) return true;
    const text = ` ${plain([o.title, o.company, ...o.skills, ...o.places].join(' '))} `;
    // Whole words from their start, so "java" does not find JavaScript but "dev" finds developer.
    return words.every((w) => (w === 'java' || w.length < 3 ? text.includes(` ${w} `) : text.includes(` ${w}`)));
  });
}
