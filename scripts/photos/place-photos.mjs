// Ảnh của điểm nằm ở hai file: ảnh đầu (thẻ cần) ở places.json, ảnh từ thứ hai ở placeDetails.json.
// Script đọc và ghi qua đây để thấy đủ danh sách.
import { readFileSync, writeFileSync } from 'node:fs';

const PLACES = 'src/data/places.json';
const DETAILS = 'src/data/placeDetails.json';
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const write = (f, data) => writeFileSync(f, JSON.stringify(data, null, 2) + '\n');

export function readPlaces() {
  const details = read(DETAILS);
  return read(PLACES).map((p) => ({ ...p, photos: [...p.photos, ...(details[p.id]?.photos ?? [])] }));
}

export function writePlaces(places) {
  const details = read(DETAILS);
  for (const p of places) {
    const { photos: _, ...rest } = details[p.id] ?? {};
    details[p.id] = p.photos.length > 1 ? { ...rest, photos: p.photos.slice(1) } : rest;
  }
  write(PLACES, places.map((p) => ({ ...p, photos: p.photos.slice(0, 1) })));
  write(DETAILS, details);
}
