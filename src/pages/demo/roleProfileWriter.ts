// ============================================================
// Role profile writer for TalentLens.
// Many catalogue roles shared the same generic responsibility and qualification lines across companies.
// This rewrites those lines so each role reads like its own job description: built from the role's
// family (backend, data, SRE, ...), its team or specialisation (from the title), its level, the
// company's industry and the role's own stack. Roles from live job boards and campus programs are left
// untouched, and nothing about where a role comes from (source, status, labels) is changed.
// Deterministic: the same role always gets the same text.
// ============================================================
import type { Company, Role } from './talentLensEngine';

type Family =
  | 'backend' | 'frontend' | 'fullstack' | 'android' | 'ios' | 'mobile' | 'dataeng' | 'datasci' | 'ml' | 'analyst'
  | 'devops' | 'sre' | 'cloud' | 'security' | 'qa' | 'embedded' | 'services' | 'architect' | 'manager' | 'research' | 'sde';
type Tier = 'entry' | 'mid' | 'senior' | 'staff' | 'manager';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function pick<T>(xs: T[], n: number, seed: number): T[] {
  const arr = xs.map((x, i) => ({ x, k: hash(`${seed}:${i}`) }));
  arr.sort((a, b) => a.k - b.k);
  return arr.slice(0, Math.min(n, xs.length)).map((a) => a.x);
}
function join(xs: string[]): string {
  const u = Array.from(new Set(xs.filter(Boolean)));
  return u.length <= 1 ? u.join('') : `${u.slice(0, -1).join(', ')} and ${u[u.length - 1]}`;
}

export function familyOf(title: string): Family {
  const t = title.toLowerCase();
  if (/manager|head of|director/.test(t)) return 'manager';
  if (/architect/.test(t)) return 'architect';
  if (/research scientist|researcher/.test(t)) return 'research';
  if (/android/.test(t)) return 'android';
  if (/\bios\b|macos|swift/.test(t)) return 'ios';
  if (/mobile|flutter|react native/.test(t)) return 'mobile';
  if (/\bsre\b|site reliability|production engineer/.test(t)) return 'sre';
  if (/devops|platform engineer|infrastructure|build|release/.test(t)) return 'devops';
  if (/cloud/.test(t)) return 'cloud';
  if (/security|secops|privacy|red team|appsec|cyber|compliance/.test(t)) return 'security';
  if (/\bqa\b|sdet|test|quality/.test(t)) return 'qa';
  if (/data engineer|etl|pipeline|big data/.test(t)) return 'dataeng';
  if (/machine learning|\bml\b|\bai\b|nlp|computer vision|recommendation|deep learning/.test(t)) return 'ml';
  if (/data scien/.test(t)) return 'datasci';
  if (/analyst|analytics|business intelligence|\bbi\b/.test(t)) return 'analyst';
  if (/embedded|firmware|silicon|vlsi|hardware|automotive|compiler|kernel|systems software/.test(t)) return 'embedded';
  if (/full[ -]?stack/.test(t)) return 'fullstack';
  if (/front[ -]?end|ui engineer|web|design system|webkit|safari/.test(t)) return 'frontend';
  if (/back[ -]?end|golang|java|api|payments|platform|server/.test(t)) return 'backend';
  if (/systems engineer|associate|programmer|developer|consultant/.test(t)) return 'services';
  return 'sde';
}

export function tierOf(role: Role): Tier {
  const s = `${role.title} ${role.level || ''} ${role.experienceLevel || ''}`.toLowerCase();
  if (/manager|director|head/.test(s)) return 'manager';
  if (/principal|staff|architect|sde-?3|sde iii|l6|e6|ic5|p50|p60|tech lead|lead\b/.test(s)) return 'staff';
  if (/senior|sr\.?|sde-?2 \(senior|l5|e5|ic4|p40|5\+|6\+|7\+|8\+/.test(s)) return 'senior';
  if (/fresher|entry|intern|trainee|graduate|associate|l1\b|l3\b|e3|ic2|sde-?1|sde i\b|0-2|0–2|ninja|genc/.test(s)) return 'entry';
  return 'mid';
}

/** Team or specialisation from the title: "SDE-2 (Payments Core)" -> "payments core", "SDE — Alexa/Devices" -> "Alexa/Devices". */
function areaOf(title: string): string | null {
  const paren = title.match(/\(([^)]+)\)/)?.[1];
  const dash = title.split(/\s[—–-]\s/)[1];
  const a = (paren || dash || '').trim();
  if (!a || a.length > 40) return null;
  if (/^(sde|l\d|e\d|ic\d|p\d|senior|junior|fresher|entry|intern|trainee|graduate|associate|lead|staff|principal|mid|\d)/i.test(a)) return null;
  return a;
}

