import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MAX_TEXT } from '../../lib/prep';
import Icon from '../Icon';

interface Props {
  title: string;
  done: boolean;
  onToggle: () => void;
  children?: ReactNode;
  /** Chỉ việc tự thêm mới đổi tên và xoá được. */
  own?: { onRename: (text: string) => void; onRemove: (button: HTMLButtonElement) => void };
  id?: string;
}

export default function CheckRow({ title, done, onToggle, children, own, id }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const edit = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  // Ô sửa tên biến mất khi lưu hoặc bỏ: trả focus về nút "Sửa".
  useEffect(() => {
    if (draft === null && closing.current) edit.current?.focus();
    closing.current = false;
  }, [draft]);
  const close = () => {
    closing.current = true;
    setDraft(null);
  };
  return (
    <li className={`cbi-viec${done ? ' cbi-viec--xong' : ''}`} data-id={id}>
      {draft === null ? (
        <div className="cbi-viec__dau">
          <label>
            <input type="checkbox" checked={done} onChange={onToggle} />
            <span>{title}</span>
          </label>
          {own && (
            <>
              <button ref={edit} type="button" className="cbi-chu" aria-label={`Sửa ${title}`} onClick={() => setDraft(title)}>
                Sửa
              </button>
              <button type="button" className="cbi-xoa" aria-label={`Xoá ${title}`} onClick={(e) => own.onRemove(e.currentTarget)}>
                <Icon name="dong" size={20} />
              </button>
            </>
          )}
        </div>
      ) : (
        <form
          className="cbi-them"
          onSubmit={(e) => {
            e.preventDefault();
            own!.onRename(draft);
            close();
          }}
        >
          <input
            type="text"
            aria-label="Tên mới"
            value={draft}
            maxLength={MAX_TEXT}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && close()}
          />
          <button type="submit" className="cbi-nut">
            Lưu
          </button>
        </form>
      )}
      {children && <div className="cbi-viec__them">{children}</div>}
    </li>
  );
}
