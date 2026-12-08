import { test, expect } from '@playwright/test';

test.describe('E2: Portal gate', () => {
  test('Guest visits /portal: redirected to the My Space gate and no Supabase request made', async ({ page }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('supabase.co') || url.includes('googleapis.com')) {
        externalRequests.push(url);
      }
    });

    await page.goto('/portal');

    // Legacy /portal routes redirect to My Space, which is protected for guests.
    await expect(page).toHaveURL(/\/my-space/);
    await expect(page.getByRole('heading', { name: /Workspace access required/i })).toBeVisible();

    // Guests can always start a demo session; the gate must send them back to the page they asked for.
    const demoLink = page.getByRole('link', { name: /Register Demo Session/i });
    await expect(demoLink).toBeVisible();
    await expect(demoLink).toHaveAttribute('href', /\/register\?returnTo=%2Fmy-space/);

    // Verify ZERO external requests were made to Supabase or Google
    expect(externalRequests).toHaveLength(0);
  });
});
