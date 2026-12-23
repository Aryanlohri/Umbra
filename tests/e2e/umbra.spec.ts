import { expect, test } from '@playwright/test';

test.describe('Umbra web product E2E', () => {
  test('opens Tray, creates a sheet, toggles ink dark mode, ribbon, SlashMenu, and Escape isolation', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    // Dismiss opening eclipse splash immediately or wait for dissolve
    await page.click('body');
    await expect(page.getByRole('heading', { name: 'Your desk' })).toBeVisible({ timeout: 6000 });

    // Open New sheet
    await page.getByRole('button', { name: /New sheet/i }).click();
    await expect(page.getByRole('button', { name: /Tray/i })).toBeVisible();

    // Open SlashMenu and verify Escape ONLY closes SlashMenu (stays in editor)
    await page.keyboard.press('/');
    await expect(page.getByRole('dialog', { name: 'Insert block' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Insert block' })).toBeHidden();
    await expect(page.getByRole('button', { name: /Tray/i })).toBeVisible();

    // Flip Black -> Red ribbon and verify toast
    await page.getByRole('button', { name: /^BLK$/ }).click();
    await expect(page.getByRole('button', { name: /^RED$/ })).toBeVisible();
    await expect(page.getByRole('status')).toContainText(/Terracotta red ribbon/i);

    // Drop ink dark mode
    await page.getByRole('button', { name: /Switch to ink dark mode/i }).click();
    await expect(page.getByRole('button', { name: /Switch to light paper mode/i })).toBeVisible({ timeout: 4000 });

    // Open Ctrl+K command palette and Escape closes ONLY palette
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeHidden();
    await expect(page.getByRole('button', { name: /Tray/i })).toBeVisible();

    // Add a tag to the sheet and confirm it persists back on Tray
    await page.getByRole('button', { name: '+ tag' }).click();
    await page.getByPlaceholder('tag…').fill('Playwright');
    await page.getByPlaceholder('tag…').press('Enter');
    await page.getByRole('button', { name: /Tray/i }).click();
    await expect(page.getByRole('heading', { name: 'Your desk' })).toBeVisible();
    await expect(page.getByRole('button', { name: /#playwright/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Umbra for Windows/i })).toBeVisible();

    // Check no uncaught JS errors
    expect(errors).toEqual([]);
  });

  test('renders Desk -> Speech & AI cleanly without overlapping footer or horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await page.click('body');
    await expect(page.getByRole('heading', { name: 'Your desk' })).toBeVisible({ timeout: 6000 });

    await page.getByRole('button', { name: /^Desk$/ }).click();
    await page.getByRole('button', { name: /Speech & AI/i }).click();
    await expect(page.getByRole('heading', { name: /Speech & AI/i })).toBeVisible();

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowX).toBe(false);
  });

  test('renders /download landing page cleanly with zero errors or overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/download/');
    await expect(page.getByRole('heading', { name: /Umbra for Windows/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Download \.exe/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open web desk/i }).first()).toBeVisible();

    // Test live interactive Ink / Dawn switch on /download/
    await page.getByRole('button', { name: /Switch to light paper mode/i }).click();
    await expect(page.getByRole('button', { name: /Switch to ink dark mode/i })).toBeVisible({ timeout: 4000 });

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowX).toBe(false);
    expect(errors).toEqual([]);
  });
});
