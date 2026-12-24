// Test logic thuần chạy môi trường node: chỉ nạp matcher DOM khi có DOM.
if (typeof document !== 'undefined') await import('@testing-library/jest-dom/vitest');
export {};
