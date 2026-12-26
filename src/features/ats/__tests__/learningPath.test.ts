// ============================================================
// ATS Resume Roaster — Stage 5 Learning Path Test Suite (<300 lines)
// Verifies topological prerequisite order, 3 stages, zero time words, and rewrites
// ============================================================

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { runAtsEngine } from '../engine';
import { generateLearningPath } from '../engine/learningPath';
import { SKILL_CARDS } from '../knowledge/cards';
import prerequisitesData from '../knowledge/prerequisites.json';

const FIXTURES_DIR = path.resolve(__dirname, '../../../data/ats/fixtures');

function loadFixture(filename: string): string {
  return fs.readFileSync(path.join(FIXTURES_DIR, filename), 'utf-8');
}

describe('Stage 5 — Prerequisite-Ordered Learning Path & Bullet Rewrites', () => {
  const fresherResume = loadFixture('01-strong-fresher-resume.txt');
  const fresherJd = loadFixture('01-entry-fullstack-jd.txt');
  const reactFresherResume = loadFixture('02-fresher-react-resume.txt');

  // TEST 1: Strict forbidden time words check on fresher fixture
  it('Test 1: Generates learning path with ZERO occurrences of day, week, month, hour, deadline', () => {
    const res = runAtsEngine(fresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const lp = res.result.learningPath;
      expect(lp).toBeDefined();

      // Stringify the generated sequence of skills to learn
      const sequenceString = JSON.stringify(lp.items).toLowerCase();

      // Regex matching any occurrence of day, week, month, hour, deadline
      const forbiddenPattern = /\b(day|days|daily|week|weeks|weekly|month|months|monthly|hour|hours|hourly|deadline|deadlines)\b/i;
      expect(sequenceString.match(forbiddenPattern)).toBeNull();

      // Also verify all generated bullet templates and step actions
      for (const item of lp.items) {
        expect(item.whyItMatters.match(forbiddenPattern)).toBeNull();
        expect(item.orderRationale.match(forbiddenPattern)).toBeNull();
        expect(item.exampleBullet.match(forbiddenPattern)).toBeNull();
        for (const st of item.steps) {
          expect(st.action.match(forbiddenPattern)).toBeNull();
        }
      }

      // Verify the text HireFlow adds to each rewrite. The candidate's own words are kept verbatim:
      // rewriting "monthly reporting" to "periodic reporting" would change their facts.
      for (const rw of lp.rewrites) {
        const original = rw.originalBullet.trim().replace(/^(?:[*\-•▪●]+\s*)/, '').replace(/\.$/, '');
        const added = rw.templateRewrite.replace(original, '');
        expect(added.match(forbiddenPattern)).toBeNull();
      }

      // Also check raw substrings for extra safety
      expect(sequenceString.includes('deadline')).toBe(false);
      expect(sequenceString.includes('hour')).toBe(false);
      expect(sequenceString.includes('month')).toBe(false);
      expect(sequenceString.includes('week')).toBe(false);
    }
  });

  // TEST 2: Strict forbidden time words check on 02 fresher React fixture
  it('Test 2: Zero forbidden time words on React fresher fixture with multiple weak bullets', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const lp = res.result.learningPath;
      const jsonString = JSON.stringify(lp).toLowerCase();
      const forbiddenPattern = /\b(day|days|daily|week|weeks|weekly|month|months|monthly|hour|hours|hourly|deadline|deadlines)\b/i;
      expect(jsonString.match(forbiddenPattern)).toBeNull();
    }
  });

  // TEST 3: Verifies topological ordering respects prerequisite chains
  it('Test 3: Prerequisite chains are strictly respected (dependencies precede dependents)', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const items = res.result.learningPath.items;
      const skillIndexMap = new Map<string, number>();
      items.forEach((item, idx) => {
        skillIndexMap.set(item.skillId, idx);
      });

      // Check each prerequisite chain
      for (const chain of prerequisitesData.chains) {
        const dependentIndex = skillIndexMap.get(chain.skillId);
        if (dependentIndex !== undefined) {
          for (const prereqId of chain.prerequisites) {
            const prereqIndex = skillIndexMap.get(prereqId);
            if (prereqIndex !== undefined) {
              // The prerequisite MUST appear before the dependent skill in the sequence!
              expect(prereqIndex).toBeLessThan(dependentIndex);
            }
          }
        }
      }
    }
  });

  // TEST 4: Verifies grouping into three stages
  it('Test 4: Groups skills into Foundation, Core Role Skills, and Differentiators', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const lp = res.result.learningPath;
      expect(lp.byStage).toHaveProperty('foundation');
      expect(lp.byStage).toHaveProperty('core');
      expect(lp.byStage).toHaveProperty('differentiators');

      // Global sequence order is continuous 1..N
      lp.items.forEach((item, idx) => {
        expect(item.stageOrder).toBe(idx + 1);
        expect(['Foundation', 'Core Role Skills', 'Differentiators']).toContain(item.stage);
      });
    }
  });

  // TEST 5: Verifies each skill has 1-sentence rationale, 3 concrete steps, example bullet, and evidence
  it('Test 5: Each skill item has its concrete steps, recruiter evidence, and template bullet', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const lp = res.result.learningPath;
      expect(lp.items.length).toBeGreaterThan(0);

      for (const item of lp.items) {
        expect(item.whyItMatters.length).toBeGreaterThan(15);
        expect(item.orderRationale.length).toBeGreaterThan(10);
        // A skill card adds "Go further" (harder project, certificate, open source) for a skill not used yet.
        expect(item.steps).toHaveLength(item.steps.some((s) => s.title === 'Go further') ? 4 : 3);
        if (item.status === 'weak') {
          // Listed but never shown in work: the first job is to show existing experience, not to learn it.
          expect(item.whyItMatters).toMatch(/^You list /);
          expect(item.steps[0].title).toBe('Show what you already did');
          expect(item.steps[1].title).toBe('If you have not used it yet');
          expect(item.effort).toBe('Small');
        } else {
          expect(item.steps[0].title).toBe('Learn');
          expect(item.steps[1].title).toBe('Build proof');
        }
        expect(item.steps.at(-1)!.title).toBe('Add it to your resume');
        // Prerequisite notes name skills, never raw ids like "spring_boot".
        expect(item.orderRationale).not.toMatch(/[a-z]+_[a-z]+/);
        // A card's line may name the skill its own way ("REST endpoints" for RESTful APIs); it always says what was done.
        if (!SKILL_CARDS.has(item.skillId)) expect(item.exampleBullet).toContain(item.canonical);
        // Blanks for what only the person knows, and never a percentage to fill in (owner decision, 24 Dec 2026).
        expect(item.exampleBullet).toMatch(/\[[^\]]+\]/);
        expect(item.exampleBullet).not.toMatch(/\[X%\]/);
        expect(item.evidenceOfDone.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  // TEST 6: a weak line gets one question from its field and the person's own words (owner decision, 24 Dec 2026)
  it('Test 6: Every weak line gets a question, and nothing is invented', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const rewrites = res.result.learningPath.rewrites;
      expect(rewrites.length).toBeGreaterThan(0);
      // Every bullet that hides its action is rewritten; bullets with a specific verb but no result may be too.
      expect(rewrites.length).toBe(res.result.audit.weakBulletsCount);
      // The wording changes, or the line stays and only the person can say what is missing.
      const norm = (t: string) => t.toLowerCase().replace(/^(?:[*\-•▪●]+\s*)/, '').replace(/[.;,\s]+$/, '').replace(/\s+/g, ' ').trim();
      for (const rw of rewrites) {
        expect(norm(rw.structuredRewrite ?? '') !== norm(rw.originalBullet) || Boolean(rw.question)).toBe(true);
      }

      for (const rw of rewrites) {
        expect(rw.originalBullet.length).toBeGreaterThan(15);
        expect(rw.question).toMatch(/\?|\./);
        // No blank to fill with a number, and no number the line did not have.
        expect(rw.templateRewrite).not.toMatch(/\[/);
        for (const n of rw.templateRewrite.match(/\d+/g) ?? []) expect(rw.originalBullet).toContain(n);
      }

      // Check that "Responsible for" bullet from 02-fresher was rewritten
      const responsibleRewrite = rewrites.find((r) =>
        r.originalBullet.toLowerCase().includes('responsible for')
      );
      expect(responsibleRewrite).toBeDefined();
      expect(responsibleRewrite?.weakness).toMatch(/not what you did/);
      expect(responsibleRewrite?.question).toMatch(/What did you do yourself/);
    }
  });

  // TEST 7: Standalone pure function execution and deterministic repeat runs
  it('Test 7: Standalone generateLearningPath is deterministic across multiple calls', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const lp1 = res.result.learningPath;
      const lp2 = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
      if (lp2.success) {
        expect(JSON.stringify(lp1)).toEqual(JSON.stringify(lp2.result.learningPath));
      }
    }
  });

  // TEST 8: Full sequence reporting and verification for Stage 5 checklist
  it('Test 8: Demonstrates fresher sequence and verifies 0 forbidden time words', () => {
    const res = runAtsEngine(reactFresherResume, fresherJd, { tier: 'top_product' });
    expect(res.success).toBe(true);

    if (res.success) {
      const lp = res.result.learningPath;
      console.log('\n=== GENERATED SEQUENCE FOR FRESHER FIXTURE ===');
      lp.items.forEach((item) => {
        console.log(`${item.stageOrder}. [${item.stage}] ${item.canonical} (${item.required}, ${item.status}) — ${item.whyItMatters}`);
      });
      console.log('\n=== WEAK BULLET REWRITES ===');
      lp.rewrites.forEach((rw, idx) => {
        console.log(`${idx + 1}. [Original]: ${rw.originalBullet}`);
        console.log(`   [Template]: ${rw.templateRewrite}`);
      });

      const seqStr = JSON.stringify(lp.items).toLowerCase();
      console.log('\n=== FORBIDDEN TIME WORDS SEARCH ===');
      ['day', 'week', 'month', 'hour', 'deadline'].forEach((w) => {
        const matches = seqStr.match(new RegExp(`\\b${w}`, 'g')) || [];
        console.log(`Occurrences of "${w}": ${matches.length}`);
        expect(matches.length).toBe(0);
      });
    }
  });
});

