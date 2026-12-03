/**
 * Captures real in-game screenshots with Playwright (docs/design/art-bible.md, docs/TESTING.md).
 * Usage: bun scripts/screenshot.ts [baseUrl] [outDir] [room]
 * Requires a running dev server (debug API is dev-only).
 */
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:5173';
const out = process.argv[3] ?? 'test-results/screens';
const room = process.argv[4];

const viewports = [
	{ name: 'desktop-1280x720', width: 1280, height: 720, touch: false },
	{ name: 'portrait-390x844', width: 390, height: 844, touch: true },
	{ name: 'landscape-844x390', width: 844, height: 390, touch: true }
];

const browser = await chromium.launch({
	args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
let failed = false;
for (const vp of viewports) {
	const ctx = await browser.newContext({
		viewport: { width: vp.width, height: vp.height },
		hasTouch: vp.touch,
		isMobile: vp.touch,
		deviceScaleFactor: vp.touch ? 2 : 1
	});
	const page = await ctx.newPage();
	const errors: string[] = [];
	page.on('console', (m) => {
		if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
	});
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	await page.goto(`${base}/${room ? `?room=${room}` : ''}`);
	await page.waitForFunction(() => (window as unknown as { __fallowform?: unknown }).__fallowform !== undefined, null, {
		timeout: 15000
	});
	await page.waitForTimeout(1200);
	await page.screenshot({ path: `${out}/${vp.name}.png` });
	console.log(vp.name, errors.length ? errors : 'no console errors');
	if (errors.some((e) => e.startsWith('pageerror') || e.startsWith('error'))) failed = true;
	await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
