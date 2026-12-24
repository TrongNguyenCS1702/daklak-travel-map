/**
 * Sắp gỡ dòng chứa `from`: chuyển focus sang cùng loại nút ở dòng kế, rồi dòng trước, rồi `fallback`,
 * để focus không rơi về body.
 */
export function focusNear(from: HTMLElement, selector: string, fallback: HTMLElement | null): void {
  const row = from.closest('li');
  const near = [row?.nextElementSibling, row?.previousElementSibling].map((el) => el?.querySelector<HTMLElement>(selector));
  (near.find(Boolean) ?? fallback)?.focus();
}
