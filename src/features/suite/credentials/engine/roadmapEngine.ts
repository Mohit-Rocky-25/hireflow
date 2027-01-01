// ============================================================
// Credential & Opportunity Engine — personal 90-day roadmap
// Deterministic: the same inputs and date always give the same plan.
//
// Picks 3-5 opportunities from the whole catalogue for the student's target
// role, branch, weekly hours and budget, places each in the 30/60/90-day phase
// where its published window fits, and lays out a week-by-week schedule.
// Fees and dates come only from the catalogue; unknown fees stay unknown.
// ============================================================

import { USD_TO_INR_EXCHANGE_RATE } from '../types';
import type { OpportunityCategory, OpportunityRecord, OpportunityWindow } from '../types';

export type RoadmapPhase = '30_day' | '60_day' | '90_day';

export interface RoleProfile {
  id: string;
  label: string;
  /** Domains in priority order: the first is the role's home domain. */
  domains: OpportunityCategory[];
  /** Lower-case words matched against an opportunity's target roles and skills. */
  keywords: string[];
}

export const ROLE_PROFILES: readonly RoleProfile[] = [
  { id: 'backend-developer', label: 'Backend Developer', domains: ['Software Development', 'Cloud and DevOps', 'Data and Analytics'], keywords: ['backend', 'api', 'java', 'python', 'go', 'database', 'system', 'software'] },
  { id: 'frontend-developer', label: 'Frontend Developer', domains: ['Software Development', 'Product, Business, and Design'], keywords: ['front', 'react', 'javascript', 'web', 'ui', 'css'] },
  { id: 'full-stack-developer', label: 'Full-Stack Developer', domains: ['Software Development', 'Cloud and DevOps'], keywords: ['full', 'web', 'javascript', 'react', 'node', 'backend', 'front'] },
  { id: 'cloud-devops-engineer', label: 'Cloud / DevOps Engineer', domains: ['Cloud and DevOps', 'Software Development', 'Cybersecurity'], keywords: ['cloud', 'devops', 'kubernetes', 'linux', 'aws', 'azure', 'sre', 'platform'] },
  { id: 'ai-ml-engineer', label: 'AI / ML Engineer', domains: ['AI and Machine Learning', 'Data and Analytics', 'Healthcare and Life Sciences'], keywords: ['ml', 'machine learning', 'ai', 'deep learning', 'data scien', 'model'] },
  { id: 'data-engineer', label: 'Data Engineer', domains: ['Data and Analytics', 'Cloud and DevOps'], keywords: ['data eng', 'etl', 'pipeline', 'sql', 'spark', 'warehouse'] },
  { id: 'data-analyst', label: 'Data Analyst', domains: ['Data and Analytics', 'Product, Business, and Design', 'Finance and Economics'], keywords: ['analyst', 'sql', 'excel', 'tableau', 'power bi', 'dashboard'] },
  { id: 'cybersecurity-analyst', label: 'Cybersecurity Analyst', domains: ['Cybersecurity', 'Cloud and DevOps'], keywords: ['security', 'soc', 'penetration', 'threat', 'network', 'ctf'] },
  { id: 'qa-automation-engineer', label: 'QA Automation Engineer', domains: ['Software Development'], keywords: ['qa', 'test', 'sdet', 'automation', 'quality'] },
  { id: 'embedded-systems-engineer', label: 'Embedded Systems Engineer', domains: ['Electronics and Embedded Systems', 'Software Development'], keywords: ['embedded', 'firmware', 'microcontroller', 'vlsi', 'iot', 'electronics', 'robot'] },
  { id: 'mechanical-design-engineer', label: 'Mechanical / Automotive Engineer', domains: ['Mechanical, Automotive, and Aerospace', 'Electronics and Embedded Systems'], keywords: ['mechanical', 'cad', 'design', 'automotive', 'vehicle', 'manufactur', 'aero'] },
  { id: 'civil-engineer', label: 'Civil / Construction Engineer', domains: ['Civil, Architecture, and Sustainability', 'Mechanical, Automotive, and Aerospace'], keywords: ['civil', 'structur', 'construction', 'bim', 'green building', 'sustainab', 'project'] },
  { id: 'biomedical-engineer', label: 'Healthcare / Biomedical Tech', domains: ['Healthcare and Life Sciences', 'AI and Machine Learning', 'Research and Science'], keywords: ['health', 'medical', 'clinical', 'bio', 'genom', 'imaging'] },
  { id: 'finance-analyst', label: 'Finance / FinTech Analyst', domains: ['Finance and Economics', 'Data and Analytics'], keywords: ['finance', 'investment', 'risk', 'market', 'analyst', 'fintech'] },
  { id: 'product-analyst', label: 'Product Manager / Analyst', domains: ['Product, Business, and Design', 'Data and Analytics'], keywords: ['product', 'project', 'agile', 'scrum', 'analyst', 'strategy'] },
  { id: 'ux-product-designer', label: 'UX / Product Designer', domains: ['Product, Business, and Design'], keywords: ['design', 'ux', 'ui', 'figma', 'research'] },
  { id: 'research-scholar', label: 'Research / Higher Studies', domains: ['Research and Science', 'AI and Machine Learning', 'Healthcare and Life Sciences'], keywords: ['research', 'fellowship', 'scien', 'lab', 'publication'] },
];

