import { type Application, Container, FillGradient, Graphics, Matrix, TilingSprite } from 'pixi.js';
import type { BiomeDefinition } from '../../content/biome-schema';
import type { ContentRegistry } from '../../content/registry';
import type { DeviceKind } from '../../engine/input/sources';
import { Camera } from '../../engine/rendering/camera';
import type { PlayerEvent } from '../player/player';
import { type GameSimulation, RESTORE_SECONDS, type SimulationEvent } from '../simulation';
import { Backdrop } from './backdrop';
import { hex, mix, shade } from './color';
import { FragmentView } from './fragment-view';
import { HintsView } from './hints';
import { Particles } from './particles';
import { PropsView } from './props';
import { ART, RoomView, roomPalette } from './room-view';
import { createPaintTextures, type PaintTextures } from './textures';

export interface HintState {
	device: DeviceKind;
	demonstrated: ReadonlySet<string>;
}

interface RoomViews {
	terrain: RoomView;
	props: PropsView;
	hints: HintsView;
	/** Inverse mask so light only falls through air, never over rock. */
	lightMask: Graphics;
}

export interface RenderSettings {
	reducedMotion: boolean;
	/** 0..1 decorative particle density. */
	particleDensity: number;
	grain: boolean;
}

/**
 * Composes every presentation layer (docs/design/art-bible.md) for one simulation. Reads
 * simulation state; never writes it. Owns all Pixi resources it creates and
 * releases them in `destroy()`.
 */
export class WorldRenderer {
	readonly camera = new Camera();
	private readonly textures: PaintTextures;
	private readonly backdrop: Backdrop;
	private readonly world = new Container();
	private readonly backWalls = new Container();
	/** Solid rock everywhere outside loaded rooms (matches out-of-bounds collision). */
	private readonly outerRock = new Graphics();
	private readonly roomMask = new Graphics();
	private outerKey = '';
	private readonly terrain = new Container();
	private readonly entities = new Container();
	private readonly overlay = new Container();
	private readonly fragment: FragmentView;
	private readonly particles = new Particles();
	private readonly views = new Map<string, RoomViews>();
	private readonly propsLayer = new Container();
	private readonly hintsLayer = new Container();
	private readonly lightLayer = new Container();
	private readonly grain: TilingSprite;
	private readonly vignette = new Graphics();
	private vignetteKey = '';
	private cameraReady = false;
	private biome: BiomeDefinition | null = null;
	private runDust = 0;

	constructor(
		private readonly app: Application,
		private readonly sim: GameSimulation,
		private readonly content: ContentRegistry,
		private readonly settings: RenderSettings,
		private readonly hintState: () => HintState
	) {
		this.textures = createPaintTextures();
		this.backdrop = new Backdrop(this.textures);
		this.fragment = new FragmentView(() => this.settings.reducedMotion);
		this.grain = new TilingSprite({ texture: this.textures.grain, width: 1, height: 1 });
		this.grain.blendMode = 'overlay';
		this.grain.alpha = 0.22;
		this.outerRock.setMask({ mask: this.roomMask, inverse: true });
		this.world.addChild(
			this.outerRock,
			this.roomMask,
			this.backWalls,
			this.propsLayer,
			this.terrain,
			this.entities,
			this.lightLayer,
			this.hintsLayer
		);
		this.entities.addChild(this.fragment.root, this.particles.g);
		this.overlay.addChild(this.vignette, this.grain);
		app.stage.addChild(this.backdrop.root, this.world, this.overlay);
		this.world.label = 'world';
	}

	private biomeFor(id: string): BiomeDefinition {
		const b = this.content.biomes.get(id);
		if (!b) throw new Error(`Unknown biome ${id}`);
		return b;
	}

	private syncRooms(): void {
		const loaded = new Set<string>();
		for (const r of this.sim.world.loadedRooms) {
			loaded.add(r.def.id);
			let v = this.views.get(r.def.id);
			if (!v || v.terrain.room !== r) {
				if (v) this.destroyViews(v);
				const biome = this.biomeFor(r.def.biomeId);
				v = {
					terrain: new RoomView(r, this.sim.world, this.content.materials, biome, this.textures, biome.materialTint),
					props: new PropsView(r, roomPalette(biome)),
					hints: new HintsView(r),
					lightMask: new Graphics()
				};
				v.lightMask.destroy();
				v.lightMask = v.terrain.createSolidMask();
				v.props.front.setMask({ mask: v.lightMask, inverse: true });
				this.views.set(r.def.id, v);
				this.backWalls.addChild(v.terrain.backLayer);
				this.propsLayer.addChild(v.props.back);
				this.lightLayer.addChild(v.lightMask, v.props.front);
				this.terrain.addChild(v.terrain.root);
				this.hintsLayer.addChild(v.hints.root);
			}
			v.terrain.update();
		}
		for (const [id, v] of this.views) {
			if (!loaded.has(id)) {
				this.destroyViews(v);
				this.views.delete(id);
			}
		}
	}

