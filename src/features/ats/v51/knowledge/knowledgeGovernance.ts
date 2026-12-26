// ============================================================
// HireFlow V5.1 — Module 1: Unified Governed Knowledge Graph
// Federates:
//   1. src/features/ats/knowledge/taxonomy/ (325 skills)
//   2. src/features/ats/knowledge/ontology/ (38 competency nodes)
//   3. config/skills/*.json (9 declarative V5 skill packs, 74 entries)
//   4. src/features/ats/knowledge/roles.json (ROLE_TYPICAL context only)
//   5. Runtime declarative KnowledgePacks
// Enforces canonical uniqueness, collision diagnostics, centralized
// relationship policy, provisional concept governance, and versioned caching.
// ============================================================

import { ALL_TAXONOMY_SKILLS, verifyAmbiguityGuard } from '../../knowledge/taxonomy';
import { resolveCompetency, ONTOLOGY_BY_ID } from '../../knowledge/ontology';
import rolesData from '../../knowledge/roles.json';
import {
  KnowledgeImpactReport,
  KnowledgeRecord,
  KnowledgeRecordSchema,
  KnowledgeRelationshipType,
  SourceLocationSpan,
} from '../types';
import { MODULE10_DECLARATIVE_PACKS } from './domainKnowledgePacks';
import {
  DeclarativeKnowledgePack,
  DeclarativeKnowledgePackSchema,
  LegacySkillPackEntry,
  loadValidatedLegacySkillPacks,
} from './knowledgePackLoader';
import {
  evaluateRelationshipPolicy,
  RelationshipValidationDiagnostics,
  validateRelationshipGraph,
} from './relationshipPolicy';

export const KNOWLEDGE_BASE_VERSION = 'v5.1.1-kb-unified';
export const ONTOLOGY_VERSION = 'v5.1.0-ontology';

const CASE_OR_CONTEXT_SENSITIVE_ALIASES = new Map<string, string[]>([
  ['can', ['CAN Bus', 'Controller Area Network', 'I2C', 'SPI', 'UART', 'embedded', 'automotive', 'ECU', 'firmware']],
  ['go', ['Golang', 'GoLang', 'Go ', 'programming', 'backend', 'microservices', 'Goroutines']],
  ['c', ['C/C++', 'C language', 'C programming', 'embedded', 'POSIX', 'GCC']],
  ['r', ['R programming', 'RStudio', 'CRAN', 'ggplot', 'tidyverse', 'statistical']],
  ['rust', ['Rust', 'Cargo', 'systems programming', 'ownership']],
  ['swift', ['Swift', 'iOS', 'Xcode', 'SwiftUI', 'Cocoa']],
  ['excel', ['Microsoft Excel', 'MS Excel', 'spreadsheets', 'VBA', 'pivot tables', 'VLOOKUP']],
  ['git', ['Git', 'GitHub', 'GitLab', 'Bitbucket', 'version control']],
  ['rest', ['REST API', 'RESTful', 'HTTP', 'GraphQL', 'JSON', 'rest service', 'rest web']],
]);

export interface GovernedSkillResolution {
  canonical_skill_id: string;
  canonical_name: string;
  matched_alias: string;
  relationship_type: KnowledgeRelationshipType;
  confidence: number;
  is_provisional: boolean;
  knowledge_version: string;
  requires_review: boolean;
  deprecated_alias_used?: boolean;
}

export interface CanonicalSkillIndexEntry {
  id: string;
  canonical: string;
  domain: string;
  skillFamily: string;
  aliases: string[];
  deprecatedNames: string[];
  matchMode: 'exact-token' | 'phrase' | 'case-sensitive' | 'context-required';
  contextHints: string[];
  sources: string[];
  governanceStatus: 'APPROVED' | 'PROVISIONAL' | 'DEPRECATED';
}

export interface AliasPairIndexEntry {
  alias: string;
  id: string;
  canonical: string;
  isCanonical: boolean;
}

export interface ProvisionalConceptRecord {
  provisional_id: string;
  raw_term: string;
  normalized_term: string;
  proposed_domain: string;
  source_location?: SourceLocationSpan;
  evaluation_id?: string;
  candidate_id?: string;
  resolution_status: 'UNMAPPED' | 'NEEDS_REVIEW' | 'PROMOTED' | 'MERGED_TO_EXISTING';
  promotion_status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  promoted_canonical_id?: string;
}

export interface CollisionRecord {
  kind: 'DUPLICATE_ID' | 'DUPLICATE_CANONICAL_NAME' | 'ALIAS_COLLISION' | 'PACK_ID_RECONCILED' | 'CROSS_DOMAIN_HOMONYM';
  key: string;
  sources: string[];
  resolution: string;
}

export interface RegistryDiagnostics {
  version: string;
  sourcesLoaded: {
    taxonomySkills: number;
    ontologyNodes: number;
    legacySkillPacks: number;
    legacySkillPackEntries: number;
    roleContextEntries: number;
    customPacks: string[];
  };
  counts: {
    canonicalSkills: number;
    totalAliases: number;
    totalKnowledgeRecords: number;
    relationshipsByType: Record<string, number>;
    provisionalConcepts: number;
  };
  collisions: CollisionRecord[];
  relationshipValidation: RelationshipValidationDiagnostics;
  packLoadErrors: string[];
}