export type BudgetBand = 'free' | 'under_5k' | 'under_15k' | 'flexible';
const BUDGET_CAP_INR: Record<BudgetBand, number> = { free: 0, under_5k: 5000, under_15k: 15000, flexible: Infinity };

export interface RoadmapInput {
  roleId: string;
  branch: string; // CSE | ECE | MECH | CIVIL | ALL ...
  weeklyHours: number;
  budget: BudgetBand;
  today: Date;
}

export interface RoadmapStep {
  opportunity: OpportunityRecord;
  phase: RoadmapPhase;
  why: string;
  feeInr: number | null; // null = not published
  feeLabel: string;
  window: OpportunityWindow | null;
  windowNote: string;
  weeks: [number, number]; // 1-based week range in the 13-week plan
}

export interface RoadmapWeek {
  week: number;
  startDate: string; // YYYY-MM-DD
  focus: string;
  tasks: string[];
  hours: number;
}

export interface CareerRoadmap {
  role: RoleProfile;
  steps: RoadmapStep[];
  weeks: RoadmapWeek[];
  knownFeeTotalInr: number;
  unknownFeeCount: number;
  deadlines: Array<{ opportunity: OpportunityRecord; window: OpportunityWindow; date: string }>;
  notes: string[];
}

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s?: string | null): Date | null => {
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
  const d = new Date(`${s.slice(0, 10)}T00:00:00Z`);
  return isNaN(d.getTime()) ? null : d;
};

export function resolveRole(input: string | null | undefined): RoleProfile {
  const v = (input ?? '').toLowerCase();
  const byId = ROLE_PROFILES.find((r) => r.id === v || r.label.toLowerCase() === v);
  if (byId) return byId;
  const tests: Array<[RegExp, string]> = [
    [/front|react|ui dev/, 'frontend-developer'],
    [/full|mern|web dev/, 'full-stack-developer'],
    [/data eng|etl|pipeline/, 'data-engineer'],
    [/data anal|business anal|bi analyst/, 'data-analyst'],
    [/\b(ai|ml)\b|machine learning|deep learning/, 'ai-ml-engineer'],
    [/cloud|devops|sre|infra/, 'cloud-devops-engineer'],
    [/secur|cyber|soc\b|infosec/, 'cybersecurity-analyst'],
    [/qa|sdet|test/, 'qa-automation-engineer'],
    [/embedded|firmware|vlsi|electronic|ece/, 'embedded-systems-engineer'],
    [/mechanic|automotive|aero|cad/, 'mechanical-design-engineer'],
    [/civil|construct|structur|architect/, 'civil-engineer'],
    [/health|medic|bio|clinic/, 'biomedical-engineer'],
    [/financ|fintech|invest|bank/, 'finance-analyst'],
    [/design|ux/, 'ux-product-designer'],
    [/product|project man|metrics/, 'product-analyst'],
    [/research|phd|higher stud|ms\b/, 'research-scholar'],
    [/back|api|server|java|software/, 'backend-developer'],
  ];
  const hit = tests.find(([re]) => re.test(v));
  return ROLE_PROFILES.find((r) => r.id === (hit ? hit[1] : 'backend-developer'))!;
}

