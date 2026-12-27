import { expect, test } from '@playwright/test';

test('dashboard scans locally, saves history, and filters, uploads, and deletes scans', async ({ page }) => {
  const requests = [];
  page.on('request', request => {
    if (['fetch', 'xhr', 'ping'].includes(request.resourceType())) requests.push(request.url());
  });
  await page.goto('/app.html');
  await expect(page.getByRole('heading', { name: 'Your report will appear here' })).toBeVisible();
  const run = page.getByRole('button', { name: 'Run compliance scan' });
  await expect(run).toBeDisabled();

  await page.getByRole('button', { name: 'Load sample' }).click();
  await run.click();
  const report = page.getByRole('region', { name: 'Scan report' });
  await expect(report.getByRole('heading', { name: /Sample cloud services terms/ })).toBeVisible();
  await expect(report.locator('.finding')).toHaveCount(3);
  await expect(report.locator('.gauge-label strong')).toHaveText('82');
  await expect(page.locator('#kpi-month')).toHaveText('1');
  await expect(page.locator('#contract')).toHaveValue('');

  await page.getByLabel('Contract name').fill('Clean terms');
  await page.getByLabel('Contract text').fill('<b>Customers can export data at any time.</b>');
  await run.click();
  await expect(report.getByText('All checked categories are clear.')).toBeVisible();
  await expect(page.locator('#history-rows tr')).toHaveCount(2);

  await page.reload();
  await expect(page.locator('#history-rows tr')).toHaveCount(2);
  await page.getByLabel('Risk level').selectOption('high');
  await expect(page.locator('#history-rows tr')).toHaveCount(1);
  await page.getByLabel('Risk level').selectOption('all');
  await page.getByPlaceholder('Search contracts…').fill('clean');
  await expect(page.locator('#history-rows tr')).toHaveCount(1);
  await page.getByPlaceholder('Search contracts…').fill('');

  await page.getByRole('tab', { name: 'Upload file' }).click();
  await page.locator('#file').setInputFiles({ name: 'vendor.txt', mimeType: 'text/plain', buffer: Buffer.from('Users cannot export data. A switching fee applies.') });
  await expect(page.getByLabel('Contract text')).toHaveValue(/switching fee/);
  await expect(page.getByLabel('Contract name')).toHaveValue('vendor');
  await page.getByLabel('Frameworks').selectOption('dataAct');
  await run.click();
  await expect(report.locator('.finding')).toHaveCount(2);
  await expect(page.locator('#history-rows tr').first()).toContainText('Upload · TXT');

  await page.locator('#history-rows tr').filter({ hasText: 'Clean terms' }).locator('.row-title').click();
  await expect(report.getByRole('heading', { name: /Clean terms/ })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Clean terms' }).first().click();
  await expect(page.locator('#history-rows tr')).toHaveCount(2);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export report' }).click();
  expect((await download).suggestedFilename()).toBe('actreign-scans.csv');

  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(requests).toEqual([]);
});

test('dashboard fits small screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/app.html');
  await page.getByRole('button', { name: 'Load sample' }).click();
  await page.getByRole('button', { name: 'Run compliance scan' }).click();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