export class KnowledgeGovernanceRegistry {
  private version: string;
  private readonly records: KnowledgeRecord[] = [];
  private readonly customRoleTypicalAdditions = new Map<string, string[]>();
  private readonly canonicalMap = new Map<string, CanonicalSkillIndexEntry>();
  private readonly canonicalNameToId = new Map<string, string>();
  private readonly aliasToIds = new Map<string, Set<string>>();
  private readonly deprecatedAliasToId = new Map<string, string>();
  private readonly collisions: CollisionRecord[] = [];
  private readonly packLoadErrors: string[] = [];
  private readonly customPacksLoaded: string[] = [];
  private readonly provisionalConcepts = new Map<string, ProvisionalConceptRecord>();
  private sortedAliasPairsCache: AliasPairIndexEntry[] | null = null;
  private compiledAliasMatchersCache: Array<{
    entry: AliasPairIndexEntry;
    aliasLower: string;
    isAscii: boolean;
    isSingleToken: boolean;
    regex: RegExp;
  }> | null = null;
  private legacyPackEntryCount = 0;
  private legacyPackCount = 0;

  constructor(version: string = KNOWLEDGE_BASE_VERSION) {
    this.version = version;
    this.bootstrapFromExistingKnowledge();
  }

  private indexSkillAliases(entry: CanonicalSkillIndexEntry): void {
    const allTerms = [entry.canonical, ...entry.aliases];
    for (const term of allTerms) {
      const lower = term.trim().toLowerCase();
      if (!lower) continue;
      let set = this.aliasToIds.get(lower);
      if (!set) {
        set = new Set<string>();
        this.aliasToIds.set(lower, set);
      }
      if (set.size > 0 && !set.has(entry.id)) {
        this.collisions.push({
          kind: 'ALIAS_COLLISION',
          key: lower,
          sources: [...Array.from(set), entry.id],
          resolution: `Shared alias "${lower}" retained with ambiguity/context guard across [${[...Array.from(set), entry.id].join(', ')}].`,
        });
      }
      set.add(entry.id);
    }
    for (const dep of entry.deprecatedNames) {
      const lower = dep.trim().toLowerCase();
      if (lower && !this.deprecatedAliasToId.has(lower)) {
        this.deprecatedAliasToId.set(lower, entry.id);
      }
    }
    this.sortedAliasPairsCache = null;
  }

  private mergeIntoCanonicalSkill(
    targetId: string,
    aliasesToAdd: string[],
    sourceTag: string,
    opts?: {
      contextHints?: string[];
      matchMode?: CanonicalSkillIndexEntry['matchMode'];
      deprecatedNames?: string[];
    }
  ): void {
    const existing = this.canonicalMap.get(targetId);
    if (!existing) return;
    const seenLower = new Set([existing.canonical.toLowerCase(), ...existing.aliases.map(a => a.toLowerCase())]);
    const added: string[] = [];
    for (const a of aliasesToAdd) {
      const trimmed = a.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      const canonicalOwner = this.canonicalNameToId.get(lower);
      if (canonicalOwner && canonicalOwner !== targetId) {
        this.collisions.push({
          kind: 'ALIAS_COLLISION',
          key: lower,
          sources: [canonicalOwner, targetId, sourceTag],
          resolution: `Alias "${trimmed}" from ${sourceTag} collides with canonical skill "${canonicalOwner}"; retained exclusively for "${canonicalOwner}".`,
        });
        continue;
      }
      if (!seenLower.has(lower)) {
        seenLower.add(lower);
        existing.aliases.push(trimmed);
        added.push(trimmed);
      }
    }
    if (opts?.contextHints) {
      const hintSet = new Set(existing.contextHints.map(h => h.toLowerCase()));
      for (const h of opts.contextHints) {
        if (h.trim() && !hintSet.has(h.trim().toLowerCase())) {
          existing.contextHints.push(h.trim());
          hintSet.add(h.trim().toLowerCase());
        }
      }
    }
    if (opts?.deprecatedNames) {
      const depSet = new Set(existing.deprecatedNames.map(d => d.toLowerCase()));
      for (const d of opts.deprecatedNames) {
        if (d.trim() && !depSet.has(d.trim().toLowerCase())) {
          existing.deprecatedNames.push(d.trim());
          depSet.add(d.trim().toLowerCase());
        }
      }
    }
    if (opts?.matchMode && (opts.matchMode === 'case-sensitive' || opts.matchMode === 'context-required')) {
      existing.matchMode = opts.matchMode;
    }
    if (!existing.sources.includes(sourceTag)) {
      existing.sources.push(sourceTag);
    }
    if (added.length > 0 || (opts?.deprecatedNames && opts.deprecatedNames.length > 0)) {
      this.indexSkillAliases(existing);
    }
    const kbRec = this.records.find(r => r.domain === 'CANONICAL_SKILL_REGISTRY' && r.canonical_skill_id === targetId);
    if (kbRec) {
      kbRec.aliases = [...existing.aliases];
      kbRec.context_hints = [...existing.contextHints];
      if (existing.matchMode === 'case-sensitive' || existing.matchMode === 'context-required') {
        kbRec.requires_case_sensitive_alias = true;
      }
    }
  }

