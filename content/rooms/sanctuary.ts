import type { RoomDefinitionInput } from '../../src/content/room-schema';

/**
 * Awakening Sanctuary (docs/design/regions.md, docs/design/interface.md). Greybox layouts authored against the
 * measured movement envelope (jump apex ≈ 2.25 WU, full-jump gap ≈ 5 WU; see
 * docs/design/movement.md). Opening beats:
 *
 *  1. Broad safe ground in the restoration alcove (move hint).
 *  2. A one-tile step teaches jump; a one-deep pit follows (always escapable).
 *  3. A thin weak-stone wall in a low corridor teaches attack (two hits).
 *  4. A tall vista with a visibly unreachable ceramic ledge (later route),
 *     then the garden.
 */
export const SANCTUARY_ROOMS: RoomDefinitionInput[] = [
	{
		id: 'sanctuary-awakening',
		biomeId: 'sanctuary',
		name: 'Restoration Chamber',
		position: [0, 0],
		purpose: 'teach',
		tags: ['start', 'checkpoint'],
		// The weak-stone wall in the corridor stays broken once broken.
		breakables: [{ id: 'sanctuary-awakening:corridor-wall', tile: [32, 13] }],
		markers: {
			O: { kind: 'prop', id: 'sanctuary-awakening:ring', prop: 'restoration_ring' },
			G: { kind: 'prop', id: 'sanctuary-awakening:great-ring', prop: 'great_ring' },
			S: { kind: 'prop', id: 'sanctuary-awakening:light', prop: 'light_shaft' },
			R: { kind: 'prop', id: 'sanctuary-awakening:roots', prop: 'roots' },
			M: { kind: 'hint', id: 'hint-move', action: 'Move' },
			J: { kind: 'hint', id: 'hint-jump', action: 'Jump' },
			T: { kind: 'hint', id: 'hint-attack', action: 'Attack' }
		},
		layout: [
			'####################################################',
			'####################################################',
			'#########################################...S...####',
			'#########...S..#######################.R........####',
			'##eeeeeeeee.......####################.........#####',
			'##e......ee.........R....R..##########.........#####',
			'##e......ee.................##########.........#####',
			'##e.........................##########...======#####',
			'##e.........................##########.....G...#####',
			'##..........................##########.............#',
			'##..........................##########.............#',
			'##..........................##########.............#',
			'##..............................r...................',
			'##....O....M..J..............T..r...................',
			'##..............................r...................',
			'##...KP.........#######...###########...............',
			'####################################################',
			'####################################################'
		]
	},
	{
		id: 'sanctuary-garden',
		biomeId: 'sanctuary',
		name: 'Overgrown Terrace',
		position: [52, 0],
		purpose: 'connect',
		tags: [],
		markers: {
			S: { kind: 'prop', id: 'sanctuary-garden:light', prop: 'light_shaft' },
			R: { kind: 'prop', id: 'sanctuary-garden:roots', prop: 'roots' }
		},
		layout: [
			'############################################',
			'############################################',
			'##########wwwww...S.......S...##############',
			'##########..R..................##..........#',
			'#####..........................##..........#',
			'#..R..........................v##..........#',
			'#.............................v##....#######',
			'#.............................v##....#######',
			'#.......................=====.v##..........#',
			'#.............................v##..........#',
			'#..............................##.=====....#',
			'#..........................................#',
			'..............=====.........................',
			'........vvv..............########...........',
			'........####..........###########...........',
			'....^^..####..........###########...........',
			'############~~~~~~~~~~######################',
			'############################################'
		]
	}
];
