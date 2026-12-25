import { describe, expect, it } from 'vitest';
import { analyzeJobDescription } from '@/features/ats/engine/jdAnalyzer';
import { classifyJdHeader } from '@/features/ats/engine/jdSpecification';
import { tagJdLines } from '@/features/ats/engine/jdTagger';
import { uncheckedAsks } from '@/features/ats/v6/unrecognized';

const askTexts = (post: string, resume = '') => {
  const jd = analyzeJobDescription(post);
  return uncheckedAsks(tagJdLines(jd.specification), [], resume);
};

describe('post headings the reader missed', () => {
  it.each([
    ['We offer:', 'skip'],
    ['**We offer**', 'skip'],
    ['THE COMPANY OFFERS:**', 'skip'],
    ['Recruiting process**', 'skip'],
    ['Will be a plus:', 'nice'],
    ['**WOULD BE A PLUS**', 'nice'],
    ['Would be beneficial to know:**', 'nice'],
    ['Project description:', 'context'],
    ['Your profile', 'requirements'],
    ['Main responsibilities:', 'responsibilities'],
    ['Требования:', 'requirements'],
    ['Будет плюсом:', 'nice'],
    ['Предлагаем:', 'skip'],
    ['Обязанности:', 'responsibilities'],
  ])('"%s" is a %s heading', (line, kind) => {
    expect(classifyJdHeader(line)?.kind).toBe(kind);
  });

  it('a bullet that starts like a heading stays a bullet', () => {
    expect(classifyJdHeader('- Will be a plus to know Kafka')).toBeNull();
  });

  it('benefits under "We offer" are not read as skills', () => {
    const jd = analyzeJobDescription('Requirements:\n- 3+ years of Python\n\nWe offer:\n- 2 weeks onboarding with a mentor\n- Medical insurance');
    expect(jd.requiredSkills.map((r) => r.skillId)).not.toContain('onboarding_induction');
  });
});

describe('asks the rules cannot read are shown, not dropped', () => {
  const post = [
    'Requirements:',
    '- 3+ years of Python',
    '- Experience in the domain of chatbots',
    '- Hands-on work with the Qvantel billing platform',
    '- Team player',
    'We offer:',
    '- Remote work and a yearly education budget',
  ].join('\n');

  it('lists each unread Required line once, with no benefit lines', () => {
    const texts = askTexts(post).map((a) => a.text);
    expect(texts).toContain('Experience in the domain of chatbots');
    expect(texts).toContain('Hands-on work with the Qvantel billing platform');
    expect(texts.some((t) => /education budget/i.test(t))).toBe(false);
    expect(texts.some((t) => /python/i.test(t))).toBe(false);
  });

  it('marks a trait as soft and gives it no resume line', () => {
    const team = askTexts(post).find((a) => a.text === 'Team player');
    expect(team?.soft).toBe(true);
    expect(team?.resumeQuote).toBeNull();
  });

  it('quotes the resume line that shares specific words with the ask', () => {
    const resume = 'Built a support chatbots platform for a telecom client\nLed weekly stand-ups';
    const ask = askTexts(post, resume).find((a) => /chatbots/.test(a.text));
    expect(ask?.resumeQuote).toBe('Built a support chatbots platform for a telecom client');
  });

  it('without headings, only lines shaped like asks are listed', () => {
    const flat = 'Payments platform engineer\nExperience in the domain of payments\nWork remotely from anywhere in the world\nMake your personal contribution to the games people play';
    const texts = askTexts(flat).map((a) => a.text);
    expect(texts).toEqual(['Experience in the domain of payments']);
  });
});
