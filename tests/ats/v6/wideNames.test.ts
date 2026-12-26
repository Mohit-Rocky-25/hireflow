// The names of every field, not only of the branches with skill cards (owner decision, 26 Dec 2026).
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { WIDE_NAMES } from '../../../src/features/ats/knowledge/names/wideNames';
import { planForName } from '../../../src/features/ats/knowledge/names/namePlans';
import { ALSO_NAMES } from '../../../src/config/productGroups';

const TODAY = new Date('2026-12-26T00:00:00Z');
const run = (resume: string, post: string) => {
  const res = runAtsEngine(resume, post, { today: TODAY });
  if (!res.success || !res.result.v6) throw new Error('engine failed');
  return res.result.v6;
};
const cv = (o: { skills?: string; work?: string; more?: string } = {}) =>
  `Asha Verma\nasha@example.com | +91 9000000000 | Pune\nEXPERIENCE\nSupport Engineer, Sample Systems, Jan 2023 - Present\n- Helped a team of nine people through the busy season and kept the rota fair.\n${o.work ?? ''}\nSKILLS\nPython, SQL, Git${o.skills ? `, ${o.skills}` : ''}\n${o.more ?? ''}\nEDUCATION\nB.Tech, Computer Science, Sample Institute, 2022\n`;
const post = (...asks: string[]) => `Software Engineer\nRequirements:\n- Python\n- SQL\n- Git\n${asks.map((a) => `- ${a}`).join('\n')}\nResponsibilities:\n- Work with the team every day`;
const levelIn = (v6: ReturnType<typeof run>, ask: string) => {
  const rows = v6.requirements.filter((r) => r.jdQuote.toLowerCase().includes(ask.toLowerCase()));
  return rows.length === 0 ? 'no row' : rows.map((r) => r.level).join('/');
};
const labels = (v6: ReturnType<typeof run>) => v6.requirements.map((r) => r.label);

describe('the wide list', () => {
  it('has no spelling twice, and every "also names" entry is on it', () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const w of WIDE_NAMES) {
      for (const s of w.spellings) {
        // "Yarn" the package manager and "YARN" of Hadoop differ only in capitals.
        const key = s.text === 'YARN' ? 'YARN' : s.text.toLowerCase();
        if (seen.has(key) && seen.get(key) !== w.name) twice.push(`${s.text}: ${seen.get(key)}, ${w.name}`);
        seen.set(key, w.name);
      }
    }
    expect(twice).toEqual([]);
    const names = new Set(WIDE_NAMES.map((w) => w.name));
    expect(Object.entries(ALSO_NAMES).flatMap(([k, v]) => [k, ...v]).filter((n) => !names.has(n))).toEqual([]);
  });

  it('finds every name when the resume lists it, and says so when it does not', () => {
    const lost: string[] = [];
    const invented: string[] = [];
    // Neighbours on the list are often one skill (CNN, RNN), and one skill is one row: they are asked for in different posts.
    const POSTS = 60;
    for (let i = 0; i < POSTS; i++) {
      const names = WIDE_NAMES.filter((_, k) => k % POSTS === i).map((w) => w.name);
      const asked = `Software Engineer\nRequirements:\n${names.map((n) => `- Experience with ${n}`).join('\n')}`;
      const having = run(cv({ skills: names.join(', ') }), asked);
      const without = run(cv().replace('Python, SQL, Git', 'Photocopying'), asked);
      for (const n of names) {
        const rows = (v: typeof having) => v.requirements.filter((r) => r.jdQuote.endsWith(`with ${n}`) || r.label === n || r.options?.includes(n));
        if (!rows(having).some((r) => r.level !== 'missing')) lost.push(n);
        if (rows(without).some((r) => r.level !== 'missing')) invented.push(n);
      }
    }
    expect({ lost, invented }).toEqual({ lost: [], invented: [] });
  }, 120_000);
});

describe('a product is matched by its own name', () => {
  it('Nagios on the resume is not the Zabbix the post asks for', () => {
    const v6 = run(cv({ work: '- Set up Nagios alerts for 40 servers.' }), post('Zabbix'));
    expect(levelIn(v6, 'Zabbix')).toBe('missing');
    expect(levelIn(run(cv({ work: '- Set up Zabbix alerts for 40 servers.' }), post('Zabbix')), 'Zabbix')).toBe('work');
  });
  it('a post that asks for the kind of tool accepts any of them, as one row', () => {
    const v6 = run(cv({ work: '- Moved six machines to Hyper-V and wrote the notes.' }), post('Virtualization (VMware, Hyper-V)'));
    expect(v6.requirements.filter((r) => r.jdQuote.includes('Virtualization'))).toHaveLength(1);
    expect(levelIn(v6, 'Virtualization')).toBe('work');
  });
  it('keeps the skill card of a product that has one', () => {
    const v6 = run(cv(), post('MySQL'));
    expect(v6.requirements.find((r) => r.label === 'MySQL')).toMatchObject({ skillIds: ['mysql'], level: 'missing' });
  });
  it('reads other spellings, versions and small letters', () => {
    const v6 = run(cv({ skills: 'Subversion, oracle 11g, MS Visio, power point' }), post('SVN', 'Oracle', 'Microsoft Visio', 'PowerPoint'));
    for (const ask of ['SVN', 'Oracle', 'Microsoft Visio', 'PowerPoint']) expect(levelIn(v6, ask), ask).toBe('listed');
  });
});

