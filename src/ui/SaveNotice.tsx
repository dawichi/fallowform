import { useSyncExternalStore } from 'react';
import type { SaveController } from '../app/save-controller';

/**
 * Non-blocking notices for save problems that need the player's attention
 * (docs/design/persistence.md): another tab writing the save, or storage being unavailable.
 */
export function SaveNotice({ saves }: { saves: SaveController }) {
	const s = useSyncExternalStore(saves.subscribe, saves.getSnapshot);
	if (s.status === 'conflict') {
		return (
			<div className="save-notice" role="status">
				<span>This game is open in another tab. Progress here is not being saved.</span>
				<button type="button" className="link-button" onClick={() => saves.saveNow(true)}>
					Save from this tab
				</button>
			</div>
		);
	}
	return null;
}
