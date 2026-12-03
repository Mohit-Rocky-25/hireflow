// ============================================================
// HireFlow V5.1 P0 — Phase 3: Requirement Logic Engine
// Typed AST (ALL_OF, ANY_OF, AT_LEAST_N, PARENT_CHILD, EXPLICIT_NOT, UNRESOLVED)
// and deterministic group-level Boolean evaluator.
// ============================================================

import {
  LogicalOperatorType,
  RequirementLogicNode,
  MatchOutcome,
} from '../types';

export interface LeafEvaluationMap {
  [skillOrReqId: string]: {
    status: MatchOutcome;
    evidenceQuality: number;
  };
}

export interface GroupEvaluationResult {
  nodeId: string;
  operator: LogicalOperatorType;
  status: MatchOutcome;
  satisfiedCount: number;
  requiredCount: number;
  satisfiedChildIds: string[];
  unsatisfiedAlternativeIds: string[];
  scoreCreditRatio: number; // 0..1 at group level (never > 1)
  childStatuses: Record<string, MatchOutcome>;
}

/**
 * Checks whether a clause has ambiguous mixed AND/OR without parentheses
 * (e.g. "Python or Java and SQL") or unbalanced parentheses.
 */
export function detectAmbiguousBooleanExpression(clause: string): {
  ambiguous: boolean;
  reason?: string;
} {
  let depth = 0;
  for (const ch of clause) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth < 0) {
      return { ambiguous: true, reason: 'Unbalanced closing parenthesis in requirement clause.' };
    }
  }
  if (depth !== 0) {
    return { ambiguous: true, reason: 'Unclosed opening parenthesis in requirement clause.' };
  }

  // Strip parenthesized groups iteratively to inspect top-level operators
  let topLevel = clause;
  while (/\([^()]*\)/.test(topLevel)) {
    topLevel = topLevel.replace(/\([^()]*\)/g, ' __GROUP__ ');
  }
  const hasTopOr = /\b(?:or)\b|\s\/\s/i.test(topLevel);
  const hasTopAnd = /\b(?:and)\b/i.test(topLevel);

  if (hasTopOr && hasTopAnd) {
    // Mixed AND + OR at the same precedence level without grouping
    return {
      ambiguous: true,
      reason: `Ambiguous unparenthesized compound expression mixing AND and OR: "${clause.trim()}"`,
    };
  }

  return { ambiguous: false };
}

/**
 * Parses an "at least N of ..." prefix if present.
 */
export function parseAtLeastNPrefix(clause: string): {
  minimumCount: number;
  remainder: string;
} | null {
  const m = clause.match(
    /\b(?:at\s+least|minimum\s+(?:of)?|any)\s+(\d+|one|two|three|four)\s+(?:of(?:\s+the\s+following)?|from)\s*[:\-]?\s*(.+)$/i
  );
  if (!m) return null;
  const wordMap: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };
  const rawN = m[1].toLowerCase();
  const minimumCount = wordMap[rawN] ?? parseInt(rawN, 10);
  if (!Number.isFinite(minimumCount) || minimumCount < 1) return null;
  return { minimumCount, remainder: m[2].trim() };
}

/**
 * Deterministic recursive evaluator for RequirementLogicNode.
 * Guarantees:
 * - ANY_OF: satisfied if >= 1 child is SATISFIED (or partial credit if PARTIALLY_SATISFIED).
 *   Does NOT penalize remaining alternatives once satisfied.
 * - ALL_OF: requires all children; group credit is average of child credits, SATISFIED only if all SATISFIED.
 * - AT_LEAST_N: requires >= minimumCount children satisfied; capped at 1.0 (never > 1).
 * - PARENT_CHILD: parent group satisfied proportionally by children, capped at 1.0 (never double-counted).
 * - EXPLICIT_NOT: negated requirement; excluded from positive credit.
 * - UNRESOLVED: never silently converted into a missing gap.
 */
