import type { BiomeDefinitionInput } from '../../src/content/biome-schema';

/**
 * Twelve regions + laboratory (docs/design/regions.md). Sanctuary is hand-tuned for the
 * first art pass; the others are first drafts derived from the spec anchors
 * and stay `provisional` until reviewed in-game.
 */
export const BIOME_DEFINITIONS: BiomeDefinitionInput[] = [
	{
		id: 'sanctuary',
		name: 'Awakening Sanctuary',
		anchors: ['#344D43', '#71855A', '#B7BD86', '#DBD1AC', '#E8C587'],
		palette: {
			skyTop: '#1C2A25',
			skyBottom: '#6E7C58',
			far: '#5A6E52',
			mid: '#2F4338',
			backWall: '#1F2F28',
			terrain: '#8A866C',
			rim: '#DBD1AC',
			surface: '#7E9656',
			shadow: '#2A3E36',
			accent: '#F2C46F',
			ambient: '#E8C587'
		},
		surfaceStyle: 'moss',
		materialTint: 0.15,
		provisional: true
	},
	{
		id: 'foundry',
		name: 'Ember Foundry',
		anchors: ['#30272C', '#65383C', '#B64D32', '#ED823E', '#FFD491'],
		palette: {
			skyTop: '#1E1A1E',
			skyBottom: '#4A2B2C',
			far: '#3A2A2E',
			mid: '#4F3134',
			backWall: '#2A2226',
			terrain: '#4B2C2F',
			rim: '#65383C',
			surface: '#B64D32',
			shadow: '#1A1518',
			accent: '#ED823E',
			ambient: '#FFD491'
		},
		surfaceStyle: 'dust',
		materialTint: 0.2,
		provisional: true
	},
	{
		id: 'archives',
		name: 'Sunken Archives',
		anchors: ['#123746', '#246B79', '#51A4A7', '#8ED7C7', '#D1E4CE'],
		palette: {
			skyTop: '#0C2731',
			skyBottom: '#1B4C59',
			far: '#174452',
			mid: '#1F5A67',
			backWall: '#123746',
			terrain: '#38767C',
			rim: '#51A4A7',
			surface: '#8ED7C7',
			shadow: '#0A222B',
			accent: '#D1E4CE',
			ambient: '#8ED7C7'
		},
		surfaceStyle: 'moss',
		materialTint: 0.2,
		provisional: true
	},
	{
		id: 'expanse',
		name: 'Pale Expanse',
		anchors: ['#40556C', '#7196B2', '#A0C5D8', '#D6EAF0', '#F6F1E8'],
		palette: {
			skyTop: '#A0C5D8',
			skyBottom: '#F6F1E8',
			far: '#C4DCE6',
			mid: '#7196B2',
			backWall: '#5A7690',
			terrain: '#A2B6C2',
			rim: '#D6EAF0',
			surface: '#F6F1E8',
			shadow: '#40556C',
			accent: '#FFFFFF',
			ambient: '#D6EAF0'
		},
		surfaceStyle: 'frost',
		materialTint: 0.15,
		provisional: true
	},
	{
		id: 'mycelium',
		name: 'Mycelium',
		anchors: ['#302B48', '#55466F', '#956994', '#D39FB8', '#D7E5AC'],
		palette: {
			skyTop: '#1F1B30',
			skyBottom: '#3B3354',
			far: '#3A3255',
			mid: '#55466F',
			backWall: '#2A2540',
			terrain: '#6A4D6F',
			rim: '#956994',
			surface: '#D7E5AC',
			shadow: '#1B1829',
			accent: '#D7E5AC',
			ambient: '#D39FB8'
		},
		surfaceStyle: 'moss',
		materialTint: 0.2,
		provisional: true
	},
	{
		id: 'aerium',
		name: 'Aerium',
		anchors: ['#587FA3', '#9BC1D5', '#D5E4E4', '#F0E4C5', '#CCAB70'],
		palette: {
			skyTop: '#587FA3',
			skyBottom: '#D5E4E4',
			far: '#9BC1D5',
			mid: '#7FA3BF',
			backWall: '#6E8FAA',
			terrain: '#B2B4AA',
			rim: '#F0E4C5',
			surface: '#CCAB70',
			shadow: '#3E5B77',
			accent: '#FFF4D8',
			ambient: '#F0E4C5'
		},
		surfaceStyle: 'moss',
		materialTint: 0.15,
		provisional: true
	},
	{
		id: 'resonance',
		name: 'Resonant Depths',
		anchors: ['#252741', '#474776', '#7665B0', '#BCA3E8', '#C5F3EF'],
		palette: {
			skyTop: '#15162A',
			skyBottom: '#2C2D4F',
			far: '#2E2F55',
			mid: '#474776',
			backWall: '#252741',
			terrain: '#53497F',
			rim: '#7665B0',
			surface: '#BCA3E8',
			shadow: '#131425',
			accent: '#C5F3EF',
			ambient: '#BCA3E8'
		},
		surfaceStyle: 'none',
		materialTint: 0.2,
		provisional: true
	},
	{
		id: 'glass',
		name: 'Glass Wastes',
		anchors: ['#86573C', '#BE8C50', '#D7B575', '#F3D9A6', '#9AB8B6'],
		palette: {
			skyTop: '#9AB8B6',
			skyBottom: '#F3D9A6',
			far: '#D7B575',
			mid: '#BE8C50',
			backWall: '#86573C',
			terrain: '#AD8B5B',
			rim: '#D7B575',
			surface: '#F3D9A6',
			shadow: '#5E3C2A',
			accent: '#E6F6F3',
			ambient: '#F3D9A6'
		},
		surfaceStyle: 'dust',
		materialTint: 0.15,
		provisional: true
	},
	{
		id: 'iron',
		name: 'Iron Labyrinth',
		anchors: ['#30383B', '#626D6D', '#8D8D79', '#AF7952', '#D0B99A'],
		palette: {
			skyTop: '#22292B',
			skyBottom: '#424B4D',
			far: '#3B4446',
			mid: '#4E5859',
			backWall: '#30383B',
			terrain: '#65685B',
			rim: '#8D8D79',
			surface: '#D0B99A',
			shadow: '#1C2224',
			accent: '#AF7952',
			ambient: '#D0B99A'
		},
		surfaceStyle: 'dust',
		materialTint: 0.15,
		provisional: true
	},
	{
		id: 'mire',
		name: 'Verdigris Mire',
		anchors: ['#253B35', '#456745', '#739A4C', '#B2C85D', '#DFDF9C'],
		palette: {
			skyTop: '#1A2A26',
			skyBottom: '#38503F',
			far: '#2F4A3E',
			mid: '#456745',
			backWall: '#253B35',
			terrain: '#52703C',
			rim: '#739A4C',
			surface: '#B2C85D',
			shadow: '#15221E',
			accent: '#DFDF9C',
			ambient: '#B2C85D'
		},
		surfaceStyle: 'moss',
		materialTint: 0.2,
		provisional: true
	},
	{
		id: 'inversion',
		name: 'The Inversion',
		anchors: ['#191A2D', '#393153', '#785582', '#BB83B0', '#E7C3D0'],
		palette: {
			skyTop: '#0F1020',
			skyBottom: '#2A2440',
			far: '#2D2745',
			mid: '#393153',
			backWall: '#191A2D',
			terrain: '#523C5D',
			rim: '#785582',
			surface: '#BB83B0',
			shadow: '#0C0D18',
			accent: '#E7C3D0',
			ambient: '#BB83B0'
		},
		surfaceStyle: 'none',
		materialTint: 0.2,
		provisional: true
	},
	{
		id: 'origin',
		name: 'The Origin',
		anchors: ['#575A60', '#ABA99C', '#DED7C2', '#F5ECDD', '#E6BB6A'],
		palette: {
			skyTop: '#ABA99C',
			skyBottom: '#F5ECDD',
			far: '#C9C4B3',
			mid: '#8E8C84',
			backWall: '#6E7076',
			terrain: '#A6A296',
			rim: '#DED7C2',
			surface: '#F5ECDD',
			shadow: '#3E4045',
			accent: '#E6BB6A',
			ambient: '#F5ECDD'
		},
		surfaceStyle: 'none',
		materialTint: 0.15,
		provisional: true
	},
	{
		id: 'laboratory',
		name: 'Laboratory',
		anchors: ['#2B2E33', '#4A4F57', '#7C838C', '#C3C7CC', '#F0B86E'],
		palette: {
			skyTop: '#2B2E33',
			skyBottom: '#3A3E45',
			far: '#353940',
			mid: '#40454D',
			backWall: '#30343A',
			terrain: '#5B6068',
			rim: '#7C838C',
			surface: '#C3C7CC',
			shadow: '#1E2024',
			accent: '#F0B86E',
			ambient: '#C3C7CC'
		},
		surfaceStyle: 'none',
		materialTint: 0,
		provisional: true
	}
];
