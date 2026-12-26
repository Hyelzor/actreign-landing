import { expect, test } from '@playwright/test';

test('scans and clears the sample locally, and treats pasted markup as text', async ({ page }) => {
  await page.goto('/');
  await page.locator('#sample-cta').click();
  const editor = page.getByLabel('Contract text');
  await expect(editor).toHaveValue(/egress fee/);
  const requests = [];
  page.on('request', request => {
    if (['fetch', 'xhr', 'ping'].includes(request.resourceType())) requests.push(request.url());
  });
  const run = page.getByRole('button', { name: 'Run scan' });
  await run.click();
  await expect(page.locator('#results article')).toHaveCount(3);
  await editor.fill('<b>Our service is provided as is</b>');
  await expect(page.locator('#findings')).not.toBeVisible();
  await run.click();
  await expect(page.locator('blockquote')).toContainText('<b>');
  await expect(page.locator('blockquote b')).toHaveCount(0);
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(editor).toHaveValue('');
  await expect(run).toBeDisabled();
  expect(requests).toEqual([]);
});

test('keyboard controls work without WebGL or automatic motion', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  });
  await page.goto('/');
  const model = page.getByRole('button', { name: 'Rotate the 3D shield' });
  const fallback = model.locator('img');
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible();
  await expect(fallback).toBeVisible();
  await model.press('ArrowLeft');
  await expect(fallback).toHaveAttribute('style', /rotateY\(-0\./);
  await model.press('Home');
  await expect(fallback).toHaveAttribute('style', /rotateY\(0rad\)/);
});

test('small screens support keyboard navigation and the sign-up alias', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Open menu' });
  await menu.press('Enter');
  await expect(page.getByRole('link', { name: 'How it works' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(page.locator('nav')).toBeHidden();
  for (const route of ['/', '/signup', '/login']) {
    await page.goto(route);
    await page.waitForLoadState('load');
    if (route === '/signup') await expect(page.locator('#name')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

test.describe('account forms with local fixtures', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test.beforeEach(async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', route => route.fulfill({
      contentType: 'application/javascript',
      body: `window.turnstile = {
        render(element, options) { options.callback('test-token'); return 'test-widget'; },
        remove() {}
      }`,
    }));
  });

  test('registration validates the password, sends a verified request, and opens email verification', async ({ page }) => {
    await page.route('**/api/auth/register', route => route.fulfill({ json: { ok: true } }));
    await page.route('**/verify-email.html?*', route => route.fulfill({ body: 'Verify email' }));
    await page.goto('/register');
    await page.getByLabel('Full name').fill(' Alex Morgan ');
    await page.getByLabel('Work email').fill('alex+test@example.test');
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('short');
    await password.press('Enter');
    await expect(page.getByRole('alert')).toContainText('8 characters');
    await expect(password).toBeFocused();
    await password.fill('fixture only');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    const sent = page.waitForRequest('**/api/auth/register');
    await page.getByRole('button', { name: 'Create free account' }).click();
    const request = await sent;
    expect(request.method()).toBe('POST');
    expect(request.postDataJSON()).toEqual({ name: 'Alex Morgan', email: 'alex+test@example.test', password: 'fixture only', turnstile_token: 'test-token' });
    await expect(page).toHaveURL('/verify-email.html?email=alex%2Btest%40example.test&purpose=verify');
  });

  test('login reports provider and API errors before a successful retry', async ({ page }) => {
    let attempts = 0;
    await page.route('**/api/auth/login', route => {
      attempts++;
      return route.fulfill(attempts === 1
        ? { status: 401, json: { ok: false, errors: { email: 'Check your email.' } } }
        : { json: { ok: true } });
    });
    await page.route('**/dashboard.html', route => route.fulfill({ body: 'Dashboard' }));
    await page.goto('/login?gsi=bad-state');
    await expect(page.getByRole('alert')).toContainText('expired');
    await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute('href', '/api/auth/google');
    const email = page.getByLabel('Work email');
    await email.fill('alex@example.test');
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('fixture only');
    await password.press('Enter');
    await expect(page.getByRole('alert')).toContainText('Check your email.');
    await expect(email).toBeFocused();
    await email.fill('another@example.test');
    await password.press('Enter');
    await expect(page).toHaveURL('/dashboard.html');
    expect(attempts).toBe(2);
  });

  test('a failed security check does not send credentials', async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', route => route.abort());
    let submitted = false;
    await page.route('**/api/auth/*', route => { submitted = true; return route.abort(); });
    await page.goto('/login');
    await page.getByLabel('Work email').fill('fixture@example.test');
    await page.getByLabel('Password', { exact: true }).fill('fixture only');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toContainText('security check');
    await expect(page.getByRole('button', { name: 'Log in' })).toBeEnabled();
    expect(submitted).toBe(false);
  });
});
