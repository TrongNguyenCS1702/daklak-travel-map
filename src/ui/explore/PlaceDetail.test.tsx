// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import { emptyPlan, type Plan } from '../../lib/itinerary';
import PlaceDetail from './PlaceDetail';

const place = (id: string) => PLACES.find((p) => p.id === id)!;
const openPlace = vi.fn();
const show = (id: string, plan: Plan = emptyPlan(2)) =>
  render(
    <PlaceDetail
      place={place(id)}
      plan={plan}
      known={PLACES}
      drive={driveMinutes}
      onClose={() => {}}
      onPickSlot={() => {}}
      onRemove={() => {}}
      onOpenCulture={() => {}}
      onOpenPlace={openPlace}
    />,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('photos on the detail page', () => {
  it('says a dish photo is not of the shop, next to the credit', () => {
    show('bun-do-thu');
    expect(screen.getByText(/Ảnh món, không phải ảnh quán/).closest('figcaption')).toHaveTextContent('Nlam.94');
  });

  it('does not say so under a photo of the place', () => {
    show('ho-lak');
    expect(screen.queryByText(/không phải ảnh quán/)).toBeNull();
  });
});
