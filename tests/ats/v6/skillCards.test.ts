import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import tune from '../../fixtures/cs-pack/pairs.tune.json';
import { SKILL_CARDS } from '../../../src/features/ats/knowledge/cards';
import { cardPlan, GO_FURTHER } from '../../../src/features/ats/knowledge/cards/plan';
import { skillCardSchema } from '../../../src/features/ats/knowledge/cards/schema';
import { SKILL_BY_ID } from '../../../src/features/ats/knowledge/taxonomy';
import { ALL_OPPORTUNITIES } from '../../../src/features/suite/credentials/data/opportunitiesData';
import { runAtsEngine } from '../../../src/features/ats/engine';

// Owner decision, 26 Dec 2026: one card per skill, and an incomplete card cannot ship.
const cards = [...SKILL_CARDS.values()];
const certificates = new Map(ALL_OPPORTUNITIES.filter((o) => o.kind === 'certification').map((o) => [o.id, o]));

describe('skill cards', () => {
  it('every file in skills/ is listed, once', () => {
    const files = fs.readdirSync(path.resolve(__dirname, '../../../src/features/ats/knowledge/cards/skills')).map((f) => f.replace(/\.ts$/, ''));
    expect([...SKILL_CARDS.keys()].sort()).toEqual(files.sort());
    expect(cards.length).toBeGreaterThanOrEqual(50);
  });

  it.each(cards.map((c) => [c.id, c] as const))('%s is complete', (_id, c) => {
    expect(skillCardSchema.safeParse(c).error?.issues ?? []).toEqual([]);
    expect(SKILL_BY_ID.has(c.id)).toBe(true);
    for (const id of c.learnFirst) {
      expect(SKILL_BY_ID.has(id), id).toBe(true);
      expect(id).not.toBe(c.id);
    }
    const all = JSON.stringify(c);
    expect(all).not.toMatch(/\b(?:days?|weeks?|months?|hours?|minutes?|deadlines?)\b/i);
    expect(all).not.toMatch(/\u2014/);
    if ('id' in c.certificate) {
      const known = certificates.get(c.certificate.id);
      expect(known, c.certificate.id).toBeDefined();
      expect([c.certificate.name, c.certificate.url]).toEqual([known!.name, known!.officialUrl]);
    }
    expect(c.easy.title).not.toBe(c.harder.title);
  });

  it('no skill needs itself, however far back you go', () => {
    const visit = (id: string, trail: string[]): void => {
      expect(trail, [...trail, id].join(' > ')).not.toContain(id);
      for (const x of SKILL_CARDS.get(id)?.learnFirst ?? []) visit(x, [...trail, id]);
    };
    for (const c of cards) visit(c.id, []);
  });

  it('a plan holds the order, both projects, the certificate verdict and a repository', () => {
    const p = cardPlan('docker')!;
    expect(p.topics).toHaveLength(SKILL_CARDS.get('docker')!.steps.length);
    expect(p.proofProject).toMatch(/Done when:/);
    expect(p.goFurther).toMatch(/Certificate: .* Open source: /);
    expect(p.resources.at(-1)!.url).toMatch(/^https:\/\/github\.com\//);
  });
});

describe('one row, one plan', () => {
  type Pair = { id: string; resume: string; post: string; notCs: boolean };
  it('every row that still needs proof has a learning item, and a card is used where one exists', () => {
    for (const p of (tune as Pair[]).filter((x) => !x.notCs)) {
      const v6 = (runAtsEngine(p.resume, p.post, { today: new Date('2026-12-26T00:00:00Z') }) as any).result.v6;
      const items = new Map(v6.learning.items.map((i: any) => [i.skillId, i]));
      for (const r of v6.requirements) {
        if (r.notScored) continue;
        const mine = r.skillIds.map((id: string) => items.get(id)).filter(Boolean) as any[];
        if (r.level === 'work' || r.level === 'project') continue;
        expect(mine.length, `${p.id} ${r.label}`).toBeGreaterThan(0);
        for (const i of mine) {
          const card = SKILL_CARDS.get(i.skillId);
          if (!card) continue;
          expect(i.exampleBullet).toBe(card.line);
          expect(i.topics).toEqual(card.steps.map((s) => s.learn));
          expect(i.steps.some((s: any) => s.title === GO_FURTHER)).toBe(r.level !== 'listed');
        }
      }
    }
  }, 60_000);
});
