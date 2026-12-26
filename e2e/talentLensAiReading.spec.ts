import { test, expect } from '@playwright/test';

// The TalentLens AI panel must be on the report (it was hidden for every V6 result until Dec 2026), and a
// checked reading must go through the same engine and rules as the Resume Checker: on a computer science role a skill
// counts only when the resume names it (owner decision, 26 Dec 2026). The AI rewrites of the weak lines follow it.
const RESUME = `Harsh Vardhan
harsh.v@example.com

EXPERIENCE
Software Developer, Tiffin Loop, Mar 2022 - Present
- Look after the ordering site end to end, used by 9,000 people a month
- Exposed 25 endpoints that the mobile team and two partners call
- Worked on login page of the website
- Drew the service boundaries and picked the queue so one slow kitchen never blocks the rest

EDUCATION
B.Tech IT, 2022

SKILLS
JavaScript, HTML, CSS, Git`;
const LINE = 'Drew the service boundaries and picked the queue so one slow kitchen never blocks the rest';

const rewrites = (targets: Array<{ line: string }>) => ({
  available: true, provider: 'gemini', model: 'mock-writer',
  lines: targets.map((t, i) => ({ id: `L${i + 1}`, leave: false, tip: 'What could a user do there?', versions: /login page/.test(t.line) ? [{ text: 'Built the login page of the website', checks: [] }] : [] })),
});

test('TalentLens: one AI reading re-scores the role, then writes the weak lines again', async ({ page }) => {
  test.setTimeout(120_000);
  let sent = '';
  let writes = 0;
  await page.route('**/api/ats/extract', async (route) => {
    const body = route.request().postData() || '';
    sent += body;
    if (JSON.parse(body).task === 'rewrite_lines') {
      writes += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rewrites(JSON.parse(body).targets)) });
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        available: true, provider: 'gemini', model: 'mock-gemini', droppedClaims: 0, downgradedClaims: 0,
        extraction: {
          jdRequirements: [{ requirement: 'System Design', kind: 'hard', priority: 'must', jdQuote: 'System Design' }],
          matches: [{ requirement: 'System Design', status: 'demonstrated', resumeQuote: LINE, note: null }],
          resumeSkills: [],
        },
      }),
    });
  });
  await page.addInitScript(() => window.sessionStorage.setItem('hf_seen_cinematic', 'true'));
  await page.goto('/demo?step=1');
  const box = page.locator('textarea').first();
  if (!(await box.isVisible().catch(() => false))) await page.getByRole('button', { name: /paste/i }).first().click();
  await box.fill(RESUME);
  await page.waitForTimeout(500);
  await page.goto('/demo/company/flipkart');
  await page.getByRole('button', { name: 'Evaluate my resume', exact: true }).first().click();
  const read = page.getByRole('button', { name: /Read with AI/i });
  await expect(read).toBeVisible({ timeout: 30_000 });
  await read.click();
  await expect(page.getByText(/The AI reading agrees with your score: \d+ out of 100|Your score was \d+\. With the AI reading it is \d+ out of 100/)).toBeVisible({ timeout: 20_000 });
  expect(sent).not.toContain('@');
  await expect(page.getByTestId('v6-requirement-row').filter({ hasText: 'System Design' }).first()).not.toContainText(/Used at work|Shown in other words/);
  const lines = page.getByTestId('tl-rewrites');
  await expect(lines).toContainText('Built the login page of the website', { timeout: 15_000 });
  await expect(lines).toContainText('What could a user do there?');
  expect(writes).toBe(1);
});
