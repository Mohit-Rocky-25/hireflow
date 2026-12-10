// ============================================================
// Career trajectory data — derived only from HireFlow's own datasets, never invented.
//   • Role ladders: 908 role profiles (careers-core PLATFORM_ROLES) grouped by role family and
//     step (entry → mid → senior → staff/lead). Skills at a step = how many of those real role
//     profiles list each competency.
//   • Pay at a step: company engineering ladders (data/careerLadders) in the same equivalence
//     group, using only levels whose sources pass sourceQuality (page-sourced or crowd-sourced).
//     HireFlow estimates are never mixed into these figures.
//   • Switch paths: compare two families' competency profiles (what carries over, what to add).
// Every figure carries the counts it rests on, so the UI can say "based on N roles at M companies".
// ============================================================

import { PLATFORM_ROLES } from '@/careers-core/data/roles';
import { PLATFORM_COMPETENCIES } from '@/careers-core/data/competencies';
import { ALL_COMPANY_LADDERS, EQUIVALENCE_GROUPS } from '@/data/careerLadders';
import type { CareerLevel, CompanyLadder, SourceReference } from '@/data/careerLadders/types';
import { classifyLadderSources, type LadderSourceQuality } from './sourceQuality';

export type StepIndex = 0 | 1 | 2 | 3;

export const STEPS: { index: StepIndex; label: string; group: string }[] = [
  { index: 0, label: 'Entry', group: 'L3_ENTRY' },
  { index: 1, label: 'Mid-level', group: 'L4_MID' },
  { index: 2, label: 'Senior', group: 'L5_SENIOR' },
  { index: 3, label: 'Staff / Lead', group: 'L6_STAFF' },
];

export interface FamilyMeta {
  id: string;
  label: string;
  short: string;
  blurb: string;
}

export const FAMILIES: FamilyMeta[] = [
  { id: 'sde-product', label: 'Software engineer (product)', short: 'Software engineer', blurb: 'Builds and runs product features and backend systems.' },
  { id: 'data-ml', label: 'Data and machine learning', short: 'Data / ML', blurb: 'Turns data into analysis, models and ML features.' },
  { id: 'devops-cloud', label: 'DevOps and cloud', short: 'DevOps / cloud', blurb: 'Keeps systems deployed, scalable and reliable.' },
  { id: 'mobile', label: 'Mobile engineer', short: 'Mobile', blurb: 'Builds Android and iOS apps.' },
  { id: 'security', label: 'Security engineer', short: 'Security', blurb: 'Finds and fixes weaknesses in systems and code.' },
  { id: 'qa-test', label: 'QA and test engineer', short: 'QA / test', blurb: 'Tests software and automates quality checks.' },
  { id: 'analyst-fintech', label: 'Analyst (fintech and finance)', short: 'Analyst', blurb: 'Works with data and stakeholders in financial products.' },
  { id: 'embedded-firmware', label: 'Embedded and firmware', short: 'Embedded', blurb: 'Writes software that runs on devices and hardware.' },
];

export function familyMeta(id: string): FamilyMeta | undefined {
  return FAMILIES.find((f) => f.id === id);
}

export function competencyName(id: string): string {
  return PLATFORM_COMPETENCIES[id]?.name ?? id;
}

/** Reads a role's free-text level ("SDE-2", "Senior", "ICT3/4") as a step; managers are left out. */
export function levelToStep(level: string): StepIndex | null {
  const first = (level || '').split('/')[0].trim().toLowerCase();
  if (!first) return null;
  if (/manager|\bvp\b|director/.test(first)) return null;
  if (/principal|staff|lead|architect|senior\+|\bl6|\bl7|\be6|ict5|distinguished/.test(first)) return 3;
  if (/senior|sde-?3|\bl5|\be5|ict4|mid-senior/.test(first)) return 2;
  if (/mid|sde-?2|\bl4|\be4|ict3|junior-mid|\bmts\b/.test(first)) return 1;
  if (/entry|associate|junior|sde-?1|\bl3|\be3|ict2|graduate|fresher/.test(first)) return 0;
  return null;
}

type Role = (typeof PLATFORM_ROLES)[number];

const ROLES_BY_FAMILY = new Map<string, Role[]>();
for (const r of PLATFORM_ROLES) {
  const list = ROLES_BY_FAMILY.get(r.roleFamily) ?? [];
  list.push(r);
  ROLES_BY_FAMILY.set(r.roleFamily, list);
}

