import Icon, { type IconName } from '../Icon';

/** Hình chưa có trong bộ icon chung, cùng lưới 24 và nét 1,8. */
const OWN = {
  trang: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z',
  tien: 'M3 6.5h18v11H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 9.5v.01M18 14.5v.01',
  khien: 'M12 3 4.5 6v5.500c0 4.500 3 7.500 7.500 9.500 4.500-2 7.500-5 7.500-9.500V6zM12 8.500v7M8.500 12h7',
  tui: 'M5 8h14l-1 12.500H6zM9 10V6.500a3 3 0 0 1 6 0V10',
  chieng: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
};

const BY_SECTION: Record<string, IconName | keyof typeof OWN> = {
  'toi-bmt': 'may-bay',
  'di-lai': 'o-to',
  'ngu-o-dau': 'luu-tru',
  'an-gi': 'an-uong',
  'buoi-toi': 'trang',
  'thoi-tiet': 'thoi-tiet',
  'chi-phi': 'tien',
  'do-mang-theo': 'chuan-bi',
  'dat-truoc': 'lich-trinh',
  'an-toan': 'khien',
  'mua-gi-ve': 'tui',
  'nha-dai': 'buon-lang',
  'nguoi-mnong-ho-lak': 'buon-lang',
  'cong-chieng': 'chieng',
  voi: 'thien-nhien',
  'ca-phe': 'ca-phe',
  'nen-va-khong-nen': 'xong',
};

export default function SectionIcon({ id }: { id: string }) {
  const name = BY_SECTION[id] ?? 'cam-nang';
  if (!(name in OWN)) return <Icon name={name as IconName} />;
  return (
    <svg
      className="ic"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={OWN[name as keyof typeof OWN]} />
    </svg>
  );
}
