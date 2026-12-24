import type { GuideBlock, GuideItem } from '../../content/guide';
import { PLACES } from '../../data/places';
import Icon from '../Icon';
import { renderMarkdown } from '../miniMarkdown';
import { linkPhones } from './phones';

const PLACE_NAME = new Map(PLACES.map((p) => [p.id, p.name]));

function Item({ item, onOpenPlace }: { item: GuideItem; onOpenPlace: (id: string) => void }) {
  return (
    <li>
      <p>
        <strong>{linkPhones(item.label)}</strong>
        {item.detail && <span>{linkPhones(item.detail)}</span>}
      </p>
      {item.placeIds && (
        <div className="cn-diem">
          {item.placeIds.map((id) => (
            <button key={id} type="button" onClick={() => onOpenPlace(id)}>
              <Icon name="kham-pha" size={18} />
              <span className="sr-only">Xem trên bản đồ: </span>
              {PLACE_NAME.get(id)}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

export default function GuideBlocks({ blocks, onOpenPlace }: { blocks: GuideBlock[]; onOpenPlace: (id: string) => void }) {
  return (
    <>
      {blocks.map((b, i) => (
        <div key={i} className={`cn-khoi cn-khoi--${b.type}`}>
          {b.title && <h5>{b.title}</h5>}
          {b.type === 'text' ? (
            <p>{linkPhones(b.text)}</p>
          ) : b.type === 'markdown' ? (
            <div className="cn-bai">{renderMarkdown(b.text)}</div>
          ) : (
            <ul>
              {b.items.map((item) => (
                <Item key={item.label} item={item} onOpenPlace={onOpenPlace} />
              ))}
            </ul>
          )}
        </div>
      ))}
    </>
  );
}
