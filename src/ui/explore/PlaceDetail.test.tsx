// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLACES } from '../../data/places';
import { driveMinutes } from '../../lib/driveTime';
import { addToSlot, emptyPlan, type Plan } from '../../lib/itinerary';
import videoIds from 'virtual:video-thay-anh';
import videos from '../../data/videos.json';
import PlaceCard from './PlaceCard';
import PlaceDetail from './PlaceDetail';
import PlaceRow from './PlaceRow';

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

  it('says so on the card too', () => {
    const nothing = () => {};
    render(<PlaceCard place={place('bun-do-hong')} at={null} marked={false} drive={driveMinutes} onOpen={nothing} onAdd={nothing} onHover={nothing} />);
    expect(screen.getByText(/^Ảnh món\. Nlam/)).toBeInTheDocument();
  });

  it('does not say so under a photo of the place', () => {
    show('ho-lak');
    expect(screen.queryByText(/không phải ảnh quán/)).toBeNull();
  });
});

const planned = (id: string, slot: '1-sang' | '1-chieu' = '1-sang', startDate?: string): Plan => ({
  ...addToSlot(emptyPlan(2), id, slot),
  startDate,
});
const heading = (name: string) => screen.queryByRole('heading', { name });

describe('facts', () => {
  it('lists what to do and what to order', () => {
    show('ho-lak');
    expect(heading('Nên làm')).not.toBeNull();
    expect(screen.getByText('Ngồi thuyền độc mộc ra giữa hồ.')).toBeInTheDocument();
    cleanup();
    show('bun-do-thu');
    expect(heading('Món nên gọi')).not.toBeNull();
    expect(screen.getByText('Bún đỏ')).toBeInTheDocument();
  });

  it('shows a price with its unit and note', () => {
    show('lak-tented-camp');
    expect(screen.getByText(/2\.000\.000–2\.800\.000đ một phòng một đêm/)).toBeInTheDocument();
    expect(screen.getByText(/đều không ghi ngày/)).toBeInTheDocument();
  });

  it('says when a place has a single source', () => {
    const one = PLACES.find((p) => p.singleSource && !p.hidden)!;
    show(one.id);
    expect(screen.getByText(/Mới có một nguồn/)).toBeInTheDocument();
    cleanup();
    show('ho-lak');
    expect(screen.queryByText(/Mới có một nguồn/)).toBeNull();
  });

  it('makes every phone number in the tips callable', () => {
    show('yok-don-voi');
    const link = screen.getByRole('link', { name: '0961 382 323' });
    expect(link).toHaveAttribute('href', 'tel:0961382323');
    cleanup();
    show('bun-do-thu');
    expect(screen.getByRole('link', { name: '0913 982 738' })).toHaveAttribute('href', 'tel:0913982738');
  });

  it('judges opening hours on the day the place is planned', () => {
    // 18/1/2027 là thứ Hai, bảo tàng nghỉ.
    show('bao-tang-dak-lak', planned('bao-tang-dak-lak', '1-chieu', '2027-01-18'));
    expect(screen.getByText(/: Nghỉ thứ Hai\./)).toBeInTheDocument();
    cleanup();
    show('bao-tang-dak-lak', planned('bao-tang-dak-lak', '1-chieu', '2027-01-19'));
    expect(screen.getByText(/Mở cửa vào giờ bạn tới/)).toBeInTheDocument();
  });

  it('gives the usual hours when no day is chosen', () => {
    show('dray-nur', planned('dray-nur'));
    expect(screen.getByText(/Giờ mở cửa:/)).toHaveTextContent('06:00-18:00');
    expect(screen.queryByText(/vào giờ bạn tới/)).toBeNull();
  });

  it('links every place to its photos on Google Maps in a new tab', () => {
    for (const p of PLACES.filter((x) => !x.hidden)) {
      show(p.id);
      const link = screen.getByRole('link', { name: 'Xem ảnh trên Google Maps' });
      expect(link.getAttribute('href'), p.id).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[^&]+$/);
      expect(link).toHaveAttribute('target', '_blank');
      cleanup();
    }
  }, 30_000);

  it('lists places to eat by drive time from this place, and opens one', () => {
    show('dray-nur', planned('dray-nur', '1-sang'));
    const list = screen.getByRole('list', { name: 'Ăn gì gần đây' });
    const items = within(list).getAllByRole('button');
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(3);
    const ids = items.map((b) => b.getAttribute('data-id')!);
    // Quán rõ giờ mở trước, trong mỗi nhóm thì gần trước.
    const rank = ids.map((id) => (place(id).open ? 0 : 1000) + driveMinutes('dray-nur', id));
    expect(rank).toEqual([...rank].sort((a, b) => a - b));
    fireEvent.click(items[0]);
    expect(openPlace).toHaveBeenCalledWith(ids[0], 0);
    cleanup();
    show('bun-do-thu');
    expect(screen.queryByRole('list', { name: 'Ăn gì gần đây' })).toBeNull();
  });
});

