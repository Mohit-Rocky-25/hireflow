// ============================================================
// HireFlow V5.1 — Module 1: Declarative Knowledge Pack Loader
// Loads and Zod-validates the 9 V5 config/skills/*.json packs
// in a Node + Browser safe way (static JSON imports, no import.meta.glob)
// and supports registering additional declarative packs at runtime.
// ============================================================

import { z } from 'zod';
import dataMlPack from '../../../../../config/skills/data-ml.json';
import devopsCloudPack from '../../../../../config/skills/devops-cloud.json';
import embeddedPack from '../../../../../config/skills/embedded.json';
import frontendPack from '../../../../../config/skills/frontend.json';
import generalPack from '../../../../../config/skills/general.json';
import mobilePack from '../../../../../config/skills/mobile.json';
import qaPack from '../../../../../config/skills/qa.json';
import securityPack from '../../../../../config/skills/security.json';
import softwarePack from '../../../../../config/skills/software.json';

export const LegacySkillPackEntrySchema = z.object({
  id: z.string().min(1),
  canonicalName: z.string().min(1),
  aliases: z.array(z.string()).min(1),
  category: z.string().min(1),
  related: z.array(z.string()).default([]),
  prerequisites: z.array(z.string()).default([]),
  ambiguousWith: z.array(z.string()).default([]),
  matchMode: z.enum(['exact-token', 'phrase', 'case-sensitive', 'context-required']).default('exact-token'),
});

export type LegacySkillPackEntry = z.infer<typeof LegacySkillPackEntrySchema>;

export const DeclarativeSkillRelationshipSchema = z.object({
  targetId: z.string().min(1),
  type: z.enum([
    'EXACT_ALIAS',
    'TRUE_EQUIVALENT',
    'EXPLICIT_ALTERNATIVE',
    'SUBSKILL_OF',
    'PREREQUISITE_OF',
    'COMPLEMENTARY_TO',
    'RELATED_TO',
    'CONFLICTS_WITH',
  ]),
  confidence: z.number().min(0).max(1).default(0.85),
  reason: z.string().optional(),
});

export const DeclarativeSkillEntrySchema = z.object({
  id: z.string().min(1),
  canonicalName: z.string().min(1),
  domain: z.string().min(1),
  skillFamily: z.string().min(1).default('general'),
  aliases: z.array(z.string()).default([]),
  acronyms: z.array(z.string()).default([]),
  deprecatedNames: z.array(z.string()).default([]),
  versionTags: z.array(z.string()).default([]),
  matchMode: z.enum(['exact-token', 'phrase', 'case-sensitive', 'context-required']).default('exact-token'),
  contextHints: z.array(z.string()).default([]),
  ambiguousWith: z.array(z.string()).default([]),
  relationships: z.array(DeclarativeSkillRelationshipSchema).default([]),
  governanceStatus: z.enum(['APPROVED', 'PROVISIONAL', 'DEPRECATED']).default('APPROVED'),
});

export const DeclarativeKnowledgePackSchema = z.object({
  packId: z.string().min(1),
  packVersion: z.string().min(1),
  domain: z.string().min(1),
  skills: z.array(DeclarativeSkillEntrySchema).min(1),
});

export type DeclarativeSkillEntry = z.infer<typeof DeclarativeSkillEntrySchema>;
export type DeclarativeKnowledgePack = z.infer<typeof DeclarativeKnowledgePackSchema>;

export interface LoadedLegacyPackResult {
  packName: string;
  entries: LegacySkillPackEntry[];
  errors: string[];
}

const RAW_CONFIG_SKILL_PACKS: ReadonlyArray<{ packName: string; raw: unknown }> = [
  { packName: 'data-ml.json', raw: dataMlPack },
  { packName: 'devops-cloud.json', raw: devopsCloudPack },
  { packName: 'embedded.json', raw: embeddedPack },
  { packName: 'frontend.json', raw: frontendPack },
  { packName: 'general.json', raw: generalPack },
  { packName: 'mobile.json', raw: mobilePack },
  { packName: 'qa.json', raw: qaPack },
  { packName: 'security.json', raw: securityPack },
  { packName: 'software.json', raw: softwarePack },
];

export function loadValidatedLegacySkillPacks(): LoadedLegacyPackResult[] {
  const results: LoadedLegacyPackResult[] = [];
  for (const { packName, raw } of RAW_CONFIG_SKILL_PACKS) {
    const parsed = z.array(LegacySkillPackEntrySchema).safeParse(raw);
    if (!parsed.success) {
      results.push({
        packName,
        entries: [],
        errors: parsed.error.issues.map(i => `${packName} [${i.path.join('.')}]: ${i.message}`),
      });
    } else {
      results.push({
        packName,
        entries: parsed.data,
        errors: [],
      });
    }
  }
  return results;
}
