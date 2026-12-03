/**
 * Primary + last-known-good backup save slots over a key/value storage
 * (docs/design/persistence.md). Storage is injected (window.localStorage in the browser, a map
 * in tests) and may be absent: the game then plays in memory.
 *
 * Multi-tab safety: before writing, the store compares the current primary
 * with the text it last read or wrote. A different value means another tab
 * (or the user) wrote it; the store refuses to overwrite and reports a
 * conflict instead of silently destroying that progress.
 */
export interface KeyValueStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
	removeItem(key: string): void;
}

export type StoreStatus = 'ok' | 'unavailable' | 'conflict' | 'error';

export interface LoadResult<T> {
	value: T | null;
	source: 'primary' | 'backup' | 'none';
	/** Human-readable problems found (corrupted primary, newer version, …). */
	problems: string[];
}

export interface WriteResult {
	ok: boolean;
	status: StoreStatus;
	bytes: number;
	detail?: string;
}

export class SaveStore<T> {
	private lastSeen: string | null = null;
	status: StoreStatus;

	constructor(
		private readonly storage: KeyValueStorage | null,
		private readonly keys: { primary: string; backup: string },
		private readonly parse: (text: string) => { ok: true; value: T } | { ok: false; detail: string },
		private readonly maxBytes: number
	) {
		this.status = storage ? 'ok' : 'unavailable';
	}

	private read(key: string): string | null {
		if (!this.storage) return null;
		try {
			return this.storage.getItem(key);
		} catch {
			this.status = 'unavailable';
			return null;
		}
	}

	load(): LoadResult<T> {
		const problems: string[] = [];
		const primary = this.read(this.keys.primary);
		this.lastSeen = primary;
		if (primary !== null) {
			const p = this.parse(primary);
			if (p.ok) return { value: p.value, source: 'primary', problems };
			problems.push(`primary save unreadable (${p.detail}); trying backup`);
		}
		const backup = this.read(this.keys.backup);
		if (backup !== null) {
			const b = this.parse(backup);
			if (b.ok) return { value: b.value, source: 'backup', problems };
			problems.push(`backup save unreadable (${b.detail})`);
		}
		return { value: null, source: 'none', problems };
	}

	/**
	 * Writes a serialized save. The previous primary becomes the backup only
	 * if it is itself valid, so a corrupted primary never replaces a good backup.
	 */
	write(text: string, opts: { force?: boolean } = {}): WriteResult {
		const bytes = text.length;
		if (bytes > this.maxBytes) return { ok: false, status: 'error', bytes, detail: 'save exceeds size limit' };
		if (!this.storage) return { ok: false, status: 'unavailable', bytes };
		const current = this.read(this.keys.primary);
		if (!opts.force && current !== null && current !== this.lastSeen) {
			this.status = 'conflict';
			return { ok: false, status: 'conflict', bytes, detail: 'save changed in another tab' };
		}
		try {
			if (current !== null && current !== text && this.parse(current).ok)
				this.storage.setItem(this.keys.backup, current);
			this.storage.setItem(this.keys.primary, text);
			this.lastSeen = text;
			this.status = 'ok';
			return { ok: true, status: 'ok', bytes };
		} catch (e) {
			this.status = 'error';
			return { ok: false, status: 'error', bytes, detail: e instanceof Error ? e.name : 'write failed' };
		}
	}

	/** Starts over: the current primary is kept as the backup, then removed. */
	clearPrimary(): void {
		if (!this.storage) return;
		const current = this.read(this.keys.primary);
		try {
			if (current !== null && this.parse(current).ok) this.storage.setItem(this.keys.backup, current);
			this.storage.removeItem(this.keys.primary);
			this.lastSeen = null;
		} catch {
			this.status = 'error';
		}
	}

	/** Accepts the external value as current (user chose to continue with this tab's view after reload). */
	acknowledgeExternal(): void {
		this.lastSeen = this.read(this.keys.primary);
		if (this.status === 'conflict') this.status = 'ok';
	}
}
