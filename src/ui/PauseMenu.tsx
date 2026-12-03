import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SaveController } from '../app/save-controller';
import type { Settings } from '../app/settings';
import type { SaveV1 } from '../game/save/save';

const KEYBOARD_HELP: [string, string][] = [
	['Move', 'A D / ← →'],
	['Jump (hold for height)', 'Space / Z'],
	['Attack (hold ↑/↓ to aim)', 'J / X'],
	['Dash', 'Shift / C'],
	['Pause', 'Esc']
];

function fullscreenSupported(): boolean {
	return typeof document !== 'undefined' && document.fullscreenEnabled === true;
}

/** Pause and settings overlay (docs/design/interface.md). Keyboard and screen-reader navigable. */
export function PauseMenu({
	saves,
	settings,
	onSettings,
	onResume
}: {
	saves: SaveController | null;
	settings: Settings;
	onSettings: (s: Settings) => void;
	onResume: () => void;
}) {
	const first = useRef<HTMLButtonElement>(null);
	const [fs, setFs] = useState(() => !!document.fullscreenElement);
	useEffect(() => {
		first.current?.focus();
		const onKey = (e: KeyboardEvent): void => {
			if (e.code === 'Escape') {
				e.preventDefault();
				onResume();
			}
		};
		const onFs = (): void => setFs(!!document.fullscreenElement);
		window.addEventListener('keydown', onKey);
		document.addEventListener('fullscreenchange', onFs);
		return () => {
			window.removeEventListener('keydown', onKey);
			document.removeEventListener('fullscreenchange', onFs);
		};
	}, [onResume]);

	const toggleFullscreen = (): void => {
		if (document.fullscreenElement) {
			document.exitFullscreen().catch(() => {});
		} else {
			document.documentElement.requestFullscreen().catch(() => {});
		}
	};

	return (
		<div className="pause-scrim">
			<div className="pause-panel" role="dialog" aria-modal="true" aria-labelledby="pause-title">
				<h2 id="pause-title">Paused</h2>
				<button ref={first} type="button" className="menu-button primary" onClick={onResume}>
					Resume
				</button>
				{fullscreenSupported() && (
					<button type="button" className="menu-button" onClick={toggleFullscreen}>
						{fs ? 'Exit fullscreen' : 'Fullscreen'}
					</button>
				)}
				<fieldset className="settings">
					<legend>Settings</legend>
					<label>
						<input
							type="checkbox"
							checked={settings.reducedMotion}
							onChange={(e) => onSettings({ ...settings, reducedMotion: e.target.checked })}
						/>
						Reduced motion
					</label>
					<label>
						<input
							type="checkbox"
							checked={settings.grain}
							onChange={(e) => onSettings({ ...settings, grain: e.target.checked })}
						/>
						Paper grain
					</label>
					<label>
						Effects density
						<input
							type="range"
							min={0}
							max={1}
							step={0.25}
							value={settings.particleDensity}
							onChange={(e) => onSettings({ ...settings, particleDensity: Number(e.target.value) })}
						/>
					</label>
				</fieldset>
				{saves && <SaveSection saves={saves} />}
				<details className="controls-help">
					<summary>Controls</summary>
					<dl>
						{KEYBOARD_HELP.map(([k, v]) => (
							<div key={k}>
								<dt>{k}</dt>
								<dd>{v}</dd>
							</div>
						))}
					</dl>
					<p>
						Gamepad: stick/D-pad move, A jump, X attack, RB dash. Touch: drag on the left to move, buttons on the right.
					</p>
				</details>
			</div>
		</div>
	);
}

const STATUS_TEXT: Record<string, string> = {
	saved: 'Progress saved in this browser.',
	unsaved: 'Unsaved progress (saves at restoration chambers, room changes and every 30 s).',
	memory: 'Browser storage is unavailable. Progress lasts only until this page closes; export to keep it.',
	conflict: 'Another tab is using this save. This tab is not saving.',
	error: 'The last save failed (storage may be full). Export your progress to keep it.'
};

/** Save management (docs/design/persistence.md): status, export, import with preview + confirmation, new game. */
function SaveSection({ saves }: { saves: SaveController }) {
	const s = useSyncExternalStore(saves.subscribe, saves.getSnapshot);
	const file = useRef<HTMLInputElement>(null);
	const [pending, setPending] = useState<{ save: SaveV1; lines: [string, string][] } | null>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [confirmNew, setConfirmNew] = useState(false);

	const onFile = async (f: File | undefined): Promise<void> => {
		setPending(null);
		setMessage(null);
		if (!f) return;
		if (f.size > 512 * 1024) {
			setMessage('That file is too large to be a Fallowform save.');
			return;
		}
		const { result, preview } = saves.inspectImport(await f.text());
		if (!result.ok || !preview) {
			const why = result.ok
				? 'unknown problem'
				: result.reason === 'newer_version'
					? 'it was made by a newer version of the game'
					: 'it is not a valid Fallowform save';
			setMessage(`Cannot import: ${why}. Your current progress is unchanged.`);
			return;
		}
		setPending({
			save: result.save,
			lines: [
				['Version', preview.version],
				['Checkpoint', preview.checkpoint],
				['Rooms discovered', String(preview.discoveredRooms)],
				['Play time', preview.playtime]
			]
		});
	};

	return (
		<fieldset className="settings save-section">
			<legend>Progress</legend>
			<p className="save-status">{STATUS_TEXT[s.status]}</p>
			{s.problems.map((p) => (
				<p key={p} className="save-problem">
					{p}
				</p>
			))}
			<button type="button" className="menu-button" onClick={() => saves.exportFile()}>
				Export save file
			</button>
			<button type="button" className="menu-button" onClick={() => file.current?.click()}>
				Import save file…
			</button>
			<input
				ref={file}
				type="file"
				accept="application/json,.json"
				hidden
				onChange={(e) => {
					void onFile(e.target.files?.[0]);
					e.target.value = '';
				}}
			/>
			{message && (
				<p className="save-problem" role="alert">
					{message}
				</p>
			)}
			{pending && (
				<fieldset className="confirm" aria-label="Import preview">
					<dl>
						{pending.lines.map(([k, v]) => (
							<div key={k}>
								<dt>{k}</dt>
								<dd>{v}</dd>
							</div>
						))}
					</dl>
					<p>Replace your current progress with this save? Your current save is kept as the backup.</p>
					<button type="button" className="menu-button primary" onClick={() => saves.applyImport(pending.save)}>
						Replace and load
					</button>
					<button type="button" className="menu-button" onClick={() => setPending(null)}>
						Cancel
					</button>
				</fieldset>
			)}
			{confirmNew ? (
				<fieldset className="confirm" aria-label="Confirm new game">
					<p>Start a new game? Current progress becomes the backup save; export it first if you want to keep it.</p>
					<button type="button" className="menu-button danger" onClick={() => saves.newGame()}>
						Start new game
					</button>
					<button type="button" className="menu-button" onClick={() => setConfirmNew(false)}>
						Cancel
					</button>
				</fieldset>
			) : (
				<button type="button" className="menu-button" onClick={() => setConfirmNew(true)}>
					New game…
				</button>
			)}
			<p className="save-hint">Browser storage can be cleared. An exported file is the durable backup.</p>
		</fieldset>
	);
}