describe('the order of the page', () => {
  it('puts the summary under the name, the photo spots after the first video, the rest of the videos last', async () => {
    show('ho-lak');
    await act(async () => void (await (await import('./placeDetails')).loadPlaceDetails()));
    await act(async () => void (await import('../../data/videos.json')));
    const before = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const name = screen.getByRole('heading', { level: 2 });
    expect(name.nextElementSibling).toHaveClass('ct__tomtat');
    const spots = screen.getByRole('heading', { name: 'Góc chụp' });
    const why = screen.getByText(place('ho-lak').why);
    const [first, ...rest] = screen.getAllByRole('button', { name: /^Xem video/ });
    expect(before(first, spots)).toBe(true);
    expect(before(spots, why)).toBe(true);
    expect(rest.length).toBeGreaterThan(0);
    for (const video of rest) expect(before(why, video)).toBe(true);
  });
});

describe('video', () => {
  const youtube = () => [...document.querySelectorAll('[src], [srcset], link[href]')].filter((e) => /youtu/.test(e.outerHTML));

  it('asks YouTube for nothing until the tile is pressed', async () => {
    show('ho-lak');
    const video = [videos['ho-lak']].flat().find((v) => !('nguon' in v)) as { id: string; title: string; channel: string };
    const play = await screen.findByRole('button', { name: `Xem video: ${video.title}` });
    expect(document.querySelector('iframe')).toBeNull();
    expect(youtube()).toEqual([]);
    expect(screen.getByText(video.channel, { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở trên YouTube' })).toHaveAttribute(
      'href',
      `https://www.youtube.com/watch?v=${video.id}`,
    );
    fireEvent.click(play);
    const frame = document.querySelector('iframe')!;
    expect(frame.getAttribute('src')).toMatch(new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${video.id}\\?`));
    expect(frame).toHaveAttribute('title', video.title);
  });

  it('comes right after the name and the drive time, before the plan and the text', async () => {
    show('ho-lak');
    const block = await screen.findByRole('heading', { name: 'Video' });
    const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(document.querySelector('.ct__gio')!, block)).toBe(true);
    expect(before(block, document.querySelector('.ct__gmaps')!)).toBe(true);
    expect(before(block, screen.getByText(place('ho-lak').why))).toBe(true);
  });

  it('says it needs the network when offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    show('ho-lak');
    expect((await screen.findAllByText('Cần mạng để xem video')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Xem video/ })).toBeNull();
    vi.restoreAllMocks();
  });

  it('stands where the photo would be when there is no photo, without the big drawing', async () => {
    const id = videoIds.find((x) => [videos[x as keyof typeof videos]].flat().length > 0)!;
    show(id);
    const list = [videos[id as keyof typeof videos]].flat() as { title: string }[];
    const tiles = await screen.findAllByRole('button', { name: /^Xem video/ });
    expect(tiles).toHaveLength(list.length);
    expect(tiles[0].closest('.ct__dau-video')).not.toBeNull();
    expect(document.querySelector('.anh--hero')).toBeNull();
    expect(screen.queryByText('Chưa có ảnh')).toBeNull();
    expect(document.querySelectorAll('iframe, img')).toHaveLength(0);
    expect(tiles[0].compareDocumentPosition(document.querySelector('.ct__ten')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no video block for a place without one', async () => {
    show(PLACES.find((p) => !p.hidden && !(p.id in videos))!.id);
    await act(async () => void (await import('../../data/videos.json')));
    expect(heading('Video')).toBeNull();
  });

  it('only lists videos of places that exist', () => {
    expect(Object.keys(videos).length).toBeGreaterThanOrEqual(40);
    for (const [id, entry] of Object.entries(videos)) {
      expect(PLACES.some((p) => p.id === id), id).toBe(true);
      for (const v of [entry].flat() as Record<string, string>[]) {
        if (v.nguon === undefined) expect(v.id, id).toMatch(/^[\w-]{11}$/);
        else {
          expect(v.nguon, id).toBe('tiktok');
          expect(v.id, id).toMatch(/^\d{15,21}$/);
          expect(v.user, id).toMatch(/^[\w.]+$/);
          expect(v.title, id).toBeTruthy();
          expect(v.postedAt, id).toMatch(/^\d{4}-\d{2}-\d{2}/);
        }
      }
    }
  });
});

describe('food nearby that may be shut', () => {
  it('lists the ones known to be open first and says so on the others, without claiming all are open', () => {
    show('ho-lak', planned('ho-lak', '1-sang', '2027-01-16'));
    const rows = within(screen.getByRole('list', { name: 'Ăn gì gần đây' })).getAllByRole('button');
    const unsure = rows.map((b) => !place(b.getAttribute('data-id')!).open);
    expect(unsure).toContain(true);
    expect(unsure).toEqual([...unsure].sort());
    rows.forEach((row, i) => {
      const shop = place(row.getAttribute('data-id')!);
      const note = /Chưa rõ giờ mở/.test(row.textContent!);
      expect(note, shop.id).toBe(unsure[i]);
      if (note) expect(row.textContent!.includes('gọi hỏi trước'), shop.id).toBe(!!shop.phone);
    });
    expect(screen.queryByText(/Đang mở giờ ăn/)).toBeNull();
  });
});

describe('phone numbers to call', () => {
  it('has a full-size call button under address and contact', () => {
    show('bao-tang-the-gioi-ca-phe');
    expect(screen.getByRole('link', { name: 'Gọi 0899 355 368' })).toHaveAttribute('href', 'tel:0899355368');
  });
});

describe('the top buttons on a scrolled page', () => {
  it('get a solid bar with the name once the photo has gone by', () => {
    show('ho-lak');
    const scroller = document.querySelector<HTMLElement>('.ct__cuon')!;
    Object.defineProperty(document.querySelector('.anh--hero'), 'offsetHeight', { value: 286 });
    const bar = document.querySelector('.ct__tren')!;
    fireEvent.scroll(scroller, { target: { scrollTop: 100 } });
    expect(bar).not.toHaveClass('ct__tren--dac');
    fireEvent.scroll(scroller, { target: { scrollTop: 260 } });
    expect(bar).toHaveClass('ct__tren--dac');
    expect(bar).toHaveTextContent('Hồ Lắk: thuyền độc mộc');
  });
});

describe('the map button on the solid bar', () => {
  it('shrinks to "Bản đồ" so the name has room, and keeps its full name', () => {
    render(
      <PlaceDetail place={place('ho-lak')} plan={emptyPlan(2)} known={PLACES} drive={driveMinutes} onClose={() => {}}
        onPickSlot={() => {}} onRemove={() => {}} onOpenCulture={() => {}} onShowOnMap={() => {}} />,
    );
    const button = screen.getByRole('button', { name: 'Xem trên bản đồ' });
    expect(button).toHaveTextContent('Xem trên bản đồ');
    Object.defineProperty(document.querySelector('.anh--hero'), 'offsetHeight', { value: 286 });
    fireEvent.scroll(document.querySelector('.ct__cuon')!, { target: { scrollTop: 260 } });
    expect(button.textContent).toBe('Bản đồ');
    expect(screen.getByRole('button', { name: 'Xem trên bản đồ' })).toBe(button);
  });
});

describe('compact list', () => {
  it('says a small dish photo is a dish photo', () => {
    render(<PlaceRow place={place('bun-do-hong')} drive={driveMinutes} onOpen={() => {}} />);
    expect(screen.getByText('Ảnh món')).toBeInTheDocument();
    cleanup();
    render(<PlaceRow place={place('ho-lak')} drive={driveMinutes} onOpen={() => {}} />);
    expect(screen.queryByText('Ảnh món')).toBeNull();
  });
});

describe('going to a nearby eatery and back', () => {
  const nothing = () => {};
  const detail = (props: { scrollTo?: number; onOpenPlace?: (id: string, scrolled: number) => void }) =>
    render(
      <PlaceDetail place={place('ho-lak')} plan={emptyPlan(2)} known={PLACES} drive={driveMinutes} onClose={nothing}
        onPickSlot={nothing} onRemove={nothing} onOpenCulture={nothing} {...props} />,
    );

  it('reports how far the page was scrolled, and can be opened there again', () => {
    const open = vi.fn();
    detail({ onOpenPlace: open });
    document.querySelector('.ct__cuon')!.scrollTop = 512;
    const first = document.querySelector<HTMLButtonElement>('.ct__quan button')!;
    fireEvent.click(first);
    expect(open).toHaveBeenCalledWith(first.dataset.id, 512);
    cleanup();
    detail({ scrollTo: 512 });
    expect(document.querySelector('.ct__cuon')!.scrollTop).toBe(512);
  });
});

describe('the opening line of a timed tour', () => {
  it('is left out when the plan already says to wait for the tour', () => {
    // Rời 7:30, lái 50 phút thì tới sau 8:00; đi sớm hơn để phải chờ.
    show('yok-don-voi', { ...planned('yok-don-voi', '1-sang', '2027-01-16'), dayStart: { 1: 420 } });
    expect(screen.getByText(/^đến 7:\d\d, chờ \d+ phút$/)).toBeInTheDocument();
    expect(screen.queryByText(/Mở cửa vào giờ bạn tới/)).toBeNull();
  });
});

describe('food nearby is food within reach', () => {
  const nothing = () => {};
  const at = (minutes: number) =>
    render(
      <PlaceDetail place={place('ho-lak')} plan={emptyPlan(2)} known={PLACES} drive={() => minutes} onClose={nothing}
        onPickSlot={nothing} onRemove={nothing} onOpenCulture={nothing} />,
    );

  it('lists places up to 25 minutes away', () => {
    at(25);
    expect(within(screen.getByRole('list', { name: 'Ăn gì gần đây' })).getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByText(/Quanh đây chưa biết quán nào/)).toBeNull();
  });

  it('says there is none and names the closest one', () => {
    at(35);
    expect(screen.getByText('Quanh đây chưa biết quán nào.')).toBeInTheDocument();
    const rows = within(screen.getByRole('list', { name: 'Ăn gì gần đây' })).getAllByRole('button');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toMatch(/^Gần nhất: .+35 phút lái/);
  });
});

describe('coming back to a page', () => {
  it('has the video block in place at once, so the scroll position lands right', async () => {
    show('ho-lak');
    await screen.findByRole('heading', { name: 'Video' });
    cleanup();
    show('ho-lak');
    expect(screen.getByRole('heading', { name: 'Video' })).toBeInTheDocument();
  });
});
