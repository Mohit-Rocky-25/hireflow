// @vitest-environment node
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import briefs from '../../src/data/suite/project-briefs.json';
import demand from '../../src/data/suite/brief-demand.generated.json';
import { BRIEF_TRACKS, getBriefEvidenceLevel } from '../../src/features/suite/briefs/briefCore';

const LEGACY_DUPES = ['useCases', 'recruiterSignal', 'problemItSolves', 'architecture', 'scaleTargets', 'verificationRubric'];
const VALID_TRACKS = new Set(BRIEF_TRACKS.map((t) => t.id));
const TAX_CANONICALS = new Set(
  (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src/data/ats/skills-taxonomy.json'), 'utf8')) as Array<{ canonical: string }>).map(
    (t) => t.canonical,
  ),
);

describe('HireFlow Brief Method v3 schema', () => {
  it('removes all legacy duplicate fields from project-briefs.json', () => {
    for (const b of briefs as Array<Record<string, unknown>>) {
      for (const k of LEGACY_DUPES) {
        expect(b[k], `${b.id} still has legacy duplicate field "${k}"`).toBeUndefined();
      }
    }
  });

  it('has demand entries computed for every brief id', () => {
    const map = demand as Record<string, { liveRoleCount: number; employerCount: number; topMatchedSkills: string[]; computedAt: string }>;
    for (const b of briefs as Array<{ id: string }>) {
      const entry = map[b.id];
      expect(entry, `Missing demand entry for ${b.id}`).toBeDefined();
      expect(entry.liveRoleCount).toBeGreaterThanOrEqual(0);
      expect(entry.employerCount).toBeGreaterThanOrEqual(0);
      expect(entry.employerCount).toBeLessThanOrEqual(entry.liveRoleCount);
      expect(entry.computedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('validates v3 fields whenever a brief carries provenance', () => {
    const ids = new Set((briefs as Array<{ id: string }>).map((b) => b.id));
    for (const b of briefs as any[]) {
      if (!b.provenance) continue;
      expect(VALID_TRACKS.has(b.track), `${b.id}: invalid track ${b.track}`).toBe(true);
      expect(['foundation', 'core', 'signature']).toContain(b.tier);
      expect(b.realWorldAnchor?.sources?.length).toBeGreaterThanOrEqual(2);
      expect(b.realWorldAnchor?.sources?.length).toBeLessThanOrEqual(4);
      for (const s of b.realWorldAnchor.sources) {
        expect(s.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(s.httpStatus).toBeGreaterThanOrEqual(200);
        expect(s.httpStatus).toBeLessThan(400);
      }
      expect(b.canonicalSkills?.length).toBeGreaterThanOrEqual(3);
      expect(b.canonicalSkills?.length).toBeLessThanOrEqual(8);
      for (const skill of b.canonicalSkills) {
        expect(TAX_CANONICALS.has(skill), `${b.id}: unmapped canonical skill "${skill}"`).toBe(true);
      }
      expect(b.interviewConcepts?.length).toBeGreaterThanOrEqual(4);
      expect(b.interviewConcepts?.length).toBeLessThanOrEqual(6);
      for (const prereq of b.prerequisiteBriefIds || []) {
        expect(ids.has(prereq), `${b.id}: unknown prereq ${prereq}`).toBe(true);
        expect(prereq).not.toBe(b.id);
      }
      const introWords = String(b.plainIntro || '').trim().split(/\s+/).filter(Boolean).length;
      expect(introWords, `${b.id}: plainIntro words`).toBeGreaterThanOrEqual(30);
      expect(introWords, `${b.id}: plainIntro words`).toBeLessThanOrEqual(90);
      expect(b.similarProjects?.length, `${b.id}: similarProjects`).toBeGreaterThanOrEqual(2);
      expect(b.similarProjects?.length, `${b.id}: similarProjects`).toBeLessThanOrEqual(3);
      for (const p of b.similarProjects) {
        expect(p.url).toMatch(/^https:\/\//);
        expect(p.checkedAt, `${b.id}: ${p.url} checkedAt`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(p.httpStatus, `${b.id}: ${p.url} httpStatus`).toBeGreaterThanOrEqual(200);
        expect(p.httpStatus, `${b.id}: ${p.url} httpStatus`).toBeLessThan(400);
      }
      const hours = b.milestones.reduce((a: number, m: any) => a + m.hours, 0);
      expect(hours, `${b.id}: milestone hours sum`).toBe(b.estimatedHours);
      for (const m of b.milestones) {
        expect(m.guide, `${b.id} ${m.id}: guide`).toBeDefined();
        expect(m.guide.startHere.length).toBeGreaterThan(40);
        expect(m.guide.ifStuck.length).toBeGreaterThan(40);
        expect(m.guide.howToCheck.length).toBeGreaterThan(40);
        expect(m.guide.keyIdeas.length).toBeGreaterThanOrEqual(2);
        expect(m.guide.keyIdeas.length).toBeLessThanOrEqual(3);
        expect(`${m.title} ${m.description}`, `${b.id} ${m.id}: template milestone text`).not.toMatch(/Project scaffold|primary mechanism|Handle the hard edge cases/);
      }
      for (const t of b.suggestedTargets) {
        expect(t, `${b.id}: target "${t}"`).toMatch(/\d|no fixed/i);
        expect(t, `${b.id}: target "${t}"`).toMatch(/Measure:\s*\S/);
      }
      expect(new Set(b.techStack.map((x: string) => x.toLowerCase())).size, `${b.id}: tool listed twice`).toBe(b.techStack.length);
      for (const c of [...b.conceptReferences, ...b.interviewConcepts]) {
        expect(c.concept, `${b.id}: cut-off concept`).not.toMatch(/\u2026\s*$/);
      }
      expect(b.provenance.humanReviews).toEqual([]);
      const badge = getBriefEvidenceLevel(b, (demand as any)[b.id]);
      expect(['anchored-demand-backed', 'anchored']).toContain(badge);
    }
  });
});
