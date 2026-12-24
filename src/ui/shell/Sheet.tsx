import { useRef, type ReactNode } from 'react';
import { nextLevel, stepLevel, type Heights, type Level } from './sheetLevels';
import { useSheetDrag } from './useSheetDrag';
import './sheet.css';

export interface SheetProps {
  /** `sheet`: tấm kéo trên bản đồ (điện thoại). `page`: khung đầy, không tay nắm (PC, trang cuộn). */
  mode: 'sheet' | 'page';
  /** Tên của vùng nội dung cho trình đọc màn hình. */
  label: string;
  level: Level;
  /** Chiều cao mỗi mức, đơn vị px; xem `sheetHeights`. */
  heights: Heights;
  onLevelChange: (level: Level) => void;
  children: ReactNode;
}

/** Khung nội dung dùng chung: phần thân luôn giữ nguyên cây con khi đổi `mode`. */
export default function Sheet({ mode, label, level, heights, onLevelChange, children }: SheetProps) {
  const body = useRef<HTMLDivElement>(null);
  const isSheet = mode === 'sheet';
  const { dragHeight, handleProps, bodyProps } = useSheetDrag(body, isSheet, level, heights, onLevelChange);
  const height = dragHeight ?? heights[level];
  const full = isSheet && height >= heights.cao;

  return (
    <section
      className={`tam tam--${mode}${isSheet ? ` tam--${level}` : ''}${dragHeight !== null ? ' tam--keo' : ''}${full ? ' tam--day' : ''}`}
      aria-label={label}
      style={isSheet ? { height: `${height}px` } : undefined}
    >
      {isSheet && (
        <div className="tam__nam" {...handleProps}>
          <button
            type="button"
            className="tam__nut"
            aria-expanded={level === 'cao'}
            aria-label={level === 'cao' ? 'Thu gọn danh sách' : 'Mở rộng danh sách'}
            onClick={() => onLevelChange(nextLevel(level, heights))}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
              e.preventDefault();
              onLevelChange(stepLevel(level, e.key === 'ArrowUp' ? 1 : -1));
            }}
          />
        </div>
      )}
      <div
        className="tam__than"
        ref={body}
        {...bodyProps}
        // Bàn phím vào phần chữ của trang chi tiết: kéo tấm lên, kẻo cuộn mất tên mà không cuộn lại được.
        onFocus={(e) => {
          const el = e.target as Element;
          if (isSheet && level !== 'cao' && el.closest('.ct__than') && !el.closest('.tt')) onLevelChange('cao');
        }}
      >
        {children}
      </div>
    </section>
  );
}
