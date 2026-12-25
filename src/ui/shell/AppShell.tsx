import type { MouseEvent, ReactNode } from 'react';
import { formatRoute, type Area } from '../../lib/route';
import SceneSymbols from '../explore/SceneSymbols';
import Icon from '../Icon';
import './shell.css';

export const AREA_LABEL: Record<Area, string> = {
  'kham-pha': 'Khám phá',
  'lich-trinh': 'Lịch trình',
  'cam-nang': 'Cẩm nang',
  'chuan-bi': 'Chuẩn bị',
};
const AREAS = Object.keys(AREA_LABEL) as Area[];

export interface AppShellProps {
  area: Area;
  onArea: (area: Area) => void;
  /** Sắp bấm vào một tab (rê, chạm, focus): nạp trước khu đó. */
  onIntent?: (area: Area) => void;
  /** Dải thông báo nằm trên cùng, đẩy nội dung xuống. */
  notice?: ReactNode;
  /** Cột nội dung (PC) hay tấm kéo, trang (điện thoại). */
  panel: ReactNode;
  /** Bản đồ, luôn được giữ nguyên khi đổi khu. */
  stage: ReactNode;
}

/** Điện thoại: thanh 4 tab ở đáy. Từ 900px: cột điều hướng, bảng nội dung, bản đồ. */
export default function AppShell({ area, onArea, onIntent, notice, panel, stage }: AppShellProps) {
  const pick = (e: MouseEvent, to: Area) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    onArea(to);
  };
  return (
    <div className="khung" data-area={area}>
      <a
        className="bo-qua"
        href="#noi-dung"
        // Địa chỉ trang là hash của app: chỉ dời focus, không đổi địa chỉ.
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('noi-dung')?.focus();
        }}
      >
        Tới nội dung
      </a>
      <nav className="nav" aria-label="Khu">
        <div className="nav__hieu" aria-hidden="true">
          ĐẮK
          <br />
          LẮK
        </div>
        {AREAS.map((a) => (
          <a
            key={a}
            href={formatRoute({ area: a })}
            className="nav__muc"
            aria-current={a === area ? 'page' : undefined}
            onClick={(e) => pick(e, a)}
            onPointerEnter={() => onIntent?.(a)}
            onPointerDown={() => onIntent?.(a)}
            onFocus={() => onIntent?.(a)}
          >
            <Icon name={a} />
            {AREA_LABEL[a]}
          </a>
        ))}
      </nav>
      <div className="khung__bao">{notice}</div>
      <main className="khung__chinh" id="noi-dung" tabIndex={-1}>
        <h1 className="sr-only">Đắk Lắk, chuyến của mình</h1>
        {/* Ô tìm nổi của điện thoại vào đây: đứng trước tấm kéo nên Tab tới nó trước. */}
        <div className="khung__tim" />
        {panel}
        <div className="khung__bando">{stage}</div>
      </main>
      <SceneSymbols />
    </div>
  );
}
