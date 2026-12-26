import { useRef, useState } from 'react';
import { MAX_TEXT, type OwnItem, type Task } from '../../lib/prep';
import { dropPhones, phonesIn } from '../guide/phones';
import CheckRow from './CheckRow';
import Fold from './Fold';
import { focusNear } from './focus';
import type { FoldId } from './folds';

interface Props {
  fold: FoldId;
  open: boolean;
  onFold: () => void;
  title: string;
  unit: 'việc' | 'món';
  addLabel: string;
  sectionId: string;
  tasks: Task[];
  own: OwnItem[];
  done: string[];
  onToggle: (id: string) => void;
  onAdd: (text: string) => boolean;
  onRename: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  onOpenPlace: (id: string) => void;
  onOpenGuide: (id: string) => void;
}

export default function Checklist(p: Props) {
  const [text, setText] = useState('');
  const addInput = useRef<HTMLInputElement>(null);
  const all = [...p.tasks, ...p.own];
  const count = all.filter((x) => p.done.includes(x.id)).length;

  return (
    <Fold id={p.fold} title={p.title} summary={`${count} trên ${all.length} ${p.unit}`} open={p.open} onToggle={p.onFold}>
      <ul className="cbi-ds">
        {p.tasks.map((t) => (
          <CheckRow key={t.id} title={t.title} done={p.done.includes(t.id)} onToggle={() => p.onToggle(t.id)}>
            {t.detail && <p>{dropPhones(t.detail)}</p>}
            {t.detail && phonesIn(t.detail).length > 0 && (
              <div className="cbi-goi">
                {phonesIn(t.detail).map((ph) => (
                  <a key={ph.number} className="cbi-nut" href={ph.href}>
                    Gọi {ph.number}
                  </a>
                ))}
              </div>
            )}
            {(t.placeId || t.url) && (
              <div className="cbi-nut-hang">
                {t.placeId && (
                  <button type="button" className="cbi-chu" aria-label={`Xem điểm: ${t.title}`} onClick={() => p.onOpenPlace(t.placeId!)}>
                    Xem điểm
                  </button>
                )}
                {t.url && (
                  <a className="cbi-nguon" href={t.url} target="_blank" rel="noreferrer">
                    Đặt trên {new URL(t.url).hostname}
                  </a>
                )}
              </div>
            )}
          </CheckRow>
        ))}
        {p.own.map((x) => (
          <CheckRow
            key={x.id}
            title={x.text}
            done={p.done.includes(x.id)}
            onToggle={() => p.onToggle(x.id)}
            id={x.id}
            own={{
              onRename: (next) => p.onRename(x.id, next),
              onRemove: (button) => {
                focusNear(button, 'input[type="checkbox"]', addInput.current);
                p.onRemove(x.id);
              },
            }}
          />
        ))}
      </ul>
      <form
        className="cbi-them"
        onSubmit={(e) => {
          e.preventDefault();
          if (p.onAdd(text)) setText('');
        }}
      >
        <input ref={addInput} type="text" aria-label={p.addLabel} placeholder={p.addLabel} value={text} maxLength={MAX_TEXT} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="cbi-nut">
          Thêm
        </button>
      </form>
      <button type="button" className="cbi-chu" onClick={() => p.onOpenGuide(p.sectionId)}>
        {p.title} trong Cẩm nang
      </button>
    </Fold>
  );
}
