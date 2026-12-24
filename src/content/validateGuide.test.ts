import { describe, expect, it } from 'vitest';
import type { Place } from '../data/types';
import { validateGuide } from './validateGuide';

const places = [{ id: 'a' }, { id: 'an', hidden: true }] as Place[];
const section = () => ({
  id: 's',
  group: 'thuc-te',
  title: 'T',
  summary: 'S',
  blocks: [{ type: 'list', title: 'B', items: [{ label: 'L', sourceIds: ['x'], placeIds: ['a'] }] }],
  sources: [{ id: 'x', title: 'X', url: 'https://example.org' }],
  photos: [{ src: 'photos/p.webp', credit: 'c', license: 'CC0', sourceUrl: 'https://example.org/p', alt: 'a' }],
});
const check = (s: unknown) => validateGuide([s], places, (src) => src === 'photos/p.webp');

describe('validateGuide', () => {
  it('accepts a good section', () => expect(check(section())).toEqual([]));

  it.each([
    ['unknown place', (s: any) => (s.blocks[0].items[0].placeIds = ['zz']), /zz/],
    ['hidden place', (s: any) => (s.blocks[0].items[0].placeIds = ['an']), /an/],
    ['unknown source', (s: any) => (s.blocks[0].items[0].sourceIds = ['nope']), /nope/],
    ['unknown source on a text block', (s: any) => (s.blocks[0] = { type: 'text', title: 'B', text: 't', sourceIds: ['nope'] }), /nope/],
    ['non https source', (s: any) => (s.sources[0].url = 'http://example.org'), /https/],
    ['missing photo file', (s: any) => (s.photos[0].src = 'photos/none.webp'), /none\.webp/],
    ['photo without credit', (s: any) => (s.photos[0].credit = ''), /credit/],
    ['photo with an http source', (s: any) => (s.photos[0].sourceUrl = 'http://example.org/p'), /https/],
    ['unknown block type', (s: any) => (s.blocks[0].type = 'video'), /video/],
  ])('rejects %s', (_name, breakIt, message) => {
    const s = section();
    breakIt(s);
    expect(check(s).join(' ')).toMatch(message);
  });

  it('rejects duplicate section ids and non-arrays', () => {
    expect(validateGuide([section(), section()], places).join(' ')).toMatch(/trùng/);
    expect(validateGuide({}, places)).not.toEqual([]);
  });
});
