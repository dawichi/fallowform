import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/registry';
import { Action } from '../../src/engine/input/actions';
import { type KeyValueStorage, SaveStore } from '../../src/engine/persistence/save-store';
import { createSave, exportEnvelope, parseSaveText, type SaveV1, toResume } from '../../src/game/save/save';
import { GameSimulation } from '../../src/game/simulation';

class MapStorage implements KeyValueStorage {
	readonly m = new Map<string, string>();
	failWrites = false;
	getItem(k: string): string | null {
		return this.m.get(k) ?? null;
	}
	setItem(k: string, v: string): void {
		if (this.failWrites) throw new DOMException('quota', 'QuotaExceededError');
		this.m.set(k, v);
	}
	removeItem(k: string): void {
		this.m.delete(k);
	}
}

const KEYS = { primary: 'p', backup: 'b' };
const parse = (t: string) => {
	const r = parseSaveText(t);
	return r.ok ? ({ ok: true, value: r.save } as const) : ({ ok: false, detail: r.reason } as const);
};
const newSim = () => new GameSimulation(loadContent(), { seed: 1, tickRate: 120, startRoomId: 'sanctuary-awakening' });
const f = (b: number) => ({ buttons: b, aimX: 0, aimY: 0 });

/** Breaks the opening wall: stand on the plateau facing it and attack twice. */
function breakWall(sim: GameSimulation): void {
	sim.player.teleport(31 - sim.player.body.w - 0.05, 15 - sim.player.body.h);
	for (let i = 0; i < 2; i++) sim.step(f(Action.Right));
	for (let i = 0; i < 30; i++) sim.step(f(0));
	for (let k = 0; k < 2; k++) {
		sim.step(f(Action.Attack));
		for (let i = 0; i < 60; i++) sim.step(f(0));
	}
}

function resumeSim(save: SaveV1): GameSimulation {
	const content = loadContent();
	const probe = newSim();
	const resume = toResume(
		save,
		new Set(content.rooms.map((r) => r.id)),
		(id) => probe.world.findCheckpoint(id) !== null
	);
	return new GameSimulation(content, { seed: save.seed, tickRate: 120, startRoomId: 'sanctuary-awakening', resume });
}

describe('save format (docs/design/persistence.md)', () => {
	it('roundtrips through export/import and resumes at the checkpoint with progress', () => {
		const sim = newSim();
		sim.player.abilities.add('dash');
		breakWall(sim);
		expect(sim.progress.worldEvents.get('sanctuary-awakening:corridor-wall')).toBe('broken');
		const save = createSave(sim, '0.1.0', '2026-12-03T00:00:00Z');
		const parsed = parseSaveText(exportEnvelope(save));
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.save).toEqual(save);

		const resumed = resumeSim(parsed.save);
		expect(resumed.player.has('dash')).toBe(true);
		expect(resumed.activeRoomId).toBe('sanctuary-awakening');
		// The permanent breakable stays broken after a fresh build of the room.
		expect(resumed.world.materialAt(32 * 8 + 4, 13 * 8 + 4)).toBe(0);
		expect(resumed.world.materialAt(32 * 8 + 4, 12 * 8 + 1)).toBe(0);
	});

	it('keeps a destroyed permanent breakable destroyed across room unload and reload', () => {
		const sim = newSim();
		breakWall(sim);
		sim.world.focus('lab-movement');
		sim.world.focus('sanctuary-awakening');
		expect(sim.world.materialAt(32 * 8 + 4, 13 * 8 + 4)).toBe(0);
	});

	it('rejects malformed, oversized, newer and prototype-polluting input without throwing', () => {
		const good = createSave(newSim(), '0.1.0', 'x');
		expect(parseSaveText('{not json').ok).toBe(false);
		expect(parseSaveText('x'.repeat(600 * 1024))).toMatchObject({ ok: false, reason: 'too_large' });
		expect(parseSaveText(JSON.stringify({ ...good, schemaVersion: 2 }))).toMatchObject({
			ok: false,
			reason: 'newer_version'
		});
		expect(parseSaveText(JSON.stringify({ ...good, extra: 1 })).ok).toBe(false);
		expect(parseSaveText(JSON.stringify({ ...good, maxIntegrity: 9999 })).ok).toBe(false);
		expect(parseSaveText('{"schemaVersion":1,"__proto__":{"polluted":true}}').ok).toBe(false);
		expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
	});

	it('drops unknown ids and falls back to the start when the checkpoint no longer exists', () => {
		const save = {
			...createSave(newSim(), '0.1.0', 'x'),
			checkpointId: 'gone:checkpoint:1:1',
			unlockedAbilityIds: ['dash', 'teleport']
		};
		const sim = resumeSim(save);
		expect(sim.activeRoomId).toBe('sanctuary-awakening');
		expect([...sim.player.abilities]).toEqual(['dash']);
	});
});

describe('SaveStore', () => {
	const text = exportEnvelope(createSave(newSim(), '0.1.0', 'x'));

	it('falls back to the backup when the primary is corrupted', () => {
		const st = new MapStorage();
		const store = new SaveStore(st, KEYS, parse, 512 * 1024);
		store.load();
		expect(store.write(text).ok).toBe(true);
		expect(store.write(`${text} `).ok).toBe(true); // second write moves the first to backup
		st.m.set('p', '{corrupt');
		const r = store.load();
		expect(r.source).toBe('backup');
		expect(r.problems.length).toBe(1);
	});

	it('refuses to overwrite a save written by another tab', () => {
		const st = new MapStorage();
		const a = new SaveStore(st, KEYS, parse, 512 * 1024);
		const b = new SaveStore(st, KEYS, parse, 512 * 1024);
		a.load();
		b.load();
		expect(a.write(text).ok).toBe(true);
		const r = b.write(text.replace('"seed": 1', '"seed": 2'));
		expect(r.status).toBe('conflict');
		expect(st.m.get('p')).toBe(text);
	});

	it('reports quota errors and unavailable storage without throwing', () => {
		const st = new MapStorage();
		st.failWrites = true;
		const store = new SaveStore(st, KEYS, parse, 512 * 1024);
		store.load();
		expect(store.write(text).status).toBe('error');
		const none = new SaveStore<SaveV1>(null, KEYS, parse, 512 * 1024);
		expect(none.load().value).toBeNull();
		expect(none.write(text).status).toBe('unavailable');
	});
});
