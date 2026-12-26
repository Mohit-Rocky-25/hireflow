import { describe, it, expect } from 'vitest';
import { readBullet, workBullets } from '../../../src/features/ats/v6/bulletProof';
import { rewriteWeakLines } from '../../../src/features/ats/v6/rewrites';
import { withAnswer, DID_LEAD } from '../../../src/features/ats/v6/joinAnswer';
import { settleAnswers, askAbout } from '../../../src/features/ats/v6/questions';
import { addsNothing, verifyImprovedLines } from '../../../src/lib/ai/improveLineContract';
import { FIELD_PROOF } from '../../../src/config/fieldProof';
import { runAtsEngine } from '../../../src/features/ats/engine';

describe('a clear line needs no number', () => {
  it.each([
    'Checked bar spacing and cover against the structural drawings before each pour',
    'Surveyed the plot with a total station and prepared the contour plan',
    'Taught Python to first year students',
    'Cut false-positive fraud flags by 35% by adding rule versioning to the risk service',
    'Reduced PostgreSQL query latency by 38% through composite indexing and query plan restructuring',
    'Supported phishing investigations by checking sender domains, message headers and attachment details',
  ])('clear: %s', (l) => expect(readBullet(l).clear).toBe(true));
  it.each(['Improved site efficiency by 30% through column casting supervision', 'Reduced survey time by 50% using total station', 'Achieved 99% accuracy with advanced AI'])('a bare number: %s', (l) => {
    expect(readBullet(l)).toMatchObject({ clear: false, bareNumber: true });
  });
  it.each(['Responsible for site work', 'Worked on Java', 'Hands on experience in PLC'])('says too little: %s', (l) => expect(readBullet(l).clear).toBe(false));

  it('scores honest plain work above percentages', () => {
    const cv = (lines: string[]) => `Ravi\nravi@gmail.com | 9876543210\n\nEDUCATION\nB.Tech Civil Engineering, JNTU, 2021 - 2025\n\nPROJECTS\nHouse design\n${lines.map((l) => `- ${l}`).join('\n')}\n\nSKILLS\nAutoCAD\n`;
    const q = (lines: string[]) => (runAtsEngine(cv(lines), 'Site Engineer\nRequirements:\n- AutoCAD\n- Quantity surveying') as any).result.v6.quality.value;
    expect(q(['Drew the plans in AutoCAD for a two storey house', 'Checked bar spacing against the drawings before each pour', 'Did quantity surveying for two blocks'])).toBeGreaterThan(
      q(['Improved efficiency by 30% using AutoCAD', 'Reduced time by 50%', 'Increased accuracy by 40% in quantity surveying']) + 25
    );
  });
});

describe('rewrites', () => {
  const one = (line: string, jdText = '') => rewriteWeakLines([line], { jdText, skillResults: [] })[0];
  it('asks the question of the right field', () => {
    expect(one('Worked on bracket in SolidWorks').field).toBe('cad_design');
    expect(one('Transformer oil tests').field).toBe('power_systems');
    expect(one('Cooling of LED lamp', 'HVAC Engineer')?.field).not.toBe('hr_admin');
    expect(one('Took classes').field).toBe('teaching');
  });
  it('never invents a verb, a number or a blank', () => {
    for (const l of ['Worked on login page', 'Responsible for CNC machining', 'Assisted doctors in ICU', 'Used Java']) {
      expect(one(l).structuredRewrite).toBe(l);
      expect(one(l).question).toMatch(/What did you do yourself/);
    }
  });
  it('opens with the person\'s own verb when the line names it', () => {
    const r = one('Worked with a senior analyst to tune 8 Sentinel analytic rules');
    expect(r.structuredRewrite).toBe('Tuned 8 Sentinel analytic rules with a senior analyst');
    expect(r.question ?? '').not.toMatch(/What did you do yourself/);
  });
  it('reads a bullet the PDF broke over two rows as one', () => {
    const at = (line: string, bullet?: boolean) => ({ line, section: 'experience', kind: 'work', heading: 'EXPERIENCE', sec: 0, ...(bullet ? { bullet } : {}) }) as any;
    const read = workBullets([
      at('Site Engineer, Sri Constructions | June 2023 - Present'),
      at('Checked bar spacing and cover for 40 columns and recorded every repeated', true),
      at('mistake in the site register before each pour.'),
      at('Prepared the weekly progress report', true),
      at('Fixed the pump seal and logged    the running hours for the week', true),
      at('Junior Engineer, Lakshmi Builders'),
    ]).map((l) => l.line);
    expect(read).toEqual(['Checked bar spacing and cover for 40 columns and recorded every repeated mistake in the site register before each pour.', 'Prepared the weekly progress report', 'Fixed the pump seal and logged the running hours for the week']);
  });
  it('leaves clear lines alone', () => expect(rewriteWeakLines(['Surveyed the plot with a total station and prepared the contour plan'], { jdText: '', skillResults: [] })).toEqual([]));
  it('joins the answer to the line', () => {
    expect(withAnswer('Responsible for CNC machining', DID_LEAD, 'Set the tools and checked 40 parts.')).toBe('CNC machining: set the tools and checked 40 parts');
    expect(withAnswer('Modelled a bracket in SolidWorks', 'checked by', 'a hand calculation, within 8%')).toBe('Modelled a bracket in SolidWorks, checked by a hand calculation, within 8%');
    expect(withAnswer('Built the login page', 'using', 'React and Node.js')).toBe('Built the login page using React and Node.js');
    expect(withAnswer('Built the login page', 'using', ' ')).toBe('Built the login page');
  });
  it('has no percentage in any question or example', () => {
    for (const f of FIELD_PROOF) for (const p of Object.values(f.parts)) expect(`${p.ask} ${p.hint}`).not.toMatch(/%|percent/);
  });
});

