/** "Gửi cho bạn" và "Xếp lịch từ N điểm" khi đang xem điểm đã thả tim. */
import { useContext, useState } from 'react';
import { likesUrl, shareLikes } from '../../lib/shareLikes';
import { useLikes } from '../../lib/useLikes';
import Icon from '../Icon';
import { NoticeContext } from './HeartButton';

const ASKED_KEY = 'dl-tim-hoi-ten';

const asked = () => {
  try {
    return !!window.localStorage.getItem(ASKED_KEY);
  } catch {
    return false;
  }
};

export interface SendLikesProps {
  label?: string;
  className?: string;
  onBuildFrom?: (ids: string[]) => void;
  /** Id sẽ đưa vào xếp lịch; bỏ trống thì không có nút đó. */
  buildIds?: string[];
  buildLabel?: string;
}

export default function LikesActions({ label = 'Gửi cho bạn', className = '', onBuildFrom, buildIds, buildLabel }: SendLikesProps) {
  const { likes, setName } = useLikes();
  const notice = useContext(NoticeContext);
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const canBuild = !!onBuildFrom && !!buildIds?.length;

  const send = async () => {
    const result = await shareLikes(likes);
    if (result === 'chep') notice('Đã chép link. Dán vào tin nhắn để gửi.');
    setCopied(result === 'chep' || result === 'loi');
    setLink(result === 'loi' ? likesUrl(likes) : '');
  };
  /** Hỏi tên đúng một lần, không bắt buộc. */
  const start = () => {
    if (likes.name || asked()) return void send();
    setAsking(true);
  };

  return (
    // `gui--noi`: lúc này câu "link chứa gì" phải hiện cả ở chỗ chật.
    <div className={`gui ${className}${asking || copied ? ' gui--noi' : ''}`}>
      {asking ? (
        <form
          className="gui__ten"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              window.localStorage.setItem(ASKED_KEY, '1');
            } catch {
              /* không nhớ được thì lần sau hỏi lại */
            }
            setAsking(false);
            void send();
          }}
        >
          <label>
            Tên của bạn (không bắt buộc)
            <input autoFocus value={likes.name ?? ''} maxLength={30} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="submit" className="btn btn--primary">
            <Icon name="chia-se" size={20} />
            Gửi link
          </button>
        </form>
      ) : (
        <div className="gui__nut">
          {likes.ids.length > 0 && (
            <button type="button" className={`btn ${canBuild && className === 'gui--day' ? 'btn--phu' : 'btn--primary'}`} onClick={start}>
              <Icon name="chia-se" size={20} />
              {label}
            </button>
          )}
          {canBuild && (
            <button type="button" className={`btn ${className === 'gui--day' ? 'btn--primary' : 'btn--phu'}`} data-xep onClick={() => onBuildFrom(buildIds)}>
              {buildLabel}
            </button>
          )}
        </div>
      )}
      {likes.ids.length > 0 && <p className="gui__gc">Link chỉ chứa danh sách điểm và tên bạn gõ.</p>}
      {link && (
        <label className="gui__link">
          Chép không được. Giữ vào ô này để chép link:
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}
