import assert from 'node:assert/strict';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:5173';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@peoplehub.local';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || '';

async function runPlaywrightSuite() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.error(
      'Playwright is not installed. Run `npx playwright install chromium` and install `playwright` as a devDependency to run full-browser E2E tests.'
    );
    process.exit(1);
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Login page & Enterprise SSO controls
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.getByText('Sign in to PeopleHub').waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'Google' }).waitFor();
    await page.getByRole('button', { name: 'Microsoft' }).waitFor();
    await page.getByRole('button', { name: 'SAML 2.0' }).waitFor();

    // 2. If credentials provided, verify authenticated flows across core workspaces
    if (ADMIN_PASSWORD) {
      await page.getByPlaceholder('name@company.com').fill(ADMIN_EMAIL);
      await page.getByPlaceholder('Enter your password').fill(ADMIN_PASSWORD);
      await page.getByRole('button', { name: 'Sign in' }).click();

      await page.waitForURL(/\/dashboard\//, { timeout: 15000 });

      for (const route of ['/payroll', '/finance', '/workspace', '/radar', '/talent']) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        const bodyText = await page.locator('body').innerText();
        assert.ok(bodyText.trim().length > 20, `Route ${route} rendered empty content`);
      }
    }

    console.log('Playwright browser E2E suite passed.');
  } finally {
    await browser.close();
  }
}

runPlaywrightSuite().catch((err) => {
  console.error('Playwright E2E failed:', err);
  process.exit(1);
});
