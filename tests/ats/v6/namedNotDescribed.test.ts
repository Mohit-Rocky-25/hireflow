// A skill counts only when it is named. "A key-value store" does not name Redis; naming Redis does answer "in-memory cache".
// Every text here is invented.
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';

const about = '\nI like to read about how large systems are kept running and to write small notes on it for my team.\n';
const resume = (work: string) => `Ravi Nair\nravi@example.com | +91 98000 00000\n\nExperience\nSoftware Engineer, Lotus Pay, Kochi | Jan 2022 - Dec 2025\n- ${work}\n\nSkills\nGo, Git\n${about}`;
const post = (ask: string, more = '') => `Backend Engineer\n\nWe build services used by many teams across the country and we want people who care about clear work.\n\nRequirements\n- ${ask}\n- Go\n- Git\n- PostgreSQL\n${more}`;
const level = (work: string, ask: string) => runAtsEngine(resume(work), post(ask), { today: new Date('2026-12-27T00:00:00Z') }).result!.v6.requirements.find((r) => r.jdQuote.includes(ask))?.level;

describe('a description does not name a product', () => {
  it.each([
    ['Redis', 'Built a key-value store in Go for the billing team'],
    ['Terraform', 'Set up infrastructure as code for the billing team in Go'],
    ['Nginx', 'Set up a reverse proxy for the billing team in Go'],
    ['Neo4j', 'Built a graph database in Go for the billing team'],
  ])('%s is not shown by: %s', (ask, work) => expect(level(work, ask)).toBe('missing'));
});

describe('a named product shows its kind', () => {
  it.each([
    ['Infrastructure as Code', 'Set up Terraform for the billing team'],
    ['Reverse Proxy', 'Set up Nginx for the billing team'],
    ['Event Streaming', 'Set up Kafka for the billing team'],
    ['In-Memory Cache', 'Set up Redis for the billing team'],
  ])('%s is shown by: %s', (ask, work) => expect(level(work, ask)).toBe('work'));
});

it('"is mandatory" makes a must-have under any heading', () => {
  const v = runAtsEngine(resume('Built the refund service in Go'), post('Go', '\nResponsibilities\n- Hands on in SAS and SQL is mandatory\n- Work with the finance team on monthly reports\n'), { today: new Date('2026-12-27T00:00:00Z') }).result!.v6;
  expect(v.requirements.find((r) => r.label === 'SAS')).toMatchObject({ tag: 'required', level: 'missing' });
});
