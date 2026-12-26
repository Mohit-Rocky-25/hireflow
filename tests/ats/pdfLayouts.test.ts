// Real PDFs (made in a browser, made-up person) read in the order a person reads them.
// Found on 26 Dec 2026: right-aligned dates were taken for a second column, so an ordinary resume had its longest
// lines moved above the name and its dates moved to the end.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractFromFile } from '@/lib/ats/fileExtractor';
import { parseResumeFile } from '@/features/ats/fileParser';
import { joinWrapped, readingBlocks, type PlacedText } from '@/lib/ats/pageLayout';

const DIR = 'tests/fixtures/pdf-layouts';
const file = (name: string) => new File([fs.readFileSync(`${DIR}/${name}.pdf`)], `${name}.pdf`, { type: 'application/pdf' });
const read = async (name: string) => {
  const out = await extractFromFile(file(name));
  if (!out.ok) throw new Error(out.message);
  return out.data;
};
const HEADINGS = /^(?:Skills|Education|Certificates|Languages known|Experience|Projects)$/;
/** The lines under one heading, up to the next. */
const under = (text: string, heading: string) => {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const at = lines.indexOf(heading);
  if (at < 0) return [];
  const next = lines.findIndex((l, i) => i > at && HEADINGS.test(l));
  return lines.slice(at + 1, next < 0 ? undefined : next);
};

describe.each(['single_right_dates', 'left_sidebar', 'right_sidebar', 'columns_then_full', 'dates_left', 'skill_table'])('%s', (name) => {
  it('opens with the name and keeps every section whole', async () => {
    const { text } = await read(name);
    expect(text.split('\n')[0]).toBe('Asha Rao');
    const work = under(text, 'Experience');
    expect(work.some((l) => /^- .*|^Built/.test(l) && l.includes('Built the orders API in Spring Boot for 40 shops and wrote its unit tests with JUnit'))).toBe(true);
    expect(work.join('\n')).toMatch(/Backend Intern, Appnest Labs[^\n]*Jan 2025|Jan 2025 - Jun 2025[^\n]*Backend Intern/);
    expect(work.join('\n')).toMatch(/Web Trainee, Kite Studio/);
    expect(under(text, 'Projects').join('\n')).toMatch(/Hostel mess app[\s\S]*so the cook knows the count before six in the evening[\s\S]*Bus timing board[\s\S]*at the gate/);
    expect(under(text, 'Skills').join('\n')).toMatch(/Languages:? Java, Python, SQL\nBackend:? Spring Boot, Hibernate\nTools:? Git, Docker, Postman/);
  });

  it('reads the same order in the demo reader', async () => {
    const out = await parseResumeFile(file(name));
    expect(out.success).toBe(true);
    const flat = out.text.replace(/\s+/g, ' ');
    expect(flat.indexOf('Asha Rao')).toBe(0);
    expect(flat).toContain('Built the orders API in Spring Boot for 40 shops and wrote its unit tests with JUnit');
  });
});

it('says a page has two columns only when it does', async () => {
  expect((await read('left_sidebar')).warnings).toContain('two-column');
  for (const name of ['single_right_dates', 'dates_left', 'skill_table']) expect((await read(name)).warnings, name).not.toContain('two-column');
});

describe('page layout rules', () => {
  const put = (str: string, x: number, y: number, fontSize = 10): PlacedText => ({ str, x, y, width: str.length * fontSize * 0.5, fontSize });
  const order = (items: PlacedText[]) => readingBlocks(items).map((b) => b.map((i) => i.str));

  it('reads a marks table row by row', () => {
    const rows = [['Degree', 'College', 'Year', 'Marks'], ['B.Tech', 'Sample College', '2026', '8.1'], ['Class 12', 'City School', '2022', '88%'], ['Class 10', 'City School', '2020', '91%']];
    expect(order(rows.flatMap((r, i) => r.map((c, j) => put(c, 40 + j * 130, 700 - i * 15))))).toHaveLength(1);
  });

  it('joins a line that ran out of room, not a list with one item per line', () => {
    const line = (text: string, y: number, right: number, x = 40) => ({ text, x, y, fontSize: 10, right });
    expect(joinWrapped([line('Java, MySQL, Git, Object Oriented', 100, 200), line('Programming, Docker', 88, 130)]).map((l) => l.text)).toEqual(['Java, MySQL, Git, Object Oriented Programming, Docker']);
    expect(joinWrapped([line('Object Oriented Programming', 100, 175), line('Docker', 88, 70), line('MySQL', 76, 65)])).toHaveLength(3);
    expect(joinWrapped([line('B.Tech, Computer Science', 100, 160), line('Sample College, Pune', 88, 140)])).toHaveLength(2);
    expect(joinWrapped([line('- Built the booking page and its tests with', 100, 230), line('- Fixed the login', 88, 120)])).toHaveLength(2);
  });
});
