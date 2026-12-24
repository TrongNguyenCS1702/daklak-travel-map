/** Số điện thoại trong chữ cẩm nang thành link gọi; chữ hiện ra giữ nguyên. */
import type { ReactNode } from 'react';

/**
 * Di động 10 số (03, 05, 07, 08, 09), máy bàn 11 số (02), viết liền hoặc ngăn bằng cách, chấm, gạch; có thể +84.
 * Không bắt đầu giữa một con số khác, không theo sau là số nối tiếp hay đơn vị tiền.
 */
const PHONE =
  /(?<![\d+]|\d[.,/-])(?:\+84[ .-]?|0)(?:[35789](?:[ .-]?\d){8}|2(?:[ .-]?\d){9})(?!\d|[.,/-]\d|\s?(?:đ(?!\p{L})|VND))/gu;

export function linkPhones(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let done = 0;
  for (const match of text.matchAll(PHONE)) {
    parts.push(
      text.slice(done, match.index),
      <a key={match.index} className="cn-goi-so" href={`tel:${match[0].replace(/[ .-]/g, '')}`}>
        {match[0]}
      </a>,
    );
    done = match.index + match[0].length;
  }
  return parts.length ? [...parts, text.slice(done)] : text;
}
