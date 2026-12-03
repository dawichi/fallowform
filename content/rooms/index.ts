import type { RoomDefinitionInput } from '../../src/content/room-schema';
import { LABORATORY_ROOMS } from './laboratory';
import { SANCTUARY_ROOMS } from './sanctuary';

export const ALL_ROOMS: RoomDefinitionInput[] = [...LABORATORY_ROOMS, ...SANCTUARY_ROOMS];