export function evaluateRequirementLogic(
  node: RequirementLogicNode,
  leafMap: LeafEvaluationMap
): GroupEvaluationResult {
  const childStatuses: Record<string, MatchOutcome> = {};

  if (node.operator === 'UNRESOLVED') {
    return {
      nodeId: node.nodeId,
      operator: 'UNRESOLVED',
      status: 'AMBIGUOUS',
      satisfiedCount: 0,
      requiredCount: 1,
      satisfiedChildIds: [],
      unsatisfiedAlternativeIds: [],
      scoreCreditRatio: 0,
      childStatuses,
    };
  }

  if (node.operator === 'EXPLICIT_NOT') {
    return {
      nodeId: node.nodeId,
      operator: 'EXPLICIT_NOT',
      status: 'NOT_APPLICABLE',
      satisfiedCount: 0,
      requiredCount: 0,
      satisfiedChildIds: [],
      unsatisfiedAlternativeIds: [],
      scoreCreditRatio: 0,
      childStatuses,
    };
  }

  if (node.operator === 'LEAF') {
    const key = node.requirementId || node.canonicalSkillId || node.nodeId;
    const entry = leafMap[key] || (node.canonicalSkillId ? leafMap[node.canonicalSkillId] : undefined);
    const status: MatchOutcome = entry ? entry.status : 'NOT_DEMONSTRATED';
    const credit =
      status === 'SATISFIED'
        ? 1
        : status === 'PARTIALLY_SATISFIED'
          ? Math.max(0.4, Math.min(0.75, entry?.evidenceQuality ?? 0.5))
          : status === 'WEAK_EVIDENCE'
            ? 0.25
            : 0;
    childStatuses[key] = status;
    return {
      nodeId: node.nodeId,
      operator: 'LEAF',
      status,
      satisfiedCount: status === 'SATISFIED' ? 1 : 0,
      requiredCount: 1,
      satisfiedChildIds: status === 'SATISFIED' ? [key] : [],
      unsatisfiedAlternativeIds: status === 'SATISFIED' ? [] : [key],
      scoreCreditRatio: credit,
      childStatuses,
    };
  }

  const children = node.children || [];
  if (children.length === 0) {
    return {
      nodeId: node.nodeId,
      operator: node.operator,
      status: 'AMBIGUOUS',
      satisfiedCount: 0,
      requiredCount: 1,
      satisfiedChildIds: [],
      unsatisfiedAlternativeIds: [],
      scoreCreditRatio: 0,
      childStatuses,
    };
  }

  const childResults = children.map(ch => evaluateRequirementLogic(ch, leafMap));
  for (const cr of childResults) {
    Object.assign(childStatuses, cr.childStatuses);
  }

  const satisfiedChildren = childResults.filter(c => c.status === 'SATISFIED');
  const unsatisfiedChildren = childResults.filter(c => c.status !== 'SATISFIED');

  if (node.operator === 'ANY_OF') {
    const bestCredit = Math.max(...childResults.map(c => c.scoreCreditRatio), 0);
    const anySatisfied = satisfiedChildren.length > 0;
    const anyPartial = childResults.some(c => c.status === 'PARTIALLY_SATISFIED');
    const anyWeak = childResults.some(c => c.status === 'WEAK_EVIDENCE');
    const status: MatchOutcome = anySatisfied
      ? 'SATISFIED'
      : anyPartial
        ? 'PARTIALLY_SATISFIED'
        : anyWeak
          ? 'WEAK_EVIDENCE'
          : 'NOT_DEMONSTRATED';

    return {
      nodeId: node.nodeId,
      operator: 'ANY_OF',
      status,
      satisfiedCount: anySatisfied ? 1 : 0,
      requiredCount: 1,
      satisfiedChildIds: satisfiedChildren.map(c => c.nodeId),
      // Once ANY_OF is satisfied, remaining alternatives are NOT missing gaps
      unsatisfiedAlternativeIds: anySatisfied ? [] : unsatisfiedChildren.map(c => c.nodeId),
      scoreCreditRatio: Math.min(1, bestCredit),
      childStatuses,
    };
  }

  if (node.operator === 'AT_LEAST_N') {
    const minN = Math.min(children.length, Math.max(1, node.minimumCount || 1));
    const sortedCredits = [...childResults].map(c => c.scoreCreditRatio).sort((a, b) => b - a);
    const topNCredit = sortedCredits.slice(0, minN).reduce((acc, v) => acc + v, 0) / minN;
    const isSat = satisfiedChildren.length >= minN;
    const status: MatchOutcome = isSat
      ? 'SATISFIED'
      : topNCredit >= 0.4
        ? 'PARTIALLY_SATISFIED'
        : topNCredit > 0
          ? 'WEAK_EVIDENCE'
          : 'NOT_DEMONSTRATED';

    return {
      nodeId: node.nodeId,
      operator: 'AT_LEAST_N',
      status,
      satisfiedCount: satisfiedChildren.length,
      requiredCount: minN,
      satisfiedChildIds: satisfiedChildren.map(c => c.nodeId),
      unsatisfiedAlternativeIds: isSat ? [] : unsatisfiedChildren.map(c => c.nodeId),
      scoreCreditRatio: Math.min(1, topNCredit),
      childStatuses,
    };
  }

  // ALL_OF or PARENT_CHILD
  const avgCredit = childResults.reduce((acc, c) => acc + c.scoreCreditRatio, 0) / childResults.length;
  const allSatisfied = satisfiedChildren.length === childResults.length;
  const anyPartialOrSat = childResults.some(
    c => c.status === 'SATISFIED' || c.status === 'PARTIALLY_SATISFIED'
  );
  const anyWeak = childResults.some(c => c.status === 'WEAK_EVIDENCE');
  const status: MatchOutcome = allSatisfied
    ? 'SATISFIED'
    : anyPartialOrSat
      ? 'PARTIALLY_SATISFIED'
      : anyWeak
        ? 'WEAK_EVIDENCE'
        : 'NOT_DEMONSTRATED';

  return {
    nodeId: node.nodeId,
    operator: node.operator,
    status,
    satisfiedCount: satisfiedChildren.length,
    requiredCount: childResults.length,
    satisfiedChildIds: satisfiedChildren.map(c => c.nodeId),
    unsatisfiedAlternativeIds: unsatisfiedChildren.map(c => c.nodeId),
    scoreCreditRatio: Math.min(1, avgCredit),
    childStatuses,
  };
}