const INDUSTRY_DOMAIN: [RegExp, string][] = [
  [/fintech|bank|payment|lending|insur|trading|financ/i, 'payments, lending and money movement'],
  [/e-?commerce|retail|marketplace|commerce|delivery|food|grocery|logistics/i, 'catalogue, checkout and delivery'],
  [/saas|enterprise|crm|software/i, 'a multi-tenant product used by businesses'],
  [/it services|consult|outsourc/i, 'client delivery programmes'],
  [/telecom|network|5g/i, 'network and telecom platforms'],
  [/auto|mobility|vehicle|ev\b/i, 'connected-vehicle and in-car software'],
  [/media|social|content|stream|gaming/i, 'feeds, content and engagement'],
  [/health|pharma|bio/i, 'clinical and health data'],
  [/edtech|education|learning/i, 'learning products'],
  [/semiconductor|chip|hardware/i, 'silicon and device software'],
  [/travel|hospitality/i, 'search, booking and pricing'],
];
function domainOf(company: Company, area: string | null): string {
  if (area) return area;
  const hit = INDUSTRY_DOMAIN.find(([re]) => re.test(`${company.industry || ''} ${company.name}`));
  return hit ? hit[1] : `${company.name}'s core products`;
}

const PRETTY: Record<string, string> = {
  java: 'Java', python: 'Python', golang: 'Go', go: 'Go', nodejs: 'Node.js', 'node.js': 'Node.js', react: 'React', typescript: 'TypeScript', javascript: 'JavaScript',
  aws: 'AWS', gcp: 'GCP', azure: 'Azure', kubernetes: 'Kubernetes', docker: 'Docker', ml: 'machine learning', swift: 'Swift', kotlin: 'Kotlin', ruby: 'Ruby',
  rails: 'Ruby on Rails', sql: 'SQL', kafka: 'Kafka', spark: 'Spark', 'c++': 'C++', cpp: 'C++', c: 'C', rust: 'Rust', scala: 'Scala', php: 'PHP', redis: 'Redis',
  postgresql: 'PostgreSQL', mysql: 'MySQL', mongodb: 'MongoDB', terraform: 'Terraform', linux: 'Linux', android: 'Android', ios: 'iOS', flutter: 'Flutter',
  pytorch: 'PyTorch', tensorflow: 'TensorFlow', selenium: 'Selenium', angular: 'Angular', vue: 'Vue', graphql: 'GraphQL', 'rest apis': 'REST APIs',
};
const pretty = (s: string) => PRETTY[s.toLowerCase()] || (s === s.toLowerCase() && s.length <= 4 ? s.toUpperCase() : s);

