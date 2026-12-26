// ============================================================
// Skill card — everything the report says about one skill (owner decision, 26 Dec 2026): what proves it, what to
// learn first, the steps with a free link, one easy and one harder project, a certificate or an honest "none", and
// an open source project a beginner can start with.
// Strict rules: no day / week / month / hour wording; numbers only "if measured"; free resources only.
// ============================================================

import { z } from 'zod';

const text = (max: number) => z.string().trim().min(8).max(max);
const link = z.object({ title: z.string().min(3).max(80), url: z.string().url().startsWith('https://') });
const project = z.object({
  title: z.string().min(6).max(60),
  /** What to build. */
  make: text(260),
  /** How the person knows it is finished: something to check, not a feeling. */
  done: text(200),
});

export const skillCardSchema = z
  .object({
    /** Taxonomy id. The names people write live in the taxonomy (csSkillNames.ts). */
    id: z.string().regex(/^[a-z0-9_]+$/),
    why: text(200),
    /** What counts as proof on a resume. */
    proof: text(200),
    /** What it is often mixed up with. */
    notThis: text(160).optional(),
    learnFirst: z.array(z.string()).max(3),
    steps: z.array(z.object({ learn: z.string().min(6).max(80), read: link.optional() })).min(2).max(5),
    easy: project,
    harder: project,
    /** A certificate from our checked list and when it is worth taking, or why none is. `roles`: only for these job titles. */
    certificate: z.union([z.object({ id: z.string(), name: z.string(), url: z.string().url(), when: text(200), roles: z.string().optional() }), z.object({ none: text(200) })]),
    openSource: z.object({ name: z.string().regex(/^[\w.-]+\/[\w.-]+$/), url: z.string().url().startsWith('https://github.com/'), start: text(200), later: z.literal(true).optional() }),
    /** `later`: a large or advanced project, so it is not offered as a first contribution. */
    /** A resume line to fill in. Blanks in [brackets]; a number is asked for only "if measured". */
    line: text(220).refine((l) => /\[[^\]]+\]/.test(l), 'needs a [blank] to fill'),
    evidence: z.array(text(160)).min(2).max(4),
  })
  .strict()
  .refine((c) => c.steps.some((s) => s.read) || c.id === 'communication_skills', 'needs at least one free link');

export type SkillCard = z.infer<typeof skillCardSchema>;