const LADDER_BY_ID = new Map<string, CompanyLadder>();
for (const l of ALL_COMPANY_LADDERS) LADDER_BY_ID.set(l.id.toLowerCase(), l);

export function levelQuality(level: CareerLevel): LadderSourceQuality {
  if (level.confidence === 'estimate') return 'needs-recheck';
  return classifyLadderSources(level.sources);
}

export function isSourcedLevel(level: CareerLevel): boolean {
  return levelQuality(level) !== 'needs-recheck';
}

export interface SkillShare {
  id: string;
  name: string;
  roles: number;
  share: number; // 0..1 of roles at this step listing the competency
}

export interface PayBand {
  p25: number;
  p50: number;
  p75: number;
  companies: number;
  sources: SourceReference[];
  latest: string;
}

export interface LadderStep {
  step: (typeof STEPS)[number];
  roles: number;
  companies: number;
  exampleTitles: string[];
  skills: SkillShare[];
  yoe: string;
  pay: PayBand | null;
}

function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

function quantile(nums: number[], q: number): number {
  const s = [...nums].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return Math.round(s[lo] + (s[hi] - s[lo]) * (pos - lo));
}

/** Sourced pay for one equivalence group across a set of companies (one value per company). */
export function payForGroup(group: string, companyIds: Iterable<string>): PayBand | null {
  const p50s: number[] = [];
  const sources: SourceReference[] = [];
  let latest = '';
  const seen = new Set<string>();
  for (const cid of companyIds) {
    const key = cid.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const ladder = LADDER_BY_ID.get(key);
    const level = ladder?.levels.find((l) => l.track === 'SWE' && l.equivalenceGroup === group && isSourcedLevel(l));
    if (!level) continue;
    p50s.push(level.comp.total.p50);
    for (const s of level.sources) if (!sources.some((x) => x.name === s.name)) sources.push(s);
    if (level.lastVerified > latest) latest = level.lastVerified;
  }
  if (p50s.length < 3) return null; // too few companies to say anything honest
  return {
    p25: quantile(p50s, 0.25),
    p50: median(p50s),
    p75: quantile(p50s, 0.75),
    companies: p50s.length,
    sources: sources.slice(0, 4),
    latest,
  };
}

function skillShares(roles: Role[]): SkillShare[] {
  const counts = new Map<string, number>();
  for (const r of roles) for (const k of Object.keys(r.competencies || {})) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts.entries()]
    .map(([id, n]) => ({ id, name: competencyName(id), roles: n, share: roles.length ? n / roles.length : 0 }))
    .sort((a, b) => b.share - a.share);
}

/** The ladder for one role family: one entry per step that has real role profiles. */
export function roleLadder(familyId: string): LadderStep[] {
  const roles = ROLES_BY_FAMILY.get(familyId) ?? [];
  return STEPS.map((step) => {
    const atStep = roles.filter((r) => levelToStep(r.level) === step.index);
    const companyIds = new Set(atStep.map((r) => r.companyId));
    const titles = [...new Set(atStep.map((r) => r.title))].slice(0, 4);
    const eq = (EQUIVALENCE_GROUPS as Record<string, { typicalYoeRange?: string }>)[step.group];
    return {
      step,
      roles: atStep.length,
      companies: companyIds.size,
      exampleTitles: titles,
      skills: skillShares(atStep).slice(0, 8),
      yoe: eq?.typicalYoeRange ?? '',
      pay: payForGroup(step.group, companyIds),
    };
  });
}

export function familyRoleCount(familyId: string): number {
  return ROLES_BY_FAMILY.get(familyId)?.length ?? 0;
}

export interface SwitchPath {
  from: FamilyMeta;
  to: FamilyMeta;
  carryOver: { id: string; name: string; fromShare: number; toShare: number }[];
  toAdd: { id: string; name: string; toShare: number }[];
  overlap: number; // 0..1, share of the target's core skills you already have
  fromRoles: number;
  toRoles: number;
}

const CORE = 0.3; // listed in at least 30% of a family's roles
const RARE = 0.15;

