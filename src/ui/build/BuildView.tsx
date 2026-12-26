/** Xếp lịch giúp mình: ba câu hỏi và lịch xem trước trên cùng một màn. */
import { useEffect, useMemo, useRef } from 'react';
import { PLACES } from '../../data/places';
import type { Category } from '../../data/types';
import { buildPlan, PACE, type Pace, type Taste } from '../../lib/buildPlan';
import { driveMinutes } from '../../lib/driveTime';
import { applySuggested } from '../../lib/applySuggested';
import { isCustom, setDays, type DayLength, type Plan } from '../../lib/itinerary';
import Icon from '../Icon';
import { daysText } from '../plan/board';
import type { Answers } from './answers';
import BuildPreview from './BuildPreview';
import Segmented from './Segmented';
import '../explore/explore.css';
import '../plan/plan.css';
import './build.css';

const LENGTHS: DayLength[] = [2, 2.5, 3];
const TASTES: [Taste & Category, string][] = [
  ['thien-nhien', 'Thiên nhiên'],
  ['buon-lang', 'Buôn làng, văn hoá'],
  ['an-uong', 'Ăn uống'],
  ['ca-phe', 'Cà phê'],
];
const PACES: { value: Pace; label: string }[] = [
  { value: 'thong-tha', label: 'Thong thả' },
  { value: 'vua', label: 'Vừa' },
  { value: 'day', label: 'Dày' },
];

export interface BuildViewProps {
  /** Lịch đang có: cho số ngày mặc định, ngày đi, và những gì phải giữ lại. */
  plan: Plan;
  answers: Answers;
  onAnswers: (answers: Answers) => void;
  /** Điểm bắt buộc, khi vào từ một danh sách tim; `shared` là điểm chung ở Hợp ý. */
  must: string[];
  shared: boolean;
  liked: ReadonlySet<string>;
  onUse: (next: Plan) => void;
  onClose: () => void;
  /** Lịch đang xem thử, cho bản đồ vẽ; null khi đóng màn. */
  onPreview: (plan: Plan | null) => void;
}

export default function BuildView({ plan, answers, onAnswers, must, shared, liked, onUse, onClose, onPreview }: BuildViewProps) {
  const days = answers.days ?? plan.days;
  const { tastes, pace } = answers;
  const built = useMemo(
    () => buildPlan({ days, tastes, pace, must, startDate: plan.startDate }, { places: PLACES, drive: driveMinutes, liked }),
    [days, tastes, pace, must, plan.startDate, liked],
  );
  /** Lịch sẽ có sau khi nhận: lịch xem trước cộng những gì của mình được giữ lại. */
  const next = useMemo(() => applySuggested(setDays(plan, built.plan.days), built.plan, PLACES, driveMinutes), [plan, built]);
  const kept = [
    [Object.keys(next.custom).length, 'việc riêng'],
    [next.unscheduled.filter((id) => !isCustom(next, id)).length, 'mục Chưa xếp'],
  ].flatMap(([n, what]) => (n ? [`${n} ${what}`] : []));
  const title = useRef<HTMLHeadingElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => onPreview(built.plan), [built, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  const toggle = (taste: Taste) =>
    onAnswers({ ...answers, tastes: tastes.includes(taste) ? tastes.filter((t) => t !== taste) : [...tastes, taste] });

  return (
    <div className="khu xl">
      <div className="khu__cuon xl__cuon">
        <div className="xl__dau">
          <h2 ref={title} tabIndex={-1}>
            Xếp lịch giúp mình
          </h2>
          <button type="button" className="xl__dong" aria-label="Đóng" onClick={onClose}>
            <Icon name="dong" />
          </button>
        </div>
        {must.length > 0 && <p className="xl__tu">{shared ? `Xếp từ ${must.length} điểm chung của hai bạn` : `Xếp từ ${must.length} điểm bạn đã thả tim`}</p>}
        <div className="xl__than">
          <div className="xl__cac">
            <div className="xl__cau xl__cau--ngay">
              <p className="xl__hoi" id="xl-ngay">
                Đi mấy ngày?
              </p>
              <Segmented labelledBy="xl-ngay" value={days} options={LENGTHS.map((n) => ({ value: n, label: daysText(n) }))} onChange={(n) => onAnswers({ ...answers, days: n })} />
            </div>
            <div className="xl__cau xl__cau--thich">
              <p className="xl__hoi" id="xl-thich">
                Thích gì? <span>Chọn bao nhiêu cũng được</span>
              </p>
              <div className="xl__chip" role="group" aria-labelledby="xl-thich">
                {TASTES.map(([taste, label]) => (
                  <button key={taste} type="button" className="chip" data-loai={taste} aria-pressed={tastes.includes(taste)} onClick={() => toggle(taste)}>
                    <Icon name={taste} size={20} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="xl__cau xl__cau--nhip">
              <p className="xl__hoi">
                <span className="xl__hoi-ten" id="xl-nhip">
                  Nhịp đi?
                </span>{' '}
                <span>{`${PACES.find((p) => p.value === pace)!.label}: khoảng ${PACE[pace]} chỗ chơi mỗi ngày`}</span>
              </p>
              <Segmented labelledBy="xl-nhip" value={pace} options={PACES} onChange={(value) => onAnswers({ ...answers, pace: value })} />
            </div>
          </div>
          <BuildPreview built={built} liked={liked} kept={kept.join(' và ')} />
        </div>
      </div>
      <div className="xl__chan">
        <button type="button" className="btn btn--primary" onClick={() => onUse(next)}>
          Dùng lịch này
        </button>
      </div>
    </div>
  );
}