	private destroyViews(v: RoomViews): void {
		v.terrain.backLayer.destroy();
		v.terrain.destroy();
		v.props.destroy();
		v.hints.destroy();
		v.lightMask.destroy();
	}

	/**
	 * @param px,py interpolated body top-left (WU)
	 */
	render(
		px: number,
		py: number,
		dt: number,
		playerEvents: readonly PlayerEvent[],
		simEvents: readonly SimulationEvent[]
	): void {
		const { width, height } = this.app.screen;
		this.particles.density = this.settings.particleDensity;
		this.syncRooms();
		const active = this.sim.activeRoom;
		const biome = this.biomeFor(active.def.biomeId);
		if (biome !== this.biome) {
			this.biome = biome;
			this.backdrop.setBiome(biome);
		}

		this.drawOuterRock(biome);

		const p = this.sim.player;
		const b = p.body;
		const cx = px + b.w / 2;
		const cy = py + b.h / 2;
		const cam = this.camera;
		cam.resize(width, height);
		const bounds = { x: active.x0, y: active.y0, w: active.widthTiles, h: active.heightTiles };
		if (!this.cameraReady) {
			cam.snap(cx, cy, bounds);
			this.cameraReady = true;
		} else {
			cam.follow(cx, cy, p.vx, p.vy, bounds, Math.min(dt, 0.05));
		}

		const s = cam.ppu / ART;
		this.world.scale.set(s);
		this.world.position.set(Math.round(width / 2 - cam.x * cam.ppu), Math.round(height / 2 - cam.y * cam.ppu));
		this.backdrop.update(cam.x, cam.y, cam.ppu, width, height);

		this.fragment.onEvents(playerEvents);
		this.spawnEffects(playerEvents, simEvents, px, py);
		for (const e of simEvents) {
			if (e.kind === 'death') this.fragment.onDeath();
			else if (e.kind === 'restored') {
				this.fragment.onRestored();
				this.resetCamera();
			}
		}
		const restoreTotal = Math.round(RESTORE_SECONDS * this.sim.options.tickRate);
		const restoring = this.sim.restoring ? this.sim.restoreTicks / restoreTotal : 0;
		this.fragment.update(p, px + b.w / 2, py + b.h, dt, restoring);
		const hs = this.hintState();
		const viewRect = { x: cam.x - cam.worldW / 2, y: cam.y - cam.worldH / 2, w: cam.worldW, h: cam.worldH };
		for (const v of this.views.values()) {
			v.props.update(dt, this.settings.reducedMotion);
			v.hints.update(cx, cy, hs.device, hs.demonstrated, viewRect, dt);
		}
		this.particles.update(dt);

		this.grain.visible = this.settings.grain;
		this.grain.width = width;
		this.grain.height = height;
		this.drawVignette(width, height, biome);
	}

