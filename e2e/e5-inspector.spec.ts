import { test, expect } from '@playwright/test';

test.describe('E5: Historical Resume Inspector', () => {
  test('renders dual pane inspector with the frozen resume and findings from My Space scans', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/register?returnTo=%2Fmy-space%2Fscans');
    await page.getByPlaceholder('e.g. Ananya Rao').fill('Inspector User');
    await page.getByPlaceholder('ananya@example.com').fill('inspector@example.com');
    await page.getByRole('button', { name: /Enter Demo My Space/i }).click();

    await expect(page).toHaveURL(/\/my-space\/scans/);
    await expect(page.getByRole('heading', { name: /Scans & Audits/i })).toBeVisible();

    await page.getByText('Inspect', { exact: true }).first().click();
    await expect(page).toHaveURL(/\/my-space\/scans\?audit=/);

    // Score header + export
    await expect(page.getByText(/Fit:\s*\d+\s*\/100/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Download report/i })).toBeVisible();
    await expect(page.getByText(/Compare with an earlier scan/i)).toBeVisible();

    // Left pane: frozen resume text; right pane: findings legend
    await expect(page.getByText(/Improved p99 latency/i).first()).toBeVisible();
    await expect(page.getByText('Matched Skill').first()).toBeVisible();
    await expect(page.getByText('Weak Evidence').first()).toBeVisible();

    expect(pageErrors).toHaveLength(0);
  });
});
