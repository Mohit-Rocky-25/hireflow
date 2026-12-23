import { describe, expect, it } from 'vitest';
import { asksForDatabases } from '../../../src/features/ats/v6/databases';
import { runAtsEngine } from '../../../src/features/ats/engine';

const resume = (skills: string, bullets: string[]) => `Riya Sharma\nriya@example.com\n\nEDUCATION\nB.Com, 2024\n\nSKILLS\n${skills}\n\nPROJECTS\nLibrary System\n${[...bullets, 'Wrote 32 tests and a short guide so four classmates could run the project on their own laptops'].map((b) => `- ${b}`).join('\n')}\n`;
const post = (...asks: string[]) => `Backend Engineer\n\nRequired:\n- Java\n- DSA\n${asks.map((a) => `- ${a}\n`).join('')}- System Design`;
const v6 = (cv: string, jd: string) => {
  const r = runAtsEngine(cv, jd);
  if (!r.success) throw new Error('scan failed');
  return r.result.v6!;
};
const row = (cv: string, jd: string) => v6(cv, jd).requirements.filter((r) => r.label === 'Databases');

const SQL_PERSON = resume('Java, MySQL', ['Built a REST API in Java storing 2,000 records in a MySQL database']);
const MONGO_PERSON = resume('Java', ['Stored 5,000 orders in MongoDB behind a Java service']);
const NO_DB = resume('Java', ['Built a calculator in Java used by 40 students']);

describe('a post that asks for "Databases" without naming one', () => {
  it('reads the ways posts write it, and not other phrases with the word', () => {
    for (const yes of ['Databases', '- Database', 'Knowledge of databases', 'Strong understanding of database design', 'Java, databases and REST APIs', 'Experience with databases.', 'Database concepts']) expect(asksForDatabases(yes), yes).toBe(true);
    for (const no of ['Vector databases', 'PostgreSQL database', 'Databases such as MySQL', 'Maintain the customer database', 'Database Administrator', 'Data analysis', 'Graph database tuning']) expect(asksForDatabases(no), no).toBe(false);
  });

  it('counts for people who know a database and against people who do not', () => {
    const [has, mongo, none] = [SQL_PERSON, MONGO_PERSON, NO_DB].map((cv) => v6(cv, post('Databases')));
    expect(row(SQL_PERSON, post('Databases'))).toMatchObject([{ tag: 'required', level: 'project', jdQuote: 'Databases' }]);
    expect(row(MONGO_PERSON, post('Databases'))).toMatchObject([{ level: 'project' }]);
    expect(row(NO_DB, post('Databases'))).toMatchObject([{ level: 'missing', resumeQuote: null }]);
    expect(has.fit.value).toBeGreaterThan(none.fit.value);
    expect(mongo.fit.value).toBeGreaterThan(none.fit.value);
    // It used to vanish: the post scored the same with and without the line.
    expect(none.fit.value).toBeLessThan(v6(NO_DB, post()).fit.value);
  });

  it('scores the same as "Relational databases" for someone who used MySQL', () => {
    expect(v6(SQL_PERSON, post('Databases')).fit.value).toBe(v6(SQL_PERSON, post('Relational databases')).fit.value);
  });

  it('is never counted twice when the post also names a database', () => {
    for (const jd of [post('Databases', 'SQL'), post('Databases', 'PostgreSQL'), post('SQL databases (PostgreSQL or MySQL)')]) expect(row(SQL_PERSON, jd)).toEqual([]);
  });

  it('takes plain words as proof only for technical work, and never a "without" line', () => {
    const jd = post('Databases');
    expect(row(resume('Java', ['Designed the database schema and indexes for a Java library app']), jd)[0].level).toBe('project');
    expect(row(resume('Java', ['Updated the donor database every week']), jd)[0].level).toBe('missing');
    expect(row(resume('Java, Databases', ['Built a calculator in Java']), jd)[0].level).toBe('listed');
    expect(row(resume('Java', ['Built a Java tool without a database']), jd)[0].level).toBe('missing');
  });
});
