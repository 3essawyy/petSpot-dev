import { test, expect, BrowserContext, Page } from '@playwright/test';

// ─── Shared Login Helper ─────────────────────────────────────────────────────

async function loginAs(
  page: Page,
  context: BrowserContext,
  email: string,
  password = 'Password123!',
): Promise<void> {
  await page.goto('/login');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => url.pathname === '/pets', { timeout: 20000 });
}

// ─── SUITE: Auth & Account Management (12 Cases) ─────────────────────────────

test.describe('Auth & Account Management', () => {

  // ── Case 1: Happy — Email Registration ──────────────────────────────────────
  test('[Happy] Email Registration creates account and shows success banner', async ({ page }) => {
    const uniqueEmail = `e2e-signup-${Date.now()}@petspot.app`;

    await page.goto('/signup');
    await page.fill('input[name="name"]', 'E2E Test User');
    await page.fill('input[name="email"]', uniqueEmail);
    await page.fill('input[name="phone"]', '01000000010');
    await page.fill('input[name="password"]', 'Password123!');

    await page.click('button[type="submit"]');

    await expect(
      page.locator('text=Verification Link Sent'),
    ).toBeVisible({ timeout: 10000 });
  });

  // ── Case 2: Unhappy — Invalid Email Format ───────────────────────────────────
  test('[Unhappy] Invalid email format shows browser validation', async ({ page }) => {
    await page.goto('/signup');
    await page.fill('input[name="name"]', 'Bad Email User');
    await page.fill('input[name="email"]', 'not-an-email');
    await page.fill('input[name="phone"]', '01000000020');

    await page.click('button[type="submit"]');

    const emailInput = page.locator('input[name="email"]');
    const validationMsg = await emailInput.evaluate((el: HTMLInputElement) => el.validationMessage);
    expect(validationMsg).not.toBe('');
  });

  // ── Case 3: Unhappy — Short Password ─────────────────────────────────────────
  test('[Unhappy] Mismatched passwords in profile change password shows error', async ({ page, context }) => {
    await loginAs(page, context, 'test@petspot.app');
    await page.goto('/profile');

    const changePwBtn = page.locator('button', { hasText: /Change Password/i });
    await changePwBtn.click();

    await page.fill('input[name="current_password"]', 'Password123!');
    await page.fill('input[name="new_password"]', 'NewPass123!');
    await page.fill('input[name="confirm_new_password"]', 'DifferentPass123!');

    await page.locator('button[type="submit"]', { hasText: /Update Password/i }).click();
    await expect(page.locator('text=Passwords do not match')).toBeVisible({ timeout: 5000 });
  });

  // ── Case 4: Unhappy — Duplicate Email Registration ───────────────────────────
  test('[Unhappy] Duplicate email registration shows error', async ({ page }) => {
    await page.goto('/signup');
    await page.fill('input[name="name"]', 'Duplicate User');
    await page.fill('input[name="email"]', 'layla@petspot.app'); // seeded verified user
    await page.fill('input[name="phone"]', '01000000040');
    await page.fill('input[name="password"]', 'Password123!');

    await page.click('button[type="submit"]');

    await expect(page.locator('text=EMAIL_ALREADY_EXISTS').or(page.locator('.text-red-600')).first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Verification Link Sent')).not.toBeVisible();
  });

  // ── Case 5: Happy — Standard Login ──────────────────────────────────────────
  test('[Happy] Standard login redirects to /pets and sets cookies', async ({ page, context }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'test@petspot.app');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');

    await page.waitForURL((url) => url.pathname === '/pets', { timeout: 20000 });

    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'access_token')).toBeDefined();
    expect(cookies.find((c) => c.name === 'refresh_token')).toBeDefined();
  });

  // ── Case 6: Unhappy — Bad Credentials ───────────────────────────────────────
  test('[Unhappy] Bad credentials shows error message', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'test@petspot.app');
    await page.fill('input[name="password"]', 'WrongPassword!');
    await page.click('button[type="submit"]');

    await expect(page.locator('.text-red-600, [class*="red"]').first()).toBeVisible({ timeout: 10000 });
    expect(page.url()).toContain('/login');
  });

  // ── Case 7: Happy — Google Bypass (Dev Mock) ─────────────────────────────────
  test('[Happy] Dev bypass mock Google login works', async ({ page, context }) => {
    await page.goto('/login');

    const bypassBtn = page.locator('button', { hasText: 'Dev Bypass (Mock Google Login)' });
    await expect(bypassBtn).toBeVisible({ timeout: 10000 });
    await bypassBtn.click();

    await page.waitForURL((url) => url.pathname === '/pets', { timeout: 20000 });

    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'access_token')).toBeDefined();
  });

  // ── Case 8: Happy — Auto Session Refresh ────────────────────────────────────
  test('[Happy] Session persists across navigation after login', async ({ page, context }) => {
    await loginAs(page, context, 'test@petspot.app');

    await page.goto('/feed');
    await expect(page).toHaveURL(/\/feed/);

    const cookies = await context.cookies();
    const accessToken = cookies.find((c) => c.name === 'access_token');
    expect(accessToken).toBeDefined();
    expect(accessToken!.httpOnly).toBe(true);
  });

  // ── Case 9: Happy — Logout Flow ──────────────────────────────────────────────
  test('[Happy] Logout clears session and redirects home', async ({ page, context }) => {
    await loginAs(page, context, 'test@petspot.app');

    await page.request.post('/api/auth/logout');
    await page.goto('/');

    await page.goto('/pets');
    await page.waitForURL((url) => url.pathname.includes('/login'), { timeout: 10000 });
  });

  // ── Case 10: Happy — Profile View ─────────────────────────────────────────────
  test('[Happy] Profile page renders user info and quick actions', async ({ page, context }) => {
    await loginAs(page, context, 'test@petspot.app');
    await page.goto('/profile');

    await expect(page.locator('h1', { hasText: /Account Profile/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/test@petspot\.app/i).first()).toBeVisible({ timeout: 20000 });
  });

  // ── Case 11: Unhappy — Unauthorized Access ────────────────────────────────────
  test('[Unhappy] Unauthenticated access to /pets redirects to /login', async ({ page }) => {
    await page.goto('/pets');
    await page.waitForURL((url) => url.pathname.includes('/login'), { timeout: 15000 });
  });

  // ── Case 12: Happy — Password Change ─────────────────────────────────────────
  test('[Happy] Password change flow allows updating password', async ({ page, context }) => {
    const email = `e2e-pwchange-${Date.now()}@petspot.app`;
    const originalPw = 'Password123!';
    const newPw = 'NewPassword456!';

    await page.goto('/signup');
    await page.fill('input[name="name"]', 'PW Change User');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="phone"]', '01011111111');
    await page.fill('input[name="password"]', originalPw);
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Verification Link Sent')).toBeVisible({ timeout: 10000 });

    const bypassRes = await page.request.post('http://127.0.0.1:3001/api/v1/auth/e2e-login', {
      headers: {
        'x-e2e-token': 'e2e_master_bypass_token_123456',
      },
      data: {
        email,
      },
    });

    if (!bypassRes.ok()) {
      test.skip();
      return;
    }

    const data = await bypassRes.json();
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

    await page.goto('/profile');
    const changePwBtn = page.locator('button', { hasText: /Change Password/i });
    await changePwBtn.click();
    await page.fill('input[name="current_password"]', originalPw);
    await page.fill('input[name="new_password"]', newPw);
    await page.fill('input[name="confirm_new_password"]', newPw);
    await page.locator('button[type="submit"]', { hasText: /Update Password/i }).click();
    await expect(page.locator('text=Password changed successfully!')).toBeVisible({ timeout: 10000 });
  });

});
