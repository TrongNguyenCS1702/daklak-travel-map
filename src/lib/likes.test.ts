import { describe, expect, it } from 'vitest';
import { compareLikes, LIKES_KEY, MAX_LIKES, readLikes, toggleLike, type Likes } from './likes';

const known = new Set(['a', 'b', 'c']);
const likes = (ids: string[], name?: string): Likes => ({ v: 1, ...(name !== undefined && { name }), ids });
const EMPTY = likes([]);

describe('readLikes', () => {
  it('reads saved likes and keeps the key stable', () => {
    expect(LIKES_KEY).toBe('dl-tim-v1');
    expect(readLikes(JSON.stringify(likes(['b', 'a'], 'Lan')), known)).toEqual(likes(['b', 'a'], 'Lan'));
  });

  it.each([null, '', 'x{', 'null', '5', '[]', '"a"', '{"v":2,"ids":["a"]}', '{"v":1}', '{"v":1,"ids":"a"}'])(
    'returns empty for %j',
    (raw) => expect(readLikes(raw, known)).toEqual(EMPTY),
  );

  it('drops unknown ids, repeats, non-strings and prototype keys', () => {
    const raw = '{"v":1,"ids":["a","gone",3,null,"a","__proto__","constructor","b"],"name":7}';
    expect(readLikes(raw, known)).toEqual(likes(['a', 'b']));
  });

  it('cleans the name but keeps a space still being typed', () => {
    expect(readLikes(JSON.stringify(likes([], 'La\u0000n\n\u202E ')), known).name).toBe('Lan ');
    expect(readLikes(JSON.stringify(likes([], '   ')), known).name).toBeUndefined();
    expect(readLikes(JSON.stringify(likes([], 'ă'.repeat(50))), known).name).toBe('ă'.repeat(30));
  });
});

describe('toggleLike', () => {
  it('adds at the end and removes, without touching the input', () => {
    const start = likes(['a'], 'Lan');
    expect(toggleLike(start, 'b')).toEqual(likes(['a', 'b'], 'Lan'));
    expect(toggleLike(start, 'a')).toEqual(likes([], 'Lan'));
    expect(start).toEqual(likes(['a'], 'Lan'));
  });

  it('stops at the cap but can still remove', () => {
    const full = likes(Array.from({ length: MAX_LIKES }, (_, i) => `p${i}`));
    expect(toggleLike(full, 'a')).toBe(full);
    expect(toggleLike(full, 'p0').ids).toHaveLength(MAX_LIKES - 1);
  });
});

describe('compareLikes', () => {
  it('splits into both, only mine, only theirs, keeping each order', () => {
    expect(compareLikes(likes(['c', 'a', 'b']), likes(['d', 'b', 'c']))).toEqual({
      both: ['c', 'b'],
      onlyMine: ['a'],
      onlyTheirs: ['d'],
    });
  });
});
