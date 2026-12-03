import { expect, it } from 'vitest';
import pkg from '../../package.json';
import { GAME_VERSION } from '../../src/app/version';

it('GAME_VERSION matches package.json', () => {
	expect(GAME_VERSION).toBe(pkg.version);
});