function stackOf(role: Role): string[] {
  const raw = [...(role.toolsAndTech || []), ...(role.requiredSkills || []).map((s: any) => (typeof s === 'string' ? s : s?.skill))].filter(Boolean) as string[];
  const tidy = raw
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && s.length < 28 && !/^(dsa|systemdesign|communication|leadership|concurrency|databases|devops|security|finance)$/i.test(s));
  const COMP: Record<string, string> = { java: 'Java', python: 'Python', golang: 'Go', nodejs: 'Node.js', react: 'React', typescript: 'TypeScript', aws: 'AWS', kubernetes: 'Kubernetes', ml: 'machine learning', swift: 'Swift', kotlin: 'Kotlin' };
  const fromComp = (role.competencies || []).map((c) => COMP[c]).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of [...tidy, ...fromComp].map(pretty)) {
    const k = x.toLowerCase().replace(/[^a-z0-9+#]/g, '');
    if (!seen.has(k)) {
      seen.add(k);
      out.push(x);
    }
  }
  return out.slice(0, 6);
}

// Responsibility banks. Tokens: {stack} main tools, {domain} team or business area, {company}.
const BANK: Record<Family, string[]> = {
  backend: [
    'Build and run the services behind {domain}, mostly in {stack}',
    'Design APIs and data models that other teams depend on, and keep them backwards compatible',
    'Profile slow paths and fix them: query plans, caching, connection pools, batching',
    'Add metrics, logs and alerts so problems in {domain} are caught before users report them',
    'Write tests at the right level and keep the service deployable many times a day',
    'Handle on-call for your services and write up what went wrong and what changed',
    'Work through data migrations and schema changes without downtime',
    'Review designs and code with the team and keep the codebase easy to change',
  ],
  frontend: [
    'Build the web screens for {domain} in {stack}',
    'Turn designs into accessible, responsive components and keep the shared component library tidy',
    'Keep pages fast on mid-range phones and slow networks: bundle size, rendering, caching',
    'Wire the UI to APIs with clear loading, empty and error states',
    'Write unit and end-to-end tests for the flows users rely on most',
    'Measure real-user performance and fix regressions after each release',
    'Work closely with design and product to shape the details before they are built',
  ],
  fullstack: [
    'Ship features end to end for {domain}: database, API and UI, using {stack}',
    'Own a feature from first design to rollout and the metrics after launch',
    'Keep APIs and front-end contracts in step as both sides change',
    'Write tests across the stack and keep the release pipeline green',
    'Fix production issues wherever they sit in the stack',
    'Trim slow pages and slow queries that users notice',
  ],
  android: [
    'Build Android features for {domain} in {stack}',
    'Keep the app fast to start and smooth to scroll on low-end devices',
    'Structure code with clear layers so features are easy to test and change',
    'Work with backend teams on APIs that suit mobile networks',
    'Track crashes and ANRs after each release and fix the top ones',
    'Write unit and UI tests and keep the release train on schedule',
  ],
  ios: [
    'Build iOS features for {domain} in {stack}',
    'Keep launch time, memory and battery use in check as the app grows',
    'Write SwiftUI or UIKit code that is easy to test and review',
    'Work with backend teams on APIs that suit mobile networks',
    'Track crashes after each release and fix the top issues',
    'Keep accessibility and localisation right across screens',
  ],
  mobile: [
    'Build mobile features for {domain} using {stack}',
    'Keep the app quick and stable across a wide range of devices',
    'Share logic across platforms where it saves time without hurting quality',
    'Track crashes and fix the top issues each release',
    'Work with design and backend teams from idea to release',
  ],
  dataeng: [
    'Build and run the pipelines that move data for {domain}, using {stack}',
    'Model tables and data marts that analysts and data scientists can trust',
    'Add data-quality checks and alerts so bad data is stopped early',
    'Tune slow jobs and storage costs as data volumes grow',
    'Keep batch and streaming jobs reliable, with backfills and clear ownership',
    'Document datasets so other teams can find and use them',
  ],
  datasci: [
    'Answer product and business questions for {domain} with data, using {stack}',
    'Design and read A/B tests, and explain what the results do and do not show',
    'Build models for forecasting, ranking or risk where a rule is not enough',
    'Define metrics with product teams and keep them consistent across dashboards',
    'Turn analysis into clear recommendations for product and leadership',
  ],
  ml: [
    'Train, evaluate and ship models for {domain}, using {stack}',
    'Build features and training data pipelines that can be reproduced',
    'Serve models in production within latency and cost budgets',
    'Watch model quality after launch and retrain when data drifts',
    'Run offline and online experiments and report results honestly',
    'Work with product and backend teams to fit models into real user flows',
  ],
  analyst: [
    'Build dashboards and reports for {domain} in {stack}',
    'Write SQL to pull and clean data, and check numbers against their source',
    'Track key metrics and explain week-on-week changes to the team',
    'Size opportunities and support decisions with clear, simple analysis',
    'Document metric definitions so everyone reads the same numbers',
  ],
  devops: [
    'Run and improve the build, deploy and infrastructure tooling behind {domain}, using {stack}',
    'Manage infrastructure as code and keep environments consistent',
    'Speed up CI pipelines and make deploys safe to run often',
    'Set up monitoring, logging and alerting that engineers actually use',
    'Keep cloud costs in check without hurting reliability',
    'Help product teams adopt the platform with docs and templates',
  ],
  sre: [
    'Keep the services behind {domain} reliable, with clear SLOs and error budgets',
    'Automate toil away: deploys, scaling, failover and recovery, using {stack}',
    'Lead incident response and write blameless post-incident reviews',
    'Plan capacity for traffic peaks and test failure modes before they happen',
    'Improve observability so issues are found from dashboards, not complaints',
    'Work with product teams on design reviews for reliability',
  ],
  cloud: [
    'Design and run cloud infrastructure for {domain} on {stack}',
    'Set up networking, identity and security controls the right way from the start',
    'Automate provisioning with infrastructure as code',
    'Plan migrations of workloads to the cloud and keep them cost-effective',
    'Monitor usage and spend, and right-size resources',
  ],
  security: [
    'Protect {domain}: find, fix and prevent security issues, using {stack}',
    'Run threat models and security reviews for new features and services',
    'Triage findings from scanners, bug bounty and audits, and drive fixes',
    'Harden identity, access and secrets management across environments',
    'Respond to security incidents and improve detection afterwards',
    'Help engineers ship secure code with guidance, tooling and training',
  ],
  qa: [
    'Build automated tests for {domain} using {stack}',
    'Own test plans for new features and the regression suite for releases',
    'Run load and performance tests before big launches',
    'Keep test suites fast and stable, and remove flaky tests',
    'Report bugs with clear steps and work with developers to fix them',
  ],
  embedded: [
    'Write and debug low-level software for {domain} in {stack}',
    'Bring up new boards and drivers, and work closely with hardware teams',
    'Optimise for memory, power and real-time limits',
    'Test on real hardware and in simulation, and track down hard-to-reproduce bugs',
    'Follow coding and safety standards that apply to the product',
  ],
  services: [
    'Build and support applications for client programmes in {stack}',
    'Turn client requirements into working, tested features',
    'Fix defects and support releases in client environments',
    'Follow the delivery process: estimates, reviews, status updates',
    'Learn the client’s domain and systems quickly after onboarding',
    'Write clear documentation for handover and support teams',
  ],
  architect: [
    'Set the architecture for {domain} and guide teams building on it',
    'Choose technologies and patterns ({stack}) and write down why',
    'Review designs for scale, security and cost before they are built',
    'Break large migrations into safe, incremental steps',
    'Work with engineering leaders on the technical roadmap',
  ],
  manager: [
    'Lead an engineering team working on {domain}',
    'Hire, coach and grow engineers, with regular feedback and clear goals',
    'Plan the roadmap with product and keep delivery predictable',
    'Keep quality, reliability and on-call health in good shape',
    'Remove blockers and manage dependencies with other teams',
  ],
  research: [
    'Research new methods for {domain} and turn the best ones into product',
    'Run careful experiments and publish or share results internally',
    'Prototype in {stack} and work with engineers to ship what works',
    'Keep up with the literature and bring relevant ideas to the team',
  ],
  sde: [
    'Design, build and ship features for {domain} using {stack}',
    'Write clean, tested code and take part in code reviews',
    'Debug production issues and make sure they do not come back',
    'Improve performance and reliability of the services you own',
    'Work with product and design to shape what gets built',
    'Take part in on-call and help keep services healthy',
  ],
};

const TIER_LINES: Record<Tier, string[]> = {
  entry: ['Learn the codebase and team practices with guidance from senior engineers', 'Pick up well-scoped tasks and grow into owning small features'],
  mid: ['Own features end to end with little supervision', 'Help newer engineers with reviews and pairing'],
  senior: ['Lead the design of larger pieces of work and break them into steps for the team', 'Mentor engineers and raise the bar on code and design reviews'],
  staff: ['Set technical direction across teams and make the hard trade-offs explicit', 'Take on the riskiest technical problems and unblock several teams at once'],
  manager: ['Grow the team’s skills and careers', 'Report progress and risks clearly to leadership'],
};

const YEARS: Record<Tier, string> = { entry: '0–2 years', mid: '2–5 years', senior: '5–8 years', staff: '8+ years', manager: '8+ years, including 2+ leading engineers' };

const FUNDAMENTALS: Partial<Record<Family, string>> = {
  backend: 'Solid grasp of data structures, databases, caching and distributed-system basics',
  frontend: 'Strong JavaScript fundamentals, browser rendering and web accessibility',
  fullstack: 'Comfort across databases, APIs and front-end code',
  android: 'Good knowledge of the Android lifecycle, threading and app architecture',
  ios: 'Good knowledge of iOS app lifecycle, memory management and concurrency',
  dataeng: 'Strong SQL and data-modelling skills, and experience with batch or streaming jobs',
  datasci: 'Strong statistics, experiment design and SQL',
  ml: 'Solid ML fundamentals: training, evaluation, overfitting and model serving',
  analyst: 'Strong SQL and spreadsheet skills, and a clear way of presenting numbers',
  devops: 'Linux, networking and scripting basics, plus CI/CD experience',
  sre: 'Linux, networking and observability, plus experience running services in production',
  cloud: 'Hands-on cloud networking, identity and cost management',
  security: 'Understanding of common vulnerabilities (OWASP), identity and network security',
  qa: 'Good grasp of testing methods and at least one automation framework',
  embedded: 'Strong C/C++ and understanding of microcontrollers, RTOS and hardware interfaces',
  services: 'Programming fundamentals in one language, plus SQL basics',
  architect: 'Deep experience with distributed systems and cloud architecture',
  manager: 'A track record of shipping with a team and growing engineers',
  research: 'Publications or strong research experience in the field',
  sde: 'Strong data structures, algorithms and system design fundamentals',
};

function fill(line: string, ctx: { stack: string; domain: string; company: string }): string {
  return line.replace('{stack}', ctx.stack).replace('{domain}', ctx.domain).replace('{company}', ctx.company);
}

/** Lines repeated across many roles in the catalogue (counted once, at load). */
function sharedLines(companies: Company[]): Set<string> {
  const f = new Map<string, number>();
  for (const c of companies) for (const r of c.roles || []) for (const l of [...(r.responsibilities || []), ...(r.requiredQualifications || [])]) f.set(l, (f.get(l) || 0) + 1);
  return new Set([...f.entries()].filter(([, n]) => n > 5).map(([l]) => l));
}

function isTemplated(role: Role, shared: Set<string>): boolean {
  if (role.isLiveVerified || role.isCampusProgram) return false;
  const lines = role.responsibilities || [];
  if (!lines.length) return true;
  return lines.filter((l) => shared.has(l)).length / lines.length >= 0.5;
}

export function writeRoleProfile(role: Role, company: Company): Pick<Role, 'aboutRole' | 'responsibilities' | 'requiredQualifications' | 'experienceLevel' | 'fullText'> {
  const family = familyOf(role.title);
  const tier = tierOf(role);
  const area = areaOf(role.title);
  const stackList = stackOf(role);
  const seed = hash(`${company.id}|${role.title}|${role.level}`);
  const areaIsStack =
    !!area &&
    (/^(rails|react|go|golang|java|python|node|android|ios|redshift|emr|azure|gcp|aws|kotlin|swift|rust|c\+\+|scala|spark|kafka|flutter|angular|vue)\b/i.test(area) ||
      stackList.some((x) => x.toLowerCase().includes(area.toLowerCase()) || area.toLowerCase().includes(x.toLowerCase())));
  const ctx = { stack: join(stackList.slice(0, 3)) || 'the team’s stack', domain: domainOf(company, areaIsStack ? null : area), company: company.name };

  const bank = BANK[family];
  const responsibilities = [bank[0], ...pick(bank.slice(1), 4, seed)].map((l) => fill(l, ctx)).concat(TIER_LINES[tier]);
  // Use the role's stated range only when it agrees with its level (a fresher role never asks for 2-5 years).
  const stated = role.experienceLevel && /\d/.test(role.experienceLevel) ? role.experienceLevel.replace('-', '–') : null;
  const statedMin = stated ? Number(stated.match(/\d+/)?.[0]) : NaN;
  const years = stated && !(tier === 'entry' && statedMin >= 2) && !((tier === 'senior' || tier === 'staff' || tier === 'manager') && statedMin < 3) ? stated : YEARS[tier];
  const strength = tier === 'entry' ? 'Working knowledge of' : tier === 'mid' ? 'Hands-on experience with' : 'Deep, production experience with';
  const quals = [
    `${years} of experience${family === 'services' && tier === 'entry' ? ' (freshers welcome)' : ''} in a similar role`,
    stackList.length ? `${strength} ${join(stackList.slice(0, 4))}` : null,
    FUNDAMENTALS[family] || null,
    area && !areaIsStack ? `Interest in ${area} work at ${/^[aeiou]/i.test(company.industry || 't') ? 'an' : 'a'} ${(company.industry || 'technology').toLowerCase()} company` : null,
    tier === 'entry' ? 'A degree in computer science or a related field, or equivalent project work' : 'Clear written and spoken communication with engineers and non-engineers',
  ].filter(Boolean) as string[];

  const lead = (role.desc || '').trim();
  const aboutRole = `${lead ? `${lead.replace(/\.?$/, '.')} ` : ''}In this role at ${company.name} you'll work on ${ctx.domain}${stackList.length ? `, mainly with ${ctx.stack}` : ''}.`;

  const header = /^(Representative|Estimate|Illustrative)[^\n]*\n/.exec(role.fullText || '')?.[0] || '';
  const fullText = [
    header.trim(),
    `${role.title} at ${company.name}${role.location ? ` (${role.location})` : ''}`,
    aboutRole,
    'What you will do:',
    ...responsibilities.map((l) => `- ${l}`),
    'What you need:',
    ...quals.map((l) => `- ${l}`),
  ]
    .filter(Boolean)
    .join('\n');

  return { aboutRole, responsibilities, requiredQualifications: quals, experienceLevel: years, fullText };
}

/** Rewrite templated roles in place across the catalogue; real postings and campus programs are untouched. */
const PROCESS_KEYS = ['hiringProcess', 'selectionProcess'] as const;
/** A hiring process on more roles than this was copied from a template, not read from the employer. */
export const MAX_SHARED_PROCESS_ROLES = 5;

function sharedProcesses(companies: Company[]): Set<string> {
  const counts = new Map<string, number>();
  for (const c of companies) {
    for (const r of c.roles || []) {
      for (const key of PROCESS_KEYS) {
        const v = (r as any)[key];
        if (!v || (Array.isArray(v) && v.length === 0)) continue;
        const k = `${key}:${JSON.stringify(v)}`;
        counts.set(k, (counts.get(k) || 0) + 1);
      }
    }
  }
  return new Set([...counts].filter(([, n]) => n > MAX_SHARED_PROCESS_ROLES).map(([k]) => k));
}

/** Drops hiring-process text shared by many roles (D3); no replacement is written. */
function dropSharedProcess<R extends Record<string, any>>(r: R, shared: Set<string>): R {
  let out = r;
  for (const key of PROCESS_KEYS) {
    const v = r[key];
    if (v && shared.has(`${key}:${JSON.stringify(v)}`)) {
      const { [key]: _drop, ...rest } = out as any;
      out = rest;
    }
  }
  return out;
}

export function rewriteTemplatedRoles(companies: Company[]): Company[] {
  const shared = sharedLines(companies);
  const process = sharedProcesses(companies);
  return companies.map((c) => ({
    ...c,
    roles: (c.roles || []).map((r) => dropSharedProcess(isTemplated(r, shared) ? { ...r, ...writeRoleProfile(r, c) } : r, process)),
  }));
}
