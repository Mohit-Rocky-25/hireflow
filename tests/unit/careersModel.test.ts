import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { LIVE_COMPANY_FILES } from '../../src/data/market/live-companies/manifest.generated';
import { LINK_ONLY } from '../../src/features/careers/directory';
import { FIELDS, buildCareers, compareKinds, findJobs, roleLadder, shortName, skillsAsked, yearsAsked, type Opening } from '../../src/features/careers/model';
import { noRolesNote } from '../../src/data/market/liveDataLoader';
import { when } from '../../src/features/careers/ui';

type Files = Parameters<typeof buildCareers>[0];
const role = (id: string, title: string, level: string, extra: object = {}) => ({ id, title, level, location: 'Pune, India', sourceUrl: `https://example.com/${id}`, firstSeen: '2026-12-01T00:00:00Z', ...extra });
const files = (roles: object[], extra: object = {}) => ({ acme: { companyId: 'acme', companyName: 'Acme India Private Limited', ats: 'greenhouse', slug: 'acme', sector: 'Cybersecurity', headquarters: 'Pune', website: 'https://example.com', lastSyncedAt: '2026-12-29T00:00:00Z', roles, ...extra } }) as unknown as Files;
const steps = (...roles: object[]) => buildCareers(files(roles)).openings.map((o) => [o.id, o.step]).sort();

describe('career pages: what counts as a fresher job', () => {
  it('needs a first-job title or a year or less asked; "Associate" alone says neither', () => {
    expect(steps(
      role('a', 'Associate, Trade Operations', 'Entry / Fresher'),
      role('b', 'Associate Engineer', 'Entry / Fresher', { facts: { yearsMin: 0, yearsMax: 2 } }),
      role('c', 'Associate Engineer, Cloud', 'Entry / Fresher', { facts: { yearsMin: 2 } }),
      role('d', 'Software Engineer I', 'Entry / Fresher'),
      role('e', 'Data Intern', 'Intern'),
    )).toEqual([['a', 'unsaid'], ['b', 'fresher'], ['c', 'mid'], ['d', 'fresher'], ['e', 'fresher']]);
  });
});

describe('career pages: counting', () => {
  it('counts a job posted twice once, and keeps the same title in another city', () => {
    const c = buildCareers(files([role('a', 'Data Engineer', 'Senior'), role('b', 'Data Engineer', 'Senior'), role('c', 'Data Engineer', 'Senior', { location: 'Chennai, India' })]));
    expect(c.openings).toHaveLength(2);
    expect(c.companies[0].onBoard).toBe(2);
  });
  it('never says a job page was read when it was not', () => {
    expect(buildCareers(files([], { lastSyncedAt: '1970-01-01T00:00:00.000Z' })).companies[0].readOn).toBeNull();
  });
  it('does not say "no job open" for a page it could not read for two weeks', () => {
    const one = (id: string, lastSyncedAt: string) => files([], { companyId: id, companyName: id, lastSyncedAt }) as unknown as { acme: object };
    const c = buildCareers({ fresh: one('fresh', '2027-01-07T00:00:00Z').acme, late: one('late', '2026-12-23T06:00:00Z').acme, never: one('never', '1970-01-01T00:00:00.000Z').acme, week: one('week', '2026-12-31T06:00:00Z').acme } as unknown as Files);
    expect(Object.fromEntries(c.companies.map((x) => [x.id, x.unknown]))).toEqual({ fresh: false, late: true, never: true, week: false });
    expect(noRolesNote('2026-12-23T06:00:00Z', '2027-01-07T00:00:00Z')).toContain('could not be read since 2026-12-23');
    expect(noRolesNote('1970-01-01T00:00:00.000Z', '2027-01-07T00:00:00Z')).not.toContain('1970');
    expect(noRolesNote('2027-01-06T06:00:00Z', '2027-01-07T00:00:00Z')).toBe('No open India tech roles at last sync (2027-01-06).');
  });
  it('puts the newest post first by the day the employer posted it, not the day we found it', () => {
    const c = buildCareers(files([role('old', 'Data Engineer', 'Senior', { posted: '2026-02-01', firstSeen: '2026-12-29T00:00:00Z' }), role('new', 'Java Developer', 'Senior', { posted: '2026-12-20' }), role('undated', 'Test Engineer', 'Senior')]));
    expect(c.openings.map((o) => o.id)).toEqual(['new', 'old', 'undated']);
    const today = new Date('2027-01-05T00:00:00');
    expect(c.openings.map((o) => when(o, today))).toEqual(['Posted 20 Dec 2026', 'Posted 1 Feb 2026', 'Found 1 Dec']);
  });
  it('gives a skill its share of the posts that were read, not of all posts', () => {
    const list = [{ skills: ['Java', 'SQL'] }, { skills: ['Java'] }, { skills: [] }] as unknown as Opening[];
    expect(skillsAsked(list)).toEqual({ read: 2, skills: [{ skill: 'Java', jobs: 2, share: 1 }, { skill: 'SQL', jobs: 1, share: 0.5 }] });
  });
  it('says nothing about years or skills from too few posts', () => {
    const list = [{ step: 'mid', skills: ['Go'], yearsMin: 3, companyId: 'a' }, { step: 'mid', skills: ['Go'], yearsMin: 4, companyId: 'a' }] as unknown as Opening[];
    expect(yearsAsked(list)).toBeNull();
    expect(roleLadder(list).find((s) => s.id === 'mid')!.skills).toEqual([]);
  });
  it('splits a move into what carries over and what to add', () => {
    const of = (...skills: string[]) => [{ skills }] as unknown as Opening[];
    const m = compareKinds(of('SQL', 'Java'), of('SQL', 'Kafka'));
    expect([m.shared.map((s) => s.skill), m.add.map((s) => s.skill)]).toEqual([['SQL'], ['Kafka']]);
  });
  it('does not find JavaScript jobs for "java"', () => {
    const c = buildCareers(files([role('a', 'Engineer', 'Senior', { named: ['JavaScript'] }), role('b', 'Developer', 'Senior', { named: ['Java'] })]));
    expect(findJobs(c, { q: 'java' }).map((o) => o.id)).toEqual(['b']);
  });
});