export interface ResolvedBooleanLeafToken {
  canonicalSkillId: string;
  rawPhrase: string;
  normalizedName: string;
  isProvisional?: boolean;
}

/**
 * Recursive-descent parser for parenthesized Boolean skill clauses:
 * Supports nested AND / OR / "/" combinations such as:
 * - "AWS AND (Docker OR Kubernetes)"
 * - "(React AND TypeScript) OR (Angular AND JavaScript)"
 * - "AWS AND (Compute AND Storage) AND (Docker OR Kubernetes)"
 * Rejects unparenthesized mixed AND+OR or unbalanced parentheses as UNRESOLVED.
 */
export function parseNestedBooleanExpression(
  rawClause: string,
  resolveLeafTokens: (segment: string) => ResolvedBooleanLeafToken[],
  idPrefix: string
): RequirementLogicNode | null {
  const clause = rawClause.replace(/^[-•*▪●]\s+/, '').trim();
  const ambig = detectAmbiguousBooleanExpression(clause);
  if (ambig.ambiguous) {
    return {
      nodeId: `${idPrefix}_unresolved`,
      operator: 'UNRESOLVED',
      rawPhrase: clause,
      normalizedName: clause,
      unresolvedReason: ambig.reason,
    };
  }

  let nodeSeq = 0;

  function stripOuterParens(expr: string): string {
    let s = expr.trim();
    while (s.startsWith('(') && s.endsWith(')')) {
      let depth = 0;
      let wrapsAll = true;
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '(') depth++;
        else if (s[i] === ')') depth--;
        if (depth === 0 && i < s.length - 1) {
          wrapsAll = false;
          break;
        }
      }
      if (!wrapsAll) break;
      s = s.slice(1, -1).trim();
    }
    return s;
  }

  function splitTopLevelOperator(expr: string, opRegex: RegExp): string[] {
    const parts: string[] = [];
    let depth = 0;
    let lastIdx = 0;
    let i = 0;
    while (i < expr.length) {
      if (expr[i] === '(') depth++;
      else if (expr[i] === ')') depth--;
      else if (depth === 0) {
        const rest = expr.slice(i);
        const m = rest.match(opRegex);
        if (m && m.index === 0) {
          parts.push(expr.slice(lastIdx, i).trim());
          i += m[0].length;
          lastIdx = i;
          continue;
        }
      }
      i++;
    }
    parts.push(expr.slice(lastIdx).trim());
    return parts.filter(Boolean);
  }

  function parseNode(rawExpr: string): RequirementLogicNode | null {
    const expr = stripOuterParens(rawExpr);
    if (!expr) return null;

    const orParts = splitTopLevelOperator(expr, /^(?:\s+or\s+|\s+\/\s+)/i);
    if (orParts.length >= 2) {
      const children = orParts.map(parseNode).filter((n): n is RequirementLogicNode => n !== null);
      if (children.length < 2) return children[0] || null;
      return {
        nodeId: `${idPrefix}_or_${++nodeSeq}`,
        operator: 'ANY_OF',
        rawPhrase: expr,
        normalizedName: children.map(c => c.normalizedName || c.rawPhrase || c.nodeId).join(' OR '),
        children,
      };
    }

    const andParts = splitTopLevelOperator(expr, /^(?:\s+and\s+|\s*&\s*)/i);
    if (andParts.length >= 2) {
      const children = andParts.map(parseNode).filter((n): n is RequirementLogicNode => n !== null);
      if (children.length < 2) return children[0] || null;
      return {
        nodeId: `${idPrefix}_and_${++nodeSeq}`,
        operator: 'ALL_OF',
        rawPhrase: expr,
        normalizedName: children.map(c => c.normalizedName || c.rawPhrase || c.nodeId).join(' AND '),
        children,
      };
    }

    const tokens = resolveLeafTokens(expr);
    if (tokens.length === 0) return null;
    if (tokens.length === 1) {
      return {
        nodeId: `${idPrefix}_leaf_${++nodeSeq}`,
        operator: 'LEAF',
        canonicalSkillId: tokens[0].canonicalSkillId,
        rawPhrase: tokens[0].rawPhrase,
        normalizedName: tokens[0].normalizedName,
      };
    }
    return {
      nodeId: `${idPrefix}_and_${++nodeSeq}`,
      operator: 'ALL_OF',
      rawPhrase: expr,
      normalizedName: tokens.map(t => t.normalizedName).join(' AND '),
      children: tokens.map(t => ({
        nodeId: `${idPrefix}_leaf_${++nodeSeq}`,
        operator: 'LEAF',
        canonicalSkillId: t.canonicalSkillId,
        rawPhrase: t.rawPhrase,
        normalizedName: t.normalizedName,
      })),
    };
  }

  return parseNode(clause);
}
