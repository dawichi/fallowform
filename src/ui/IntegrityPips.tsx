/**
 * Integrity pips (docs/design/interface.md): small, quiet, readable without colour (filled
 * vs hollow shapes) and announced to assistive technology.
 */
export function IntegrityPips({ integrity, max }: { integrity: number; max: number }) {
	return (
		<div className="integrity" role="img" aria-label={`Integrity ${integrity} of ${max}`}>
			{Array.from({ length: max }, (_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: pips are positional and never reorder
				<span key={i} className={i < integrity ? 'pip is-full' : 'pip'} aria-hidden="true" />
			))}
		</div>
	);
}
