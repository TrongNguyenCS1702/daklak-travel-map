/** Danh sách trả lời "Bạn đang ở đâu?", mở từ dưới thẻ điểm theo giờ trong lịch. */
export interface AskWhereProps {
  /** Điểm của hôm nay, điểm hợp giờ nhất đứng đầu. */
  ids: string[];
  nameOf: (id: string) => string;
  onNowhere: () => void;
  onHere: (id: string) => void;
  onTheWay: (id: string) => void;
}

export default function AskWhere({ ids, nameOf, onNowhere, onHere, onTheWay }: AskWhereProps) {
  return (
    <div className="hn__hoi">
      <p>Bạn đang ở đâu?</p>
      <button type="button" className="btn hn__hoi-nut" onClick={onNowhere}>
        Chưa đi đâu cả
      </button>
      <ul>
        {ids.map((id, i) => (
          <li key={id}>
            <button type="button" className={`btn hn__hoi-nut${i ? '' : ' btn--primary'}`} onClick={() => onHere(id)}>
              Đang ở {nameOf(id)}
            </button>
            <button type="button" className="hn__hoi-duong" aria-label={`Đang trên đường tới ${nameOf(id)}`} onClick={() => onTheWay(id)}>
              Đang trên đường tới đó
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
