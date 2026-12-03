import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [react()],
	build: {
		target: 'es2022',
		sourcemap: true,
		chunkSizeWarningLimit: 1200
	},
	server: { host: true },
	test: {
		include: ['tests/unit/**/*.test.ts', 'tests/simulation/**/*.test.ts'],
		environment: 'node',
		sequence: { shuffle: false },
		testTimeout: 20000
	}
});
