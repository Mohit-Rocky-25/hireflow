import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeJobDescription } from '../../../src/features/ats/engine/jdAnalyzer';
import { tagJdLines, tagForSkills, jdCoverage, jdHasSections } from '../../../src/features/ats/engine/jdTagger';

const DIR = 'src/features/ats/__tests__/fixtures/eval-pairs';
const expected = JSON.parse(readFileSync(`${DIR}/tags.json`, 'utf8')).pairs as Record<string, Record<string, string>>;

describe('V6 job-post tagger', () => {
  it('matches the hand-checked tags on the 12 eval job posts (95% or more)', () => {
    let total = 0;
    let agree = 0;
    const misses: string[] = [];
    for (const [file, tags] of Object.entries(expected)) {
      const jd = analyzeJobDescription(readFileSync(`${DIR}/${file}`, 'utf8'));
      const lines = tagJdLines(jd.specification);
      const got = new Map(
        jd.requiredSkills.map((r) => {
          const ids = [r.skillId, ...(r.orAlternatives ?? [])];
          return [ids.join('|'), tagForSkills(ids, lines, r.sourceSentence, [r.canonical]).tag];
        })
      );
      for (const [key, tag] of Object.entries(tags)) {
        total++;
        if (got.get(key) === tag) agree++;
        else misses.push(`${file} ${key}: expected ${tag}, got ${got.get(key) ?? 'not extracted'}`);
      }
    }
    expect(agree / total, misses.join('\n')).toBeGreaterThanOrEqual(0.95);
  });

  it('never turns company context into a requirement', () => {
    const jd = analyzeJobDescription(readFileSync(`${DIR}/06_JD_soc_northbridge.txt`, 'utf8'));
    const ids = jd.requiredSkills.flatMap((r) => [r.skillId, ...(r.orAlternatives ?? [])]);
    for (const contextOnly of ['kubernetes', 'terraform', 'snowflake']) expect(ids).not.toContain(contextOnly);
    const lines = tagJdLines(jd.specification);
    expect(lines.find((l) => l.text === 'Cybersecurity / SOC')?.tag).toBe('context');
  });

  it('tags required, preferred, duties and eligibility from the post structure', () => {
    const spec = analyzeJobDescription(`Backend Engineer
What you will do
- Write browser tests in Playwright.
Requirements
- Strong Java and Spring Boot.
- B.Tech in CSE or IT, 2026 batch.
Nice to have
- Kafka.`).specification;
    const lines = tagJdLines(spec);
    const tagOf = (ids: string[]) => tagForSkills(ids, lines).tag;
    expect(tagOf(['java'])).toBe('required');
    expect(tagOf(['kafka'])).toBe('preferred');
    expect(tagOf(['playwright'])).toBe('duties');
    expect(lines.find((l) => l.text.includes('2026 batch'))?.tag).toBe('eligibility');
    expect(jdHasSections(spec)).toBe(true);
    expect(jdCoverage(lines).linesTagged).toBeGreaterThan(0);
  });

  it('treats a post with no headings as all required', () => {
    const spec = analyzeJobDescription('Backend Engineer\nWe want Java, Spring Boot and Kafka experience.').specification;
    expect(jdHasSections(spec)).toBe(false);
    expect(tagForSkills(['kafka'], tagJdLines(spec)).tag).toBe('required');
  });
});