	private spawnEffects(
		events: readonly PlayerEvent[],
		simEvents: readonly SimulationEvent[],
		px: number,
		py: number
	): void {
		const p = this.sim.player;
		const b = p.body;
		const feetX = px + b.w / 2;
		const feetY = py + b.h;
		const pal = this.biome?.palette;
		const dust = pal ? mix(hex(pal.terrain), hex(pal.ambient), 0.4) : 0xdddddd;
		for (const e of events) {
			if (e.kind === 'land' && e.value > 6) {
				this.particles.burst(feetX, feetY, 6 + Math.min(10, e.value * 0.5), {
					color: dust,
					speed: 2 + e.value * 0.12,
					up: 0.5,
					spread: Math.PI * 0.9,
					gravity: 6,
					life: 0.35,
					size: 0.05
				});
			} else if (e.kind === 'jump' || e.kind === 'wall_jump') {
				this.particles.burst(feetX, feetY, 5, {
					color: dust,
					speed: 1.6,
					spread: Math.PI,
					gravity: 4,
					life: 0.3,
					size: 0.045
				});
			} else if (e.kind === 'double_jump') {
				this.particles.burst(feetX, feetY - 0.3, 12, { color: 0xffe6b0, speed: 4, gravity: 0, life: 0.3, size: 0.04 });
			} else if (e.kind === 'dash') {
				this.particles.burst(feetX, feetY - 0.4, 8, {
					color: 0xffe6b0,
					speed: 2.5,
					gravity: 0,
					life: 0.25,
					size: 0.04
				});
			} else if (e.kind === 'enter_water' || e.kind === 'exit_water') {
				this.particles.burst(feetX, feetY - 0.2, 10, {
					color: 0xd8f0f0,
					speed: 3.5,
					up: 1.5,
					spread: Math.PI * 0.7,
					gravity: 14,
					life: 0.5,
					size: 0.05
				});
			}
		}
		if (p.grounded && Math.abs(p.vx) > 5 && !this.settings.reducedMotion) {
			this.runDust += 1;
			if (this.runDust % 9 === 0)
				this.particles.burst(feetX - Math.sign(p.vx) * 0.25, feetY, 1, {
					color: dust,
					speed: 0.8,
					up: 0.6,
					gravity: 2,
					life: 0.4,
					size: 0.04
				});
		}
		for (const e of events) {
			if (e.kind === 'hurt')
				this.particles.burst(feetX, feetY - 0.5, 10, { color: 0xffe6b0, speed: 4, gravity: 6, life: 0.35, size: 0.04 });
		}
		for (const e of simEvents) {
			if (e.kind === 'death') {
				this.particles.burst(e.x, e.y, 18, {
					color: 0xeae2cc,
					speed: 5,
					up: 2,
					gravity: 14,
					life: 0.9,
					size: 0.07,
					shard: true
				});
				this.particles.burst(e.x, e.y, 14, { color: 0xf4b860, speed: 3, gravity: -1, life: 1.0, size: 0.04 });
			} else if (e.kind === 'checkpoint') {
				this.particles.burst(feetX, feetY - 0.5, 24, {
					color: 0xf2c46f,
					speed: 3,
					up: 1,
					gravity: -2,
					life: 1.2,
					size: 0.04
				});
			}
		}
		for (const e of simEvents) {
			if (e.kind !== 'terrain_impact') continue;
			const m = this.content.materials.colorRgb[this.content.materials.id('weak_stone')] ?? 0xaaaaaa;
			const color = pal ? mix(m, hex(pal.ambient), 0.15) : m;
			if (e.broken > 0)
				this.particles.burst(e.x, e.y, 10 + Math.min(30, e.broken / 3), {
					color,
					speed: 5,
					up: 2,
					gravity: 22,
					life: 0.9,
					size: 0.09,
					shard: true
				});
			if (e.cracked > 0)
				this.particles.burst(e.x, e.y, 6, {
					color: shade(color, 0.2),
					speed: 3,
					up: 1,
					gravity: 18,
					life: 0.5,
					size: 0.05,
					shard: true
				});
		}
	}

	private drawOuterRock(biome: BiomeDefinition): void {
		const rooms = this.sim.world.loadedRooms;
		const key = `${biome.id}:${rooms.map((r) => r.def.id).join(',')}`;
		if (key === this.outerKey) return;
		this.outerKey = key;
		let x0 = Number.POSITIVE_INFINITY;
		let y0 = Number.POSITIVE_INFINITY;
		let x1 = Number.NEGATIVE_INFINITY;
		let y1 = Number.NEGATIVE_INFINITY;
		const m = this.roomMask.clear();
		for (const r of rooms) {
			x0 = Math.min(x0, r.x0);
			y0 = Math.min(y0, r.y0);
			x1 = Math.max(x1, r.x0 + r.widthTiles);
			y1 = Math.max(y1, r.y0 + r.heightTiles);
			m.rect(r.x0 * ART, r.y0 * ART, r.widthTiles * ART, r.heightTiles * ART).fill(0xffffff);
		}
		const pad = 60;
		const rock = mix(hex(biome.palette.terrain), hex(biome.palette.shadow), 0.12);
		this.outerRock
			.clear()
			.rect((x0 - pad) * ART, (y0 - pad) * ART, (x1 - x0 + pad * 2) * ART, (y1 - y0 + pad * 2) * ART)
			.fill({
				color: rock,
				texture: this.textures.paint,
				textureSpace: 'global',
				matrix: new Matrix().scale(1.4, 1.4)
			});
	}

	private drawVignette(w: number, h: number, biome: BiomeDefinition): void {
		const key = `${w}x${h}:${biome.id}`;
		if (key === this.vignetteKey) return;
		this.vignetteKey = key;
		const shadow = hex(biome.palette.shadow);
		const grad = new FillGradient({
			type: 'radial',
			center: { x: 0.5, y: 0.45 },
			innerRadius: 0.35,
			outerCenter: { x: 0.5, y: 0.5 },
			outerRadius: 0.75,
			colorStops: [
				{ offset: 0, color: `rgba(0,0,0,0)` },
				{ offset: 1, color: `#${shadow.toString(16).padStart(6, '0')}55` }
			],
			textureSpace: 'local'
		});
		this.vignette.clear().rect(0, 0, w, h).fill(grad);
	}

	/** Forget camera history (after teleports / respawn). */
	resetCamera(): void {
		this.cameraReady = false;
		this.particles.clear();
	}

	destroy(): void {
		for (const v of this.views.values()) this.destroyViews(v);
		this.views.clear();
		this.app.stage.removeChildren();
		this.backdrop.root.destroy({ children: true });
		this.world.destroy({ children: true });
		this.overlay.destroy({ children: true });
		this.textures.paint.destroy(true);
		this.textures.grain.destroy(true);
	}
}
