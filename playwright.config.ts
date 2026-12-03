import { defineConfig, devices } from '@playwright/test';

/**
 * Browser smoke tests run against the Vite dev server because the debug
 * automation API is development-only (docs/TESTING.md). Software WebGL keeps runs
 * reproducible on CI machines without GPUs.
 */
const PORT = 5190;
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export default defineConfig({
	testDir: 'tests/browser',
	outputDir: 'test-results/e2e',
	fullyParallel: true,
	retries: process.env['CI'] ? 1 : 0,
	reporter: process.env['CI'] ? 'github' : 'list',
	use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
	webServer: {
		command: `bun run dev --port ${PORT} --strictPort --bypass-lock`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !process.env['CI'],
		timeout: 60_000
	},
	projects: [
		{
			name: 'desktop-chromium',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, launchOptions: { args: gl } }
		},
		{ name: 'portrait-chromium', use: { ...devices['Pixel 7'], launchOptions: { args: gl } } }
	]
});
