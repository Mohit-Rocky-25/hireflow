import { test, expect } from '@playwright/test';

// The TalentLens AI panel must be on the report (it was hidden for every V6 result until Dec 2026), and a
// checked reading must change the score through the same engine as the Resume Checker.
const RESUME = `Harsh Vardhan
harsh.v@example.com

EXPERIENCE
Software Developer, Tiffin Loop, Mar 2022 - Present
- Look after the ordering site end to end, used by 9,000 people a month
- Exposed 25 endpoints that the mobile team and two partners call
- Drew the service boundaries and picked the queue so one slow kitchen never blocks the rest

EDUCATION
B.Tech IT, 2022

SKILLS
JavaScript, HTML, CSS, Git`;
const LINE = 'Drew the service boundaries and picked the queue so one slow kitchen never blocks the rest';

test('TalentLens: one AI reading re-scores the role and says so', async ({ page }) => {
  test.setTimeout(120_000);
  let sent = '';
  await page.route('**/api/ats/extract', async (route) => {
    sent = route.request().postData() || '';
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
  await expect(page.getByText(/Your score was \d+\. With the AI reading it is \d+ out of 100/)).toBeVisible({ timeout: 20_000 });
  expect(sent).not.toContain('@');
  await expect(page.getByTestId('v6-requirement-row').filter({ hasText: 'System Design' }).first()).toContainText(/Shown in other words/);
});