  private addCanonicalSkill(entry: CanonicalSkillIndexEntry): void {
    const lowerName = entry.canonical.trim().toLowerCase();
    if (this.canonicalMap.has(entry.id)) {
      this.collisions.push({
        kind: 'DUPLICATE_ID',
        key: entry.id,
        sources: [...this.canonicalMap.get(entry.id)!.sources, ...entry.sources],
        resolution: `Merged aliases/hints into existing canonical ID "${entry.id}".`,
      });
      this.mergeIntoCanonicalSkill(entry.id, entry.aliases, entry.sources[0] || 'merged', {
        contextHints: entry.contextHints,
        matchMode: entry.matchMode,
        deprecatedNames: entry.deprecatedNames,
      });
      return;
    }

    const existingByName = this.canonicalNameToId.get(lowerName);
    if (existingByName && existingByName !== entry.id) {
      this.collisions.push({
        kind: 'DUPLICATE_CANONICAL_NAME',
        key: entry.canonical,
        sources: [existingByName, entry.id],
        resolution: `Canonical name "${entry.canonical}" mapped to existing ID "${existingByName}" instead of creating duplicate "${entry.id}".`,
      });
      this.mergeIntoCanonicalSkill(existingByName, [entry.id, ...entry.aliases], entry.sources[0] || 'merged', {
        contextHints: entry.contextHints,
        matchMode: entry.matchMode,
        deprecatedNames: entry.deprecatedNames,
      });
      return;
    }

    this.canonicalMap.set(entry.id, entry);
    this.canonicalNameToId.set(lowerName, entry.id);
    this.indexSkillAliases(entry);

    const hasSensitiveAlias =
      entry.matchMode === 'case-sensitive' ||
      entry.matchMode === 'context-required' ||
      entry.aliases.some(a => CASE_OR_CONTEXT_SENSITIVE_ALIASES.has(a.toLowerCase()));

    this.records.push(
      KnowledgeRecordSchema.parse({
        knowledge_id: `kb_skill_${entry.id}`,
        domain: 'CANONICAL_SKILL_REGISTRY',
        canonical_skill_id: entry.id,
        canonical_name: entry.canonical,
        aliases: entry.aliases,
        relationship_type: 'EXACT_ALIAS',
        source_reference: entry.sources[0] || 'taxonomy',
        relationship_confidence: 1.0,
        applicable_scope: 'global',
        role_family: entry.skillFamily || entry.domain,
        review_status: entry.governanceStatus === 'PROVISIONAL' ? 'PENDING_REVIEW' : entry.governanceStatus === 'DEPRECATED' ? 'DEPRECATED' : 'APPROVED',
        knowledge_version: this.version,
        valid_from: '2026-01-01T00:00:00.000Z',
        valid_until: null,
        change_reason: `Federated from ${entry.sources.join(', ')}`,
        requires_case_sensitive_alias: hasSensitiveAlias,
        context_hints: entry.contextHints,
      })
    );
  }

  private resolveReconciliationTargetId(packEntry: LegacySkillPackEntry): string | null {
    if (this.canonicalMap.has(packEntry.id)) return packEntry.id;
    const underscored = packEntry.id.replace(/-/g, '_');
    if (this.canonicalMap.has(underscored)) return underscored;
    const byName = this.canonicalNameToId.get(packEntry.canonicalName.trim().toLowerCase());
    if (byName) return byName;
    for (const a of packEntry.aliases) {
      const matchedSet = this.aliasToIds.get(a.trim().toLowerCase());
      if (matchedSet && matchedSet.size === 1) {
        return Array.from(matchedSet)[0];
      }
    }
    return null;
  }

  private addRelationshipRecordIfAbsent(params: {
    sourceId: string;
    targetId: string;
    relType: KnowledgeRelationshipType;
    sourceRef: string;
    confidence: number;
    scope?: string;
    roleFamily?: string;
    reason?: string;
  }): void {
    const knowledgeId = `kb_rel_${params.sourceId}_${params.relType}_${params.targetId}`;
    if (this.records.some(r => r.knowledge_id === knowledgeId)) return;
    const sourceEntry = this.canonicalMap.get(params.sourceId);
    this.records.push(
      KnowledgeRecordSchema.parse({
        knowledge_id: knowledgeId,
        domain: 'SKILL_RELATIONSHIP_GRAPH',
        canonical_skill_id: params.sourceId,
        canonical_name: sourceEntry?.canonical || params.sourceId,
        aliases: sourceEntry?.aliases || [],
        relationship_type: params.relType,
        target_skill_id: params.targetId,
        source_reference: params.sourceRef,
        relationship_confidence: params.confidence,
        applicable_scope: params.scope || 'global',
        role_family: params.roleFamily || sourceEntry?.domain || 'general',
        review_status: 'APPROVED',
        knowledge_version: this.version,
        valid_from: '2026-01-01T00:00:00.000Z',
        valid_until: null,
        change_reason: params.reason || `Relationship from ${params.sourceRef}`,
        requires_case_sensitive_alias: false,
        context_hints: [],
      })
    );
  }

