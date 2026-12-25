/** Màn Hợp ý: tim của mình đặt cạnh tim người kia gửi. */
import { useEffect, useRef, useState } from 'react';
import type { Place } from '../../data/types';
import { compareLikes, type Likes } from '../../lib/likes';
import { useLikes } from '../../lib/useLikes';
import Icon from '../Icon';
import LikesActions from './LikesActions';
import PlaceRow, { PhotoCredits } from './PlaceRow';
import { cardSelector } from './useReturnFocus';

export interface MatchViewProps {
  /** null: chưa có ai gửi. */
  friend: Likes | null;
  /** Vừa mở một link không đọc được. */
  broken?: boolean;
  /** Điểm hiện được. */
  places: Place[];
  drive: (a: string, b: string) => number;
  onOpen: (id: string) => void;
  onClose: () => void;
  onBuildFrom?: (ids: string[]) => void;
  /** Điểm vừa xem từ màn này: quay lại thì đứng đúng dòng đó. */
  focusId?: string | null;
}

export default function MatchView({ friend, broken, places, drive, onOpen, onClose, onBuildFrom, focusId }: MatchViewProps) {
  const { likes } = useLikes();
  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const row = focusId ? root.current?.querySelector<HTMLElement>(cardSelector(focusId)) : null;
    (row ?? title.current)?.focus({ preventScroll: !row });
  }, []);

  const problem = broken
    ? 'Link này thiếu một phần. Nhờ bạn gửi lại, hoặc xem mọi điểm.'
    : !friend
      ? 'Chưa có danh sách nào được gửi tới. Nhờ người đi cùng bấm "Gửi cho bạn" rồi mở link đó.'
      : '';

  const got = friend && compareLikes(likes, friend);
  const byId = new Map(places.map((p) => [p.id, p]));
  const rows = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const who = friend?.name?.trim() || 'Bạn đi cùng';
  const same = !!got && got.both.length > 0 && !got.onlyMine.length && !got.onlyTheirs.length;
  const groups = got
    ? [
        { key: 'ca', name: 'Cả hai cùng thích', ids: got.both, empty: 'Chưa có điểm chung. Thả tim vài điểm bên dưới.' },
        { key: 'ban', name: `Chỉ ${friend.name?.trim() || 'bạn đi cùng'} thích`, ids: got.onlyTheirs },
        { key: 'minh', name: 'Chỉ mình thích', ids: got.onlyMine },
      ]
    : [];
  /** Số điểm chung lúc mở: đổi rồi mới đọc lên. */
  const [first] = useState(got?.both.length ?? 0);
  const both = got?.both.length ?? 0;

  return (
    <div className="hy" ref={root} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="hy__dau">
        <h2 className="hy__ten" tabIndex={-1} ref={title}>
          Hợp ý
        </h2>
        <button type="button" className="hy__dong" aria-label="Đóng Hợp ý" onClick={onClose}>
          <Icon name="dong" size={24} />
        </button>
      </div>
      <p className="sr-only" role="status">
        {both !== first ? `Cả hai cùng thích ${both} điểm` : ''}
      </p>
      {problem ? (
        <div className="kp__trong">
          <p>{problem}</p>
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Xem mọi điểm
          </button>
        </div>
      ) : (
        <>
          <div className="hy__cuon khu__cuon">
            <p className="hy__mo">
              {same
                ? `Hai danh sách trùng hết: ${both} điểm cả hai cùng thích.`
                : `${who} đã thả tim ${friend!.ids.length} điểm. Thả tim điểm bạn cũng thích, chỗ trùng sẽ lên đầu.`}
            </p>
            {groups.map((g) =>
              g.ids.length || g.empty ? (
                <section key={g.key}>
                  <h3 className="kp__khu">
                    {g.name}
                    <span>{g.ids.length} điểm</span>
                  </h3>
                  {g.ids.length ? (
                    <ul className="dd__ds">
                      {rows(g.ids).map((p) => (
                        <PlaceRow key={p.id} place={p} drive={drive} onOpen={onOpen} />
                      ))}
                    </ul>
                  ) : (
                    <p className="hy__trong">{g.empty}</p>
                  )}
                </section>
              ) : null,
            )}
            <PhotoCredits places={rows(groups.flatMap((g) => g.ids))} />
          </div>
          {(likes.ids.length > 0 || (!!onBuildFrom && both > 0)) && (
            <LikesActions
              className="gui--day"
              label="Gửi lại"
              onBuildFrom={onBuildFrom}
              buildIds={got!.both}
              buildLabel={`Xếp lịch từ ${both} điểm chung`}
            />
          )}
        </>
      )}
    </div>
  );
}
