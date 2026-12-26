// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const youtube = { id: 'abcdefghijk', title: 'Video dài', channel: 'Kênh A' };
const tiktok = { nguon: 'tiktok', id: '7440000000000000001', user: 'banme.food', title: 'Quán bún đỏ', postedAt: '2026-11-03' };

afterEach(() => {
  cleanup();
  vi.resetModules();
  vi.doUnmock('../../data/videos.json');
  vi.restoreAllMocks();
});

async function show(entry: unknown) {
  vi.doMock('../../data/videos.json', () => ({ default: { x: entry } }));
  const Block = await load();
  render(<Block />);
}
/** Khối video như trang chi tiết dựng. */
async function load() {
  const { default: VideoBox, useVideos } = await import('./VideoBox');
  const { useState } = await import('react');
  return function Block() {
    const [playing, setPlaying] = useState<string | null>(null);
    return <VideoBox videos={useVideos('x') ?? []} playing={playing} onPlay={setPlaying} />;
  };
}
const remote = () => [...document.querySelectorAll('iframe, [src], [srcset], link[href]')];
const play = (title: string) => screen.findByRole('button', { name: `Xem video: ${title}` });

describe('a TikTok video', () => {
  it('asks TikTok for nothing until pressed, and names the channel, the date and the page', async () => {
    await show(tiktok);
    const button = await play(tiktok.title);
    expect(remote()).toEqual([]);
    expect(screen.getByText(/@banme\.food trên TikTok/)).toHaveTextContent('đăng 03/11/2026');
    expect(screen.getByRole('link', { name: 'Mở trên TikTok' })).toHaveAttribute(
      'href',
      `https://www.tiktok.com/@banme.food/video/${tiktok.id}`,
    );
    fireEvent.click(button);
    const frame = document.querySelector('iframe')!;
    expect(frame.getAttribute('src')).toBe(`https://www.tiktok.com/player/v1/${tiktok.id}?autoplay=1&rel=0&description=0&music_info=0`);
    expect(frame).toHaveAttribute('title', tiktok.title);
    expect(frame).toHaveClass('ct__video--doc');
  });

  it('comes before the YouTube one, and only one plays at a time', async () => {
    await show([youtube, tiktok]);
    await play(tiktok.title);
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual([`Xem video: ${tiktok.title}`, `Xem video: ${youtube.title}`]);
    expect(screen.getAllByRole('heading', { name: 'Video' })).toHaveLength(1);
    fireEvent.click(await play(tiktok.title));
    fireEvent.click(await play(youtube.title));
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    expect(document.querySelector('iframe')!.getAttribute('src')).toContain('youtube-nocookie.com');
    expect(await play(tiktok.title)).toBeInTheDocument();
  });

  it('takes focus once when it starts, not on every redraw', async () => {
    vi.doMock('../../data/videos.json', () => ({ default: { x: tiktok } }));
    const Block = await load();
    const page = () => (
      <>
        <button type="button">Thêm vào lịch</button>
        <Block />
      </>
    );
    const { rerender } = render(page());
    fireEvent.click(await play(tiktok.title));
    expect(document.querySelector('iframe')).toHaveFocus();
    const other = screen.getByRole('button', { name: 'Thêm vào lịch' });
    other.focus();
    rerender(page());
    expect(other).toHaveFocus();
  });

  it('says it needs the network, like YouTube', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await show([tiktok, youtube]);
    expect(await screen.findAllByText('Cần mạng để xem video')).toHaveLength(2);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('leaves no space for an empty list', async () => {
    await show([]);
    await vi.dynamicImportSettled();
    expect(document.body.textContent).toBe('');
  });
});
