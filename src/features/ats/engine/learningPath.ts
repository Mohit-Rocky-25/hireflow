// ============================================================
// ATS Resume Roaster — Stage 5 Learning Path Generator (<300 lines)
// Strict rule: Zero days, dates, deadlines or time estimates.
// ============================================================

import prerequisitesData from '../knowledge/prerequisites.json';
import skillsData from '../knowledge/skills.json';
import actionVerbsData from '../knowledge/action-verbs.json';
import { isStrongVerb, isWeakBulletWording } from './bulletAnalyzer';
import { SKILL_PLAYBOOKS, getGenericPlaybook } from '../knowledge/learningData';
import { buildStructuredRewrite, pickResultPrompt, isActionVerbToken } from './bulletRewriter';
import { getCatalogPlaybook, getResources, getEffort } from '../knowledge/learningCatalog';
import {
  SkillResult,
  BulletAnalysis,
  LearningPathResult,
  LearningPathItem,
  LearningStage,
  WeakBulletRewrite,
  TargetTierId,
} from './types';

export interface GenerateLearningPathParams {
  skillResults: SkillResult[];
  roleTitle?: string;
  targetTier?: TargetTierId | string;
  projects?: Array<{ title: string; techStack?: string[] }>;
  bullets?: BulletAnalysis[];
}

const FOUNDATION_CATEGORIES = new Set(['languages', 'fundamentals', 'version_control']);
const FOUNDATION_SKILLS = new Set([
  'javascript', 'python', 'java', 'sql', 'cpp', 'c', 'html', 'css',
  'git', 'dsa', 'oop', 'linux', 'rest_apis', 'bash',
]);

/**
 * Builds dependency graphs from static prerequisite rules.
 */
function buildPrerequisiteMaps() {
  const prereqOf = new Map<string, string[]>(); // skillId -> prerequisites it needs
  const unlocksMap = new Map<string, string[]>(); // skillId -> skills it unlocks

  for (const chain of prerequisitesData.chains) {
    prereqOf.set(chain.skillId, chain.prerequisites);
    for (const p of chain.prerequisites) {
      const list = unlocksMap.get(p) || [];
      list.push(chain.skillId);
      unlocksMap.set(p, list);
    }
  }

  return { prereqOf, unlocksMap };
}

/**
 * Strips weak introductory phrases from real resume bullets.
 */
function stripWeakPrefix(text: string): string {
  let cleaned = text.trim();
  const lower = cleaned.toLowerCase();
  const allWeak = [
    ...actionVerbsData.weakPhrases,
    'collaborated in',
    'collaborated with',
    'partnered with',
  ];
  for (const phrase of allWeak) {
    if (lower.startsWith(phrase)) {
      cleaned = cleaned.slice(phrase.length).trim();
      cleaned = cleaned.replace(/^(\s*to\s+|\s*with\s+|\s*in\s+|\s*for\s+|\s*and\s+)/i, '').trim();
      break;
    }
  }
  cleaned = cleaned.replace(/^(developing|building|creating|implementing|fixing|integrating|handling)\s+/i, '').trim();
  const firstWord = cleaned.split(/\s+/)[0];
  const isLikelyProjectOrProperNoun = /^[A-Z][a-zA-Z0-9_-]+$/.test(firstWord) && (
    /^[A-Z]{2,}/.test(firstWord) ||
    /^[A-Z][a-z]+[A-Z]/.test(firstWord) ||
    ['tourly', 'unisync', 'localpro'].includes(firstWord.toLowerCase())
  );
  if (isLikelyProjectOrProperNoun) {
    return cleaned;
  }
  return cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
}

const ASSISTED_PHRASE = /\b(?:assisted|helped|shadowed|contributed\s+to|participated\s+in|supported)\b/i;

/** True when the bullet opens with a verb (strong, weak, or any regular past tense). */
function startsWithActionVerb(text: string): boolean {
  const first = (text.trim().split(/\s+/)[0] || '').replace(/[^A-Za-z-]/g, '');
  if (!first) return false;
  if (isStrongVerb(first.toLowerCase()) || isActionVerbToken(first)) return true;
  return /^[A-Za-z-]{3,}ed$/i.test(first) || /^(?:built|led|ran|wrote|made|set|cut|grew|drove|won|took|gave|kept|met|sent|spent|taught|thought|brought|bought|sold|told|held|found|began|became|chose|rose|fell)$/i.test(first);
}

/**
 * Pure deterministic generator for sequenced learning path.
 */