describe('career pages: the real lists', () => {
  const careers = buildCareers(LIVE_COMPANY_FILES);
  it('every job opens a post on the web and belongs to a listed company', () => {
    expect(careers.openings.length).toBeGreaterThan(500);
    expect(careers.openings.filter((o) => !/^https:\/\//.test(o.url) || /google\.[a-z.]+\/search/.test(o.url) || !careers.byId.has(o.companyId))).toEqual([]);
  });
  it('lists an employer once, with a direct https careers page', () => {
    const flat = (n: string) => n.toLowerCase().replace(/\(.*\)/g, '').replace(/[^a-z0-9]/g, '');
    const read = new Set(careers.companies.map((c) => flat(c.name)));
    expect(LINK_ONLY.filter((c) => read.has(flat(c.name))).map((c) => c.name)).toEqual([]);
    expect(new Set(LINK_ONLY.map((c) => c.id)).size).toBe(LINK_ONLY.length);
    expect(LINK_ONLY.filter((c) => !/^https:\/\//.test(c.url) || /google\.[a-z.]+\/search/.test(c.url))).toEqual([]);
    expect([...LINK_ONLY, ...careers.companies].filter((c) => !FIELDS.some((f) => f.id === c.field))).toEqual([]);
  });
  it('writes company names the way people say them', () => {
    expect(shortName('Emerson Process Management (India) Private Limited')).toBe('Emerson');
    expect(careers.companies.filter((c) => /private limited|pvt/i.test(c.name)).map((c) => c.name)).toEqual([]);
  });
});

describe('career pages: nothing estimated', () => {
  it('no Career page reads the generated ladders, their pay or the old role profiles', () => {
    const own = ['src/features/careers', 'src/pages/tools/careers'].flatMap((d) => fs.readdirSync(d).map((f) => fs.readFileSync(`${d}/${f}`, 'utf8')));
    for (const s of own) expect(s).not.toMatch(/careerLadders|companyCatalog|careers-core\/data\/levels|roleProfiles/);
  });
  it('old addresses still lead somewhere', () => {
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    for (const old of ['dream-job-roadmap', 'company-levels', 'role-ladders', 'company-ladders', 'my-trajectory', 'switch-paths']) expect(app).toMatch(new RegExp(`career-path/${old}" element=\\{<Navigate`));
  });
});
