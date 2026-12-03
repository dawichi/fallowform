/**
 * Canonical state hashing (FNV-1a, 32-bit) for replay and determinism tests.
 * Floats are hashed by their exact IEEE-754 bit pattern.
 */
export class StateHasher {
	private h = 0x811c9dc5;
	private readonly view = new DataView(new ArrayBuffer(8));

	private byte(b: number): void {
		this.h ^= b & 0xff;
		this.h = Math.imul(this.h, 0x01000193) >>> 0;
	}

	u32(v: number): this {
		const x = v >>> 0;
		this.byte(x);
		this.byte(x >>> 8);
		this.byte(x >>> 16);
		this.byte(x >>> 24);
		return this;
	}

	f64(v: number): this {
		this.view.setFloat64(0, v);
		for (let i = 0; i < 8; i++) this.byte(this.view.getUint8(i));
		return this;
	}

	bool(v: boolean): this {
		this.byte(v ? 1 : 0);
		return this;
	}

	str(s: string): this {
		for (let i = 0; i < s.length; i++) {
			const c = s.charCodeAt(i);
			this.byte(c);
			this.byte(c >>> 8);
		}
		this.byte(0);
		return this;
	}

	bytes(arr: ArrayLike<number>): this {
		for (let i = 0; i < arr.length; i++) this.byte(arr[i] ?? 0);
		return this;
	}

	digest(): string {
		return this.h.toString(16).padStart(8, '0');
	}
}
