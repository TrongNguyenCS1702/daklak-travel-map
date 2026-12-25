/** Mục chưa xếp vào buổi nào; lúc kéo cũng là chỗ tạm cất. */
import { useBoard } from './board';
import PlanItem from './PlanItem';
import ThumbCredits from './ThumbCredits';

export default function Unscheduled() {
  const { plan, drag } = useBoard();
  if (!plan.unscheduled.length && !drag) return null;
  return (
    <section className="ngay ngay--0" data-drop="unscheduled">
      <div className="ngay__dau">
        <h3>Chưa xếp</h3>
      </div>
      <ul className={`buoi__ds${drag?.target?.slot === 'unscheduled' ? ' buoi__ds--tha' : ''}`}>
        {plan.unscheduled.map((id) => (
          <PlanItem key={id} id={id} />
        ))}
        {plan.unscheduled.length === 0 && <li className="ngay__ghi">Thả vào đây để tạm cất.</li>}
      </ul>
      <ThumbCredits ids={plan.unscheduled} />
    </section>
  );
}
