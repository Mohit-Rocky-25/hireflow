import { describe, expect, it } from 'vitest';
import { isOnlyEverydayUse } from '../../src/features/ats/engine/everydayWords';
import { runAtsEngine } from '../../src/features/ats/engine';

describe('"React to ..." in a resume line', () => {
  it('is the tool when something was made or done with it', () => {
    for (const line of [
      'Made an app in React to show weather', 'Used React to build the admin pages', 'Built a dashboard with React to track orders',
      'Using React to render charts', 'HTML, CSS and React to build landing pages', 'Migrated the shop from React to Next.js', 'Built the page in React quickly',
    ]) expect(isOnlyEverydayUse('react', line), line).toBe(false);
  });

  it('is the everyday verb otherwise', () => {
    for (const line of ['React quickly to issues', 'React to customer complaints within an hour', 'Able to react to change', 'Monitor alerts and react to incidents', 'Trained staff to react calmly under pressure']) {
      expect(isOnlyEverydayUse('react', line), line).toBe(true);
    }
  });

  it('counts a student project written this way as used in a project, not only listed', () => {
    const cv = 'Tarun Verma\ntarun@example.com\n\nEDUCATION\nB.Tech Computer Science, 2025\n\nPROJECTS\n- Weather app: made an app in React to show weather for ten Indian cities.\n- To-do list: created a to-do list with HTML and JavaScript for daily tasks.\n\nSKILLS\nJava, React, HTML';
    const r = runAtsEngine(cv, 'Frontend Developer\n\nRequired:\n- React\n- JavaScript\n- TypeScript\n- CSS');
    if (!r.success) throw new Error(r.message);
    expect(r.result.v6!.requirements.find((q) => q.label === 'React')).toMatchObject({ level: 'project' });
  });
});
