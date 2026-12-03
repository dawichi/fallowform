import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { loadContent } from '../content/registry';
import type { RenderSettings } from '../game/presentation/world-renderer';
import { IntegrityPips } from '../ui/IntegrityPips';
import { PauseMenu } from '../ui/PauseMenu';
import { SaveNotice } from '../ui/SaveNotice';
import { TouchControls } from '../ui/TouchControls';
import { installDebugApi } from './debug-api';
import { GameRuntime, type UiSnapshot } from './game-runtime';
import { SaveController } from './save-controller';
import { loadSettings, saveSettings } from './settings';

const EMPTY: UiSnapshot = {
	paused: false,
	pauseReason: null,
	device: 'keyboard',
	roomId: '',
	roomName: '',
	biomeName: '',
	abilities: [],
	integrity: 5,
	maxIntegrity: 5,
	restoring: false,
	demonstrated: [],
	fps: 0
};

function startRoom(): string {
	const q = new URLSearchParams(location.search).get('room');
	if (import.meta.env.DEV && q) return q;
	return DEFAULT_ROOM;
}

const DEFAULT_ROOM = 'sanctuary-awakening';

export function App() {
	const host = useRef<HTMLDivElement>(null);
	const [runtime, setRuntime] = useState<GameRuntime | null>(null);
	const [saves, setSaves] = useState<SaveController | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [settings, setSettings] = useState(loadSettings);
	const renderSettings = useRef<RenderSettings>({ ...settings });

	useEffect(() => {
		renderSettings.current.reducedMotion = settings.reducedMotion;
		renderSettings.current.grain = settings.grain;
		renderSettings.current.particleDensity = settings.particleDensity;
		saveSettings(settings);
	}, [settings]);

	useEffect(() => {
		const el = host.current;
		if (!el) return;
		let rt: GameRuntime;
		let saveCtl: SaveController | null = null;
		try {
			const content = loadContent();
			// Dev room overrides (?room=) never read or write the real save.
			const override = startRoom() !== DEFAULT_ROOM;
			saveCtl = override ? null : new SaveController(content);
			const resume = saveCtl?.loadForBoot();
			rt = new GameRuntime(content, {
				seed: 1,
				startRoomId: startRoom(),
				...(resume ? { resume } : {}),
				settings: renderSettings.current,
				maxDpr: 2
			});
		} catch (e) {
			setError(String(e));
			return;
		}
		let cancelled = false;
		const uninstall = import.meta.env.DEV ? installDebugApi(rt) : () => {};
		rt.mount(el).then(
			() => {
				if (cancelled) return;
				saveCtl?.attach(rt);
				setRuntime(rt);
				setSaves(saveCtl);
			},
			(e: unknown) => setError(e instanceof Error ? e.message : String(e))
		);
		return () => {
			cancelled = true;
			uninstall();
			saveCtl?.detach();
			rt.destroy();
			setRuntime(null);
			setSaves(null);
		};
	}, []);

	const snap = useSyncExternalStore(
		(l) => runtime?.subscribe(l) ?? (() => {}),
		() => runtime?.getSnapshot() ?? EMPTY
	);

	if (error) {
		return (
			<div className="fatal" role="alert">
				<h1>Fallowform could not start</h1>
				<p>This game needs a browser with WebGL2 enabled. Details: {error}</p>
			</div>
		);
	}

	return (
		<div className="game-root">
			<div ref={host} className="game-canvas" />
			{!runtime && <div className="boot">Restoring…</div>}
			{runtime && (
				<>
					<button
						type="button"
						className="icon-button pause-button"
						aria-label="Pause"
						onClick={() => runtime.pause('menu')}
					>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<rect x="6" y="5" width="4" height="14" rx="1" />
							<rect x="14" y="5" width="4" height="14" rx="1" />
						</svg>
					</button>
					<IntegrityPips integrity={snap.integrity} max={snap.maxIntegrity} />
					{saves && <SaveNotice saves={saves} />}
					<TouchControls runtime={runtime} snapshot={snap} />
					{snap.paused && snap.pauseReason === 'menu' && (
						<PauseMenu
							saves={saves}
							settings={settings}
							onSettings={setSettings}
							onResume={() => runtime.resume('menu')}
						/>
					)}
				</>
			)}
		</div>
	);
}
