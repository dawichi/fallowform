import type { ContentRegistry } from '../content/registry';
import { type KeyValueStorage, SaveStore } from '../engine/persistence/save-store';
import {
	createSave,
	exportEnvelope,
	type ParseResult,
	parseSaveText,
	previewSave,
	SAVE_HARD_LIMIT_BYTES,
	SAVE_TARGET_BYTES,
	type SaveV1,
	toResume
} from '../game/save/save';
import type { ResumeState, SimulationEvent } from '../game/simulation';
import { World } from '../game/world/world';
import type { GameRuntime } from './game-runtime';
import { GAME_VERSION } from './version';

export const SAVE_KEYS = { primary: 'fallowform.save.v1.primary', backup: 'fallowform.save.v1.backup' };
/** Debounced autosave interval while progress is unsaved (ms). */
const AUTOSAVE_MS = 30_000;

export type SaveStatus = 'saved' | 'unsaved' | 'memory' | 'conflict' | 'error';

export interface SaveUiState {
	status: SaveStatus;
	/** Metadata only: when this tab last wrote a save. */
	lastSavedAt: string | null;
	problems: string[];
	warnLarge: boolean;
}

function probeLocalStorage(): KeyValueStorage | null {
	try {
		const s = window.localStorage;
		const k = 'fallowform.probe';
		s.setItem(k, '1');
		s.removeItem(k);
		return s;
	} catch {
		return null;
	}
}

/**
 * Browser save orchestration (docs/design/persistence.md): loads the resume state at boot,
 * saves on checkpoints, room transitions and permanent world events, on a
 * debounced interval while dirty, and on `pagehide`. Never blocks play: with
 * storage unavailable the game continues in memory and the UI says so.
 */
export class SaveController {
	private readonly store: SaveStore<SaveV1>;
	private runtime: GameRuntime | null = null;
	private readonly disposers: (() => void)[] = [];
	private dirty = false;
	private state: SaveUiState;
	private readonly listeners = new Set<() => void>();

	constructor(private readonly content: ContentRegistry) {
		this.store = new SaveStore<SaveV1>(
			probeLocalStorage(),
			SAVE_KEYS,
			(text) => {
				const r = parseSaveText(text);
				return r.ok ? { ok: true, value: r.save } : { ok: false, detail: r.reason };
			},
			SAVE_HARD_LIMIT_BYTES
		);
		this.state = {
			status: this.store.status === 'unavailable' ? 'memory' : 'saved',
			lastSavedAt: null,
			problems: [],
			warnLarge: false
		};
	}

	/** Reads the current save and converts it into simulation resume state. */
	loadForBoot(): ResumeState | undefined {
		const r = this.store.load();
		this.set({ problems: r.problems });
		if (!r.value) return undefined;
		const world = new World(this.content.materials, this.content.rooms);
		return toResume(r.value, new Set(this.content.rooms.map((d) => d.id)), (id) => world.findCheckpoint(id) !== null);
	}

	attach(runtime: GameRuntime): void {
		this.runtime = runtime;
		this.disposers.push(
			runtime.onSimEvents((events) => this.onEvents(events)),
			(() => {
				const id = window.setInterval(() => {
					if (this.dirty) this.saveNow();
				}, AUTOSAVE_MS);
				return () => window.clearInterval(id);
			})(),
			listen(window, 'pagehide', () => {
				if (this.dirty) this.saveNow();
			}),
			listen(window, 'storage', (e) => {
				if ((e as StorageEvent).key === SAVE_KEYS.primary) this.set({ status: 'conflict' });
			})
		);
	}

	detach(): void {
		for (const d of this.disposers.splice(0)) d();
		this.runtime = null;
	}

	private onEvents(events: readonly SimulationEvent[]): void {
		this.dirty = true;
		if (this.state.status === 'saved') this.set({ status: 'unsaved' });
		if (events.some((e) => e.kind === 'checkpoint' || e.kind === 'room_enter' || e.kind === 'world_event'))
			this.saveNow();
	}

	saveNow(force = false): void {
		const rt = this.runtime;
		if (!rt) return;
		if (this.state.status === 'conflict' && !force) return;
		const savedAt = new Date().toISOString();
		const text = JSON.stringify(createSave(rt.sim, GAME_VERSION, savedAt));
		if (force) this.store.acknowledgeExternal();
		const r = this.store.write(text, { force });
		if (r.ok) {
			this.dirty = false;
			this.set({ status: 'saved', lastSavedAt: savedAt, warnLarge: r.bytes > SAVE_TARGET_BYTES });
		} else {
			this.set({ status: r.status === 'unavailable' ? 'memory' : r.status === 'conflict' ? 'conflict' : 'error' });
		}
	}

	/** Downloads the current progress as `fallowform-save.json` (the durable backup). */
	exportFile(): void {
		const rt = this.runtime;
		if (!rt) return;
		const text = exportEnvelope(createSave(rt.sim, GAME_VERSION, new Date().toISOString()));
		const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = 'fallowform-save.json';
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	/** Parses an import candidate and returns a preview; nothing is written yet. */
	inspectImport(text: string): { result: ParseResult; preview: ReturnType<typeof previewSave> | null } {
		const result = parseSaveText(text);
		const roomName = (id: string): string | null => this.content.rooms.find((r) => r.id === id)?.name ?? null;
		return { result, preview: result.ok ? previewSave(result.save, roomName, 120) : null };
	}

	/** Replaces progress with a confirmed import; the previous save becomes the backup. Reloads the game. */
	applyImport(save: SaveV1): boolean {
		const r = this.store.write(JSON.stringify(save), { force: true });
		if (!r.ok) {
			this.set({ status: 'error' });
			return false;
		}
		// Stop autosave first so `pagehide` cannot overwrite the imported save.
		this.dirty = false;
		this.detach();
		location.reload();
		return true;
	}

	/** Starts a new game after confirmation; the old save is kept as the backup. */
	newGame(): void {
		this.store.clearPrimary();
		this.dirty = false;
		this.detach();
		location.reload();
	}

	/** Arrow property so it can be passed unbound to `useSyncExternalStore`. */
	subscribe = (l: () => void): (() => void) => {
		this.listeners.add(l);
		return () => this.listeners.delete(l);
	};

	getSnapshot = (): SaveUiState => this.state;

	private set(patch: Partial<SaveUiState>): void {
		this.state = { ...this.state, ...patch };
		for (const l of this.listeners) l();
	}
}

function listen(target: Window, type: string, fn: (e: Event) => void): () => void {
	target.addEventListener(type, fn);
	return () => target.removeEventListener(type, fn);
}
