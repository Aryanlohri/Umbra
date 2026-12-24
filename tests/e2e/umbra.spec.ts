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

  test('sketches live table, code, and diagram blocks during interim speech and commits on final', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.addInitScript(() => {
      class MockSpeechRecognition {
        lang = 'en-US';
        continuous = true;
        interimResults = true;
        onresult: ((e: unknown) => void) | null = null;
        onerror: ((e: unknown) => void) | null = null;
        onend: (() => void) | null = null;
        start() {
          (window as unknown as Record<string, unknown>).__umbraMockRec = this;
        }
        stop() {
          this.onend?.();
        }
        abort() {
          this.onend?.();
        }
      }
      (window as unknown as Record<string, unknown>).SpeechRecognition = MockSpeechRecognition;
    });

    await page.goto('/');
    await page.click('body');
    await expect(page.getByRole('heading', { name: 'Your desk' })).toBeVisible({ timeout: 6000 });
    await page.getByRole('button', { name: /New sheet/i }).click();
    await page.getByRole('button', { name: /Start dictation/i }).click();

    const emit = async (text: string, isFinal: boolean) => {
      await page.evaluate(
        ({ t, f }) => {
          const rec = (window as unknown as Record<string, { onresult?: (e: unknown) => void }>).__umbraMockRec;
          rec?.onresult?.({
            resultIndex: 0,
            results: [{ isFinal: f, length: 1, 0: { transcript: t } }],
          });
        },
        { t: text, f: isFinal },
      );
    };

    // Live table interim -> finalized editable table
    await emit('make a table with columns item, price rows apple, 2', false);
    await expect(page.getByText(/Drafting live table/i)).toBeVisible();
    await expect(page.locator('table th', { hasText: 'item' })).toBeVisible();
    await expect(page.locator('table td', { hasText: 'apple' })).toBeVisible();
    await emit('make a table with columns item, price rows apple, 2; pear, 3', true);
    await expect(page.getByText(/Drafting live table/i)).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Row 2 column 1' })).toHaveValue('pear');
    await expect(page.getByRole('textbox', { name: 'Row 2 column 2' })).toHaveValue('3');

    // Live python code interim -> finalized editable code block
    await emit('write code in python def greet open paren name close paren colon', false);
    await expect(page.getByText(/Setting live python code/i)).toBeVisible();
    await expect(page.locator('pre', { hasText: 'def greet(name):' })).toBeVisible();
    await emit('write code in python def greet open paren name close paren colon new line return name', true);
    await expect(page.getByText(/Setting live python code/i)).toBeHidden();
    await expect(page.locator('pre', { hasText: /def greet\(name\):\s+return name/ })).toBeVisible();

    // Live diagram interim -> finalized SVG diagram
    await emit('draw a diagram draft to review? to ship', false);
    await expect(page.getByText(/Sketching live diagram/i)).toBeVisible();
    await expect(page.getByRole('img', { name: 'Diagram' })).toBeVisible();
    await emit('draw a diagram draft to review? to ship', true);
    await expect(page.getByText(/Sketching live diagram/i)).toBeHidden();

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowX).toBe(false);
    expect(errors).toEqual([]);
  });

  test('renders custom Umbra 404 page with eclipse ink wash, stamp, and return link', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/missing-folio/');
    await expect(page.getByRole('heading', { name: '404 — Sheet Not Found' })).toBeVisible();
    await expect(page.getByText(/A misplaced folio in the shadows/i)).toBeVisible();
    await expect(page.getByText('/missing-folio/')).toBeVisible();

    // Stamp cycles on click
    await page.getByRole('button', { name: 'UNFILED' }).click();
    await expect(page.getByRole('button', { name: 'MISPLACED' })).toBeVisible();

    // Clicking the Ink/Dawn button washes the page smoothly
    await page.getByRole('button', { name: /Switch to light paper mode/i }).click();
    await expect(page.getByRole('button', { name: /Switch to ink dark mode/i })).toBeVisible({ timeout: 4000 });

    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowX).toBe(false);
    await expect(page.getByRole('link', { name: /Return to desk/i })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('loads Specimen Folio with dog-ear pin, opens Replay modal, and computes inline margin math', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.click('body');
    await expect(page.getByRole('heading', { name: 'Your desk' })).toBeVisible({ timeout: 6000 });

    // Pinned Specimen Folio renders folded dog-ear button on Tray
    await expect(page.getByRole('button', { name: 'Unpin sheet' }).first()).toBeVisible();

    // Open Specimen Folio and check Replay modal opens + closes cleanly via Escape
    await page.getByRole('button', { name: /Specimen Folio/i }).click();
    await page.getByTitle('Export sheet').click();
    await page.getByRole('button', { name: /Watch time-lapse replay/i }).click();
    await expect(page.getByRole('dialog', { name: 'Time-lapse replay' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Time-lapse replay' })).toBeHidden();
    await expect(page.getByRole('button', { name: /Tray/i })).toBeVisible();

    // Type inline equation on a new sheet and strike the whispered margin calc into ink
    await page.getByRole('button', { name: /Tray/i }).click();
    await page.getByRole('button', { name: /New sheet/i }).click();
    await page.keyboard.type('240*1.18=');
    const calcBtn = page.getByRole('button', { name: /283\.2/ });
    await expect(calcBtn).toBeVisible();
    await calcBtn.click();
    await expect(page.locator('p').first()).toHaveText('240*1.18= 283.2');

    expect(errors).toEqual([]);
  });
});
