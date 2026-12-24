// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./webgl', () => ({ hasWebGL: () => false, prefersReducedMotion: () => true }));
vi.mock('maplibre-gl', () => ({ Map: vi.fn(), Marker: vi.fn(), NavigationControl: vi.fn() }));

import MapView from './MapView';

describe('MapView', () => {
  it('renders fallback when WebGL missing', () => {
    const onFallback = vi.fn();
    render(<MapView places={[]} selectedId={null} onSelect={() => {}} onFallback={onFallback} />);
    expect(onFallback).toHaveBeenCalledTimes(1);
  });
});
