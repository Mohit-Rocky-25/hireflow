// ============================================================
// HireFlow V5.1 — Module 1: Centralized Relationship Policy Engine
// Governs directionality, transitivity, JD requirement satisfaction,
// cycle detection, and invalid reference checks across all KB edges.
// Individual knowledge records CANNOT override these safety invariants.
// ============================================================

import { KnowledgeRecord, KnowledgeRelationshipType } from '../types';

export interface RelationshipPolicyRule {
  relationshipType: KnowledgeRelationshipType;
  directional: boolean;
  transitiveInferenceAllowed: boolean;
  canSatisfyJdRequirement: boolean;
  requiresExplicitJdAlternative: boolean;
  qualityMultiplier: number;
  description: string;
}

/**
 * Centralized, immutable relationship policy table.
 * Prevents unsafe transitive inference (e.g., Next.js -> React, Docker -> Kubernetes,
 * Python -> ML, Java -> DSA, EC2 -> AWS, Git -> GitHub).
 */
export const RELATIONSHIP_POLICY: Record<KnowledgeRelationshipType, RelationshipPolicyRule> = {
  EXACT_ALIAS: {
    relationshipType: 'EXACT_ALIAS',
    directional: true,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: true,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 1.0,
    description: 'Exact terminology/alias normalization to the same canonical concept.',
  },
  TRUE_EQUIVALENT: {
    relationshipType: 'TRUE_EQUIVALENT',
    directional: false,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: true,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0.95,
    description: 'Approved semantic equivalence between two canonical identifiers.',
  },
  EXPLICIT_ALTERNATIVE: {
    relationshipType: 'EXPLICIT_ALTERNATIVE',
    directional: false,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: true,
    requiresExplicitJdAlternative: true,
    qualityMultiplier: 1.0,
    description: 'Alternative technology permitted ONLY when explicitly listed in a JD ANY_OF group.',
  },
  SUBSKILL_OF: {
    relationshipType: 'SUBSKILL_OF',
    directional: true,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: false,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0,
    description: 'Child/subskill/framework built-on relation; provides context only, never proves parent.',
  },
  PREREQUISITE_OF: {
    relationshipType: 'PREREQUISITE_OF',
    directional: true,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: false,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0,
    description: 'Foundational prerequisite or dependency; never proves target capability.',
  },
  COMPLEMENTARY_TO: {
    relationshipType: 'COMPLEMENTARY_TO',
    directional: false,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: false,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0,
    description: 'Commonly used together or implements/supports; never substitutes.',
  },
  RELATED_TO: {
    relationshipType: 'RELATED_TO',
    directional: false,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: false,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0,
    description: 'Related but non-equivalent technology; never satisfies JD requirement.',
  },
  ROLE_TYPICAL: {
    relationshipType: 'ROLE_TYPICAL',
    directional: true,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: false,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0,
    description: 'Role context metadata only; never creates scoreable JD requirements.',
  },
  CONFLICTS_WITH: {
    relationshipType: 'CONFLICTS_WITH',
    directional: false,
    transitiveInferenceAllowed: false,
    canSatisfyJdRequirement: false,
    requiresExplicitJdAlternative: false,
    qualityMultiplier: 0,
    description: 'Symmetric non-equivalence guard (NOT_EQUIVALENT_TO / DOES_NOT_PROVE).',
  },
};

export interface RelationshipValidationDiagnostics {
  invalidTargetRefs: Array<{ knowledgeId: string; sourceId: string; targetId: string; relationshipType: KnowledgeRelationshipType }>;
  cycles: Array<{ relationshipType: KnowledgeRelationshipType; path: string[] }>;
}

const HIERARCHICAL_ACYCLIC_TYPES = new Set<KnowledgeRelationshipType>([
  'SUBSKILL_OF',
  'PREREQUISITE_OF',
]);

/**
 * Evaluates whether a relationship edge permits satisfying `requiredSkillId` with `candidateSkillId`.
 */