  private bootstrapFromExistingKnowledge(): void {
    const validFrom = '2026-01-01T00:00:00.000Z';

    // 1. Primary Taxonomy (325 federated skills)
    for (const skill of ALL_TAXONOMY_SKILLS) {
      const matchMode: CanonicalSkillIndexEntry['matchMode'] = skill.ambiguous
        ? skill.contextHints && skill.contextHints.length > 0
          ? 'context-required'
          : 'case-sensitive'
        : 'exact-token';
      this.addCanonicalSkill({
        id: skill.id,
        canonical: skill.canonical,
        domain: skill.category,
        skillFamily: skill.category,
        aliases: [...skill.aliases],
        deprecatedNames: [],
        matchMode,
        contextHints: [...(skill.contextHints || [])],
        sources: [`taxonomy:${skill.category}`],
        governanceStatus: 'APPROVED',
      });
    }

    // 2. Competency Ontology (38 nodes + typed relationships)
    for (const node of ONTOLOGY_BY_ID.values()) {
      for (const rel of node.relationships || []) {
        const mappedType = this.mapLegacyRelationship(rel.type);
        this.addRelationshipRecordIfAbsent({
          sourceId: node.id,
          targetId: rel.targetId,
          relType: mappedType,
          sourceRef: 'ontology:competencies',
          confidence: rel.confidence ?? 0.85,
          scope: rel.context || 'global',
          roleFamily: node.domain || 'general',
          reason: rel.explanation || 'Ontology relationship bootstrap',
        });
      }
    }

    // 3. Nine config/skills/*.json Declarative Packs (reconciled without creating duplicate identities)
    const loadedPacks = loadValidatedLegacySkillPacks();
    this.legacyPackCount = loadedPacks.length;
    for (const pack of loadedPacks) {
      if (pack.errors.length > 0) {
        this.packLoadErrors.push(...pack.errors);
        continue;
      }
      this.legacyPackEntryCount += pack.entries.length;
      for (const entry of pack.entries) {
        const reconciledId = this.resolveReconciliationTargetId(entry);
        const packTag = `config_pack:${pack.packName}`;
        if (reconciledId) {
          if (reconciledId !== entry.id) {
            this.collisions.push({
              kind: 'PACK_ID_RECONCILED',
              key: entry.id,
              sources: [reconciledId, packTag],
              resolution: `Reconciled pack skill "${entry.id}" (${entry.canonicalName}) into canonical ID "${reconciledId}".`,
            });
          }
          this.mergeIntoCanonicalSkill(reconciledId, [entry.canonicalName, ...entry.aliases], packTag, {
            matchMode: entry.matchMode,
            contextHints: entry.ambiguousWith,
          });
        } else {
          const newId = entry.id.replace(/-/g, '_');
          this.addCanonicalSkill({
            id: newId,
            canonical: entry.canonicalName,
            domain: entry.category.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
            skillFamily: entry.category.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
            aliases: Array.from(new Set([entry.canonicalName, ...entry.aliases])),
            deprecatedNames: [],
            matchMode: entry.matchMode,
            contextHints: [...entry.ambiguousWith],
            sources: [packTag],
            governanceStatus: 'APPROVED',
          });
        }
      }
    }

    // Second pass over packs for relationship edges now that all canonical IDs exist
    for (const pack of loadedPacks) {
      if (pack.errors.length > 0) continue;
      for (const entry of pack.entries) {
        const sourceId = this.resolveReconciliationTargetId(entry) || entry.id.replace(/-/g, '_');
        for (const relName of entry.related) {
          const targetId = this.canonicalNameToId.get(relName.trim().toLowerCase());
          if (targetId && targetId !== sourceId) {
            this.addRelationshipRecordIfAbsent({
              sourceId,
              targetId,
              relType: 'RELATED_TO',
              sourceRef: `config_pack:${pack.packName}`,
              confidence: 0.75,
              reason: `Related technology declared in ${pack.packName}`,
            });
          }
        }
        for (const preName of entry.prerequisites) {
          const targetId = this.canonicalNameToId.get(preName.trim().toLowerCase());
          if (targetId && targetId !== sourceId) {
            this.addRelationshipRecordIfAbsent({
              sourceId,
              targetId,
              relType: 'PREREQUISITE_OF',
              sourceRef: `config_pack:${pack.packName}`,
              confidence: 0.8,
              reason: `Prerequisite declared in ${pack.packName}`,
            });
          }
        }
        for (const ambName of entry.ambiguousWith) {
          const targetId = this.canonicalNameToId.get(ambName.trim().toLowerCase());
          if (targetId && targetId !== sourceId) {
            this.addRelationshipRecordIfAbsent({
              sourceId,
              targetId,
              relType: 'CONFLICTS_WITH',
              sourceRef: `config_pack:${pack.packName}`,
              confidence: 0.95,
              reason: `Ambiguity guard declared in ${pack.packName}`,
            });
          }
        }
      }
    }

    // 4. Role Context Knowledge (ROLE_TYPICAL — strictly non-scoreable)
    for (const role of rolesData.roles) {
      for (const must of role.must) {
        this.records.push(
          KnowledgeRecordSchema.parse({
            knowledge_id: `kb_role_${role.id}_${must.skillId}`,
            domain: 'ROLE_CONTEXT_KNOWLEDGE',
            canonical_skill_id: must.skillId,
            canonical_name: must.skillId,
            aliases: [],
            relationship_type: 'ROLE_TYPICAL',
            source_reference: `roles.json:${role.id}`,
            relationship_confidence: Math.min(1, must.weight / 5),
            applicable_scope: role.id,
            role_family: role.id,
            review_status: 'APPROVED',
            knowledge_version: this.version,
            valid_from: validFrom,
            valid_until: null,
            change_reason: 'Role context only — never creates scoreable JD requirements',
            requires_case_sensitive_alias: false,
            context_hints: [],
          })
        );
      }
    }
  }

  private mapLegacyRelationship(legacyType: string): KnowledgeRelationshipType {
    switch (legacyType) {
      case 'ALIAS_OF':
      case 'SYNONYM_OF':
      case 'ABBREVIATION_OF':
      case 'VARIANT_OF':
        return 'EXACT_ALIAS';
      case 'ALTERNATIVE_TO':
      case 'ONE_OF':
        return 'EXPLICIT_ALTERNATIVE';
      case 'SUBCATEGORY_OF':
      case 'CHILD_OF':
      case 'PART_OF':
        return 'SUBSKILL_OF';
      case 'PREREQUISITE_OF':
      case 'DEPENDS_ON':
        return 'PREREQUISITE_OF';
      case 'SUPPORTS':
      case 'IMPLEMENTS':
        return 'COMPLEMENTARY_TO';
      case 'NOT_EQUIVALENT_TO':
      case 'DOES_NOT_PROVE':
        return 'CONFLICTS_WITH';
      default:
        return 'RELATED_TO';
    }
  }

  getVersion(): string {
    return this.version;
  }

  getRecords(): readonly KnowledgeRecord[] {
    return this.records;
  }

