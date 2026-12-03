import { expect, type Page, test } from '@playwright/test';

type Api = {
	state(): { x: number; y: number; room: string; tick: number };
	step(n: number, actions?: string[]): void;
	teleport(x: number, y: number): void;
	material(x: number, y: number): string;
};
async function boot(page: Page): Promise<void> {
	await page.waitForFunction(
		() => ((window as unknown as { __fallowform?: { state(): { tick: number } } }).__fallowform?.state().tick ?? 0) > 30
	);
}

test('a broken permanent wall stays broken after reload (localStorage save)', async ({ page, isMobile }) => {
	test.skip(isMobile, 'storage path is device-independent');
	await page.goto('/');
	await boot(page);
	await page.evaluate(() => {
		const a = (window as unknown as { __fallowform: Api }).__fallowform;
		a.teleport(30.3, 14);
		a.step(2, ['Right']);
		a.step(30);
		a.step(1, ['Attack']);
		a.step(60);
		a.step(1, ['Attack']);
		a.step(60);
	});
	expect(
		await page.evaluate(() => (window as unknown as { __fallowform: Api }).__fallowform.material(32.5, 13.5))
	).toBe('air');
	// Entering the next room triggers an autosave.
	await page.evaluate(() => {
		const a = (window as unknown as { __fallowform: Api }).__fallowform;
		a.teleport(53, 15);
		a.step(5);
	});
	await expect.poll(() => page.evaluate(() => localStorage.getItem('fallowform.save.v1.primary') !== null)).toBe(true);

	await page.reload();
	await boot(page);
	const after = await page.evaluate(() => {
		const a = (window as unknown as { __fallowform: Api }).__fallowform;
		return { wall: a.material(32.5, 13.5), room: a.state().room };
	});
	expect(after.wall).toBe('air');
	expect(after.room).toBe('sanctuary-awakening');

	await page.keyboard.press('Escape');
	await expect(page.getByText('Progress saved in this browser.')).toBeVisible();
});

test('a corrupted primary save falls back to the backup without crashing', async ({ page, isMobile }) => {
	test.skip(isMobile, 'storage path is device-independent');
	await page.goto('/');
	await boot(page);
	await page.evaluate(() => {
		localStorage.setItem('fallowform.save.v1.primary', '{corrupt');
	});
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.reload();
	await boot(page);
	expect(errors).toEqual([]);
	await page.keyboard.press('Escape');
	await expect(page.getByText(/primary save unreadable/)).toBeVisible();
});
