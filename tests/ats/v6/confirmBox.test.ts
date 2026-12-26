// The confirm box before a scan lists what the report scores, and what the person changes there is what gets scored
// (live check of 26 Dec 2026: the box said 12 must-haves where the report had 10, and removing one did nothing).
import { describe, expect, it } from 'vitest';
import { runAtsEngine } from '../../../src/features/ats/engine';
import { previewJdRequirementsForModal } from '../../../src/features/ats/hooks/jdPreview';
import type { ConfirmedAsk } from '../../../src/features/ats/v6/confirmBox';

const today = new Date();
const RESUME =
  'Asha Rao\nasha.rao@example.com | 9000000000 | Hyderabad\n\nWORK EXPERIENCE\nSoftware Engineer, Sample Infotech Ltd, Pune | June 2023 - Present\n- Wrote the billing service in Node.js and Express.\n- Set up a Quillon board for the support team.\n\nSKILLS\nJavaScript, Node.js, Express, PostgreSQL, Docker\n\nEDUCATION\nB.Tech, Sample Institute of Technology, 2019 - 2023';
const POST = 'Backend Developer\nRequirements:\n- Node.js and Express\n- Knowledge of OAuth2 and JWT\n- PostgreSQL or MySQL\n- Redis\n- SOA and web services\n- Resolve production issues within the SLA\nGood to have:\n- AWS';
const box = (confirmed?: ConfirmedAsk[]) => {
  const p = previewJdRequirementsForModal(RESUME, POST, confirmed)!;
  return p.extractedRequirements.map((r) => ({ id: r.id || undefined, text: r.text, type: r.type as 'must' | 'nice' }));
};
const scan = (confirmed?: ConfirmedAsk[]) => {
  const out = runAtsEngine(RESUME, POST, { today, ...(confirmed ? { confirmedRequirements: confirmed, confirmedInBox: true } : {}) });
  if (!out.success) throw new Error('engine failed');
  return out.result.v6!.requirements;
};
const required = (rows: ReturnType<typeof scan>) => rows.filter((r) => r.tag === 'required');

describe('the confirm box', () => {
  it('lists exactly the must-haves the report counts', () => {
    const must = box().filter((r) => r.type === 'must');
    expect(must).toHaveLength(required(scan()).length);
    expect(must.map((r) => r.text)).toEqual(expect.arrayContaining(['OAuth', 'JWT', 'SOA', 'PostgreSQL or MySQL']));
    expect(must.map((r) => r.text).join(' ')).not.toMatch(/Authentication|RBAC|Microservices|Reliability/);
  });
  it('sent back unchanged, it changes nothing', () => {
    expect(scan(box()).map((r) => [r.tag, r.label, r.level])).toEqual(scan().map((r) => [r.tag, r.label, r.level]));
  });
  it('a removed skill is not scored', () => {
    const rows = scan(box().filter((r) => r.text !== 'Redis' && r.text !== 'SOA'));
    expect(rows.map((r) => r.label)).not.toEqual(expect.arrayContaining(['Redis']));
    expect(rows.map((r) => r.label)).not.toEqual(expect.arrayContaining(['SOA']));
    expect(rows).toHaveLength(scan().length - 2);
  });
  it('a moved skill changes its heading and keeps its evidence', () => {
    const rows = scan(box().map((r) => (r.text === 'Express' ? { ...r, type: 'nice' as const } : r)));
    expect(rows.find((r) => r.label === 'Express')).toMatchObject({ tag: 'preferred', level: 'work' });
  });
  it('an added skill is checked, on our lists or not', () => {
    const rows = scan([...box(), { text: 'Docker', type: 'must' }, { text: 'Quillon', type: 'nice' }, { text: 'payment reconciliation', type: 'must' }]);
    expect(rows.find((r) => r.label === 'Docker')).toMatchObject({ tag: 'required', level: 'listed' });
    expect(rows.find((r) => r.label === 'Quillon')).toMatchObject({ tag: 'preferred', level: 'work' });
    expect(rows.find((r) => /payment reconciliation/i.test(r.label))).toMatchObject({ tag: 'required', level: 'missing' });
    expect(rows).toHaveLength(scan().length + 3);
  });
  it('opened again after an edit, it shows the list as it was left', () => {
    const edited: ConfirmedAsk[] = [...box().filter((r) => r.text !== 'Redis').map((r) => (r.text === 'JWT' ? { ...r, type: 'nice' as const } : r)), { text: 'Docker', type: 'must' }];
    const again = box(edited);
    expect(again.map((r) => `${r.type}:${r.text}`).sort()).toEqual(edited.map((r) => `${r.type}:${r.text}`).sort());
    expect(scan(again).map((r) => [r.tag, r.label]).sort()).toEqual(scan(edited).map((r) => [r.tag, r.label]).sort());
  });
});
