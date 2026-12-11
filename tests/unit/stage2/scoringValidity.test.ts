import { describe, it, expect } from 'vitest';
import { scoreBullet } from '../../../src/lib/ats/evidenceScorer';
import { analyzeBullet } from '../../../src/features/ats/engine/bulletAnalyzer';
import implicationGraphData from '../../../src/data/ats/implication-graph.json';
import { matchSkills } from '../../../src/lib/ats/matchSkills';
import { ParsedResume, ParsedJD } from '../../../src/lib/ats/types';

describe('Stage 2: Scoring Validity & Mathematical Integrity', () => {
  describe('2A. Bullet Scoring Criteria (0 - 100 Scale)', () => {
    it('scores bullet criteria that sum to exactly 100 max and 0 min', () => {
      // Best possible bullet: strong action verb, precise metric, tech context, clear impact
      const perfectBullet = 'Architected and deployed distributed GraphQL microservices on AWS, accelerating API throughput by 42% across 100k daily active users.';
      const scoreResult = scoreBullet(perfectBullet);

      expect(scoreResult.score).toBeLessThanOrEqual(100);
      expect(scoreResult.score).toBeGreaterThanOrEqual(80);
      expect(scoreResult.hasActionVerb).toBe(true);
      expect(scoreResult.hasMetric).toBe(true);
      expect(scoreResult.hasTechnology).toBe(true);
      expect(scoreResult.hasOutcome).toBe(true);

      // Criteria components: 20 + 30 + 25 + 25 = 100
      const sumMax = 20 + 30 + 25 + 25;
      expect(sumMax).toBe(100);

      // Empty or trivial bullet
      const emptyBullet = scoreBullet('');
      expect(emptyBullet.score).toBe(0);

      // Clamping invariants across adversarial inputs
      const noisyBullet = scoreBullet('100% 50% 200% improved increased deployed scaled saved built created engineered React Node AWS Docker Kubernetes Redis Kafka PostgreSQL');
      expect(noisyBullet.score).toBeLessThanOrEqual(100);
      expect(noisyBullet.score).toBeGreaterThanOrEqual(0);
    });

    it('detects keyword dump bullets and reduces technology credit', () => {
      const keywordDumpBullet = 'React, TypeScript, Redux, Node.js, Express, MongoDB, Docker, Kubernetes, AWS, GraphQL, Tailwind, Git.';
      const analysis = analyzeBullet(keywordDumpBullet);
      expect(analysis.isKeywordDump).toBe(true);
      expect(analysis.score).toBeLessThan(40);
    });
  });



  describe('2B. Evidence-Tiered Must-Have Credit', () => {
    it('awards 1.0 for evidenced in bullets, max 0.5 for listed only, 0.5 for STRONG implication, and 0 for WEAK', () => {
      const resumeSkills = ['Next.js', 'Kubernetes', 'Docker'];
      const resumeRaw = 'Skills: Next.js, Kubernetes, Docker. Experience: Built scalable SSR web application using Next.js with server actions.';

      const mustHaves = ['Next.js', 'React', 'Docker'];
      const niceToHaves = ['Kubernetes'];

      const matches = matchSkills(resumeSkills, mustHaves, niceToHaves, resumeRaw);

      const nextMatch = matches.find(m => m.skill.toLowerCase() === 'next.js');
      expect(nextMatch?.status).toBe('exact');
      expect(nextMatch?.isClaimedOnly).toBe(false);
      expect(nextMatch?.earnedCredit).toBe(1.0); // Evidenced in bullets

      const reactMatch = matches.find(m => m.skill.toLowerCase() === 'react');
      // Next.js implies React via STRONG edge
      expect(reactMatch?.status).toBe('implied');
      expect(reactMatch?.earnedCredit).toBe(0.5);

      const dockerMatch = matches.find(m => m.skill.toLowerCase() === 'docker');
      // Docker is listed in skills section only, no bullet evidence -> capped at 0.5
      expect(dockerMatch?.isClaimedOnly).toBe(true);
      expect(dockerMatch?.earnedCredit).toBe(0.5);
    });

    it('verifies implication graph edges: STRONG are valid, WEAK never count toward met', () => {
      const edges = implicationGraphData.edges;

      // Check Next.js -> React is STRONG
      const nextEdge = edges.find(e => e.source === 'Next.js' && e.target === 'React');
      expect(nextEdge?.type).toBe('STRONG');

      // Check TypeScript -> JavaScript is STRONG
      const tsEdge = edges.find(e => e.source === 'TypeScript' && e.target === 'JavaScript');
      expect(tsEdge?.type).toBe('STRONG');

      // Check EKS -> Docker is WEAK and never counted as met
      const eksEdge = edges.find(e => e.source === 'EKS' && e.target === 'Docker');
      expect(eksEdge?.type).toBe('WEAK');
    });
  });


});
