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
const PHONE = new RegExp(
  `(?<![\\d+]|\\d[.,-])(?:(?<!\\d/)|(?<=(?:${NUMBER})/))(?:${NUMBER})` +
    `(?!\\d|[.,-]\\d|/(?!(?:${NUMBER}))\\d|\\s?(?:đ(?!\\p{L})|VND))`,
  'gu',
);

export function linkPhones(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let done = 0;
  for (const match of text.matchAll(PHONE)) {
    parts.push(
      text.slice(done, match.index),
      <a key={match.index} className="cn-goi-so" href={`tel:${match[0].replace(/[ .()-]/g, '')}`}>
        {match[0]}
      </a>,
    );
    done = match.index + match[0].length;
  }
  return parts.length ? [...parts, text.slice(done)] : text;
}
