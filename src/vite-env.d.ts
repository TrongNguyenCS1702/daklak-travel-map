/// <reference types="vite/client" />

/** Mã các điểm không có ảnh mà có video (scripts/video-flag-plugin.ts). */
declare module 'virtual:video-thay-anh' {
  const ids: string[];
  export default ids;
}

/** Giờ nắng đẹp theo mã điểm (scripts/video-flag-plugin.ts). */
declare module 'virtual:gio-nang' {
  const lights: Record<string, string | undefined>;
  export default lights;
}
