import { expect, type Page, test } from '@playwright/test';

type State = { x: number; y: number; grounded: boolean; room: string; tick: number };
const state = (page: Page): Promise<State> =>
	page.evaluate(() => (window as unknown as { __fallowform: { state(): State } }).__fallowform.state());

async function boot(page: Page): Promise<string[]> {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(m.text());
	});
	await page.goto('/');
	// Wait until the frame loop is running, not just until the API exists.
	await page.waitForFunction(
		() => ((window as unknown as { __fallowform?: { state(): { tick: number } } }).__fallowform?.state().tick ?? 0) > 30
	);
	return errors;
}

test('launches straight into control with a canvas and no errors', async ({ page }) => {
	const errors = await boot(page);
	await expect(page.locator('canvas')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
	const s = await state(page);
	expect(s.room).toBe('sanctuary-awakening');
	await page.waitForTimeout(500);
	expect((await state(page)).grounded).toBe(true);
	expect(errors).toEqual([]);
});

test('keyboard moves the Fragment and pause stops the simulation', async ({ page, isMobile }) => {
	test.skip(isMobile, 'keyboard path covered on desktop');
	await boot(page);
	const x0 = (await state(page)).x;
	await page.keyboard.down('KeyD');
	// Software WebGL on CI renders slowly; poll simulation state instead of fixed sleeps.
	await expect.poll(async () => (await state(page)).x, { timeout: 5000 }).toBeGreaterThan(x0 + 1);
	await page.keyboard.up('KeyD');

	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
	await page.waitForTimeout(200);
	const t0 = (await state(page)).tick;
	await page.waitForTimeout(400);
	expect((await state(page)).tick).toBe(t0);
	await page.getByRole('button', { name: 'Resume' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect.poll(async () => (await state(page)).tick, { timeout: 5000 }).toBeGreaterThan(t0);
});

test('touch controls move and jump in portrait', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'touch path covered on mobile');
	await boot(page);
	const jump = page.getByRole('button', { name: 'Jump' });
	await expect(jump).toBeVisible();
	const box = await jump.boundingBox();
	if (!box) throw new Error('no jump button');
	const y0 = (await state(page)).y;
	// A real touch tap: even a press shorter than a frame must produce a hop.
	await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
	let minY = y0;
	for (let i = 0; i < 10; i++) {
		minY = Math.min(minY, (await state(page)).y);
		await page.waitForTimeout(30);
	}
	expect(minY).toBeLessThan(y0 - 0.2);
});
