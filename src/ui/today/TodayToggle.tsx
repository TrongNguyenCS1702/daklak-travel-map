import './today.css';

export default function TodayToggle({ today, onPick }: { today: boolean; onPick: (today: boolean) => void }) {
  return (
    <div className="hn__chon" role="group" aria-label="Hôm nay hoặc cả chuyến">
      <button type="button" aria-pressed={today} onClick={() => onPick(true)}>
        Hôm nay
      </button>
      <button type="button" aria-pressed={!today} onClick={() => onPick(false)}>
        Cả chuyến
      </button>
    </div>
  );
}
