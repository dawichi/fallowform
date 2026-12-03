import { z } from 'zod';

/** Presentation/accessibility settings, persisted separately from saves. */
export const SettingsSchema = z.object({
	reducedMotion: z.boolean(),
	grain: z.boolean(),
	particleDensity: z.number().min(0).max(1),
	showTouchControls: z.enum(['auto', 'always', 'never'])
});
export type Settings = z.infer<typeof SettingsSchema>;

const KEY = 'fallowform.settings.v1';

export function defaultSettings(): Settings {
	const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	return { reducedMotion: reduced, grain: true, particleDensity: 1, showTouchControls: 'auto' };
}

export function loadSettings(): Settings {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return defaultSettings();
		const parsed = SettingsSchema.safeParse(JSON.parse(raw));
		return parsed.success ? parsed.data : defaultSettings();
	} catch {
		return defaultSettings();
	}
}

export function saveSettings(s: Settings): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(s));
	} catch {
		// Storage unavailable (private mode / quota): settings stay in memory.
	}
}