describe('the AI may only rearrange the person\'s words', () => {
  const input = { line: 'Modelled a bracket in SolidWorks', answer: 'checked the stress by hand, 8% difference' };
  it('accepts a reworded line', () => expect(addsNothing('Modelled a bracket in SolidWorks and checked its stress by hand, with 8% difference', input)).toBe(true));
  it.each([
    'Modelled a bracket in SolidWorks and ANSYS, checked by hand with 8% difference',
    'Modelled a bracket in SolidWorks, cutting weight by 20%',
    'Modelled a robust bracket in SolidWorks, 8% difference',
  ])('refuses: %s', (v) => expect(addsNothing(v, input)).toBe(false));
  it('drops versions that lose the number the person gave', () => {
    expect(verifyImprovedLines({ versions: ['Modelled a bracket in SolidWorks and checked the stress by hand'] }, input)).toBeNull();
  });
});

describe('Yes / No instead of "unsure"', () => {
  const row = { id: 'required:python', tag: 'required', jdQuote: 'Python', skillIds: ['python'], label: 'Python', level: 'project', resumeQuote: 'Trained a model on 4,000 photos', source: 'rules', unsure: true, advice: [], fix: null } as any;
  row.ask = askAbout(row.id, 'Python', row.resumeQuote, { level: 'listed', quote: 'Python, Excel' });
  it('Yes confirms the row', () => expect(settleAnswers([row], { [row.ask.key]: true })[0]).toMatchObject({ level: 'project', confirmed: true, unsure: false }));
  it('No takes the credit away', () => {
    const [r] = settleAnswers([row], { [row.ask.key]: false });
    expect(r).toMatchObject({ level: 'listed', resumeQuote: 'Python, Excel', unsure: false });
    expect(r.ask).toBeUndefined();
  });
  it('an answer changes the report it came from', () => {
    // Questions are asked on posts outside computer science; a CS post counts only named skills (26 Dec 2026).
    const cv = 'Asha\nasha@gmail.com | 9876543210\n\nEDUCATION\nB.Tech Mechanical, 2021 - 2025\n\nPROJECTS\nTractor hitch\n- Drew 14 drawings of the hitch with tolerances after two farmers showed me where theirs cracked; the welder made it from them and it held 600 kg\n\nSKILLS\nAutoCAD, GD&T\n';
    const jd = 'Design Engineer - Mechanical\nRequirements:\n- AutoCAD\n- GD&T\n- Sheet metal design';
    const first = (runAtsEngine(cv, jd) as any).result.v6;
    expect(first.questions.length).toBeGreaterThan(0);
    const key = first.questions[0].key;
    const no = (runAtsEngine(cv, jd, { useAnswers: { [key]: false } }) as any).result.v6;
    const yes = (runAtsEngine(cv, jd, { useAnswers: { [key]: true } }) as any).result.v6;
    expect(no.fit.value).toBeLessThan(first.fit.value);
    expect(yes.fit.value).toBe(first.fit.value);
    expect(yes.questions).toHaveLength(first.questions.length - 1);
    expect(JSON.stringify([first.limits, first.summary])).not.toMatch(/unsure/i);
  });
});
