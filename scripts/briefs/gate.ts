// ============================================================
// HireFlow Brief Quality Gate v3 (`npm run briefs:gate`)
// Pass `-- --v3-strict` to enforce all 6 HireFlow Brief Method v3 gates.
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { lintBriefs } from './lint';

export interface GateResult {
  passed: boolean;
  checksRun: number;
  checksPassed: number;
  failures: string[];
}

function detectCycle(briefs: Array<{ id: string; prerequisiteBriefIds?: string[] }>): string | null {
  const byId = new Map(briefs.map((b) => [b.id, b.prerequisiteBriefIds || []]));
  const state = new Map<string, 1 | 2>(); // 1 visiting, 2 done

  function dfs(id: string): string | null {
    state.set(id, 1);
    for (const next of byId.get(id) || []) {
      const s = state.get(next);
      if (s === 1) return `${id} -> ${next}`;
      if (!s && byId.has(next)) {
        const found = dfs(next);
        if (found) return found;
      }
    }
    state.set(id, 2);
    return null;
  }

  for (const b of briefs) {
    if (!state.get(b.id)) {
      const found = dfs(b.id);
      if (found) return found;
    }
  }
  return null;
}

export function runBriefsGate(options?: { v3Strict?: boolean }): GateResult {
  const root = process.cwd();
  const v3Strict = Boolean(options?.v3Strict);
  const datasetPath = path.join(root, 'src/data/suite/project-briefs.json');
  const failures: string[] = [];
  let checksRun = 0;
  let checksPassed = 0;

  console.log('====================================================');
  console.log(`HIREFLOW — BUILD BRIEFS QUALITY GATE (${v3Strict ? 'v3-strict' : 'baseline'})`);
  console.log('====================================================\n');

  // Check 1: Catalog existence
  checksRun++;
  if (!fs.existsSync(datasetPath)) {
    failures.push('Dataset file src/data/suite/project-briefs.json missing');
    return { passed: false, checksRun, checksPassed, failures };
  }
  checksPassed++;

  const briefs = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

  // Check 2: Core canonical schema completeness
  checksRun++;
  let schemaErrors = 0;
  const seenIds = new Set<string>();
  for (const b of briefs) {
    if (seenIds.has(b.id)) schemaErrors++;
    seenIds.add(b.id);
    if (
      !b.id ||
      !b.title ||
      !b.domain ||
      !b.difficulty ||
      !Array.isArray(b.techStack) ||
      b.techStack.length === 0 ||
      !b.problemStatement ||
      !Array.isArray(b.selfChecks) ||
      b.selfChecks.length === 0 ||
      !b.architectureDetail
    ) {
      schemaErrors++;
    }
    if (!b.lastReviewed || !b.reviewBy || !b.safetyLegal) {
      schemaErrors++;
    }
  }
  if (schemaErrors > 0) {
    failures.push(`Schema Error: ${schemaErrors} brief(s) missing canonical required fields or duplicate IDs`);
  } else {
    checksPassed++;
  }

  // Check 3: Linter Zero S0/S1 Rule
  checksRun++;
  const lintFindings = lintBriefs(briefs, { v3Strict, root });
  const criticalFindings = lintFindings.filter((f) => f.severity === 'S0' || f.severity === 'S1');
  if (criticalFindings.length > 0) {
    failures.push(
      `Lint Failure: ${criticalFindings.length} open S0/S1 findings (first: ${criticalFindings[0].defectClass} in ${criticalFindings[0].briefId}: ${criticalFindings[0].message})`,
    );
  } else {
    checksPassed++;
  }

  // Check 4: Staleness Gate (uses real current date)
  checksRun++;
  const today = new Date();
  const staleBriefs = briefs.filter((b: any) => !b.reviewBy || new Date(b.reviewBy) < today);
  if (staleBriefs.length > 0) {
    failures.push(`Currency Failure: ${staleBriefs.length} briefs have expired reviewBy dates`);
  } else {
    checksPassed++;
  }

  // Check 5: Prerequisite DAG Acyclicity
  checksRun++;
  const cycle = detectCycle(briefs);
  if (cycle) {
    failures.push(`Dependency Cycle: circular prerequisite detected (${cycle})`);
  } else {
    checksPassed++;
  }

  // Check 6: Verb Diversity in Resume Bullets (< 40% dominant verb)
  checksRun++;
  const verbCounts: Record<string, number> = {};
  for (const b of briefs) {
    const firstWord = String(b.portfolioBulletFormula || '').trim().split(/\s+/)[0] || '';
    if (firstWord) verbCounts[firstWord] = (verbCounts[firstWord] || 0) + 1;
  }
  const dominantVerb = Object.entries(verbCounts).find(([, count]) => count / briefs.length > 0.4);
  if (dominantVerb) {
    failures.push(`Verb Diversity Breach: Verb "${dominantVerb[0]}" used in ${dominantVerb[1]}/${briefs.length} briefs (> 40% threshold)`);
  } else {
    checksPassed++;
  }

  const passed = failures.length === 0;
  console.log(`Gate Checks Run: ${checksRun}`);
  console.log(`Gate Checks Passed: ${checksPassed}`);
  console.log(`Gate Result: ${passed ? 'PASSED' : 'FAILED'}\n`);

  if (!passed) {
    console.error('FAILURES DETECTED:');
    failures.forEach((f) => console.error(` - ${f}`));
  }
  return { passed, checksRun, checksPassed, failures };
}

if (process.argv[1] && process.argv[1].endsWith('gate.ts')) {
  const v3Strict = process.argv.includes('--v3-strict');
  const res = runBriefsGate({ v3Strict });
  process.exit(res.passed ? 0 : 1);
}
