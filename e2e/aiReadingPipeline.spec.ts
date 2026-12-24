import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import { join } from 'path';

// Every check is read by AI (owner decision, 24 Dec 2026): no switch, one call to /api/ats/extract
// (mocked here), and the checked reading feeds the score. When the AI cannot answer, the check stops and
// offers "Try AI again" or the rule engine alone, which the person chooses.
const FIX = join(process.cwd(), 'src/features/ats/__tests__/fixtures/eval-pairs');
const RESUME = readFileSync(join(FIX, '04_Resume_soc_analyst.txt'), 'utf8');
const JD = readFileSync(join(FIX, '04_JD_soc_analyst.txt'), 'utf8');

const READING = {
  available: true,
  model: 'mock-gemini',
  droppedClaims: 0,
  downgradedClaims: 0,
  extraction: {
    jdRequirements: [
      { requirement: 'Threat intelligence', kind: 'hard', priority: 'must', jdQuote: 'detection improvements using threat intelligence' },
    ],
    matches: [
      {
        requirement: 'Threat intelligence',
        status: 'demonstrated',
        resumeQuote: 'Created Python helpers to enrich IP and hash indicators from approved internal sources',
        note: null,
      },
    ],
    resumeSkills: [],
  },
};
const USED_UP = { available: false, reason: 'rate_limited', message: "Today's HireFlow AI limit is used up, so this used the rule engine alone. AI is back tomorrow (00:00 UTC)." };

async function open(page: Page) {
  await page.addInitScript(() => window.sessionStorage.setItem('hf_seen_cinematic', 'true'));
  await page.goto('/tools/resume-checker');
  const areas = page.locator('textarea');
  await expect(areas.first()).toBeVisible({ timeout: 15_000 });
  await areas.nth(0).fill(RESUME);
  await areas.nth(1).fill(JD);
}

async function check(page: Page) {
  await page.getByRole('button', { name: /Check my resume/i }).click();
  const confirm = page.getByRole('button', { name: /Run the check/i }).first();
  if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true).catch(() => false)) await confirm.click();
}

test('every check is read by AI, with no switch to turn it off', async ({ page }) => {
  test.setTimeout(120_000);
  const calls: string[] = [];
  await page.route('**/api/ats/extract', async (route) => {
    calls.push(route.request().postData() || '');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(READING) });
  });
  await open(page);
  await expect(page.getByTestId('ai-reading-notice')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /AI/i })).toHaveCount(0);
  await check(page);
  await expect.poll(() => calls.length, { timeout: 20_000 }).toBe(1);
  expect(calls[0]).not.toContain('@'); // the email address never leaves the browser
  const panel = page.getByTestId('ai-evidence-panel');
  await expect(panel).toContainText(/mock-gemini/, { timeout: 20_000 });
  await expect(panel).toContainText(/Threat Intelligence/i);
  await expect(panel).toContainText(/enrich IP and hash indicators/);
});

test('when the AI is used up, the check stops and the person chooses the rule engine or AI again', async ({ page }) => {
  test.setTimeout(120_000);
  let aiBack = false;
  await page.route('**/api/ats/extract', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(aiBack ? READING : USED_UP) });
  });
  await open(page);
  await check(page);
  const pause = page.getByTestId('ai-pause');
  await expect(pause).toBeVisible({ timeout: 20_000 });
  await expect(pause).toContainText(/AI limit is used up/);
  await expect(pause).not.toContainText(/so this used the rule engine/);
  await expect(page.getByTestId('ai-evidence-panel')).toHaveCount(0);

  await pause.getByRole('button', { name: /rule engine only/i }).click();
  const panel = page.getByTestId('ai-evidence-panel');
  await expect(panel).toContainText(/you chose the rule engine alone/i, { timeout: 20_000 });

  aiBack = true;
  await panel.getByRole('button', { name: /Scan again with AI/i }).click();
  await expect(panel).toContainText(/mock-gemini/, { timeout: 20_000 });
});