export function switchPath(fromId: string, toId: string): SwitchPath | null {
  const from = familyMeta(fromId);
  const to = familyMeta(toId);
  if (!from || !to || fromId === toId) return null;
  const a = new Map(skillShares(ROLES_BY_FAMILY.get(fromId) ?? []).map((s) => [s.id, s.share]));
  const bList = skillShares(ROLES_BY_FAMILY.get(toId) ?? []);
  const coreB = bList.filter((s) => s.share >= CORE);
  const carryOver = coreB
    .filter((s) => (a.get(s.id) ?? 0) >= CORE)
    .map((s) => ({ id: s.id, name: s.name, fromShare: a.get(s.id) ?? 0, toShare: s.share }));
  const toAdd = coreB
    .filter((s) => (a.get(s.id) ?? 0) < RARE)
    .map((s) => ({ id: s.id, name: s.name, toShare: s.share }));
  return {
    from,
    to,
    carryOver,
    toAdd,
    overlap: coreB.length ? carryOver.length / coreB.length : 0,
    fromRoles: familyRoleCount(fromId),
    toRoles: familyRoleCount(toId),
  };
}

/** Keywords that identify a competency inside brief skills or a resume's skill list. */
export function competencyKeywords(id: string): string[] {
  const c = PLATFORM_COMPETENCIES[id];
  return c ? [c.name.toLowerCase(), ...c.keywords.map((k) => k.toLowerCase())] : [id];
}

/** Guess a role family from a job title (used for "My trajectory"); null when unclear. */
export function familyFromTitle(title: string): string | null {
  const t = (title || '').toLowerCase();
  if (/devops|sre|site reliability|cloud|platform engineer|infrastructure/.test(t)) return 'devops-cloud';
  if (/data scien|machine learning|\bml\b|\bai\b|data engineer|analytics engineer|data analyst/.test(t)) return 'data-ml';
  if (/android|ios|mobile|flutter|react native/.test(t)) return 'mobile';
  if (/security|appsec|penetration|soc analyst/.test(t)) return 'security';
  if (/\bqa\b|test|sdet|quality/.test(t)) return 'qa-test';
  if (/embedded|firmware|vlsi|hardware/.test(t)) return 'embedded-firmware';
  if (/business analyst|financial analyst|risk analyst|analyst/.test(t)) return 'analyst-fintech';
  if (/engineer|developer|sde|swe|programmer|full.?stack|backend|frontend/.test(t)) return 'sde-product';
  return null;
}

// ---- Company ladders ------------------------------------------------------------------------

export interface LadderRow {
  group: string;
  levelCode: string;
  title: string;
  yoe: string;
  p25: number;
  p50: number;
  p75: number;
  quality: LadderSourceQuality;
  source: SourceReference | null;
  lastVerified: string;
}

export function companyLadderRows(companyId: string): LadderRow[] {
  const ladder = LADDER_BY_ID.get(companyId.toLowerCase());
  if (!ladder) return [];
  const order = (g: string) => (EQUIVALENCE_GROUPS as Record<string, { order: number }>)[g]?.order ?? 99;
  return ladder.levels
    .filter((l) => l.track === 'SWE')
    .sort((a, b) => order(a.equivalenceGroup) - order(b.equivalenceGroup) || a.yoeTypicalMin - b.yoeTypicalMin)
    .map((l) => ({
      group: l.equivalenceGroup,
      levelCode: l.levelCode,
      title: l.title,
      yoe: `${l.yoeTypicalMin}–${l.yoeTypicalMax} yrs`,
      p25: l.comp.total.p25,
      p50: l.comp.total.p50,
      p75: l.comp.total.p75,
      quality: levelQuality(l),
      source: l.sources[0] ?? null,
      lastVerified: l.lastVerified,
    }));
}

export interface LadderCompany {
  id: string;
  name: string;
  segment: string;
  sourced: boolean;
}

export const LADDER_COMPANIES: LadderCompany[] = ALL_COMPANY_LADDERS.map((l) => ({
  id: l.id,
  name: l.name,
  segment: l.marketSegment,
  sourced: l.levels.some((lv) => lv.track === 'SWE' && isSourcedLevel(lv)),
})).sort((a, b) => Number(b.sourced) - Number(a.sourced) || a.name.localeCompare(b.name));

/** ₹ in lakhs per year, e.g. 3930000 → "₹39.3 L". */
export function lakhs(rupees: number): string {
  const l = rupees / 100000;
  return `₹${l >= 100 ? Math.round(l) : l.toFixed(1).replace(/\.0$/, '')} L`;
}

export const QUALITY_LABEL: Record<LadderSourceQuality, string> = {
  'page-sourced': 'Sourced',
  'crowdsourced-estimate': 'Crowd-sourced',
  'needs-recheck': 'HireFlow estimate',
};