export function evaluateRelationshipPolicy(params: {
  requiredSkillId: string;
  candidateSkillId: string;
  relationshipType: KnowledgeRelationshipType;
  isExplicitJdAlternative: boolean;
  reviewStatus: KnowledgeRecord['review_status'];
}): { allowed: boolean; qualityMultiplier: number; reason: string } {
  const rule = RELATIONSHIP_POLICY[params.relationshipType];
  if (!rule) {
    return { allowed: false, qualityMultiplier: 0, reason: 'Unknown relationship type blocked by policy.' };
  }
  if (params.reviewStatus !== 'APPROVED') {
    return {
      allowed: false,
      qualityMultiplier: 0,
      reason: `Relationship ${params.relationshipType} is not APPROVED (status: ${params.reviewStatus}).`,
    };
  }
  if (!rule.canSatisfyJdRequirement) {
    return {
      allowed: false,
      qualityMultiplier: 0,
      reason: `${params.relationshipType} cannot satisfy JD requirement (${rule.description})`,
    };
  }
  if (rule.requiresExplicitJdAlternative && !params.isExplicitJdAlternative) {
    return {
      allowed: false,
      qualityMultiplier: 0,
      reason: `${params.relationshipType} requires explicit JD ANY_OF authorization.`,
    };
  }
  return {
    allowed: true,
    qualityMultiplier: rule.qualityMultiplier,
    reason: `Policy-approved ${params.relationshipType} match.`,
  };
}

/**
 * Validates relationship graph integrity:
 * 1. Detects edges pointing to non-existent canonical skill IDs.
 * 2. Detects directed cycles in acyclic hierarchical/prerequisite edges (SUBSKILL_OF, PREREQUISITE_OF).
 */
export function validateRelationshipGraph(
  canonicalIds: ReadonlySet<string>,
  relationshipRecords: readonly KnowledgeRecord[]
): RelationshipValidationDiagnostics {
  const invalidTargetRefs: RelationshipValidationDiagnostics['invalidTargetRefs'] = [];
  const adjByType = new Map<KnowledgeRelationshipType, Map<string, string[]>>();

  for (const rec of relationshipRecords) {
    if (!rec.target_skill_id) continue;
    if (!canonicalIds.has(rec.canonical_skill_id) || !canonicalIds.has(rec.target_skill_id)) {
      invalidTargetRefs.push({
        knowledgeId: rec.knowledge_id,
        sourceId: rec.canonical_skill_id,
        targetId: rec.target_skill_id,
        relationshipType: rec.relationship_type,
      });
    }

    if (HIERARCHICAL_ACYCLIC_TYPES.has(rec.relationship_type)) {
      let typeAdj = adjByType.get(rec.relationship_type);
      if (!typeAdj) {
        typeAdj = new Map<string, string[]>();
        adjByType.set(rec.relationship_type, typeAdj);
      }
      const list = typeAdj.get(rec.canonical_skill_id) || [];
      if (!list.includes(rec.target_skill_id)) {
        list.push(rec.target_skill_id);
      }
      typeAdj.set(rec.canonical_skill_id, list);
    }
  }

  const cycles: RelationshipValidationDiagnostics['cycles'] = [];
  for (const [relType, adj] of adjByType.entries()) {
    const state = new Map<string, 'visiting' | 'visited'>();
    const stack: string[] = [];

    const dfs = (node: string) => {
      state.set(node, 'visiting');
      stack.push(node);
      for (const next of adj.get(node) || []) {
        const nextState = state.get(next);
        if (nextState === 'visiting') {
          const idx = stack.indexOf(next);
          cycles.push({
            relationshipType: relType,
            path: [...stack.slice(idx), next],
          });
        } else if (!nextState) {
          dfs(next);
        }
      }
      stack.pop();
      state.set(node, 'visited');
    };

    for (const node of Array.from(adj.keys()).sort()) {
      if (!state.has(node)) {
        dfs(node);
      }
    }
  }

  return { invalidTargetRefs, cycles };
}
