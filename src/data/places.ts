import { validatePlaces } from './validatePlaces';
import type { Place } from './types';
import raw from './places.json';

const result = validatePlaces(raw);
if (!result.ok) throw new Error(`places.json không hợp lệ:\n${result.errors.join('\n')}`);

export const PLACES: Place[] = result.places;
