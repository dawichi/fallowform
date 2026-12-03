/** Colour helpers for presentation code (sRGB, 0xRRGGBB integers). */
export function hex(c: string): number {
	return Number.parseInt(c.slice(1), 16);
}

export function mix(a: number, b: number, t: number): number {
	const ar = (a >> 16) & 255;
	const ag = (a >> 8) & 255;
	const ab = a & 255;
	const br = (b >> 16) & 255;
	const bg = (b >> 8) & 255;
	const bb = b & 255;
	const r = Math.round(ar + (br - ar) * t);
	const g = Math.round(ag + (bg - ag) * t);
	const bl = Math.round(ab + (bb - ab) * t);
	return (r << 16) | (g << 8) | bl;
}

export function shade(c: number, amount: number): number {
	return amount >= 0 ? mix(c, 0xffffff, amount) : mix(c, 0x000000, -amount);
}

/** Relative luminance (WCAG) of an sRGB colour. */
export function luminance(c: number): number {
	const lin = (v: number): number => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin((c >> 16) & 255) + 0.7152 * lin((c >> 8) & 255) + 0.0722 * lin(c & 255);
}

export function contrast(a: number, b: number): number {
	const la = luminance(a);
	const lb = luminance(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