  getCanonicalSkills(): readonly CanonicalSkillIndexEntry[] {
    return Array.from(this.canonicalMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  }

  getCanonicalSkillById(skillId: string): CanonicalSkillIndexEntry | undefined {
    return this.canonicalMap.get(skillId);
  }

  /**
   * Deterministic pre-sorted alias index (longest alias first, canonical match first on tie, then shortest canonical).
   */
  getSortedAliasPairs(): readonly AliasPairIndexEntry[] {
    if (this.sortedAliasPairsCache) return this.sortedAliasPairsCache;
    const pairs: AliasPairIndexEntry[] = [];
    for (const entry of this.getCanonicalSkills()) {
      const canonLower = entry.canonical.trim().toLowerCase();
      const terms = Array.from(new Set([entry.canonical, ...entry.aliases, ...entry.deprecatedNames]));
      for (const term of terms) {
        if (term && term.length >= 1) {
          pairs.push({
            alias: term,
            id: entry.id,
            canonical: entry.canonical,
            isCanonical: term.trim().toLowerCase() === canonLower,
          });
        }
      }
    }
    pairs.sort((a, b) => {
      if (b.alias.length !== a.alias.length) return b.alias.length - a.alias.length;
      if (a.isCanonical !== b.isCanonical) return a.isCanonical ? -1 : 1;
      if (a.canonical.length !== b.canonical.length) return a.canonical.length - b.canonical.length;
      return a.id.localeCompare(b.id);
    });
    this.sortedAliasPairsCache = pairs;
    this.compiledAliasMatchersCache = null;
    return pairs;
  }

  private getCompiledAliasMatchers() {
    if (this.compiledAliasMatchersCache) return this.compiledAliasMatchersCache;
    const pairs = this.getSortedAliasPairs();
    this.compiledAliasMatchersCache = pairs.map(entry => {
      const escaped = entry.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const aliasLower = entry.alias.toLowerCase();
      return {
        entry,
        aliasLower,
        isAscii: /^[\x00-\x7F]+$/.test(entry.alias),
        // Single-token aliases ("kafka", "c++", "c#") can be pre-filtered with one token-set lookup.
        isSingleToken: /^[a-z0-9+#]+$/.test(aliasLower),
        regex: new RegExp(`(?<![A-Za-z0-9+#.])${escaped}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`, 'i'),
      };
    });
    return this.compiledAliasMatchersCache;
  }

  /**
   * High-throughput deterministic alias matcher using precompiled regexes and an ASCII substring prefilter.
   * Preserves exact getSortedAliasPairs() priority order and boundary semantics.
   */
  findMatchingAliasPairs(text: string): Array<{ entry: AliasPairIndexEntry; matchedText: string }> {
    const matchers = this.getCompiledAliasMatchers();
    const textLower = text.toLowerCase();
    // Tokenise once. A boundary-anchored match of a single-token alias is always a whole token here
    // (the regex rejects letters, digits, "+", "#" and "." before it), so this never drops a real match.
    const tokens = new Set(textLower.split(/[^a-z0-9+#]+/).filter(Boolean));
    const matches: Array<{ entry: AliasPairIndexEntry; matchedText: string }> = [];
    for (const m of matchers) {
      if (m.isSingleToken) {
        if (!tokens.has(m.aliasLower)) continue;
      } else if (m.isAscii && !textLower.includes(m.aliasLower)) {
        continue;
      }
      const found = m.regex.exec(text);
      if (found) {
        matches.push({ entry: m.entry, matchedText: found[0] });
      }
    }
    return matches;
  }

  /**
   * Registers a new declarative KnowledgePack without altering matching-engine code.
   * Validates schema strictly; rejects invalid packs safely before mutating registry state.
   */
  registerKnowledgePack(rawPack: unknown): {
    accepted: boolean;
    packId?: string;
    addedSkills: string[];
    reconciledSkills: string[];
    errors: string[];
  } {
    const parsed = DeclarativeKnowledgePackSchema.safeParse(rawPack);
    if (!parsed.success) {
      const errors = parsed.error.issues.map(i => `${i.path.join('.') || 'pack'}: ${i.message}`);
      this.packLoadErrors.push(...errors);
      return { accepted: false, addedSkills: [], reconciledSkills: [], errors };
    }

    const pack: DeclarativeKnowledgePack = parsed.data;
    const addedSkills: string[] = [];
    const reconciledSkills: string[] = [];
    const packTag = `pack:${pack.packId}@${pack.packVersion}`;

    for (const s of pack.skills) {
      const existed = this.canonicalMap.has(s.id);
      this.addCanonicalSkill({
        id: s.id,
        canonical: s.canonicalName,
        domain: s.domain,
        skillFamily: s.skillFamily,
        aliases: Array.from(new Set([s.canonicalName, ...s.aliases, ...s.acronyms, ...s.versionTags])),
        deprecatedNames: [...s.deprecatedNames],
        matchMode: s.matchMode,
        contextHints: [...s.contextHints],
        sources: [packTag],
        governanceStatus: s.governanceStatus,
      });
      if (existed) reconciledSkills.push(s.id);
      else addedSkills.push(s.id);
    }

    for (const s of pack.skills) {
      for (const rel of s.relationships) {
        this.addRelationshipRecordIfAbsent({
          sourceId: s.id,
          targetId: rel.targetId,
          relType: rel.type,
          sourceRef: packTag,
          confidence: rel.confidence,
          reason: rel.reason || `Declared in ${packTag}`,
        });
      }
    }

    this.sortedAliasPairsCache = null;
    this.compiledAliasMatchersCache = null;
    this.customPacksLoaded.push(`${pack.packId}@${pack.packVersion}`);
    this.version = `${this.version}+${pack.packId}@${pack.packVersion}`;
    return { accepted: true, packId: pack.packId, addedSkills, reconciledSkills, errors: [] };
  }

  /**
   * Preserves an unmapped explicit term as a governed provisional concept.
   */
  proposeProvisionalConcept(params: {
    rawTerm: string;
    proposedDomain?: string;
    sourceLocation?: SourceLocationSpan;
    evaluationId?: string;
    candidateId?: string;
  }): ProvisionalConceptRecord {
    const trimmed = params.rawTerm.trim();
    const norm = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'concept';
    const provisionalId = `provisional_${norm}`;
    const existing = this.provisionalConcepts.get(provisionalId);
    if (existing) return existing;

    const record: ProvisionalConceptRecord = {
      provisional_id: provisionalId,
      raw_term: trimmed,
      normalized_term: norm,
      proposed_domain: params.proposedDomain || 'unclassified',
      source_location: params.sourceLocation,
      evaluation_id: params.evaluationId,
      candidate_id: params.candidateId,
      resolution_status: 'NEEDS_REVIEW',
      promotion_status: 'PENDING_REVIEW',
    };
    this.provisionalConcepts.set(provisionalId, record);
    return record;
  }

  /**
   * Governed promotion of a provisional concept into canonical knowledge.
   * Blocks promotion on canonical ID or canonical name collision.
   */
  promoteProvisionalConcept(params: {
    provisionalId: string;
    targetSkillId: string;
    canonicalName: string;
    domain: string;
    skillFamily?: string;
    aliases?: string[];
  }): { promoted: boolean; reason: string } {
    const prov = this.provisionalConcepts.get(params.provisionalId);
    if (!prov) {
      return { promoted: false, reason: `Provisional concept "${params.provisionalId}" not found.` };
    }
    if (this.canonicalMap.has(params.targetSkillId)) {
      return {
        promoted: false,
        reason: `Collision: canonical skill ID "${params.targetSkillId}" already exists.`,
      };
    }
    const existingByName = this.canonicalNameToId.get(params.canonicalName.trim().toLowerCase());
    if (existingByName) {
      return {
        promoted: false,
        reason: `Collision: canonical name "${params.canonicalName}" already belongs to "${existingByName}".`,
      };
    }

    this.addCanonicalSkill({
      id: params.targetSkillId,
      canonical: params.canonicalName,
      domain: params.domain,
      skillFamily: params.skillFamily || params.domain,
      aliases: Array.from(new Set([prov.raw_term, params.canonicalName, ...(params.aliases || [])])),
      deprecatedNames: [],
      matchMode: 'exact-token',
      contextHints: [],
      sources: [`promoted:${params.provisionalId}`],
      governanceStatus: 'APPROVED',
    });
    prov.resolution_status = 'PROMOTED';
    prov.promotion_status = 'APPROVED';
    prov.promoted_canonical_id = params.targetSkillId;
    return { promoted: true, reason: `Promoted "${params.provisionalId}" to canonical ID "${params.targetSkillId}".` };
  }

  getProvisionalConcepts(): readonly ProvisionalConceptRecord[] {
    return Array.from(this.provisionalConcepts.values());
  }

  getDiagnostics(): RegistryDiagnostics {
    const relationshipsByType: Record<string, number> = {};
    for (const r of this.records) {
      if (r.domain === 'SKILL_RELATIONSHIP_GRAPH') {
        relationshipsByType[r.relationship_type] = (relationshipsByType[r.relationship_type] || 0) + 1;
      }
    }
    const canonicalIds = new Set(this.canonicalMap.keys());
    const relRecords = this.records.filter(r => r.domain === 'SKILL_RELATIONSHIP_GRAPH');

    return {
      version: this.version,
      sourcesLoaded: {
        taxonomySkills: ALL_TAXONOMY_SKILLS.length,
        ontologyNodes: ONTOLOGY_BY_ID.size,
        legacySkillPacks: this.legacyPackCount,
        legacySkillPackEntries: this.legacyPackEntryCount,
        roleContextEntries: rolesData.roles.reduce((acc, r) => acc + r.must.length, 0),
        customPacks: [...this.customPacksLoaded],
      },
      counts: {
        canonicalSkills: this.canonicalMap.size,
        totalAliases: this.aliasToIds.size,
        totalKnowledgeRecords: this.records.length,
        relationshipsByType,
        provisionalConcepts: this.provisionalConcepts.size,
      },
      collisions: [...this.collisions],
      relationshipValidation: validateRelationshipGraph(canonicalIds, relRecords),
      packLoadErrors: [...this.packLoadErrors],
    };
  }

  /**
   * V5 compatibility projection: projects canonical skills into LegacySkillPackEntry shape.
   */
  toLegacySkillPackProjection(): LegacySkillPackEntry[] {
    return this.getCanonicalSkills().map(s => ({
      id: s.id,
      canonicalName: s.canonical,
      aliases: s.aliases.length > 0 ? s.aliases : [s.canonical],
      category: s.domain,
      related: [],
      prerequisites: [],
      ambiguousWith: s.contextHints,
      matchMode: s.matchMode,
    }));
  }

  registerRoleTypicalContext(roleFamily: string, skillId: string): void {
    const list = this.customRoleTypicalAdditions.get(roleFamily) || [];
    if (!list.includes(skillId)) list.push(skillId);
    this.customRoleTypicalAdditions.set(roleFamily, list);
    this.records.push(
      KnowledgeRecordSchema.parse({
        knowledge_id: `kb_role_custom_${roleFamily}_${skillId}`,
        domain: 'ROLE_CONTEXT_KNOWLEDGE',
        canonical_skill_id: skillId,
        canonical_name: skillId,
        aliases: [],
        relationship_type: 'ROLE_TYPICAL',
        source_reference: `runtime:${roleFamily}`,
        relationship_confidence: 0.7,
        applicable_scope: roleFamily,
        role_family: roleFamily,
        review_status: 'APPROVED',
        knowledge_version: this.version,
        valid_from: new Date().toISOString(),
        valid_until: null,
        change_reason: 'Role-typical context addition (non-scoreable)',
        requires_case_sensitive_alias: false,
        context_hints: [],
      })
    );
  }

  isAliasMatchValidInContext(alias: string, surroundingClause: string, skillId?: string): boolean {
    const lowerAlias = alias.toLowerCase();
    const contextHints = CASE_OR_CONTEXT_SENSITIVE_ALIASES.get(lowerAlias);

    if (contextHints) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const exactCaseRegex = new RegExp(`(?<![A-Za-z0-9+#.])${escaped}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`);
      const hasExactCase = exactCaseRegex.test(surroundingClause);
      const hasContextHint = contextHints.some(hint =>
        surroundingClause.toLowerCase().includes(hint.toLowerCase())
      );

      if (lowerAlias === 'can') {
        const isAllCapsHeading =
          surroundingClause === surroundingClause.toUpperCase() && surroundingClause.split(/\s+/).length >= 3;
        if (isAllCapsHeading && !hasContextHint) return false;
        return hasExactCase && (hasContextHint || /\bCAN\b(?:\s*\/\s*(?:I2C|SPI|UART|LIN)|[-\s]?Bus)/i.test(surroundingClause));
      }

      if (lowerAlias === 'go') {
        const trimmedClause = surroundingClause.replace(/^[-•*▪●]\s*/, '').trim();
        if (trimmedClause === 'Go' || /\bGo\b/.test(trimmedClause)) {
          return hasExactCase && (hasContextHint || trimmedClause.split(/\s+/).length <= 4 || /\b(?:and|or|,|\/)\b/i.test(trimmedClause));
        }
      }

      if (!hasExactCase && !hasContextHint) {
        return false;
      }
    }

    if (skillId) {
      const entry = this.canonicalMap.get(skillId);
      if (entry && entry.matchMode === 'case-sensitive') {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const exactCaseRegex = new RegExp(`(?<![A-Za-z0-9+#.])${escaped}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`);
        if (!exactCaseRegex.test(surroundingClause)) return false;
      }
      const tax = ALL_TAXONOMY_SKILLS.find(s => s.id === skillId);
      if (tax && !verifyAmbiguityGuard(tax, surroundingClause)) {
        return false;
      }
    }

    return true;
  }

  resolveExplicitPhrase(
    rawPhrase: string,
    surroundingClause: string = rawPhrase
  ): GovernedSkillResolution {
    const trimmed = rawPhrase.trim();
    const ont = resolveCompetency(trimmed);
    if (ont && this.isAliasMatchValidInContext(trimmed, surroundingClause, ont.id)) {
      return {
        canonical_skill_id: ont.id,
        canonical_name: ont.canonical,
        matched_alias: trimmed,
        relationship_type: 'EXACT_ALIAS',
        confidence: 1.0,
        is_provisional: false,
        knowledge_version: this.version,
        requires_review: false,
      };
    }

    const lower = trimmed.toLowerCase();
    // Check unified canonical & alias index (covers taxonomy + 9 JSON packs + custom packs)
    const candidateIds = this.aliasToIds.get(lower);
    if (candidateIds) {
      for (const id of Array.from(candidateIds).sort()) {
        const entry = this.canonicalMap.get(id);
        if (entry && this.isAliasMatchValidInContext(trimmed, surroundingClause, id)) {
          return {
            canonical_skill_id: entry.id,
            canonical_name: entry.canonical,
            matched_alias: trimmed,
            relationship_type: 'EXACT_ALIAS',
            confidence: 1.0,
            is_provisional: false,
            knowledge_version: this.version,
            requires_review: false,
          };
        }
      }
    }

    // Check deprecated aliases
    const depId = this.deprecatedAliasToId.get(lower);
    if (depId) {
      const entry = this.canonicalMap.get(depId);
      if (entry && this.isAliasMatchValidInContext(trimmed, surroundingClause, depId)) {
        return {
          canonical_skill_id: entry.id,
          canonical_name: entry.canonical,
          matched_alias: trimmed,
          relationship_type: 'EXACT_ALIAS',
          confidence: 0.95,
          is_provisional: false,
          knowledge_version: this.version,
          requires_review: false,
          deprecated_alias_used: true,
        };
      }
    }

    const provisional = this.proposeProvisionalConcept({ rawTerm: trimmed });
    return {
      canonical_skill_id: provisional.provisional_id,
      canonical_name: trimmed,
      matched_alias: trimmed,
      relationship_type: 'EXACT_ALIAS',
      confidence: 0.75,
      is_provisional: true,
      knowledge_version: this.version,
      requires_review: true,
    };
  }

  /**
   * Centralized Relationship Policy evaluation:
   * Never permits unsafe transitive inference or subskill-to-parent promotion.
   */
  canSubstitute(
    requiredSkillId: string,
    candidateSkillId: string,
    jdAllowedAlternativeIds: string[] = []
  ): { allowed: boolean; relationship: KnowledgeRelationshipType | 'DIRECT_MATCH' | 'NONE'; reason: string } {
    if (requiredSkillId === candidateSkillId) {
      return { allowed: true, relationship: 'DIRECT_MATCH', reason: 'Exact canonical skill match.' };
    }

    if (jdAllowedAlternativeIds.includes(candidateSkillId)) {
      const policy = evaluateRelationshipPolicy({
        requiredSkillId,
        candidateSkillId,
        relationshipType: 'EXPLICIT_ALTERNATIVE',
        isExplicitJdAlternative: true,
        reviewStatus: 'APPROVED',
      });
      return {
        allowed: policy.allowed,
        relationship: 'EXPLICIT_ALTERNATIVE',
        reason: `Candidate skill "${candidateSkillId}" is an explicit JD-permitted alternative.`,
      };
    }

    const conflict = this.records.find(
      r =>
        r.relationship_type === 'CONFLICTS_WITH' &&
        ((r.canonical_skill_id === requiredSkillId && r.target_skill_id === candidateSkillId) ||
          (r.canonical_skill_id === candidateSkillId && r.target_skill_id === requiredSkillId))
    );
    if (conflict) {
      return {
        allowed: false,
        relationship: 'CONFLICTS_WITH',
        reason: conflict.change_reason,
      };
    }

    const trueEquiv = this.records.find(
      r =>
        r.review_status === 'APPROVED' &&
        r.relationship_type === 'TRUE_EQUIVALENT' &&
        ((r.canonical_skill_id === requiredSkillId && r.target_skill_id === candidateSkillId) ||
          (r.canonical_skill_id === candidateSkillId && r.target_skill_id === requiredSkillId))
    );
    if (trueEquiv) {
      const policy = evaluateRelationshipPolicy({
        requiredSkillId,
        candidateSkillId,
        relationshipType: 'TRUE_EQUIVALENT',
        isExplicitJdAlternative: false,
        reviewStatus: trueEquiv.review_status,
      });
      return {
        allowed: policy.allowed,
        relationship: 'TRUE_EQUIVALENT',
        reason: `Approved equivalence: ${trueEquiv.change_reason}`,
      };
    }

    const nonEquivRel = this.records.find(
      r =>
        r.domain === 'SKILL_RELATIONSHIP_GRAPH' &&
        ((r.canonical_skill_id === candidateSkillId && r.target_skill_id === requiredSkillId) ||
          (!['SUBSKILL_OF', 'PREREQUISITE_OF'].includes(r.relationship_type) &&
            r.canonical_skill_id === requiredSkillId &&
            r.target_skill_id === candidateSkillId))
    );
    if (nonEquivRel) {
      const policy = evaluateRelationshipPolicy({
        requiredSkillId,
        candidateSkillId,
        relationshipType: nonEquivRel.relationship_type,
        isExplicitJdAlternative: false,
        reviewStatus: nonEquivRel.review_status,
      });
      return {
        allowed: policy.allowed,
        relationship: nonEquivRel.relationship_type,
        reason: policy.reason,
      };
    }

    return {
      allowed: false,
      relationship: 'NONE',
      reason: 'No approved equivalence or explicit JD alternative.',
    };
  }

  computeImpactReport(
    previousRecords: readonly KnowledgeRecord[],
    fromVersion: string,
    affectedJdReqIds: string[] = [],
    affectedMatchIds: string[] = [],
    affectedTests: string[] = []
  ): KnowledgeImpactReport {
    const prevById = new Map(previousRecords.map(r => [r.knowledge_id, r]));
    const currById = new Map(this.records.map(r => [r.knowledge_id, r]));

    const added: string[] = [];
    const removed: string[] = [];
    const changedAliases: string[] = [];
    const changedEquiv: string[] = [];
    const changedPrereqs: string[] = [];
    const changedRoles: string[] = [];

    for (const [id, curr] of currById.entries()) {
      const prev = prevById.get(id);
      if (!prev) {
        if (curr.domain === 'CANONICAL_SKILL_REGISTRY') added.push(curr.canonical_skill_id);
        else if (curr.relationship_type === 'ROLE_TYPICAL') changedRoles.push(curr.canonical_skill_id);
        continue;
      }
      if (JSON.stringify(prev.aliases) !== JSON.stringify(curr.aliases)) {
        changedAliases.push(curr.canonical_skill_id);
      }
      if (
        (curr.relationship_type === 'TRUE_EQUIVALENT' || curr.relationship_type === 'CONFLICTS_WITH') &&
        (prev.target_skill_id !== curr.target_skill_id || prev.review_status !== curr.review_status)
      ) {
        changedEquiv.push(curr.knowledge_id);
      }
      if (curr.relationship_type === 'PREREQUISITE_OF' && prev.target_skill_id !== curr.target_skill_id) {
        changedPrereqs.push(curr.knowledge_id);
      }
    }

    for (const [id, prev] of prevById.entries()) {
      if (!currById.has(id) && prev.domain === 'CANONICAL_SKILL_REGISTRY') {
        removed.push(prev.canonical_skill_id);
      }
    }

    return {
      from_version: fromVersion,
      to_version: this.version,
      added_canonical_skills: added,
      removed_canonical_skills: removed,
      changed_aliases: changedAliases,
      changed_equivalence_relations: changedEquiv,
      changed_prerequisites: changedPrereqs,
      changed_role_associations: changedRoles,
      potentially_affected_jd_requirements: affectedJdReqIds,
      potentially_affected_resume_matches: affectedMatchIds,
      affected_regression_tests: affectedTests,
      generated_at: new Date().toISOString(),
    };
  }
}

let cachedDefaultRegistry: KnowledgeGovernanceRegistry | null = null;

/**
 * Returns the cached default unified KnowledgeGovernanceRegistry,
 * avoiding repeated Zod bootstrap overhead across evaluations.
 */
export function getDefaultKnowledgeGovernanceRegistry(): KnowledgeGovernanceRegistry {
  if (!cachedDefaultRegistry) {
    const reg = new KnowledgeGovernanceRegistry();
    for (const pack of MODULE10_DECLARATIVE_PACKS) {
      // Register each Module 10 skill safely, skipping any ID/alias that already exists in V5 base packs
      const filteredSkills = pack.skills.filter(
        s =>
          !reg.getCanonicalSkillById(s.id) &&
          !reg.getCanonicalSkills().some(existing => existing.canonical.toLowerCase() === s.canonicalName.toLowerCase())
      );
      if (filteredSkills.length > 0) {
        reg.registerKnowledgePack({ ...pack, skills: filteredSkills });
      }
    }
    cachedDefaultRegistry = reg;
  }
  return cachedDefaultRegistry;
}
