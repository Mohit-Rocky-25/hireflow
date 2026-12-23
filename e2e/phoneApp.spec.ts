// The phone app (below 768 px): bottom bar, Back and Forward, pop-ups, and no page wider than the screen.
import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('hf_seen_cinematic', 'true'));
});

const tab = (page: Page, name: string) => page.locator('.hm-nav').getByRole('link', { name });
const back = (page: Page) => page.getByRole('button', { name: 'Go back' });

test('the opening page has no Back; a page opened directly goes up, not out', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(back(page)).toHaveCount(0);

  await page.goto('/tools/offer-calculator/rules');
  await back(page).click();
  await expect(page).toHaveURL(/\/tools\/offer-calculator$/);
  await back(page).click();
  await expect(page).toHaveURL(/\/tools\/career-path$/);
  await expect(back(page)).toHaveCount(0);
});

test('a report opens over its inputs: Back returns to them, Forward returns to the report', async ({ page }) => {
  await page.goto('/tools/resume-checker');
  await page.getByRole('button', { name: 'a sample resume' }).click();
  await page.getByRole('button', { name: 'a fresher job' }).click();
  await tab(page, 'Career').click();
  await expect(page).toHaveURL(/career-path/);
  await tab(page, 'Check').click();
  await page.locator('.hm-ctabar button').click();
  await page.getByRole('button', { name: /Run the check/ }).click();
  await expect(page.getByTestId('phone-report')).toBeVisible({ timeout: 30_000 });

  await page.goBack();
  await expect(page.getByTestId('phone-check-form')).toBeVisible();
  await expect(page.locator('.hm-slot__sub').first()).toContainText('words');
  await page.goForward();
  await expect(page.getByTestId('phone-report')).toBeVisible();
});

test('a long list is where you left it, and a page opened again starts at the top', async ({ page }) => {
  await page.goto('/tools/build-briefs');
  await expect(page.getByRole('button', { name: /View Full Brief/ }).first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(1500);
  await page.waitForTimeout(100);
  await tab(page, 'You').click();
  await expect(page).toHaveURL(/\/you$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(1500);
  await page.goto('/tools/build-briefs?opened=again');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('no page is wider than a small phone, and none logs an error', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`));
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of [
    '/', '/tools', '/tools/resume-checker', '/demo', '/demo?step=2', '/demo/company/flipkart', '/tools/career-path',
    '/tools/career-path/dream-job-roadmap', '/tools/career-path/company-levels', '/tools/career-path/role-ladders',
    '/tools/career-path/company-ladders', '/tools/career-path/switch-paths', '/tools/build-briefs', '/tools/credential-engine',
    '/tools/offer-calculator', '/tools/offer-calculator/rules', '/tools/cgpa-calculator', '/tools/career-path/dream-job-roadmap?for=campus', '/data', '/privacy', '/history', '/jd-library',
    '/methodology', '/login', '/you',
  ]) {
    await page.goto(path);
    await expect(page.locator('.hm-nav')).toBeVisible();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});

test('old campus program links still open a page', async ({ page }) => {
  for (const [from, to] of [
    ['/tools/pathways', /\/tools\/career-path$/], ['/pathways', /\/tools\/career-path$/], ['/tools/pathways/program/tcs-ninja', /\/tools\/career-path$/],
    ['/tools/pathways/plan', /\/tools\/career-path$/], ['/tools/pathways/offers', /\/tools\/offer-calculator$/], ['/tools/pathways/about-data', /\/tools\/offer-calculator\/rules$/],
  ] as Array<[string, RegExp]>) {
    await page.goto(from);
    await expect(page, from).toHaveURL(to);
  }
});
