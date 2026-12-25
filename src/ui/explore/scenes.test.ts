import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLACES } from '../../data/places';
import { SCENES, sceneOf } from './scenes';

const sprite = readFileSync('src/ui/explore/scenes.svg', 'utf8');
const at = (id: string) => sceneOf(PLACES.find((p) => p.id === id)!);

describe('scenes', () => {
  it('picks by place first, then by category', () => {
    expect(at('dray-nur')).toBe('thac');
    expect(at('ho-ea-kao')).toBe('ho');
    expect(at('antenna-glamping')).toBe('leu');
    expect(at('chua-sac-tu')).toBe('pho');
    expect(at('bun-do-thu')).toBe('mam-an');
    expect(at('arul-coffee')).toBe('ca-phe');
  });

  it('draws the food of a shop, a garden café and a room', () => {
    expect(at('ga-nuong-linh')).toBe('ga-nuong');
    expect(at('lak-leo')).toBe('lau');
    expect(at('banh-uot-ban-me')).toBe('banh-uot');
    expect(at('nem-nuong-thanh-loan')).toBe('nem-cuon');
    expect(at('pai-rlam')).toBe('mam-ede');
    expect(at('soul-roastery')).toBe('quan-vuon');
    expect(at('ks-dam-san')).toBe('giuong-phong');
    expect(at('com-camp')).toBe('leu');
  });

  it('falls back to the category for a place added later', () => {
    const scene = (category: 'thien-nhien' | 'buon-lang' | 'an-uong' | 'ca-phe' | 'luu-tru') => sceneOf({ id: 'moi', category });
    expect([scene('thien-nhien'), scene('buon-lang'), scene('an-uong'), scene('ca-phe'), scene('luu-tru')]).toEqual([
      'dinh-nui', 'nha-dai', 'mam-an', 'ca-phe', 'leu',
    ]);
  });

  it('has one symbol per scene, coloured only by tokens, with no text to be read out', () => {
    expect([...sprite.matchAll(/<symbol id="hinh-([\w-]+)"/g)].map((m) => m[1]).sort()).toEqual([...SCENES].sort());
    expect(sprite).not.toMatch(/<title|#[0-9A-Fa-f]{3,6}"/);
  });
});
