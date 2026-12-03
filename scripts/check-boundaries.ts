/**
 * Architecture boundary check (docs/architecture.md–21.3). The authoritative engine and
 * game simulation must stay headless and deterministic:
 *  - no DOM / Pixi / React imports outside presentation, input adapters and app/ui;
 *  - no Math.random, Date or performance.now in simulation code;
 *  - presentation must not import simulation mutators beyond types (reviewed manually).
 */
import { Glob } from 'bun';

const HEADLESS = [
	'src/engine/core',
	'src/engine/physics',
	'src/engine/materials',
	'src/engine/rendering',
	'src/game',
	'src/content',
	'content'
];
const ALLOW_BROWSER = [
	'src/game/presentation',
	'src/engine/input/keyboard.ts',
	'src/engine/input/gamepad.ts',
	'src/engine/input/touch.ts'
];
const NONDETERMINISM_EXEMPT = ['src/game/presentation', 'src/engine/rendering', 'src/engine/input'];

const errors: string[] = [];
for await (const path of new Glob('{src,content}/**/*.{ts,tsx}').scan('.')) {
	// Strip comments so documentation mentioning a banned API is not flagged.
	const text = (await Bun.file(path).text()).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
	const headless = HEADLESS.some((p) => path.startsWith(p)) && !ALLOW_BROWSER.some((p) => path.startsWith(p));
	if (headless) {
		if (/from ['"](pixi\.js|react|react-dom)/.test(text))
			errors.push(`${path}: imports a browser/render library in headless code`);
		if (/\b(document|window|navigator|localStorage|requestAnimationFrame)\b\./.test(text))
			errors.push(`${path}: touches a browser global in headless code`);
	}
	const deterministic =
		(path.startsWith('src/engine') || path.startsWith('src/game')) &&
		!NONDETERMINISM_EXEMPT.some((p) => path.startsWith(p));
	if (deterministic && /\b(Math\.random|Date\.now|new Date|performance\.now)\b/.test(text)) {
		errors.push(`${path}: nondeterministic time/randomness in simulation code`);
	}
}
for (const e of errors) console.error(`error ${e}`);
console.log(`check:boundaries — ${errors.length} error(s)`);
process.exit(errors.length ? 1 : 0);
