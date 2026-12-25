import { describe, expect, it } from 'vitest';
import { MAX_LIKES, type Likes } from './likes';
import { decodeLikes, encodeLikes, isLikesHash } from './likesLink';
import { emptyPlan } from './itinerary';
import { encodePlan, toBase64Url } from './shareCodec';

const known = new Set(['ho-lak', 'dray-nur']);
const likes: Likes = { v: 1, name: 'Đức Anh', ids: ['dray-nur', 'ho-lak'] };

describe('likes link', () => {
  it('round trips names with accents, in a url-safe code', () => {
    const code = encodeLikes(likes);
    expect(code).toMatch(/^[\w-]+$/);
    expect(decodeLikes(code, known)).toEqual(likes);
  });

  it('stays short and leaves out a name that was never typed', () => {
    const code = encodeLikes({ v: 1, ids: likes.ids });
    expect(code.length).toBeLessThanOrEqual(Math.ceil((('dray-nur,ho-lak'.length + 4) * 4) / 3));
    expect(decodeLikes(code, known)).toEqual({ v: 1, ids: likes.ids });
    expect(decodeLikes(encodeLikes({ v: 1, name: '  ', ids: [] }), known)).toEqual({ v: 1, ids: [] });
  });

  it('trims and limits the name', () => {
    const code = encodeLikes({ v: 1, name: `  ${'n'.repeat(40)}`, ids: [] });
    expect(decodeLikes(code, known)!.name).toBe('n'.repeat(30));
  });

  it('cleans a hostile name and drops unknown ids and prototype keys', () => {
    const code = toBase64Url('1\n\u0007Lan\u202E\u0000 \nho-lak,gone,__proto__,constructor,ho-lak');
    expect(decodeLikes(code, known)).toEqual({ v: 1, name: 'Lan', ids: ['ho-lak'] });
  });

  it('caps the number of ids', () => {
    const ids = Array.from({ length: MAX_LIKES + 50 }, (_, i) => `p${i}`);
    expect(decodeLikes(toBase64Url(`1\n\n${ids}`), new Set(ids))!.ids).toHaveLength(MAX_LIKES);
    expect(decodeLikes(encodeLikes({ v: 1, ids }), new Set(ids))!.ids).toHaveLength(MAX_LIKES);
  });

  it.each([
    '',
    'abc',
    '%%%',
    '____',
    toBase64Url('2\n\nho-lak'),
    toBase64Url('1\nho-lak'),
    toBase64Url('1\n\nho-lak\nextra'),
    toBase64Url('{"v":1,"ids":["ho-lak"]}'),
    encodePlan(emptyPlan(2)),
    toBase64Url(`1\n\n${'ho-lak,'.repeat(5000)}`),
    undefined as unknown as string,
    42 as unknown as string,
  ])('returns null for what is not a likes code (%#)', (code) => {
    expect(decodeLikes(code, known)).toBeNull();
  });

  it('recognises its hash', () => {
    expect(isLikesHash('#t=abc')).toBe(true);
    expect(isLikesHash('#p=abc')).toBe(false);
    expect(isLikesHash('#/kham-pha')).toBe(false);
  });
});
