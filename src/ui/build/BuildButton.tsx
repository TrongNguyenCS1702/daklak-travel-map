import './button.css';

/** Lối vào màn Xếp lịch giúp mình. */
export default function BuildButton({ className, onClick }: { className: string; onClick: () => void }) {
  return (
    <button type="button" className={`${className} xl-vao`} onClick={onClick}>
      Xếp lịch giúp mình
    </button>
  );
}