describe('a name on no list', () => {
  it('gets a row where a post names its tools, and is found in the resume by that name', () => {
    const asked = post('Experience with Quillonix', 'CI tools: Jenkins, Zorbship, CircleCI');
    const v6 = run(cv({ work: '- Released the billing app every Friday with Zorbship.' }), asked);
    expect(levelIn(v6, 'Quillonix')).toBe('missing');
    expect(v6.requirements.find((r) => r.label === 'Zorbship')?.level).toBe('work');
  });
  it('never makes a skill of pay, places, headings or ordinary words', () => {
    const v6 = run(cv(), post('Merge, Pricing, Risk and Python', 'Location: Whitefield, Bangalore', 'Salary: INR 4,00,000 - 8,00,000 P.A', 'Solid experience in Python', 'Work on a daily basis with SQL', 'Excellent Communication', 'Self-driven'));
    expect(labels(v6).filter((l) => !['Python', 'SQL', 'Git', 'Communication Skills'].includes(l))).toEqual([]);
  });
  it('does not take the employer or a longer title for a tool', () => {
    const v6 = run(cv(), post("Build tools behind Stripe's core products in Python", 'Identity & Access Management', 'Data Access Layer design'));
    expect(labels(v6)).not.toContain('Stripe');
    expect(labels(v6)).not.toContain('Access');
  });
  it('reads a bracket as examples of what stands before it', () => {
    expect(labels(run(cv(), post('Competitive programming background (Codeforces, ICPC)'))).filter((l) => /Codeforces|ICPC/.test(l))).toEqual([]);
  });
});

describe('a line about a tool is not an eligibility rule', () => {
  it('"Spring Batch" is not a passing-out batch and "McAfee" is not an MCA', () => {
    const v6 = run(cv(), post('Experience with Spring Batch', 'Experience with McAfee', 'Batch files and VBScript', '2026 batch only'));
    for (const n of ['Spring Batch', 'McAfee', 'VBScript']) expect(levelIn(v6, n), n).toContain('missing');
    expect(labels(v6).join(' ')).not.toMatch(/2026/);
  });
});

describe('the same rules as every other skill', () => {
  it('learning, not used and only listed', () => {
    const v6 = run(cv({ skills: 'Cisco', work: '- I have not used Wireshark at work or anywhere else.', more: 'LEARNING\nAnsible, Juniper' }), post('Cisco', 'Juniper', 'Wireshark', 'Nagios'));
    expect(levelIn(v6, 'Cisco')).toBe('listed');
    expect(levelIn(v6, 'Juniper')).toBe('learning');
    expect(['missing', 'contradicted']).toContain(levelIn(v6, 'Wireshark'));
    expect(levelIn(v6, 'Nagios')).toBe('missing');
  });
  it('gives a missing name a plan of its own kind', () => {
    const v6 = run(cv(), post('Juniper'));
    const item = v6.learning.items.find((i) => i.canonical === 'Juniper')!;
    expect(item.steps.map((s) => s.action).join(' ')).toMatch(/lab/);
  });
  it('every plan is plain: no deadlines, no promises, two things to show', () => {
    const fields = [...new Set(WIDE_NAMES.map((w) => w.field)), undefined];
    for (const f of fields) {
      const p = planForName(f, 'Quillonix');
      const text = [p.whyItMatters, p.concepts, p.proofProject, p.resumeAction, ...p.evidence].join(' ');
      expect(text, String(f)).not.toMatch(/\b(?:days?|weeks?|months?|hours?|minutes?|deadline)\b|\u2014|guarantee/i);
      expect(p.evidence.length).toBeGreaterThanOrEqual(2);
      expect(p.proofProject).toMatch(/Done when:/);
    }
  });
  it('a network job is read as a computer science post', () => {
    const v6 = run(cv({ skills: 'Cisco, BGP, OSPF' }), 'Network Administrator\nRequirements:\n- Cisco routers and switches\n- BGP and OSPF\n- Palo Alto firewalls\n- Active Directory\n- DHCP');
    expect(v6.computerScience).toBe(true);
    expect(v6.fit.withheld).toBe(false);
  });

  it('reads a network administrator the way a recruiter would', () => {
    const v6 = run(
      cv({ skills: 'Cisco IOS, Nagios, MS Visio', work: '- Look after Cisco switches and FortiGate firewalls at three sites.\n- Moved DHCP and DNS to a new server in one weekend.' }),
      'Network Administrator\nRequirements:\n- Experience with Cisco routers and switches\n- Firewalls: Palo Alto or Fortinet\n- Routing protocols (OSPF, BGP)\n- Active Directory, DHCP and DNS\n- Network monitoring with Zabbix\nGood to have:\n- CCNA'
    );
    const level = Object.fromEntries(v6.requirements.map((r) => [r.label, r.level]));
    // Two asks stay two asks, a wider name does not repeat the exact ones, and Nagios is not Zabbix.
    expect(level).toMatchObject({ OSPF: 'missing', BGP: 'missing', 'Active Directory': 'missing', DHCP: 'work', DNS: 'work', Zabbix: 'missing', CCNA: 'missing' });
    expect(Object.keys(level)).not.toContain('Routing Protocols');
    expect(Object.keys(level)).not.toContain('Network Monitoring');
    expect(v6.requirements.find((r) => r.options?.includes('Palo Alto'))).toMatchObject({ options: ['Palo Alto', 'Fortinet'], level: 'work' });
    const plan = (name: string) => v6.learning.items.find((i) => i.canonical === name)!.steps.map((x) => x.action).join(' ');
    expect(plan('BGP')).toMatch(/lab/);
    expect(plan('CCNA')).toMatch(/exam/);
  });
});