/** Fee in INR if the catalogue states one; 0 for free; null when not published. */
export function feeInr(o: OpportunityRecord): number | null {
  const f = o.feeDisplay;
  const inr = f?.inr_official ?? f?.inrOfficial;
  if (typeof inr === 'number') return inr;
  if (typeof f?.usd === 'number') return f.usd === 0 ? 0 : Math.round(f.usd * USD_TO_INR_EXCHANGE_RATE);
  if (/fee not published/i.test(o.costInr ?? '')) return null;
  if (/free/i.test(o.costInr ?? '') && !/\$|₹\s?[1-9]/.test(o.costInr ?? '')) return 0;
  const m = (o.costInr ?? o.cost ?? '').match(/₹\s?([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : null;
}

function nextWindow(o: OpportunityRecord, today: Date): OpportunityWindow | null {
  const ws = (o.windows ?? []).filter((w) => w.status !== 'past' && w.status !== 'closed');
  const dated = ws
    .map((w) => ({ w, d: parse(w.closes ?? w.date ?? w.opens) }))
    .filter((x) => x.d && x.d.getTime() >= today.getTime())
    .sort((a, b) => a.d!.getTime() - b.d!.getTime());
  if (dated.length) return dated[0].w;
  return ws.find((w) => w.status === 'open' || w.status === 'open_now') ?? null;
}

function isRolling(o: OpportunityRecord): boolean {
  return o.recurrence === 'rolling' || (o.windows ?? []).some((w) => /always|rolling|self-paced|on-demand/i.test(w.label));
}

function prepWeeks(o: OpportunityRecord, weeklyHours: number): number {
  const ew = o.editorialScore?.effortWeeks;
  if (ew) return Math.max(1, Math.round((ew[0] + ew[1]) / 2));
  if (o.estimatedPreparationHours) return Math.max(1, Math.ceil(o.estimatedPreparationHours / Math.max(weeklyHours, 1)));
  return o.kind === 'certification' ? 6 : 4;
}

const CONFIDENCE_WEIGHT = { high: 1, medium: 0.75, low: 0.45 } as const;

function score(o: OpportunityRecord, role: RoleProfile, input: RoadmapInput): number {
  if (o.verificationStatus === 'expired') return -1;
  const domainIdx = role.domains.findIndex((d) => o.category.includes(d));
  if (domainIdx === -1) return -1;
  let s = [6, 3.5, 2][domainIdx] ?? 1;
  const text = `${o.targetRoles.join(' ')} ${o.relatedSkills.join(' ')} ${o.name}`.toLowerCase();
  s += Math.min(3, role.keywords.filter((k) => text.includes(k)).length);

  const branches = o.branches ?? [];
  if (input.branch !== 'ALL' && branches.length && !branches.includes('ALL' as any) && !branches.includes(input.branch as any)) s -= 3;

  const fee = feeInr(o);
  const cap = BUDGET_CAP_INR[input.budget];
  if (fee == null) s -= input.budget === 'flexible' ? 0.5 : 2.5;
  else if (fee > cap) return -1;
  else if (fee === 0) s += 1;

  const weeks = prepWeeks(o, input.weeklyHours);
  if (weeks > 12) s -= 2;

  s += { high: 1.5, medium: 0.8, low: 0 }[o.resumeValue] ?? 0;
  s *= CONFIDENCE_WEIGHT[o.confidence] ?? 0.5;

  const w = nextWindow(o, input.today);
  const wDate = parse(w?.closes ?? w?.date ?? w?.opens);
  if (wDate) {
    const days = (wDate.getTime() - input.today.getTime()) / DAY;
    if (days <= 90) s += 1.5;
    if (days > 200) s -= 1;
  } else if (!isRolling(o) && (o.windows ?? []).length && (o.windows ?? []).every((x) => x.status === 'past' || x.status === 'closed')) {
    s -= 2; // this cycle is over; it goes on the watch list instead
  }
  return s;
}

function phaseFor(o: OpportunityRecord, input: RoadmapInput, fallback: RoadmapPhase): { phase: RoadmapPhase; window: OpportunityWindow | null; note: string } {
  const w = nextWindow(o, input.today);
  const d = parse(w?.closes ?? w?.date ?? w?.opens);
  if (d) {
    const days = Math.round((d.getTime() - input.today.getTime()) / DAY);
    const phase: RoadmapPhase = days <= 30 ? '30_day' : days <= 60 ? '60_day' : days <= 90 ? '90_day' : fallback;
    return { phase, window: w, note: `${w!.label}: ${iso(d)}${days > 90 ? ' (after this plan; prepare now)' : ''}` };
  }
  if (isRolling(o)) return { phase: fallback, window: w, note: 'Rolling: book or start any time' };
  return { phase: fallback, window: w, note: 'Dates not published for the next cycle: check the official page' };
}

function stepTasks(o: OpportunityRecord): string[] {
  const steps = o.richDetails?.how_to_apply ?? o.richDetails?.howToApply ?? [];
  const fromData = (steps.length ? steps : o.preparationChecklist ?? [])
    .map((t) => t.replace(/^\d+\.\s*/, '').trim())
    .filter(Boolean);
  if (fromData.length) return fromData.slice(0, 4);
  if (o.kind === 'certification') return [`Read the official exam guide for ${o.name}`, 'Work through the free learning path', 'Take a practice test and fix weak areas', 'Book and sit the exam'];
  if (o.kind === 'event') return [`Register for ${o.name} on the official site`, 'Form or join a team', 'Build and test a working prototype', 'Submit and document the result'];
  return [`Pick a project in ${o.name} and read its contributing guide`, 'Fix a beginner issue and open a pull request', 'Discuss a larger task with maintainers', 'Apply or submit your proposal'];
}

const PHASE_ORDER: RoadmapPhase[] = ['30_day', '60_day', '90_day'];
const PHASE_WEEKS: Record<RoadmapPhase, [number, number]> = { '30_day': [1, 4], '60_day': [5, 9], '90_day': [10, 13] };

export function buildCareerRoadmap(catalogue: OpportunityRecord[], input: RoadmapInput): CareerRoadmap {
  const role = ROLE_PROFILES.find((r) => r.id === input.roleId) ?? resolveRole(input.roleId);
  const ranked = catalogue
    .map((o) => ({ o, s: score(o, role, input) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.o.name.localeCompare(b.o.name));

  // Pick a balanced set: one credential, one competition, one open-source or
  // fellowship, then the best remaining, up to five; never two of the same kind
  // in one phase when the student has under 10 hours a week.
  const picked: OpportunityRecord[] = [];
  const takeKind = (kind: OpportunityRecord['kind']) => {
    const hit = ranked.find((x) => x.o.kind === kind && !picked.includes(x.o));
    if (hit) picked.push(hit.o);
  };
  takeKind('certification');
  takeKind('event');
  takeKind('open_source');
  const maxItems = input.weeklyHours < 10 ? 3 : input.weeklyHours < 20 ? 4 : 5;
  for (const x of ranked) {
    if (picked.length >= maxItems) break;
    if (!picked.includes(x.o)) picked.push(x.o);
  }

  // Certifications and learning first, events where their dates fall, open source last.
  const kindPhase: Record<string, RoadmapPhase> = { certification: '30_day', event: '60_day', open_source: '90_day' };
  const used = new Map<RoadmapPhase, number>();
  const steps: RoadmapStep[] = picked.map((o) => {
    let { phase, window, note } = phaseFor(o, input, kindPhase[o.kind] ?? '60_day');
    if ((used.get(phase) ?? 0) >= 2 && !window?.closes) {
      phase = PHASE_ORDER.find((p) => (used.get(p) ?? 0) < 2) ?? phase;
    }
    used.set(phase, (used.get(phase) ?? 0) + 1);
    const fee = feeInr(o);
    const domain = role.domains.find((d) => o.category.includes(d));
    return {
      opportunity: o,
      phase,
      why: `${domain ? `Matches your ${domain.toLowerCase()} focus` : 'Relevant to your role'}; ${o.whatItProves || o.suitabilityNotes}`.trim(),
      feeInr: fee,
      feeLabel: fee == null ? 'Fee not published here' : fee === 0 ? 'Free' : `₹${fee.toLocaleString('en-IN')}`,
      window,
      windowNote: note,
      weeks: PHASE_WEEKS[phase],
    };
  });
  // Spread the plan over all three phases. Only items without a fixed deadline
  // move; a dated item is never pushed past its deadline.
  const movable = (st: RoadmapStep) => !parse(st.window?.closes ?? st.window?.date);
  for (const target of PHASE_ORDER) {
    if (steps.length < 3 || steps.some((st) => st.phase === target)) continue;
    const donorPhase = [...PHASE_ORDER].sort((x, y) => steps.filter((st) => st.phase === y).length - steps.filter((st) => st.phase === x).length)[0];
    const donor = steps.filter((st) => st.phase === donorPhase && movable(st)).pop()
      ?? (target === '30_day' ? steps.filter((st) => st.phase === donorPhase)[0] : undefined);
    if (donor && steps.filter((st) => st.phase === donorPhase).length > 1) {
      donor.phase = target;
      donor.weeks = PHASE_WEEKS[target];
      if (!movable(donor) && target === '30_day') donor.windowNote += ' (start early)';
    }
  }
  steps.sort((a, b) => PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase));

  // Week-by-week: each phase splits its weeks between its steps; the last week
  // of the plan packages the evidence.
  const weeks: RoadmapWeek[] = [];
  for (let w = 1; w <= 13; w++) {
    const phase = PHASE_ORDER.find((p) => w >= PHASE_WEEKS[p][0] && w <= PHASE_WEEKS[p][1])!;
    const inPhase = steps.filter((s) => s.phase === phase);
    const start = new Date(input.today.getTime() + (w - 1) * 7 * DAY);
    if (w === 13) {
      weeks.push({ week: w, startDate: iso(start), focus: 'Package the evidence', hours: input.weeklyHours, tasks: ['Add each credential ID, certificate link or merged PR to your resume', 'Write one resume bullet per item with a measurable result', 'Update LinkedIn and GitHub README with links', 'Pick the next three items from the watch list'] });
      continue;
    }
    if (!inPhase.length) {
      weeks.push({ week: w, startDate: iso(start), focus: 'Build a project that uses what you learned', hours: input.weeklyHours, tasks: ['Build or extend one portfolio project in your target domain', 'Write tests and a README with results'] });
      continue;
    }
    const [a, b] = PHASE_WEEKS[phase];
    const span = b - a + 1;
    const slot = Math.min(inPhase.length - 1, Math.floor(((w - a) / span) * inPhase.length));
    const step = inPhase[slot];
    const tasks = stepTasks(step.opportunity);
    // Weeks this step owns inside its phase, and this week's position among them.
    const owned = Array.from({ length: span }, (_, k) => a + k).filter(
      (wk) => Math.min(inPhase.length - 1, Math.floor(((wk - a) / span) * inPhase.length)) === slot,
    );
    const pos = owned.indexOf(w);
    const isLast = pos === owned.length - 1;
    const perWeek = Math.max(1, Math.ceil(tasks.length / owned.length));
    const mine = tasks.slice(pos * perWeek, pos * perWeek + perWeek);
    const weekTasks = mine.length
      ? mine
      : [`Practise and build with what you learned for ${step.opportunity.name}`];
    if (isLast) weekTasks.push('Save the proof: certificate link, submission, PR or result page');
    const closes = parse(step.window?.closes);
    const daysLeft = closes ? (closes.getTime() - start.getTime()) / DAY : Infinity;
    const due = closes && daysLeft >= 0 && daysLeft <= 7
      ? [`Deadline this week: ${step.window!.label} closes ${step.window!.closes}`]
      : [];
    weeks.push({ week: w, startDate: iso(start), focus: step.opportunity.name, hours: input.weeklyHours, tasks: [...due, ...weekTasks] });
  }

  const knownFeeTotalInr = steps.reduce((t, s) => t + (s.feeInr ?? 0), 0);
  const unknownFeeCount = steps.filter((s) => s.feeInr == null).length;

  const horizon = input.today.getTime() + 120 * DAY;
  const deadlines = catalogue
    .filter((o) => role.domains.some((d) => o.category.includes(d)))
    .map((o) => ({ o, w: nextWindow(o, input.today) }))
    .map(({ o, w }) => ({ opportunity: o, window: w!, date: w?.closes ?? w?.date ?? w?.opens ?? '' }))
    .filter((x) => {
      const d = parse(x.date);
      return Boolean(x.window && d && d.getTime() >= input.today.getTime() && d.getTime() <= horizon);
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 8);

  const notes = [
    'A credential supports your resume; recruiters still look for projects with code, tests and results.',
    ...(unknownFeeCount ? [`${unknownFeeCount} item(s) do not publish a fee here: check the official page before you budget.`] : []),
    ...(steps.length < 3 ? ['Few items fit these filters: widen the budget or weekly hours to see more.'] : []),
  ];

  return { role, steps, weeks, knownFeeTotalInr, unknownFeeCount, deadlines, notes };
}
