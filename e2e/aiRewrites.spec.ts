import { test, expect, type Page } from '@playwright/test';

// The report opens with AI's two ways to say each weak line in place, or after ten seconds without them (owner decision, 27 Dec 2026).
const RESUME = `Asha Verma
asha@example.com | 9876501234
SUMMARY
Final year B.Tech CSE student.
PROJECTS
Food Delivery App | React, Node.js, MySQL
- Worked on login page of the website
- Involved in testing of the order module using Postman
- Responsible for database of the project
- Built a cart page in React and tested it with 12 classmates before the college fest
Library Portal | Node.js, MySQL
- Built a book search in Node.js that 300 students used during the last semester
- Wrote MySQL queries for the overdue list and checked them against the paper register with the librarian
SKILLS
React, Node.js, MySQL, Git, Postman
EDUCATION
B.Tech CSE, Sample Institute, 2026`;
const JD = `Junior Web Developer
Requirements
- Experience with React and JavaScript
- Experience with Node.js and REST APIs
- Knowledge of MySQL
- Git
- Postman for API testing
Responsibilities
- Build and maintain pages of our customer website with the senior developers in Hyderabad
- Write and test REST APIs in Node.js and store the data in MySQL
- Use Git for every change and take part in code reviews with the team
Eligibility
- B.Tech in CSE or IT, 2025 or 2026 batch, freshers can apply`;
const READING = { available: true, model: 'mock-gemini', droppedClaims: 0, downgradedClaims: 0, scans: { used: 2, limit: 5 }, extraction: { jdRequirements: [], matches: [], resumeSkills: [] } };

async function scan(page: Page, rewrites: (targets: Array<{ line: string; heading: string }>) => unknown, delayMs = 0) {
  const sent: string[] = [];
  await page.addInitScript(() => window.sessionStorage.setItem('hf_seen_cinematic', 'true'));
  await page.route('**/api/ats/extract', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    if (body.task === 'rewrite_lines') {
      sent.push(route.request().postData()!);
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rewrites(body.targets)) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(READING) });
  });
  await page.goto('/tools/resume-checker');
  const areas = page.locator('textarea');
  await expect(areas.first()).toBeVisible({ timeout: 15_000 });
  await areas.nth(0).fill(RESUME);
  await areas.nth(1).fill(JD);
  await page.getByRole('button', { name: /Check my resume/i }).click();
  const confirm = page.getByRole('button', { name: /Run the check/i }).first();
  if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true).catch(() => false)) await confirm.click();
  return sent;
}

const WAYS: Record<string, [string, string, string]> = {
  'Worked on login page of the website': ['Built the login page of the website', 'Worked on the login page of the website in React', 'What could a user do on the page once it was finished?'],
  'Involved in testing of the order module using Postman': ['Tested the order module using Postman', 'Used Postman to test the order module', ''],
  'Responsible for database of the project': ['Maintained the project database', 'Led the database team with Oracle', 'What did the database store?'],
};
const answer = (targets: Array<{ line: string }>) => ({
  available: true, provider: 'gemini', model: 'mock-writer',
  lines: targets.map((t, i) => ({ id: `L${i + 1}`, leave: false, tip: WAYS[t.line]?.[2] ?? '', versions: (WAYS[t.line]?.slice(0, 2) ?? []).map((text) => ({ text, checks: [] })) })),
});

test('the report opens with two ways to say each weak line', async ({ page }) => {
  test.setTimeout(90_000);
  const sent = await scan(page, answer, 2_500);
  await expect(page.getByTestId('v6-fit-score')).toBeVisible({ timeout: 25_000 });
  const panel = page.getByTestId('v6-changes');
  const card = page.getByTestId('v6-change-rewrite').filter({ hasText: 'Worked on login page' });
  // No wait here: it is there when the report is.
  await expect(card).toContainText('Built the login page of the website', { timeout: 1_500 });
  await expect(card).toContainText('It says "built". Use it only if that is what you did.');
  await expect(card).toContainText('React comes from the title above this line');
  await expect(card).toContainText('What could a user do on the page');
  // The browser checks again: a version that adds a fact never reaches the page.
  await expect(panel).not.toContainText('Oracle');
  if (process.env.SHOTS) {
    await panel.screenshot({ path: `${process.env.SHOTS}/desk.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: /change/i }).click();
    await page.getByTestId('v6-changes-rewrites').screenshot({ path: `${process.env.SHOTS}/phone.png` });
  }
  expect(sent).toHaveLength(1);
  expect(sent[0]).not.toMatch(/Asha|asha@|98765/);
  expect(sent[0]).toContain('Food Delivery App');
});

test('when the rewrites do not arrive, the score stays and one button asks again', async ({ page }) => {
  test.setTimeout(90_000);
  let up = false;
  await scan(page, (t) => (up ? answer(t) : { available: false, reason: 'rate_limited', message: 'HireFlow AI is busy right now, so the rewrites are not ready. Your score is not affected. Try again in a minute.' }));
  const ask = page.getByTestId('v6-get-rewrites');
  await expect(ask).toContainText('Your score is not affected', { timeout: 25_000 });
  // No rule-made line with blanks takes their place.
  await expect(page.getByTestId('v6-changes-rewrites')).not.toContainText('[');
  up = true;
  await ask.getByRole('button', { name: 'Get rewrites' }).click();
  await expect(page.getByTestId('v6-changes')).toContainText('Built the login page of the website', { timeout: 15_000 });
});

test('slow rewrites do not hold the report for more than ten seconds, and still arrive', async ({ page }) => {
  test.setTimeout(90_000);
  await scan(page, answer, 14_000);
  await expect(page.getByText('AI is writing clearer versions of your weak lines').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('v6-fit-score')).toBeVisible({ timeout: 14_000 });
  await expect(page.getByTestId('v6-changes')).toContainText('AI is writing these lines for this job');
  const card = page.getByTestId('v6-change-rewrite').filter({ hasText: 'Worked on login page' });
  await expect(card).toContainText('Built the login page of the website', { timeout: 15_000 });
});
