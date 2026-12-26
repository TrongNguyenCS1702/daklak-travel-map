/** Số điện thoại trong chữ cẩm nang thành link gọi; chữ hiện ra giữ nguyên. */
import type { ReactNode } from 'react';

/**
 * Di động 10 số (03, 05, 07, 08, 09), máy bàn 11 số (02), viết liền hoặc ngăn bằng cách, chấm, gạch; có thể +84
 * hoặc đặt mã vùng trong ngoặc. Không bắt đầu giữa một con số khác, không theo sau là số nối tiếp hay đơn vị tiền.
 * Gạch chéo chỉ được phép khi nối hai số điện thoại đầy đủ.
 */
const SEP = '[ .-]?';
const digits = (n: number) => `(?:${SEP}\\d){${n}}`;
const NUMBER = [
  `\\(02\\d{2}\\)${SEP}\\d${digits(6)}`,
  `\\(02[48]\\)${SEP}\\d${digits(7)}`,
  `(?:\\+84${SEP}|0)(?:[35789]${digits(8)}|2${digits(9)})`,
].join('|');
const PHONE = new RegExp(`(?:${NUMBER})(?!\\d|[.,-]\\d|/(?!(?:${NUMBER}))\\d|\\s?(?:đ(?!\\p{L})|VND))`, 'gu');
// Phần đứng trước xét riêng: Safari trước 16.4 không nạp được regex nhìn lùi.
const INSIDE_NUMBER = /(?:[\d+]|\d[.,-])$/;
const AFTER_SLASH = /\d\/$/;
const AFTER_NUMBER_SLASH = new RegExp(`(?:${NUMBER})/$`);

function phones(text: string): RegExpExecArray[] {
  const found: RegExpExecArray[] = [];
  PHONE.lastIndex = 0;
  for (let match = PHONE.exec(text); match; match = PHONE.exec(text)) {
    const before = text.slice(0, match.index);
    if (INSIDE_NUMBER.test(before) || (AFTER_SLASH.test(before) && !AFTER_NUMBER_SLASH.test(before))) {
      PHONE.lastIndex = match.index + 1; // thử lại từ chữ số kế tiếp
    } else found.push(match);
  }
  return found;
}

const telHref = (shown: string) => `tel:${shown.replace(/[ .()-]/g, '')}`;

/** Các số có trong câu, mỗi số một lần, để làm nút gọi riêng. */
export const phonesIn = (text: string): { number: string; href: string }[] =>
  [...new Set(phones(text).map((m) => m[0]))].map((number) => ({ number, href: telHref(number) }));

export function linkPhones(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let done = 0;
  for (const match of phones(text)) {
    parts.push(
      text.slice(done, match.index),
      <a key={match.index} className="cn-goi-so" href={telHref(match[0])}>
        {match[0]}
      </a>,
    );
    done = match.index + match[0].length;
  }
  return parts.length ? [...parts, text.slice(done)] : text;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Câu bỏ hết số điện thoại, dùng khi số đã nằm trên nút gọi ngay bên dưới. */
export function dropPhones(text: string): string {
  const numbers = phonesIn(text).map((p) => escape(p.number));
  if (!numbers.length) return text;
  const one = `(?:${numbers.join('|')})`;
  const run = `${one}(?:(?:, | hoặc | và | - |/| / )${one})*`;
  return text
    .replace(new RegExp(`(^|\\. )Hotline ${run}\\.?`, 'g'), '$1')
    .replace(new RegExp(`: ${run}`, 'g'), '')
    .replace(new RegExp(`([Gg]ọi) ${run}`, 'g'), '$1 điện')
    .replace(new RegExp(`qua ${run}`, 'g'), 'qua điện thoại')
    .replace(new RegExp(` ?${run}`, 'g'), '')
    .trim();
}
