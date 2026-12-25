/**
 * Ma trận phút lái dạng gọn: danh sách id rồi mỗi cặp một ký tự (số phút chia 5), thay cho khoá "a|b" lặp
 * lại hàng nghìn lần. Dùng cả lúc build (scripts/build-drive-matrix.ts) lẫn lúc chạy.
 */
export interface PackedMatrix {
  ids: string[];
  /** Cặp (ids[i], ids[j]) với i < j, theo thứ tự hàng; dấu cách là chưa biết. */
  minutes: string;
}

const DIGITS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== '\\').slice(0, 90).join('');
const STEP = 5;

/** `minutes`: khoá `a|b`, a đứng trước b theo chữ cái. */
export function packMatrix(minutes: Record<string, number>): PackedMatrix {
  const ids = [...new Set(Object.keys(minutes).flatMap((k) => k.split('|')))].sort();
  const chars = ids.flatMap((a, i) =>
    ids.slice(i + 1).map((b) => {
      const value = minutes[`${a}|${b}`];
      if (value === undefined) return ' ';
      const digit = DIGITS[value / STEP];
      if (digit === undefined) throw new Error(`${a}|${b}: ${value} phút không ghi được (bội số của 5, tối đa 445)`);
      return digit;
    }),
  );
  return { ids, minutes: chars.join('') };
}

export function unpackMatrix({ ids, minutes }: PackedMatrix): Record<string, number> {
  const out: Record<string, number> = {};
  let at = 0;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++, at++) {
      if (minutes[at] !== ' ') out[`${ids[i]}|${ids[j]}`] = DIGITS.indexOf(minutes[at]) * STEP;
    }
  }
  return out;
}
