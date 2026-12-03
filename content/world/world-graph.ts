import type { WorldGraphInput } from '../../src/content/world-graph-schema';

/**
 * Provisional complete 12-zone world (docs/design/world.md). Macro coordinates sketch the
 * relative geography of docs/design/world.md (x east, y down). Room-level sockets are added
 * per room as zones are authored; this graph is validated by
 * `bun run validate:content`.
 */
export const WORLD_GRAPH: WorldGraphInput = {
	start: 'sanctuary',
	ending: 'origin',
	zones: [
		{ id: 'sanctuary', macro: [0, 0], grants: [], encounters: ['Root Sentinel (optional)'], roomBudget: 8 },
		{ id: 'foundry', macro: [-2, 1], grants: ['heat', 'dash'], encounters: ['Furnace Heart'], roomBudget: 9 },
		{ id: 'archives', macro: [2, 1], grants: ['wall_grip'], encounters: ['Reservoir Keeper'], roomBudget: 9 },
		{
			id: 'expanse',
			macro: [-2, -1],
			grants: ['cold', 'double_jump'],
			encounters: ['Ice Bell (optional)'],
			roomBudget: 8
		},
		{ id: 'mycelium', macro: [2, -1], grants: ['growth'], encounters: ['Fungal Crown'], roomBudget: 8 },
		{ id: 'aerium', macro: [2, -3], grants: ['force', 'glide'], encounters: ['Storm Loom'], roomBudget: 8 },
		{
			id: 'resonance',
			macro: [1, -2],
			grants: ['charge'],
			encounters: ['Resonant Tuning Fork (optional)'],
			roomBudget: 8
		},
		{ id: 'glass', macro: [-4, 0], grants: ['grapple'], encounters: ['Glass Dune Warden (optional)'], roomBudget: 8 },
		{
			id: 'iron',
			macro: [0, -2],
			grants: ['magnetism', 'magnetic_pull'],
			encounters: ['Ferric Colossus'],
			roomBudget: 9
		},
		{
			id: 'mire',
			macro: [3, 0],
			grants: ['corrosion'],
			encounters: ['Verdigris Catalytic Husk (optional)'],
			roomBudget: 7
		},
		{
			id: 'inversion',
			macro: [1, -4],
			grants: ['gravity', 'gravity_shift'],
			encounters: ['Inversion Gyre (optional)'],
			roomBudget: 7
		},
		{ id: 'origin', macro: [0, -5], grants: [], encounters: ['Origin Custodian'], roomBudget: 7 }
	],
	edges: [
		// Spine (docs/design/world.md). requiresAny = intended first traversal.
		{
			id: 'sanctuary-foundry',
			kind: 'spine',
			a: 'sanctuary',
			b: 'foundry',
			opensFrom: 'either',
			requiresAny: [[]],
			mandatory: true,
			gate: 'Basic jump/attack, warm visible entrance',
			returnBehavior: 'Free after opening local gate',
			physical: 'Descending ruined stair to the west'
		},
		{
			id: 'foundry-archives',
			kind: 'spine',
			a: 'foundry',
			b: 'archives',
			opensFrom: 'either',
			requiresAny: [['heat', 'dash']],
			mandatory: true,
			gate: 'Heat burns wooden spillway barrier; dash crosses gap',
			returnBehavior: 'Barrier removal persists; bridge allows simpler return',
			physical: 'Spillway channel under Sanctuary'
		},
		{
			id: 'archives-expanse',
			kind: 'spine',
			a: 'archives',
			b: 'expanse',
			opensFrom: 'either',
			requiresAny: [['wall_grip', 'heat']],
			mandatory: true,
			gate: 'Wall grip climbs pump shaft; heat/steam operates lift',
			returnBehavior: 'Lift latch persists and lower return passage opens',
			physical: 'Cold water conduit and pump shaft'
		},
		{
			id: 'expanse-mycelium',
			kind: 'spine',
			a: 'expanse',
			b: 'mycelium',
			opensFrom: 'either',
			requiresAny: [['cold', 'double_jump']],
			mandatory: true,
			gate: 'Freeze water to reach fissure; double jump',
			returnBehavior: 'Permanent passage; alternate movement later',
			physical: 'Glacial fissure descending east under Sanctuary'
		},
		{
			id: 'mycelium-aerium',
			kind: 'spine',
			a: 'mycelium',
			b: 'aerium',
			opensFrom: 'either',
			requiresAny: [['growth']],
			mandatory: true,
			gate: 'Grow climbable vine to upper aqueduct; safe moisture source',
			returnBehavior: 'Renewable vine and permanent gate after arrival',
			physical: 'Upper aqueduct'
		},
		{
			id: 'aerium-resonance',
			kind: 'spine',
			a: 'aerium',
			b: 'resonance',
			opensFrom: 'either',
			requiresAny: [['force', 'glide']],
			mandatory: true,
			gate: 'Force redirects turbine flow; glide across shaft',
			returnBehavior: 'Powered latch stays open, safe lift return',
			physical: 'Turbine shaft into the mountain'
		},
		{
			id: 'resonance-glass',
			kind: 'spine',
			a: 'resonance',
			b: 'glass',
			opensFrom: 'either',
			requiresAny: [['charge']],
			mandatory: true,
			gate: 'Charge opens transport mechanism; no grapple required until inside Glass',
			returnBehavior: 'Permanent transport/door state',
			physical: 'Transit rail west through the mountain root'
		},
		{
			id: 'glass-iron',
			kind: 'spine',
			a: 'glass',
			b: 'iron',
			opensFrom: 'either',
			requiresAny: [['grapple']],
			mandatory: true,
			gate: 'Grapple across eroded span; heat/glass interaction optional',
			returnBehavior: 'Lower rail bypass opens from far side',
			physical: 'Eroded span to the industrial spine'
		},
		{
			id: 'iron-mire',
			kind: 'spine',
			a: 'iron',
			b: 'mire',
			opensFrom: 'either',
			requiresAny: [['magnetism', 'magnetic_pull']],
			mandatory: true,
			gate: 'Magnetism moves iron counterweight; magnetic pull across rail',
			returnBehavior: 'Latch and accessible return route',
			physical: 'Counterweight descent to the east'
		},
		{
			id: 'mire-inversion',
			kind: 'spine',
			a: 'mire',
			b: 'inversion',
			opensFrom: 'either',
			requiresAny: [['corrosion']],
			mandatory: true,
			gate: 'Corrode reactive barrier with local refill/reset nearby',
			returnBehavior: 'Barrier persists, secure return lift',
			physical: 'Secure lift through corroded casing'
		},
		{
			id: 'inversion-origin',
			kind: 'spine',
			a: 'inversion',
			b: 'origin',
			opensFrom: 'either',
			requiresAny: [['gravity', 'gravity_shift']],
			mandatory: true,
			gate: 'Gravity shift traverses field; local gravity directs material to actuator',
			returnBehavior: 'Permanent entrance; normal-gravity safe exits',
			physical: 'Inverted causeway to the core'
		},
		// Cross-links (docs/design/world.md): real shortcuts, opened later than first visible.
		{
			id: 'x-sanctuary-archives',
			kind: 'crosslink',
			a: 'sanctuary',
			b: 'archives',
			opensFrom: 'b',
			requiresAny: [['wall_grip']],
			mandatory: false,
			gate: 'Wall grip from Archives side; open sluice latch',
			returnBehavior: 'Bypass Foundry to starting hub',
			physical: 'Sluice shaft'
		},
		{
			id: 'x-sanctuary-mycelium',
			kind: 'crosslink',
			a: 'sanctuary',
			b: 'mycelium',
			opensFrom: 'either',
			requiresAny: [['growth']],
			mandatory: false,
			gate: 'Growth + water at root shaft',
			returnBehavior: 'Direct garden-to-fungal route',
			physical: 'Root shaft'
		},
		{
			id: 'x-foundry-glass',
			kind: 'crosslink',
			a: 'foundry',
			b: 'glass',
			opensFrom: 'either',
			requiresAny: [['grapple', 'heat']],
			mandatory: false,
			gate: 'Grapple to high vent; heat melts wax obstruction',
			returnBehavior: 'Shortcut around Expanse/Resonance',
			physical: 'High vent'
		},
		{
			id: 'x-foundry-iron',
			kind: 'crosslink',
			a: 'foundry',
			b: 'iron',
			opensFrom: 'either',
			requiresAny: [['charge', 'magnetic_pull']],
			mandatory: false,
			gate: 'Charge energizes lift; magnetic pull reaches release',
			returnBehavior: 'Rapid travel through industrial spine',
			physical: 'Freight lift'
		},
		{
			id: 'x-archives-aerium',
			kind: 'crosslink',
			a: 'archives',
			b: 'aerium',
			opensFrom: 'either',
			requiresAny: [['force', 'glide']],
			mandatory: false,
			gate: 'Force redirects steam; glide reaches upper vent',
			returnBehavior: 'Vertical water-to-sky connection',
			physical: 'Steam chimney'
		},
		{
			id: 'x-archives-resonance',
			kind: 'crosslink',
			a: 'archives',
			b: 'resonance',
			opensFrom: 'either',
			requiresAny: [['charge', 'heat']],
			mandatory: false,
			gate: 'Charge via reservoir to open power conduit',
			returnBehavior: 'Combined heat/charge shortcut',
			physical: 'Power conduit'
		},
		{
			id: 'x-expanse-glass',
			kind: 'crosslink',
			a: 'expanse',
			b: 'glass',
			opensFrom: 'either',
			requiresAny: [
				['grapple', 'heat'],
				['glide', 'heat']
			],
			mandatory: false,
			gate: 'Grapple/glide over high ravine, heat clears ice',
			returnBehavior: 'Surface route between extremes',
			physical: 'High ravine'
		},
		{
			id: 'x-mycelium-mire',
			kind: 'crosslink',
			a: 'mycelium',
			b: 'mire',
			opensFrom: 'either',
			requiresAny: [['corrosion', 'growth']],
			mandatory: false,
			gate: 'Corrode weak barrier, then regrow vine',
			returnBehavior: 'Organic ecosystem loop',
			physical: 'Root-choked drain'
		},
		{
			id: 'x-aerium-inversion',
			kind: 'crosslink',
			a: 'aerium',
			b: 'inversion',
			opensFrom: 'either',
			requiresAny: [['gravity_shift']],
			mandatory: false,
			gate: 'Gravity shift at upper anchor; safe from either side after unlock',
			returnBehavior: 'Late-game sky route',
			physical: 'Upper anchor'
		},
		{
			id: 'x-resonance-iron',
			kind: 'crosslink',
			a: 'resonance',
			b: 'iron',
			opensFrom: 'either',
			requiresAny: [['magnetism']],
			mandatory: false,
			gate: 'Magnetism aligns conductive bridge',
			returnBehavior: 'Power network bypass',
			physical: 'Conductive bridge'
		},
		{
			id: 'x-glass-mire',
			kind: 'crosslink',
			a: 'glass',
			b: 'mire',
			opensFrom: 'either',
			requiresAny: [['corrosion', 'grapple']],
			mandatory: false,
			gate: 'Corrosion opens drainage channel; grapple return',
			returnBehavior: 'Lower route with material interaction',
			physical: 'Drainage channel'
		},
		{
			id: 'x-iron-origin',
			kind: 'crosslink',
			a: 'iron',
			b: 'origin',
			opensFrom: 'either',
			requiresAny: [['gravity', 'charge']],
			mandatory: false,
			gate: 'Gravity directs counterweight; charge terminal',
			returnBehavior: 'Endgame core shortcut after Inversion unlock',
			physical: 'Core counterweight shaft'
		}
	]
};
