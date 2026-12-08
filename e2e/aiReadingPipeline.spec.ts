import { test, expect } from '@playwright/test';
import { readFileSync } from 'fs';
import { join } from 'path';

// The AI reading is opt-in. Off: nothing is sent and the report says "rule engine only". On: one call
// to /api/ats/extract (mocked here), and the checked reading feeds the score in both designs.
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

for (const design of ['neon-volt', 'spruce'] as const) {
  test(`AI reading (${design}): off sends nothing; on feeds the checked reading into the report`, async ({ page }) => {
    test.setTimeout(120_000);
    const calls: string[] = [];
    await page.route('**/api/ats/extract', async (route) => {
      calls.push(route.request().postData() || '');
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(READING) });
    });
    await page.addInitScript((d) => {
      window.sessionStorage.setItem('hf_seen_cinematic', 'true');
      window.localStorage.setItem('hireflow:v4:design', d);
    }, design);
    await page.goto('/tools/resume-checker');

    const areas = page.locator('textarea');
    await expect(areas.first()).toBeVisible({ timeout: 15_000 });
    await areas.nth(0).fill(RESUME);
    await areas.nth(1).fill(JD);

    const scan = async () => {
      if (design === 'neon-volt') {
        await page.getByRole('button', { name: /Roast & Analyze Match/i }).click();
        const confirm = page.getByRole('button', { name: /Confirm & Run/i }).first();
        if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true).catch(() => false)) await confirm.click();
      } else {
        await page.getByRole('button', { name: /Scan & Roast Resume/i }).click();
      }
      await expect(page.getByTestId('ai-evidence-panel')).toBeVisible({ timeout: 20_000 });
    };

    // 1. Off by default: no call, rules only.
    await expect(page.getByLabel(/Let AI read every line/i)).not.toBeChecked();
    await scan();
    expect(calls).toHaveLength(0);
    await expect(page.getByTestId('ai-evidence-panel')).toContainText(/Rule engine only/i);

    // 2. Turn it on and scan again: one call, contact details removed, reading used.
    await page.getByTestId('ai-evidence-panel').getByRole('checkbox').check();
    await page.getByRole('button', { name: /Scan again with AI reading/i }).click();
    const confirm = page.getByRole('button', { name: /Confirm & Run/i }).first();
    if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true).catch(() => false)) await confirm.click();
    await expect.poll(() => calls.length, { timeout: 20_000 }).toBe(1);
    expect(calls[0]).not.toContain('@'); // the email address never leaves the browser
    const panel = page.getByTestId('ai-evidence-panel');
    await expect(panel).toContainText(/mock-gemini/, { timeout: 20_000 });
    await expect(panel).toContainText(/Threat Intelligence/i);
    await expect(panel).toContainText(/enrich IP and hash indicators/);
  });
}
