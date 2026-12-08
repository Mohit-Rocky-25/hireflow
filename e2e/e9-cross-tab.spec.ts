import { test, expect } from '@playwright/test';

test.describe('E9: Cross-tab consistency', () => {
  test('Demo session stays scoped to its tab and both tabs load cleanly', async ({ context }) => {
    const pageErrors: string[] = [];
    const page1 = await context.newPage();
    const page2 = await context.newPage();
    page1.on('pageerror', (err) => pageErrors.push(err.message));
    page2.on('pageerror', (err) => pageErrors.push(err.message));

    // Tab 1 starts a demo session (stored in sessionStorage only, per the demo boundary).
    await page1.goto('/register?returnTo=%2Fmy-space');
    await page1.getByPlaceholder('e.g. Ananya Rao').fill('Tab One');
    await page1.getByPlaceholder('ananya@example.com').fill('tab1@example.com');
    await page1.getByRole('button', { name: /Enter Demo My Space/i }).click();
    await expect(page1).toHaveURL(/\/my-space/);
    await expect(page1.getByText('Tab One').first()).toBeVisible();

    // Tab 2 never inherits tab 1's demo identity or data.
    await page2.goto('/my-space');
    await expect(page2.getByRole('heading', { name: /Workspace access required/i })).toBeVisible();
    await expect(page2.getByText('Tab One')).toHaveCount(0);

    // Reloading tab 1 restores its own session from sessionStorage.
    await page1.reload();
    await expect(page1.getByText('Tab One').first()).toBeVisible();

    // Nothing is written to localStorage by the demo session.
    const leaked = await page1.evaluate(() =>
      Object.keys(window.localStorage).filter((k) => /demo:session|tab1@example\.com/.test(k + (window.localStorage.getItem(k) ?? '')))
    );
    expect(leaked).toHaveLength(0);
    expect(pageErrors).toHaveLength(0);

    await page1.close();
    await page2.close();
  });
});
