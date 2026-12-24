/** DOM của cột mốc. MapLibre ghi transform lên phần tử gốc: nhấc, phóng to chỉ đặt ở phần tử con. */
import type { Category } from '../data/types';
import type { Pin } from './clusters';

/** Danh sách điểm cũ còn dùng; cột mốc trên bản đồ vẽ icon riêng. */
export const CATEGORY_ICON: Record<Category, string> = {
  'thien-nhien': '🌿',
  'buon-lang': '🏡',
  'an-uong': '🍜',
  'ca-phe': '☕',
  'luu-tru': '🛏️',
};

/** Đường nét chép từ src/ui/Icon.tsx. */
const PATHS: Record<Category, string> = {
  'thien-nhien': 'M12 21v-8M12 16.5l3-2.5M12 3c3 0 5 2 5 4.3 1.8.6 2.8 2 2.8 3.7 0 2.2-1.8 3.8-4 3.8H8.2c-2.2 0-4-1.6-4-3.8 0-1.7 1-3.1 2.8-3.7C7 5 9 3 12 3Z',
  'buon-lang': 'M2.5 11.5 6 5.5h12l3.5 6zM5 11.5V16h14v-4.5M7 16v4.5M12 16v4.5M17 16v4.5',
  'an-uong': 'M3.5 11h17a8.5 8.5 0 0 1-5.5 8v1.5H9V19a8.5 8.5 0 0 1-5.5-8ZM9 11l7-7.5M12.5 11 19 5.5',
  'ca-phe': 'M7.5 3.5h9l-1 5h-7zM5 8.5h14M12 8.5V12M7 12.5h9V18a2.5 2.5 0 0 1-2.5 2.5h-4A2.5 2.5 0 0 1 7 18zM16 14h1.5a1.8 1.8 0 0 1 0 3.6H16',
  'luu-tru': 'M12 5 3 20h18zM12 5l-1.5-2M12 5l1.5-2M12 12l-4 8M12 12l4 8',
};

const icon = (c: Category) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[c]}"/></svg>`;

export interface PinHandlers {
  onPick: (ids: string[]) => void;
  onHover: (id: string | null) => void;
}

const pinOf = new WeakMap<HTMLElement, Pin>();

export function createPin({ onPick, onHover }: PinHandlers): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  const coc = document.createElement('span');
  coc.className = 'pin__coc';
  const label = document.createElement('span');
  label.className = 'pin__ten';
  label.setAttribute('aria-hidden', 'true');
  el.append(coc, label);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onPick(pinOf.get(el)!.ids);
  });
  const enter = () => onHover(pinOf.get(el)!.ids[0]);
  const leave = () => onHover(null);
  el.addEventListener('pointerenter', enter);
  el.addEventListener('focus', enter);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('blur', leave);
  return el;
}

function ariaLabel(p: Pin): string {
  if (p.kind === 'cluster') return [p.name, `${p.ids.length} điểm`, p.sub].filter(Boolean).join(', ') + '. Bấm để phóng to';
  const stop = p.day === null ? '' : `Ngày ${p.day}, điểm ${p.text}: `;
  return `${stop}${p.name}${p.unverified ? ', chưa xác minh còn mở' : ''}`;
}

export function updatePin(el: HTMLElement, pin: Pin): void {
  pinOf.set(el, pin);
  el.dataset.ids = pin.ids.join(' ');
  el.setAttribute('aria-label', ariaLabel(pin));
  if (pin.selected) el.setAttribute('aria-current', 'true');
  else el.removeAttribute('aria-current');
  // Chỉ bật tắt lớp của mình: MapLibre cũng ghi lớp lên phần tử này.
  const tone = pin.kind === 'cluster' ? 'cum' : pin.day !== null ? `n${pin.day}` : pin.category;
  for (const c of [...el.classList]) if (c.startsWith('pin--')) el.classList.remove(c);
  el.classList.add('pin', `pin--${tone}`, `pin--${pin.label ?? 'an'}`);
  el.classList.toggle('pin--rong', pin.wide);
  el.classList.toggle('pin--chon', pin.selected);
  el.classList.toggle('pin--xem', pin.focused);
  el.classList.toggle('pin--chua', pin.unverified);

  const [coc, label] = el.children as unknown as HTMLElement[];
  if (pin.text) coc.textContent = pin.text;
  else coc.innerHTML = icon(pin.category);
  label.textContent = pin.name;
  if (pin.sub) {
    const small = document.createElement('small');
    small.textContent = pin.sub;
    label.append(small);
  }
  el.style.zIndex = pin.selected ? '6' : pin.focused ? '5' : pin.kind === 'cluster' ? '3' : pin.day !== null ? '2' : '1';
}
