/**
 * Drives the opening with real keyboard events in a browser and records
 * screenshots + state at each beat (docs/TESTING.md "verify with real input").
 * Usage: bun scripts/playthrough-smoke.ts [baseUrl] [outDir]
 */
import { chromium, type Page } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:5173';
const out = process.argv[3] ?? 'test-results/playthrough';

type State = { x: number; y: number; vx: number; vy: number; grounded: boolean; room: string; tick: number };
const state = (page: Page): Promise<State> =>
	page.evaluate(() => (window as unknown as { __fallowform: { state(): State } }).__fallowform.state());

const browser = await chromium.launch({
	args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(base);
await page.waitForFunction(() => (window as unknown as { __fallowform?: unknown }).__fallowform !== undefined);
await page.waitForTimeout(500);
const log = async (label: string): Promise<State> => {
	const s = await state(page);
	console.log(label.padEnd(22), `x=${s.x.toFixed(2)} y=${s.y.toFixed(2)} grounded=${s.grounded} room=${s.room}`);
	await page.screenshot({ path: `${out}/${label}.png` });
	return s;
};

await log('00-start');

/** Holds right; taps jump whenever the Fragment is grounded and blocked. Stops at `untilX`. */
async function advance(untilX: number, maxMs: number): Promise<void> {
	await page.keyboard.down('KeyD');
	let lastX = -1e9;
	const t0 = Date.now();
	while (Date.now() - t0 < maxMs) {
		const s = await state(page);
		if (s.x >= untilX) break;
		if (s.grounded && Math.abs(s.x - lastX) < 0.01) {
			await page.keyboard.down('Space');
			await page.waitForTimeout(220);
			await page.keyboard.up('Space');
		}
		lastX = s.x;
		await page.waitForTimeout(60);
	}
	await page.keyboard.up('KeyD');
	await page.waitForTimeout(300);
}

await advance(14, 3000);
await log('01-before-step');
await advance(30, 6000);
const atWall = await log('02-at-wall');
for (let i = 0; i < 2; i++) {
	await page.keyboard.press('KeyJ');
	await page.waitForTimeout(450);
	await log(`03-attack-${i + 1}`);
}
await advance(40, 4000);
await log('04-vista');
await advance(56, 4000);
const end = await log('05-garden');
await browser.close();
const ok = errors.length === 0 && atWall.x > 29 && end.room === 'sanctuary-garden';
console.log(ok ? 'PASS' : 'FAIL', errors);
process.exit(ok ? 0 : 1);
