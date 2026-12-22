import { test, expect } from '@playwright/test';

test.describe('Phase 9: Demo Registration -> My Space -> Tools -> Refresh -> Sign Out', () => {
  test.setTimeout(60_000);
  test('full user journey from demo registration through My Space, tools, reload persistence, and sign-out protection', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.sessionStorage.setItem('hf_seen_cinematic', 'true');
    });

    // 1. Open HireFlow landing & navigate to Demo Registration
    await page.goto('/');
    const demoLink = page.getByRole('link', { name: /Demo Mode/i }).first();
    await expect(demoLink).toBeVisible({ timeout: 15_000 });
    await demoLink.click();

    // 2. Validate form errors on invalid input, then register demo user
    await expect(page.getByRole('heading', { name: /Register Demo Workspace/i })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /Enter Demo My Space/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();

    await page.getByLabel(/Full Name/i).fill('Ananya Rao');
    await page.getByLabel(/Email Address/i).fill('ananya@example.com');
    await page.getByRole('button', { name: /Enter Demo My Space/i }).click();

    // 3. Enter My Space
    await page.waitForURL('**/my-space**');
    await expect(page.getByText(/Demo Mode Active:/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ananya' })).toBeVisible();

    // 4. Explore the five My Space sections (Home, Scans, Library, Plan, Account)
    const sections = page.getByRole('navigation', { name: 'My Space navigation' });
    await sections.getByRole('link', { name: /Scans/ }).click();
    await expect(page.getByRole('heading', { name: /Scans & Audits/i })).toBeVisible();

    await sections.getByRole('link', { name: /Library/ }).click();
    await expect(page.getByText(/Role-Tailored Resumes & Version Tree/i)).toBeVisible();

    await page.getByRole('tab', { name: /Target companies/i }).click();
    await expect(page.getByRole('heading', { name: 'Targets', exact: true })).toBeVisible();

    await page.getByRole('tab', { name: /Job descriptions/i }).click();
    await expect(page.getByRole('heading', { name: 'Saved JDs', exact: true })).toBeVisible();

    await sections.getByRole('link', { name: /Plan/ }).click();
    await expect(page.getByRole('heading', { name: 'Plan', exact: true })).toBeVisible();

    await expect(page.getByRole('button', { name: /Outreach Vault/i })).toHaveCount(0);

    await sections.getByRole('link', { name: /Account/ }).click();
    await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible();

    // Old section URLs land on their new home.
    await page.goto('/my-space/jds');
    await expect(page).toHaveURL(/\/my-space\/library\?tab=jds/);
    await expect(page.getByRole('heading', { name: 'Saved JDs', exact: true })).toBeVisible();

    // 5. Open existing tools & verify routes load cleanly
    await page.goto('/tools/resume-checker');
    await expect(page.getByPlaceholder(/Paste your full resume here/i)).toBeVisible({ timeout: 15_000 });

    await page.goto('/demo');
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 15_000 });

    // Dual-JD Compare was removed: old links land on the ATS Roaster.
    await page.goto('/tools/jd-compare');
    await expect(page).toHaveURL(/\/tools\/resume-checker/);

    // Tailor and Reach Out were removed: their old routes fall through to the not-found page.
    for (const removed of ['/tools/tailor', '/tools/reach-out']) {
      await page.goto(removed);
      await expect(page.getByText(/Page not found/i).first()).toBeVisible({ timeout: 15_000 });
    }

    // 6. Return to My Space & refresh -> verify demo session restores & mobile drawer works
    await page.goto('/my-space');
    await expect(page.getByRole('heading', { name: 'Ananya' })).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByText(/Demo Mode Active:/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Ananya' })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    // Phones have the app's bottom bar in place of the workspace menu; signing out lives on You.
    await expect(page.getByRole('button', { name: /Open workspace navigation/i })).toBeHidden();

    // 7. Sign out & verify protected My Space is no longer accessible
    await page.locator('.hm-nav').getByRole('link', { name: 'You' }).click();
    await expect(page).toHaveURL(/\/you$/);
    await page.locator('button:visible', { hasText: /Sign out/i }).first().click();
    // Sign-out asks first (17 Dec 2026); confirm in the dialog.
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.goto('/my-space');
    await expect(page.getByText(/Workspace access required/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: /Register Demo Session/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
