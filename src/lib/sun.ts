/** Giờ mặt trời mọc, lặn theo công thức của NOAA (Meeus rút gọn), không cần mạng. Sai số cỡ một phút. */

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Độ lệch mặt trời (radian) và phương trình thời gian (phút) tại ngày Julius `jd`. */
function solar(jd: number): { decl: number; eqTime: number } {
  const t = (jd - 2451545) / 36525;
  const meanLong = rad((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360);
  const anomaly = rad(357.52911 + t * (35999.05029 - 0.0001537 * t));
  const ecc = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centre =
    Math.sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * anomaly) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * anomaly) * 0.000289;
  const omega = rad(125.04 - 1934.136 * t);
  const appLong = meanLong + rad(centre - 0.00569 - 0.00478 * Math.sin(omega));
  const meanObliq = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliq = rad(meanObliq + 0.00256 * Math.cos(omega));
  const y = Math.tan(obliq / 2) ** 2;
  const eqTime =
    4 *
    deg(
      y * Math.sin(2 * meanLong) -
        2 * ecc * Math.sin(anomaly) +
        4 * ecc * y * Math.sin(anomaly) * Math.cos(2 * meanLong) -
        0.5 * y * y * Math.sin(4 * meanLong) -
        1.25 * ecc * ecc * Math.sin(2 * anomaly),
    );
  return { decl: Math.asin(Math.sin(obliq) * Math.sin(appLong)), eqTime };
}

/** Phút từ 0h giờ địa phương. `lngLat` là [kinh độ, vĩ độ]; mặc định UTC+7. */
export function sunTimes(
  date: { y: number; m: number; d: number },
  lngLat: [number, number],
  utcOffsetMin = 420,
): { riseMin: number; setMin: number } {
  const [lng, lat] = lngLat;
  const midnight = Date.UTC(date.y, date.m - 1, date.d) / 86_400_000 + 2440587.5;
  const event = (dir: -1 | 1): number => {
    let utc = 720 - 4 * lng;
    // Hai vòng: vị trí mặt trời tính lại đúng vào lúc mọc hoặc lặn.
    for (let i = 0; i < 2; i++) {
      const { decl, eqTime } = solar(midnight + utc / 1440);
      const cos = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(decl)) - Math.tan(rad(lat)) * Math.tan(decl);
      utc = 720 - 4 * lng - eqTime + dir * 4 * deg(Math.acos(cos));
    }
    return Math.round(utc + utcOffsetMin);
  };
  return { riseMin: event(-1), setMin: event(1) };
}
