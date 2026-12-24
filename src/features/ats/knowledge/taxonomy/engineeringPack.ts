// ============================================================
// Engineering skills for every branch: mechanical, civil, electrical, chip design, chemical and more.
// The list is data (engineeringPack.json, made by scripts/engine-pack/import.py from job posts, GATE and
// AICTE topics, O*NET and ESCO). This file only loads it and splits older bundles, because knowing
// HyperMesh does not prove Abaqus.
// ============================================================
import type { TaxonomyCategory, TaxonomySkill } from './types';
import pack from './engineeringPack.json';

interface PackRow {
  id: string;
  canonical: string;
  category: string;
  aliases: string[];
  branches: string[];
  /** Adds names to a skill the engine already had. */
  adds?: boolean;
  implies?: string[];
}
const ROWS = pack as PackRow[];

/** Names that really belong to two skills. Both keep them and src/config/riskyNames.ts tells them apart. */
const SHARED_NAMES: ReadonlySet<string> = new Set([
  'eda', 'rtl', 'cdc', 'rca', 'relay', 'soc', 'ppc', 'transformers', 'sem', 'scm', 'ba', 'incident response', 'disaster recovery', 'threat detection',
  'kanban', 'stateflow', 'architectural design',
]);

/** Older bundles whose name joined different tools: they keep one tool and the pack carries the rest. */
const RENAMED: Readonly<Record<string, string>> = {
  staad_pro: 'STAAD.Pro',
  abaqus: 'Abaqus',
  revit_bim: 'Autodesk Revit',
  ansys: 'ANSYS',
  cfd_fluent: 'Computational Fluid Dynamics (CFD)',
  civil_3d: 'AutoCAD Civil 3D',
  project_planning_eng: 'Construction Project Planning',
  pcb_design: 'PCB Design',
  cnc_manufacturing: 'CNC Machining',
  microcontrollers: 'Microcontrollers',
};

const owner = new Map<string, string>();
for (const r of ROWS) for (const a of [r.canonical, ...r.aliases]) if (!owner.has(a.toLowerCase())) owner.set(a.toLowerCase(), r.id);

export const ENGINEERING_SKILL_IDS: ReadonlySet<string> = new Set(ROWS.filter((r) => !r.adds).map((r) => r.id));
export const ENGINEERING_BRANCHES: ReadonlyMap<string, readonly string[]> = new Map(ROWS.map((r) => [r.id, r.branches]));

const SOFTWARE_BRANCHES = new Set(['CS', 'AI', 'SEC', 'MBL']);
/** Skills of plants, sites, labs and boards, as against code. */
export function isPhysicalEngineering(id: string): boolean {
  const branches = ENGINEERING_BRANCHES.get(id);
  return Boolean(branches?.length) && !branches!.some((b) => SOFTWARE_BRANCHES.has(b));
}

/** Wider skill -> the specific ones that show it: Abaqus work is finite element work, KiCad work is PCB design. */
export const SHOWN_BY: ReadonlyMap<string, readonly string[]> = (() => {
  const out = new Map<string, string[]>();
  for (const r of ROWS) for (const parent of r.implies ?? []) out.set(parent, [...(out.get(parent) ?? []), r.id]);
  return out;
})();

export const ENGINEERING_SKILLS: TaxonomySkill[] = ROWS.map((r) => ({
  id: r.id,
  canonical: RENAMED[r.id] ?? r.canonical,
  category: r.category as TaxonomyCategory,
  aliases: r.aliases,
  implies: r.implies,
  weight: 4,
}));

/** An older skill without the names the pack now owns. */
export function withoutPackNames(skill: TaxonomySkill): TaxonomySkill {
  const mine = (name: string) => {
    const key = name.toLowerCase();
    const o = owner.get(key);
    return o === undefined || o === skill.id || SHARED_NAMES.has(key);
  };
  const canonical = RENAMED[skill.id] ?? skill.canonical;
  const aliases = (skill.aliases ?? []).filter((a) => mine(a) && !(RENAMED[skill.id] && a === skill.canonical));
  return { ...skill, canonical, aliases };
}
