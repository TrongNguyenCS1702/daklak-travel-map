import type { Category, Place } from '../data/types';

export type MarkerState = 'hidden' | 'full' | 'small' | 'faded';

export const CATEGORY_ICON: Record<Category, string> = {
  'thien-nhien': '🌿',
  'buon-lang': '🏡',
  'an-uong': '🍜',
  'ca-phe': '☕',
  'luu-tru': '🛏️',
};

export const LATER_LABEL = 'để dành lần sau';

/** Quyết định cách hiển thị pin: lan-sau mờ trừ khi chuyến 3 ngày mở khoá. */
export function markerState(
  place: Place,
  visibleCategories: Set<Category>,
  showLocked: boolean,
): MarkerState {
  if (!visibleCategories.has(place.category)) return 'hidden';
  if (place.tier === 'goi-y') return 'full';
  if (place.tier === 'them') return 'small';
  return showLocked && place.unlockAt3Days ? 'small' : 'faded';
}

export function createMarkerElement(place: Place, onClick: (id: string) => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `pin pin--${place.category}`;
  el.dataset.placeId = place.id;
  el.setAttribute('aria-label', place.name);
  // MapLibre ghi transform lên `el`, nên hình giọt nước xoay nằm ở phần tử con riêng.
  const drop = document.createElement('span');
  drop.className = 'pin__drop';
  const icon = document.createElement('span');
  icon.className = 'pin__icon';
  icon.textContent = CATEGORY_ICON[place.category];
  const label = document.createElement('span');
  label.className = 'pin__label';
  label.textContent = place.name;
  const later = document.createElement('span');
  later.className = 'pin__later';
  later.textContent = LATER_LABEL;
  el.append(drop, icon, label, later);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick(place.id);
  });
  return el;
}

export function applyMarkerState(el: HTMLElement, state: MarkerState, selected: boolean): void {
  el.hidden = state === 'hidden';
  el.style.display = state === 'hidden' ? 'none' : '';
  el.classList.toggle('pin--full', state === 'full');
  el.classList.toggle('pin--small', state === 'small');
  el.classList.toggle('pin--faded', state === 'faded');
  el.classList.toggle('pin--selected', selected);
  el.style.zIndex = selected ? '5' : state === 'full' ? '2' : '1';
}
