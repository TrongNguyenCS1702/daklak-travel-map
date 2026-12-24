/** Ảnh có ghi công, nguồn và ngày kiểm tra của một mục cẩm nang. */
import { useId, useState } from 'react';
import { GUIDE_VERIFIED_AT, type GuideSource } from '../../content/guide';
import type { Photo } from '../../data/types';
import Icon from '../Icon';
import { day } from './day';

const site = (url: string) => new URL(url).hostname.replace(/^www\./, '');

export function GuidePhotos({ photos }: { photos: Photo[] }) {
  return (
    <>
      {photos.map((p) => (
        <figure key={p.src} className="cn-anh">
          <img src={p.src} alt={p.alt} loading="lazy" decoding="async" />
          <figcaption>
            <a href={p.sourceUrl} target="_blank" rel="noreferrer noopener">
              Ảnh: {p.credit}, {p.license}
            </a>
          </figcaption>
        </figure>
      ))}
    </>
  );
}

export function GuideSources({ sources, dated }: { sources: GuideSource[]; dated?: boolean }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const sites = sources.map((s) => site(s.url));
  return (
    <div className="cn-nguon">
      <h5>
        <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          Nguồn ({sources.length})
          <Icon name={open ? 'len' : 'xuong'} size={18} />
        </button>
      </h5>
      <ul id={listId} hidden={!open}>
        {sources.map((s, i) => {
          const name = sites[i];
          /** Bài văn hoá chỉ có tên miền làm tiêu đề: đánh số để hai liên kết không giống hệt nhau. */
          const repeated = s.title === name && sites.filter((x) => x === name).length > 1;
          return (
            <li key={s.id}>
              <a href={s.url} target="_blank" rel="noreferrer noopener">
                <b>{name}</b>
                {repeated && <span>Bài {sites.slice(0, i + 1).filter((x) => x === name).length}</span>}
                {s.title !== name && (
                  <span>
                    {s.title}
                    {s.publishedAt && `, đăng ${day(s.publishedAt)}`}
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
      <p className="cn-phu">
        Kiểm tra ngày {day(GUIDE_VERIFIED_AT)}
        {dated && '; mục ghi ngày riêng thì theo ngày đó'}
      </p>
    </div>
  );
}