export function generateLearningPath(params: GenerateLearningPathParams): LearningPathResult {
  const { prereqOf, unlocksMap } = buildPrerequisiteMaps();
  const roleTitle = params.roleTitle || 'Software Engineer';

  // 1. Filter missing and weak-evidence skills
  const candidates = params.skillResults.filter(
    (s) => s.status === 'missing' || s.status === 'weak'
  );

  const candidateIds = new Set(candidates.map((c) => c.skillId));

  // 2. Topological & Priority Ordering
  // Skills with uncompleted prerequisites in the candidate set must wait.
  const scheduled: SkillResult[] = [];
  const remaining = [...candidates];
  const completedIds = new Set<string>();

  while (remaining.length > 0) {
    // Find candidate skills whose prerequisites among candidates are already completed
    const ready = remaining.filter((c) => {
      const needed = prereqOf.get(c.skillId) || [];
      return needed.every((req) => !candidateIds.has(req) || completedIds.has(req));
    });

    if (ready.length === 0) {
      // Break cycle fallback if any cyclic constraint exists
      scheduled.push(remaining.shift()!);
      continue;
    }

    // Sort ready candidates by (a) must-have weight, (b) unlocks count, (c) canonical
    ready.sort((a, b) => {
      const aMust = a.required === 'must' ? 1000 : 0;
      const bMust = b.required === 'must' ? 1000 : 0;
      const aWeight = a.weight * 50;
      const bWeight = b.weight * 50;
      const aUnlocks = (unlocksMap.get(a.skillId)?.length || 0) * 20;
      const bUnlocks = (unlocksMap.get(b.skillId)?.length || 0) * 20;
      const scoreA = aMust + aWeight + aUnlocks;
      const scoreB = bMust + bWeight + bUnlocks;

      if (scoreA !== scoreB) return scoreB - scoreA;
      return a.canonical.localeCompare(b.canonical);
    });

    const chosen = ready[0];
    scheduled.push(chosen);
    completedIds.add(chosen.skillId);
    const idx = remaining.findIndex((r) => r.skillId === chosen.skillId);
    remaining.splice(idx, 1);
  }

  // 3. Partition into Three Stages
  const primaryProject = params.projects && params.projects.length > 0 ? params.projects[0].title : null;
  const projectContext = primaryProject ? `project "${primaryProject}"` : 'production portfolio application';

  const items: LearningPathItem[] = scheduled.map((skill, index) => {
    const unlocks = unlocksMap.get(skill.skillId) || [];
    const needed = prereqOf.get(skill.skillId) || [];
    const unlocksInRole = unlocks.filter((u) => params.skillResults.some((sr) => sr.skillId === u));

    // Assign Stage
    let stage: LearningStage;
    if (FOUNDATION_CATEGORIES.has(skill.category) || FOUNDATION_SKILLS.has(skill.skillId) || unlocksInRole.length > 0) {
      stage = 'Foundation';
    } else if (skill.required === 'must') {
      stage = 'Core Role Skills';
    } else {
      stage = 'Differentiators';
    }

    // Load Playbook
    const catalog = getCatalogPlaybook(skill.skillId, skill.category, skill.canonical, roleTitle);
    const playbook = SKILL_PLAYBOOKS[skill.skillId] || catalog || getGenericPlaybook(skill.canonical, roleTitle);

    let orderRationale = `Must-have in this job description (priority ${skill.weight} of 5).`;
    if (unlocksInRole.length > 0) {
      orderRationale = `Learn this first: it is a prerequisite for ${unlocksInRole.join(', ')}.`;
    } else if (needed.length > 0) {
      orderRationale = `Builds on ${needed.join(', ')}.`;
    } else if (skill.required === 'nice') {
      orderRationale = 'Preferred skill: it strengthens your application but is not required.';
    }

    // Point at the candidate's own project, never a fixed "[N] requests / [X%] latency" claim that
    // makes no sense for most skills (A/B testing, Tailwind, Jest...).
    const exampleBullet = !SKILL_PLAYBOOKS[skill.skillId] && catalog
      ? catalog.resumeAction
      : `${playbook.resumeAction.replace(/^.*?:/i, '').trim()} [e.g. for ${projectContext}: what you built with ${skill.canonical}, how you used it, and a measured result such as [X%] or [N] items, only if you measured it].`;

    return {
      skillId: skill.skillId,
      canonical: skill.canonical,
      category: skill.category,
      stage,
      stageOrder: index + 1,
      required: skill.required,
      status: skill.status as 'missing' | 'weak',
      weight: skill.weight,
      whyItMatters: playbook.whyItMatters,
      orderRationale,
      prerequisitesNeeded: needed,
      unlocksSkills: unlocksInRole,
      steps: [
        { stepNumber: 1, title: 'Learn', action: playbook.concepts },
        { stepNumber: 2, title: 'Build proof', action: playbook.proofProject },
        { stepNumber: 3, title: 'Add it to your resume', action: playbook.resumeAction },
      ],
      exampleBullet,
      evidenceOfDone: playbook.evidence,
      topics: catalog?.topics,
      resources: getResources(skill.skillId, skill.category),
      effort: catalog?.effort || getEffort(skill.category),
    };
  });

  const stageWeights: Record<LearningStage, number> = {
    Foundation: 1,
    'Core Role Skills': 2,
    Differentiators: 3,
  };

  items.sort((a, b) => {
    if (stageWeights[a.stage] !== stageWeights[b.stage]) {
      return stageWeights[a.stage] - stageWeights[b.stage];
    }
    return a.stageOrder - b.stageOrder;
  });

  items.forEach((item, idx) => {
    item.stageOrder = idx + 1;
  });

  // 4. Generate Resume Rewrites only for wording-weak bullets
  const realBullets = (params.bullets || []).filter((b) => b.rawText && b.rawText.trim().length > 15);
  realBullets.sort((a, b) => a.score - b.score);
  const underperformingBullets = realBullets.filter((b) => isWeakBulletWording(b));

  const rewrites: WeakBulletRewrite[] = underperformingBullets
    .map((bullet) => {
      const original = bullet.rawText.trim().replace(/^(?:[*\-•▪●]+\s*)/, '');
      const isAssisted = ASSISTED_PHRASE.test(original);
      const startsWithVerb = startsWithActionVerb(original);

      // Never prepend a verb onto a bullet that already opens with one ("Engineered cut ..."), never
      // pick a verb that adds a claim ("Containerized"), and never rewrite the candidate's words.
      let suggestedVerb: string;
      let rewritten = original.replace(/\.$/, '');
      let weakness: string;
      if (bullet.hasWeakPhrase) {
        suggestedVerb = isAssisted ? 'Collaborated on' : 'Delivered';
        rewritten = `${suggestedVerb} ${stripWeakPrefix(original).replace(/\.$/, '')}`;
        weakness = `Starts with "${bullet.weakPhrase}", which hides what you did. Lead with your own action.`;
      } else if (!startsWithVerb) {
        // Opens with an outcome ("Crash rate dropped from 2.1% to 0.4% ..."): keep it, and ask for the
        // action that caused it in front. Never a verb that adds a claim; keep the original casing.
        suggestedVerb = '[What you did]';
        rewritten = `${suggestedVerb} → ${original.replace(/\.$/, '')}`;
        weakness = 'Opens with the outcome instead of your action. Put what you did first (for example "Fixed …, cutting …").';
      } else if (isAssisted) {
        // "Helped migrate ..." keeps the candidate's words and asks for their own part.
        suggestedVerb = original.split(/\s+/)[0];
        rewritten = `${original.replace(/\.$/, '')} [say which part you did yourself]`;
        weakness = `"${suggestedVerb}" hides your own part. Say what you did yourself.`;
      } else {
        // Keep the candidate's own verb; the gap is specificity or a missing result.
        suggestedVerb = original.split(/\s+/)[0];
        weakness = bullet.hasMetric
          ? 'Opening verb is generic; a more specific verb would show your role.'
          : 'Opening verb is generic and there is no measured result.';
      }
      const templateRewrite = bullet.hasMetric
        ? `${rewritten} [optional: add scale only if measured, e.g. [N] users or [X%]].`
        : `${rewritten}, ${pickResultPrompt(original)}.`;
      const structured = buildStructuredRewrite(original, { hasMetric: bullet.hasMetric, skillResults: params.skillResults });

      return {
        originalBullet: bullet.rawText,
        score: bullet.score,
        weakness,
        suggestedVerb,
        templateRewrite,
        placeholders: [
          '[X%] — Replace with measured speedup, capacity gain, or error rate drop (only if directly observed)',
          '[N] — Replace with true count of endpoints, database rows, or users (only if directly observed)',
        ],
        structuredRewrite: structured.structuredRewrite,
        rewriteIfTrue: structured.rewriteIfTrue,
        issues: structured.issues,
        keywordSwaps: structured.keywordSwaps,
        toolHints: structured.toolHints,
      };
    });


  const byStage = {
    foundation: items.filter((i) => i.stage === 'Foundation'),
    core: items.filter((i) => i.stage === 'Core Role Skills'),
    differentiators: items.filter((i) => i.stage === 'Differentiators'),
  };

  return {
    items,
    byStage,
    totalSkillsToAcquire: items.length,
    mustHaveCount: items.filter((i) => i.required === 'must').length,
    niceToHaveCount: items.filter((i) => i.required === 'nice').length,
    rewrites,
  };
}
