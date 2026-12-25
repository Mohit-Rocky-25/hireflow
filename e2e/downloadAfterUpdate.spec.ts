import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import { join } from 'path';

// A page left open while a new version goes live can no longer fetch the old download code (owner report,
// 25 Dec 2026). The code is fetched once the report is on screen, so the download still works; if it could
// not be fetched, the person is told to reload instead of nothing happening.
const FIX = join(process.cwd(), 'src/features/ats/__tests__/fixtures/eval-pairs');
const RESUME = readFileSync(join(FIX, '04_Resume_soc_analyst.txt'), 'utf8');
const JD = readFileSync(join(FIX, '04_JD_soc_analyst.txt'), 'utf8');

async function report(page: Page) {
  await page.route('**/api/ats/extract', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ available: false, reason: 'not_configured', message: 'x' }) }));
  await page.addInitScript(() => window.sessionStorage.setItem('hf_seen_cinematic', 'true'));
  await page.goto('/tools/resume-checker');
  const areas = page.locator('textarea');
  await expect(areas.first()).toBeVisible({ timeout: 15_000 });
  await areas.nth(0).fill(RESUME);
  await areas.nth(1).fill(JD);
  await page.getByRole('button', { name: /Check my resume/i }).click();
  const confirm = page.getByRole('button', { name: /Run the check/i }).first();
  if (await confirm.waitFor({ state: 'visible', timeout: 4_000 }).then(() => true).catch(() => false)) await confirm.click();
  await expect(page.getByTitle(/Download complete report in 1 click/i).first()).toBeVisible({ timeout: 30_000 });
}

test('the download still works after the site updates under an open page', async ({ page }) => {
  test.setTimeout(120_000);
  await report(page);
  await page.waitForTimeout(4_000); // the download code is fetched once the report is on screen
  await page.route(/\/(?:assets|src)\/.*(?:exportDossier|roasterDoc|build|text|pdf|fonts)/, (r) => r.abort()); // the old code is gone
  for (const fmt of [/Word Document/i, /Markdown Report/i]) {
    await page.getByRole('button', { name: /Choose report download format/i }).first().click();
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: fmt }).first().click()]);
    expect(d.suggestedFilename()).toMatch(/\.(docx|md)$/);
  }
});

test('when the download code cannot be fetched, the person is told to reload', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/\/(?:assets|src)\/.*exportDossier/, (r) => r.abort());
  await report(page);
  await page.getByTitle(/Download complete report in 1 click/i).first().click();
  const alert = page.getByRole('alert').filter({ hasText: /updated while this page was open/ });
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(alert.getByRole('button', { name: /Reload the page/i })).toBeVisible();
});
