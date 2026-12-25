// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { WITH_ALL_PHOTOS } from '../../data/allPhotos';
import { PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import { emptyPlan } from '../../lib/itinerary';
import PlaceDetail from './PlaceDetail';

afterEach(cleanup);

const none = () => {};

describe('the photos on a place page', () => {
  it('show the card photo at once and the later ones when the detail data arrives', async () => {
    const id = 'ako-dhong';
    render(
      <PlaceDetail
        place={PLACES.find((p) => p.id === id)!}
        plan={emptyPlan(2)}
        known={PLACES}
        drive={driveMinutes}
        onClose={none}
        onPickSlot={none}
        onRemove={none}
        onOpenCulture={none}
      />,
    );
    const srcs = () => screen.getAllByRole('img').map((i) => i.getAttribute('src'));
    const all = WITH_ALL_PHOTOS.find((p) => p.id === id)!.photos.map((ph) => ph.src);
    expect(srcs()[0]).toBe(all[0]);
    await screen.findByText('1/3', { selector: '.ct__dem' });
    expect(srcs()).toEqual(all);
  });
});
