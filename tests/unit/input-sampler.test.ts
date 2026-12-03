import { describe, expect, it } from 'vitest';
import { Action } from '../../src/engine/input/actions';
import { type DeviceKind, InputSampler, type InputSource } from '../../src/engine/input/sources';

class FakeSource implements InputSource {
	lastActive = 0;
	h = 0;
	p = 0;
	held(): number {
		return this.h;
	}
	takePresses(): number {
		const p = this.p;
		this.p = 0;
		return p;
	}
	clear(): void {
		this.h = 0;
	}
}

describe('InputSampler', () => {
	it('latches a tap released before the tick into exactly one tick', () => {
		const src = new FakeSource();
		const sampler = new InputSampler(new Map<DeviceKind, InputSource>([['keyboard', src]]));
		src.p = Action.Jump; // pressed and released within one frame
		sampler.poll();
		expect(sampler.frameForTick().buttons & Action.Jump).toBeTruthy();
		expect(sampler.frameForTick().buttons & Action.Jump).toBeFalsy();
	});

	it('suppresses held actions until released', () => {
		const src = new FakeSource();
		const sampler = new InputSampler(new Map<DeviceKind, InputSource>([['keyboard', src]]));
		src.h = Action.Attack;
		sampler.suppressHeld();
		expect(sampler.frameForTick().buttons).toBe(0);
		src.h = 0;
		sampler.frameForTick();
		src.h = Action.Attack;
		expect(sampler.frameForTick().buttons).toBe(Action.Attack);
	});
});
