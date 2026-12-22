import { Page, BrowserContext } from '@playwright/test';

/** Login a seeded user using master token API bypass, setting httpOnly cookies. */
export async function loginAs(
  page: Page,
  context: BrowserContext,
  email: string,
  targetPath = '/pets',
): Promise<void> {
  const response = await page.request.post('http://127.0.0.1:3001/api/v1/auth/e2e-login', {
    headers: {
      'x-e2e-token': 'e2e_master_bypass_token_123456',
    },
    data: {
      email,
    },
  });

  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`loginAs E2E bypass failed for ${email}: ${response.status()} - ${text}`);
  }

  const data = await response.json();
  const accessToken = data.data?.access_token;
  const refreshToken = data.data?.refresh_token;

  if (accessToken && refreshToken) {
    await context.addCookies([
      { name: 'access_token', value: accessToken, domain: '127.0.0.1', path: '/' },
      { name: 'access_token', value: accessToken, domain: 'localhost', path: '/' },
      { name: 'refresh_token', value: refreshToken, domain: '127.0.0.1', path: '/' },
      { name: 'refresh_token', value: refreshToken, domain: 'localhost', path: '/' },
    ]);
  }

  // Go directly to targetPath to establish the browser session on the page
  await page.goto(targetPath);
  await page.waitForURL((url) => url.pathname === targetPath, { timeout: 30000 });
  await page.locator('text=Loading PetSpot...').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForLoadState('networkidle');
}
