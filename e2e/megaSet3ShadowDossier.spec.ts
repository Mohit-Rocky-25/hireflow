import { test, expect } from '@playwright/test';

const JD = `Senior Backend Software Engineer
Company: Acme Cloud Systems
Required Qualifications:
- Strong proficiency in Python backend services and RESTful APIs
- Production experience with PostgreSQL database indexing and Docker containers
- Solid understanding of distributed systems and automated testing`;

const RESUME_A = `Ananya Rao
ananya@example.com
Summary
- Backend software engineer building high-throughput APIs and reliable cloud services.
Experience
Backend Engineer | FinTech Corp | 2022 - 2025
- Built Python FastAPI microservices with PostgreSQL indexing and Docker containers, reducing p95 API latency from 400 ms to 120 ms.
- Implemented automated pytest integration test suites and CI/CD pipelines across production environments.
Skills
Python, FastAPI, PostgreSQL, Docker, RESTful APIs, Pytest`;

const RESUME_B = `Dev Malhotra
dev@example.com
Summary
- Junior operations analyst supporting weekly business reporting and documentation workflows.
Experience
Junior Analyst | Retail Corp | 2024 - 2025
- Maintained Excel spreadsheets, updated static HTML documentation pages, and assisted with weekly team status tracking and vendor communications.
- Coordinated meeting notes and inventory checklists across regional store teams.
Skills
Excel, HTML, Reporting`;

test.describe('Mega Set 3 — Browser E2E: V5 Roaster, Opt-In V5.1 Shadow, Identity Isolation & Dossier Export', () => {
  test('evaluates sequential candidates, keeps V5.1 opt-in, displays experimental panel, and exports PDF/DOCX', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.sessionStorage.setItem('hf_seen_cinematic', 'true');
    });

    await page.goto('/tools/resume-checker');
    const textareas = page.locator('textarea');
    await expect(textareas.first()).toBeVisible({ timeout: 15_000 });

    // Candidate 1: Ananya Rao
    await textareas.nth(0).click();
    await textareas.nth(0).fill(RESUME_A);
    await expect(textareas.nth(0)).toHaveValue(RESUME_A);
    await textareas.nth(1).click();
    await textareas.nth(1).fill(JD);
    await expect(textareas.nth(1)).toHaveValue(JD);
    await page.getByRole('button', { name: /Roast & Analyze Match/i }).click();
    const confirmBtn = page.getByRole('button', { name: /Confirm & Run Simulation/i }).first();
    if (await confirmBtn.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false)) {
      await confirmBtn.click();
    }

    await expect(page.getByTestId('run-shadow-diagnostics-btn').first()).toBeVisible({ timeout: 15_000 });
    // V5.1 panel must NOT appear by default before explicit opt-in
    await expect(page.getByTestId('v51-experimental-panel')).toHaveCount(0);

    // Explicit opt-in Shadow Diagnostics
    await page.getByTestId('run-shadow-diagnostics-btn').first().click();
    const panel = page.getByTestId('v51-experimental-panel');
    await expect(panel).toBeVisible({ timeout: 10_000 });
    await expect(panel).toContainText('HEURISTIC_EXPERIMENTAL — NOT HUMAN_CALIBRATED');
    await expect(panel).toContainText('Ananya Rao');
    await expect(panel).toContainText('Python: ASSESSED');

    // Trigger 1-click PDF download, then open dropdown for DOCX download
    const pdfDownloadPromise = page.waitForEvent('download', { timeout: 15_000 });
    await page.getByRole('button', { name: /Download ATS Roast Report/i }).first().click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/i);

    await page.getByRole('button', { name: /Choose report download format/i }).first().click();
    const docxDownloadPromise = page.waitForEvent('download', { timeout: 15_000 });
    await page.getByRole('button', { name: /DOCX|Word/i }).first().click();
    const docxDownload = await docxDownloadPromise;
    expect(docxDownload.suggestedFilename()).toMatch(/\.docx$/i);

    // Candidate 2: Dev Malhotra (sequential isolation in same React session)
    await page.getByRole('button', { name: /Try Another Job/i }).first().click();
    await expect(textareas.first()).toBeVisible({ timeout: 10_000 });
    await textareas.nth(0).click();
    await textareas.nth(0).fill(RESUME_B);
    await expect(textareas.nth(0)).toHaveValue(RESUME_B);
    await textareas.nth(1).click();
    await textareas.nth(1).fill(JD);
    await expect(textareas.nth(1)).toHaveValue(JD);
    await page.getByRole('button', { name: /Roast & Analyze Match/i }).click();
    if (await confirmBtn.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true).catch(() => false)) {
      await confirmBtn.click();
    }
    await page.getByTestId('run-shadow-diagnostics-btn').first().click();
    await expect(panel).toContainText('Dev Malhotra');
    await expect(panel).not.toContainText('Ananya Rao');
    await expect(panel).not.toContainText('Python: ASSESSED');

    expect(pageErrors).toEqual([]);
  });
});
