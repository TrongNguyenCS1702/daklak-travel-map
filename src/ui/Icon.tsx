/** Bộ icon lưới 24, nét 1,8, đầu tròn, ăn theo màu chữ. Hình chép từ docs/design/mock.html. */
const PATHS = {
  tim: (
    <>
      <circle cx="11" cy="11" r="6.5"/>
      <path d="m16 16 4.5 4.5"/>
    </>
  ),
  thich: (
    <>
      <path d="M12 20S4 14.8 4 9.3C4 6.7 6 5 8.1 5c1.7 0 3.1.9 3.9 2.4C12.8 5.9 14.2 5 15.9 5 18 5 20 6.7 20 9.3 20 14.8 12 20 12 20Z"/>
    </>
  ),
  loc: (
    <>
      <path d="M4 7h8M18 7h2M4 17h2M12 17h8"/>
      <circle cx="15" cy="7" r="2.5"/>
      <circle cx="9" cy="17" r="2.5"/>
    </>
  ),
  'toan-canh': (
    <>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>
    </>
  ),
  'thien-nhien': (
    <>
      <path d="M12 21v-8M12 16.5l3-2.5M12 3c3 0 5 2 5 4.300 1.800.6 2.800 2 2.800 3.700 0 2.200-1.800 3.800-4 3.800H8.200c-2.200 0-4-1.600-4-3.800 0-1.700 1-3.100 2.800-3.700C7 5 9 3 12 3Z"/>
    </>
  ),
  'buon-lang': (
    <>
      <path d="M2.5 11.5 6 5.5h12l3.5 6zM5 11.5V16h14v-4.5M7 16v4.5M12 16v4.5M17 16v4.5"/>
    </>
  ),
  'an-uong': (
    <>
      <path d="M3.5 11h17a8.5 8.5 0 0 1-5.5 8v1.5H9V19a8.5 8.5 0 0 1-5.5-8ZM9 11l7-7.5M12.5 11 19 5.5"/>
    </>
  ),
  'ca-phe': (
    <>
      <path d="M7.5 3.5h9l-1 5h-7zM5 8.5h14M12 8.5V12M7 12.5h9V18a2.5 2.5 0 0 1-2.5 2.5h-4A2.5 2.5 0 0 1 7 18zM16 14h1.5a1.800 1.800 0 0 1 0 3.600H16"/>
    </>
  ),
  'luu-tru': (
    <>
      <path d="M12 5 3 20h18zM12 5l-1.5-2M12 5l1.5-2M12 12l-4 8M12 12l4 8"/>
    </>
  ),
  phat: (
    <>
      <path d="M8 5.500v13l10.500-6.500z"/>
    </>
  ),
  'may-anh': (
    <>
      <path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z" />
    </>
  ),
  'o-to': (
    <>
      <path d="M3.5 16.5v-4l2.200-5.300A2 2 0 0 1 7.5 6h9a2 2 0 0 1 1.800 1.200l2.200 5.300v4zM3.5 12.5h17M5 16.5V19M19 16.5V19M7 14.5h1.5M15.5 14.5H17"/>
    </>
  ),
  'dong-ho': (
    <>
      <circle cx="12" cy="12" r="8.5"/>
      <path d="M12 7v5l3.5 2"/>
    </>
  ),
  'kham-pha': (
    <>
      <path d="M9 4 3.5 6.2v13.3L9 17.3l6 2.4 5.5-2.2V4.2L15 6.4 9 4Z"/>
      <path d="M9 4v13.3M15 6.4v13.3"/>
    </>
  ),
  'lich-trinh': (
    <>
      <path d="M7 3v3M17 3v3M4 6.5h16V20H4zM4 10.5h16"/>
      <path d="M8 14h3M8 17h6"/>
    </>
  ),
  'cam-nang': (
    <>
      <path d="M12 6.2C10 4.8 7 4.4 3.5 4.7v13.6c3.5-.3 6.5.1 8.5 1.5 2-1.400 5-1.800 8.5-1.5V4.700C17 4.400 14 4.800 12 6.200Z"/>
      <path d="M12 6.200v13.600"/>
    </>
  ),
  'chuan-bi': (
    <>
      <path d="M6 10a6 6 0 0 1 12 0v10H6zM9.5 4.600V3.5a2.5 2.5 0 0 1 5 0v1.100"/>
      <path d="M9 14h6v6M9 14v6M10 10h4"/>
    </>
  ),
  'quay-lai': (
    <>
      <path d="m14.5 5-7 7 7 7"/>
    </>
  ),
  'chi-duong': (
    <>
      <path d="M20.5 3.5 3.5 10.5l7 3 3 7z"/>
    </>
  ),
  xuong: (
    <>
      <path d="m5 9 7 7 7-7"/>
    </>
  ),
  'chia-se': (
    <>
      <path d="M12 15V3.5M7.5 7.5 12 3.5l4.5 4M5 12v8.5h14V12"/>
    </>
  ),
  keo: (
    <>
      <path strokeWidth="3" d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>
    </>
  ),
  'may-bay': (
    <>
      <path d="M10.5 13.5 3 11.5l1.5-1.5 7 .5 4.5-4.700c1-1 2.700-1.300 3.300-.7s.3 2.300-.7 3.300L14 13l.5 7L13 21.5z"/>
    </>
  ),
  len: (
    <>
      <path d="m5 15 7-7 7 7"/>
    </>
  ),
  'thoi-tiet': (
    <>
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/>
    </>
  ),
  tru: (
    <>
      <path d="M5 12h14"/>
    </>
  ),
  cong: (
    <>
      <path d="M12 5v14M5 12h14"/>
    </>
  ),
  xong: (
    <>
      <path d="m5 12.5 4.5 4.5L19 7.5"/>
    </>
  ),
  'in': (
    <>
      <path d="M7 8.5v-5h10v5M7 17H4V8.5h16V17h-3M7 14h10v6.5H7z"/>
    </>
  ),
  'thu-gon': (
    <>
      <path d="M9.5 4v5.5H4M14.5 20v-5.5H20"/>
    </>
  ),
  trang: (
    <>
      <path d="M20 14.200A8.200 8.200 0 1 1 9.800 4a6.600 6.600 0 0 0 10.200 10.200Z"/>
    </>
  ),
  'mat-troi': (
    <>
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/>
    </>
  ),
  'canh-bao': (
    <>
      <path d="M12 4 2.500 20h19zM12 10v4.500M12 17.300v.2"/>
    </>
  ),
  sap: (
    <>
      <path d="M8 19V5M4.500 8.500 8 5l3.500 3.500M16 5v14M12.500 15.500 16 19l3.500-3.500"/>
    </>
  ),
  dong: (
    <>
      <path d="m6 6 12 12M18 6 6 18"/>
    </>
  ),
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="ic"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
